"""Monta o SQLite sintético do Gadgetbridge a partir de tests/fixtures/gadgetbridge."""

import json
import sqlite3
from contextlib import closing
from datetime import datetime
from pathlib import Path

FIXTURE = Path(__file__).parent / "fixtures" / "gadgetbridge"


def load() -> dict:
    return json.loads((FIXTURE / "noites.json").read_text(encoding="utf-8"))


def _ms(iso: str) -> int:
    return int(datetime.fromisoformat(iso).timestamp() * 1000)


def build(
    path: Path,
    sessions: list[dict] | None = None,
    *,
    schema: str | None = None,
    metrics: list[dict] | None = None,
) -> Path:
    data = load()
    sessions = data["sessions"] if sessions is None else sessions
    metrics = data["metricas"] if metrics is None else metrics
    with closing(sqlite3.connect(path)) as con, con:
        con.executescript(schema or (FIXTURE / "schema.sql").read_text(encoding="utf-8"))
        if schema is not None:
            return path
        for dev in data["devices"]:
            con.execute(
                "INSERT INTO DEVICE VALUES (?,?,?,?,?,?,?,?,?)",
                (
                    dev["id"],
                    dev["name"],
                    "Xiaomi",
                    dev["identifier"],
                    0,
                    "XIAOMI",
                    None,
                    None,
                    None,
                ),
            )
        for s in sessions:
            con.execute(
                "INSERT INTO XIAOMI_SLEEP_TIME_SAMPLE VALUES (?,?,?,?,?,?,?,?,?,?)",
                (
                    _ms(s["bed"]),
                    s["device_id"],
                    1,
                    _ms(s["wake"]),
                    1,
                    s["total"],
                    s["deep"],
                    s["light"],
                    s["rem"],
                    s["awake"],
                ),
            )
        for m in metrics:
            con.execute(
                "INSERT INTO XIAOMI_DAILY_SUMMARY_SAMPLE VALUES (?,?,?,?,?,?)",
                (
                    _ms(f"{m['day']}T00:00:00-03:00"),
                    m["device_id"],
                    1,
                    -12,
                    m["steps"],
                    m["hr_resting"],
                ),
            )
    return path
