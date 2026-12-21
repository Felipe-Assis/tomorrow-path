import importlib.util
import threading
from contextlib import closing

import pytest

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


@pytest.mark.parametrize("late", ["success", "failure", "cancel"])
def test_deleted_job_cannot_finish_or_cancel_another_batch(tmp_path, late):
    path = tmp_path / "jobs.db"
    init_db(path)
    queue = queue_class()(path)
    started, release = threading.Event(), threading.Event()

    def slow(job):
        started.set()
        assert release.wait(10)
        if late == "failure":
            raise ValueError
        return 1

    queue.start()
    try:
        old = queue.submit("import_parse", "1", slow)
        assert started.wait(10)
        with closing(get_conn(path)) as con, con:
            con.execute("DELETE FROM job WHERE id=?", (old,))
        new = queue.submit("import_parse", "2", lambda job: 2)
        if late == "cancel":
            queue.cancel(old)
        release.set()
        queue.join()
        with closing(get_conn(path)) as con:
            row = con.execute("SELECT status, result_id FROM job WHERE id=?", (new,)).fetchone()
            assert tuple(row) == ("succeeded", 2)
        assert new > old
    finally:
        release.set()
        queue.stop()


@pytest.mark.parametrize("failure", ["running", "succeeded", "failed", "invalid_result"])
def test_database_error_does_not_stop_worker(tmp_path, failure, caplog, monkeypatch):
    cls = queue_class()
    path = tmp_path / "jobs.db"
    init_db(path)
    if failure != "invalid_result":
        with closing(get_conn(path)) as con:
            con.executescript(f"""
                CREATE TRIGGER reject_transition BEFORE UPDATE ON job
                WHEN NEW.dedup_key='bad' AND NEW.status='{failure}'
                BEGIN SELECT RAISE(ABORT, 'payload-sintetico-confidencial'); END;
            """)
    # Capturar a morte da thread sem deixar o aviso do pytest esconder a regressão.
    crashes = []
    monkeypatch.setattr(threading, "excepthook", crashes.append)
    completed = threading.Event()

    def bad(job):
        if failure == "failed":
            raise ValueError("payload-sintetico-confidencial")
        return {} if failure == "invalid_result" else 1

    def good(job):
        completed.set()
        return 42

    queue = cls(path)
    queue.start()
    try:
        bad_id = queue.submit("teste", "bad", bad)
        good_id = queue.submit("teste", "good", good)
        assert completed.wait(5), "O worker não processou o próximo job após erro do SQLite."
        queue.join()
        assert queue.worker.is_alive()
        assert crashes == []
        with closing(get_conn(path)) as con:
            good_row = con.execute(
                "SELECT status, result_id FROM job WHERE id=?", (good_id,)
            ).fetchone()
            assert tuple(good_row) == ("succeeded", 42)
            bad_row = con.execute(
                "SELECT status, error_code FROM job WHERE id=?", (bad_id,)
            ).fetchone()
            if failure != "failed":
                assert tuple(bad_row) == ("failed", "job_failed")
            else:
                assert bad_row[0] == "running"
                assert any(record.name == "app.jobs.queue" for record in caplog.records)
        assert "payload-sintetico-confidencial" not in caplog.text
    finally:
        queue.stop()
