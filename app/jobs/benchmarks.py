"""Atualiza SGS uma vez por dia, somente depois de ligar a fonte em Ajustes."""

import logging
import threading
from collections.abc import Callable
from contextlib import closing
from datetime import date, datetime

import httpx

from app.db import get_conn
from app.jobs.queue import JobQueue, JobRun
from app.services.investments import benchmarks, prices
from core import clock as wall_clock

logger = logging.getLogger(__name__)


def sync(run: JobRun) -> int | None:
    with closing(get_conn(run.path)) as conn:
        if benchmarks.get_settings(conn).enabled:
            with httpx.Client(trust_env=False, follow_redirects=False) as client:
                benchmarks.refresh(conn, client, now=wall_clock.now(prices.TZ))
    return None


class DailyBenchmarks:
    def __init__(self, queue: JobQueue, clock: Callable[[], datetime] | None = None) -> None:
        self.queue = queue
        self.clock = clock or (lambda: wall_clock.now(prices.TZ))
        self.last_day: date | None = None
        self.closed = threading.Event()
        self.thread = threading.Thread(target=self._run, name="tomorrowpath-sgs", daemon=True)

    def tick(self) -> None:
        day = self.clock().astimezone(prices.TZ).date()
        if day == self.last_day:
            return
        with closing(get_conn(self.queue.path)) as conn:
            if benchmarks.get_settings(conn).enabled:
                self.queue.submit("benchmarks_sync", day.isoformat(), sync)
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
                    "Falha na verificação diária de Benchmarks.",
                    extra={"exception_type": type(exc).__name__},
                )

    def stop(self) -> None:
        self.closed.set()
        self.thread.join()
