"""Last.fm diária: uma execução por dia local, só com a fonte ligada."""

import logging
import threading
from collections.abc import Callable, Iterator
from contextlib import closing, contextmanager
from datetime import UTC, date, datetime

import httpx
import keyring
from fastapi import FastAPI

from app.db import get_conn
from app.jobs.queue import JobQueue, JobRun
from app.services import lastfm as service
from core import clock as wall_clock
from core.integrations.lastfm import LastFm, LastFmError
from core.time.capacity import FUSO

logger = logging.getLogger(__name__)


@contextmanager
def open_client() -> Iterator[httpx.Client]:
    with httpx.Client(trust_env=False, follow_redirects=False) as http:
        yield http


def make_work(app: FastAPI) -> Callable[[JobRun], None]:
    def work(job: JobRun) -> None:
        with closing(get_conn(job.path)) as conn:
            config = conn.execute(
                "SELECT username,connection FROM lastfm_config WHERE id=1"
            ).fetchone()
            if config is None:
                return
            try:
                try:
                    key = keyring.get_password("tomorrowpath", "lastfm.api_key")
                except Exception:
                    key = None
                if not key:
                    raise LastFmError("unauthorized")
                with app.state.lastfm_client_factory() as http:
                    service.sync(
                        conn,
                        LastFm(http, key),
                        config["username"],
                        config["connection"],
                        now=app.state.lastfm_now(),
                    )
            except LastFmError as error:
                service.record_failure(conn, config["connection"], error.code)

    return work


class DailyLastFm:
    def __init__(
        self,
        queue: JobQueue,
        work: Callable[[JobRun], None],
        clock: Callable[[], datetime] | None = None,
    ) -> None:
        self.queue = queue
        self.work = work
        self.clock = clock or (lambda: wall_clock.now(UTC))
        self.last_day: date | None = None
        self.closed = threading.Event()
        self.thread = threading.Thread(target=self._run, name="tomorrowpath-lastfm", daemon=True)

    def tick(self) -> None:
        day = self.clock().astimezone(FUSO).date()
        if day == self.last_day:
            return
        with closing(get_conn(self.queue.path)) as conn:
            on = conn.execute("SELECT 1 FROM lastfm_config WHERE id=1").fetchone()
        # Desligada não marca o dia: ligar à tarde ainda leva a leitura do dia.
        if on:
            self.queue.submit("lastfm_sync", day.isoformat(), self.work)
            self.last_day = day

    def start(self) -> None:
        self.tick()
        self.thread.start()

    def _run(self) -> None:
        while not self.closed.wait(60):
            # Uma falha (ex.: banco travado) não pode encerrar a thread até o app reiniciar.
            try:
                self.tick()
            except Exception as exc:
                logger.error(
                    "Falha na verificação diária de Last.fm.",
                    extra={"exception_type": type(exc).__name__},
                )

    def stop(self) -> None:
        self.closed.set()
        self.thread.join()
