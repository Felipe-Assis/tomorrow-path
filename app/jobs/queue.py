# Origem: gaming-room@07eab5c, app/jobs/queue.py, 2026-10-26;
# um worker, polling e erros sanitizados.
import queue
import threading
from collections.abc import Callable
from contextlib import closing
from dataclasses import dataclass
from pathlib import Path

from app.db import get_conn, write_tx


@dataclass(frozen=True)
class JobRun:
    id: int
    path: Path

    def stage(self, name: str) -> None:
        with closing(get_conn(self.path)) as con, con:
            con.execute("UPDATE job SET stage=? WHERE id=? AND status='running'", (name, self.id))


class JobQueue:
    def __init__(self, path: Path) -> None:
        self.path = path
        self.pending: queue.Queue[tuple[int, Callable[[JobRun], int | None]] | None] = queue.Queue()
        self.worker = threading.Thread(target=self._run, name="tomorrowpath-jobs", daemon=True)

    def start(self) -> None:
        with closing(get_conn(self.path)) as con, con:
            con.execute(
                "UPDATE job SET status='failed', error_code='interrupted' "
                "WHERE status IN ('queued','running')"
            )
        self.worker.start()

    def submit(self, kind: str, key: str, work: Callable[[JobRun], int | None]) -> int:
        with closing(get_conn(self.path)) as con, write_tx(con):
            row = con.execute(
                "SELECT id FROM job WHERE kind=? AND dedup_key=? "
                "AND status IN ('queued','running')",
                (kind, key),
            ).fetchone()
            if row is not None:
                return int(row[0])
            result = con.execute(
                "INSERT INTO job(kind,dedup_key,status) VALUES(?,?,'queued')", (kind, key)
            )
            assert result.lastrowid is not None
            job_id = result.lastrowid
        self.pending.put((job_id, work))
        return job_id

    def cancel(self, job_id: int) -> None:
        with closing(get_conn(self.path)) as con, con:
            con.execute(
                "UPDATE job SET status='cancelled' WHERE id=? AND status='queued'", (job_id,)
            )

    def join(self) -> None:
        self.pending.join()

    def stop(self) -> None:
        self.pending.put(None)
        self.worker.join()

    def _run(self) -> None:
        while True:
            item = self.pending.get()
            try:
                if item is None:
                    return
                job_id, work = item
                with closing(get_conn(self.path)) as con, con:
                    changed = con.execute(
                        "UPDATE job SET status='running' WHERE id=? AND status='queued'", (job_id,)
                    ).rowcount
                if not changed:
                    continue
                try:
                    result = work(JobRun(job_id, self.path))
                except Exception:
                    with closing(get_conn(self.path)) as con, con:
                        con.execute(
                            "UPDATE job SET status='failed', error_code='job_failed' WHERE id=?",
                            (job_id,),
                        )
                else:
                    with closing(get_conn(self.path)) as con, con:
                        con.execute(
                            "UPDATE job SET status='succeeded', result_id=? WHERE id=?",
                            (result, job_id),
                        )
            finally:
                self.pending.task_done()
