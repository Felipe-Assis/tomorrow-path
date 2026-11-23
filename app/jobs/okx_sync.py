"""OKX diária ao abrir o app; a fila mantém HTTP fora da inicialização da tela."""

import logging
import threading
import time
from collections.abc import Iterator
from contextlib import closing, contextmanager
from datetime import UTC, datetime

import httpx
import keyring
from fastapi import FastAPI

from app.db import get_conn, write_tx
from app.jobs.queue import JobRun
from app.services.investments.okx_sync import ZONE, _sync, record_failure
from core import clock as wall_clock
from core.integrations.okx import OkxClient, OkxError

logger = logging.getLogger(__name__)
NAMES = ("api_key", "secret_key", "passphrase")


@contextmanager
def open_client() -> Iterator[OkxClient]:
    try:
        values = [keyring.get_password("tomorrowpath", f"okx.{name}") or "" for name in NAMES]
    except Exception:
        raise OkxError("okx_vault") from None
    with httpx.Client(trust_env=False, follow_redirects=False, timeout=10) as http:
        yield OkxClient(
            http, api_key=values[0], secret_key=values[1], passphrase=values[2], sleep=time.sleep
        )


def enqueue(app: FastAPI) -> int:
    def work(job: JobRun) -> None:
        job.stage("okx_sync")
        with closing(get_conn(job.path)) as conn:
            # Capturar a geração antes do cofre evita associar uma chave antiga à conexão nova.
            with write_tx(conn):
                connection = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
            if not connection or not connection["enabled"]:
                return
            try:
                with app.state.okx_client_factory() as client:
                    _sync(conn, client, connection)
            except OkxError as error:
                record_failure(
                    conn, error.code, wall_clock.now(UTC), revision=connection["revision"]
                )
            except Exception as error:
                # Falha fora do _sync (ex.: ao abrir o cliente) também conta como tentativa do dia.
                logger.error(
                    "Falha inesperada na OKX.", extra={"exception_type": type(error).__name__}
                )
                record_failure(
                    conn, "okx_internal", wall_clock.now(UTC), revision=connection["revision"]
                )

    return int(app.state.jobs.submit("okx_sync", "okx", work))


def enqueue_daily(app: FastAPI, *, now: datetime | None = None) -> None:
    now = now or wall_clock.now(UTC)
    with closing(get_conn(app.state.settings.app_db_path)) as conn:
        connection = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
        if not connection or not connection["enabled"]:
            return
        attempted = connection["last_attempt_at"]
        if (
            attempted
            and datetime.fromisoformat(attempted).astimezone(ZONE).date()
            >= now.astimezone(ZONE).date()
        ):
            return
    enqueue(app)


class DailyOkx:
    def __init__(self, app: FastAPI) -> None:
        self.app = app
        self.stop_event = threading.Event()
        self.thread = threading.Thread(target=self.run, name="tomorrowpath-okx-daily", daemon=True)

    def run(self) -> None:
        while not self.stop_event.is_set():
            # Uma falha (ex.: banco travado) não pode encerrar a thread até o app reiniciar.
            try:
                enqueue_daily(self.app)
            except Exception as exc:
                logger.error(
                    "Falha na verificação diária da OKX.",
                    extra={"exception_type": type(exc).__name__},
                )
            self.stop_event.wait(60)

    def start(self) -> None:
        self.thread.start()

    def stop(self) -> None:
        self.stop_event.set()
        self.thread.join()
