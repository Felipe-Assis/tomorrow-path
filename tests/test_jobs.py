import importlib.util
import threading
from contextlib import closing

from app.db import get_conn, init_db


def queue_class():
    assert importlib.util.find_spec("app.jobs") is not None, "Falta a fila local persistida."
    from app.jobs.queue import JobQueue

    return JobQueue


def test_single_worker_deduplication_and_completion(tmp_path):
    cls = queue_class()
    path = tmp_path / "jobs.db"
    init_db(path)
    started, release = threading.Event(), threading.Event()
    calls = []

    def work(job):
        job.stage("teste")
        calls.append(job.id)
        started.set()
        assert release.wait(5)
        return 42

    queue = cls(path)
    queue.start()
    try:
        first = queue.submit("teste", "conta-1", work)
        assert started.wait(5)
        assert queue.submit("teste", "conta-1", work) == first
        second = queue.submit("teste", "conta-2", work)
        assert calls == [first]
        queue.cancel(second)
        release.set()
        queue.join()
        with closing(get_conn(path)) as con:
            rows = con.execute("SELECT status, stage, result_id FROM job ORDER BY id").fetchall()
            assert tuple(rows[0]) == ("succeeded", "teste", 42)
            assert rows[1]["status"] == "cancelled"
        assert calls == [first]
    finally:
        release.set()
        queue.stop()


def test_restart_marks_unfinished_jobs_and_failure_is_safe(tmp_path, caplog):
    cls = queue_class()
    path = tmp_path / "jobs.db"
    init_db(path)
    with closing(get_conn(path)) as con:
        con.execute("INSERT INTO job(kind,dedup_key,status) VALUES('teste','antigo','running')")
        con.commit()
    queue = cls(path)
    queue.start()
    try:

        def fail(job):
            raise ValueError("payload-sintetico-confidencial")

        queue.submit("teste", "novo", fail)
        queue.join()
        with closing(get_conn(path)) as con:
            rows = con.execute("SELECT status, error_code FROM job ORDER BY id").fetchall()
            assert [tuple(row) for row in rows] == [
                ("failed", "interrupted"),
                ("failed", "job_failed"),
            ]
        assert "payload-sintetico-confidencial" not in caplog.text
    finally:
        queue.stop()
