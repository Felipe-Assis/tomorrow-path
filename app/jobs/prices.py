"""Uma execução ao abrir e ao mudar o dia; a fila existente faz o trabalho."""

import logging
import threading
from collections.abc import Callable
from contextlib import closing
from datetime import date, datetime

import httpx

from app.db import get_conn
from app.jobs.coingecko import sync as coingecko_sync
from app.jobs.queue import JobQueue, JobRun
from app.services.investments import coingecko, prices
from core import clock as wall_clock

logger = logging.getLogger(__name__)


def sync(run: JobRun) -> int | None:
    with closing(get_conn(run.path)) as conn:
        # Sem ativos dos EUA não há consulta nem acesso ao cofre.
        if not conn.execute(
            "SELECT 1 FROM asset WHERE market='eua' AND quote_currency='USD' "
            "AND archived_at IS NULL"
        ).fetchone():
            return None
        with httpx.Client(trust_env=False, follow_redirects=False) as client:
            prices.refresh(conn, client, now=wall_clock.now(prices.TZ))
    return None


class DailyPrices:
    def __init__(self, queue: JobQueue, clock: Callable[[], datetime] | None = None) -> None:
        self.queue = queue
        self.clock = clock or (lambda: wall_clock.now(prices.TZ))
        self.last_day: date | None = None
        self.closed = threading.Event()
        self.thread = threading.Thread(target=self._run, name="tomorrowpath-prices", daemon=True)

    def tick(self) -> None:
        day = self.clock().astimezone(prices.TZ).date()
        if day != self.last_day:
            with closing(get_conn(self.queue.path)) as conn:
                has_assets = conn.execute(
                    "SELECT 1 FROM asset WHERE market='eua' AND quote_currency='USD' "
                    "AND archived_at IS NULL"
                ).fetchone()
                has_coins = coingecko.candidates(conn)
            if has_assets:
                self.queue.submit("quotes_sync", day.isoformat(), sync)
            if has_coins:
                self.queue.submit("coingecko_sync", day.isoformat(), coingecko_sync)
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
                    "Falha na verificação diária de Preços.",
                    extra={"exception_type": type(exc).__name__},
                )

    def stop(self) -> None:
        self.closed.set()
        self.thread.join()
