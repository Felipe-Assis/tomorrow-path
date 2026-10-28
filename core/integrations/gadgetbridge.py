"""Sono da Xiaomi Smart Band pelo banco exportado do Gadgetbridge (R11 §6.4).

O esquema vem da versão 0.95.1 do Gadgetbridge (tests/fixtures/gadgetbridge/README.md). A leitura
é só de `XIAOMI_SLEEP_TIME_SAMPLE`; fases, passos e frequência cardíaca ficam fora.
"""

import sqlite3
from contextlib import closing
from dataclasses import dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

# Sessões mais curtas que isso são cochilos (R11 §6.4).
MIN_SESSION = timedelta(hours=3)
TABLE = "XIAOMI_SLEEP_TIME_SAMPLE"
COLUMNS = {
    "TIMESTAMP",
    "DEVICE_ID",
    "WAKEUP_TIME",
    "DEEP_SLEEP_DURATION",
    "LIGHT_SLEEP_DURATION",
    "REM_SLEEP_DURATION",
}


class GadgetbridgeUnreadable(Exception):
    """O arquivo não é um banco do Gadgetbridge no formato esperado."""


@dataclass(frozen=True)
class SleepSession:
    device_id: int
    bed_at: datetime
    wake_at: datetime
    # Estimativa: soma das fases que a pulseira informou; None se a soma não cabe na sessão.
    asleep_min: int | None


def _at(ms: int) -> datetime:
    return datetime.fromtimestamp(ms / 1000, UTC)


def read_sessions(path: Path, since: datetime | None) -> list[SleepSession]:
    """Sessões de sono que terminaram depois de `since`, da mais antiga para a mais nova."""
    try:
        with closing(sqlite3.connect(f"{path.resolve().as_uri()}?mode=ro", uri=True)) as con:
            columns = {row[1] for row in con.execute(f'PRAGMA table_info("{TABLE}")')}
            if not COLUMNS <= columns:
                raise GadgetbridgeUnreadable
            rows = con.execute(
                f"SELECT TIMESTAMP, DEVICE_ID, WAKEUP_TIME, DEEP_SLEEP_DURATION,"
                f' LIGHT_SLEEP_DURATION, REM_SLEEP_DURATION FROM "{TABLE}" ORDER BY WAKEUP_TIME'
            ).fetchall()
    except sqlite3.Error as exc:
        raise GadgetbridgeUnreadable from exc
    sessions = []
    for bed_ms, device_id, wake_ms, deep, light, rem in rows:
        try:
            bed, wake = _at(bed_ms), _at(wake_ms)
        except (TypeError, ValueError, OverflowError, OSError) as exc:
            raise GadgetbridgeUnreadable from exc
        if wake - bed < MIN_SESSION or (since is not None and wake <= since):
            continue
        asleep = (deep or 0) + (light or 0) + (rem or 0)
        span = int((wake - bed).total_seconds() // 60)
        sessions.append(SleepSession(device_id, bed, wake, asleep if 0 < asleep <= span else None))
    return sessions
