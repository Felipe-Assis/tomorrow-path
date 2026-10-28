"""Vigia da pasta do Gadgetbridge: lê ao abrir o app e a cada hora (R11 §6.4)."""

import logging
import threading
from contextlib import closing
from pathlib import Path

from app.db import get_conn
from app.services.time import sleep_import

logger = logging.getLogger(__name__)
INTERVAL_S = 3600


def check_once(path: Path) -> None:
    # Falha da fonte nunca derruba o app; o estado fica em Ajustes.
    try:
        with closing(get_conn(path)) as con:
            sleep_import.import_now(con)
    except Exception as exc:
        logger.error("Falha ao ler a pulseira.", extra={"exception_type": type(exc).__name__})


class BandWatch:
    def __init__(self, path: Path, interval: float = INTERVAL_S) -> None:
        self.path = path
        self.interval = interval
        self.stopped = threading.Event()
        self.thread = threading.Thread(target=self._run, name="tomorrowpath-band", daemon=True)

    def start(self) -> None:
        self.thread.start()

    def stop(self) -> None:
        self.stopped.set()
        self.thread.join()

    def _run(self) -> None:
        check_once(self.path)
        while not self.stopped.wait(self.interval):
            check_once(self.path)
