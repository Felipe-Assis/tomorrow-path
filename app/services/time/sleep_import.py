"""Importação das noites do Gadgetbridge (R11 §3.3, §6.4).

O arquivo da pasta nunca é aberto direto: a leitura trabalha numa cópia temporária. Falha na
leitura não mexe nas noites já gravadas; o registro manual segue valendo.
"""

import json
import shutil
import sqlite3
import tempfile
from datetime import UTC, date, datetime
from pathlib import Path

from pydantic import BaseModel

from app.db import write_tx
from app.errors import api_error
from app.services.time import sleep
from core.integrations.gadgetbridge import GadgetbridgeUnreadable, SleepSession, read_sessions
from core.time.capacity import FUSO

# Nome do banco exportado pelo Gadgetbridge, sem extensão (R11 §6.2.2).
DB_NAME = "Gadgetbridge"


class BatchOut(BaseModel):
    id: int
    night_count: int
    created_at: str


class BandOut(BaseModel):
    folder: str | None
    device_id: int | None
    devices_seen: list[int]
    status: str
    last_success_at: str | None
    last_error_code: str | None
    unreadable_file_date: str | None
    last_batch: BatchOut | None


def valid_folder(text: str) -> str:
    """Pasta local e absoluta; caminho de rede (UNC) vazaria credencial no Windows."""
    value = text.strip()
    path = Path(value)
    if (
        not value
        or "\0" in value
        or value.startswith(("\\\\", "//"))
        or not path.is_absolute()
        or ".." in path.parts
    ):
        raise api_error(422, "band_folder", "Escolha uma pasta deste PC, com o caminho completo.")
    return value


def status(con: sqlite3.Connection) -> BandOut:
    state = con.execute("SELECT * FROM band_import_state WHERE id=1").fetchone()
    integration = con.execute("SELECT * FROM integration_state WHERE name='band'").fetchone()
    batch = con.execute(
        "SELECT id, night_count, created_at FROM sleep_import_batch WHERE state='committed'"
        " ORDER BY id DESC LIMIT 1"
    ).fetchone()
    return BandOut(
        folder=state["folder"],
        device_id=state["device_id"],
        devices_seen=json.loads(state["devices_seen"]),
        status=integration["status"],
        last_success_at=integration["last_success_at"],
        last_error_code=integration["last_error_code"],
        unreadable_file_date=state["unreadable_file_date"],
        last_batch=BatchOut(**dict(batch)) if batch else None,
    )


def configure(con: sqlite3.Connection, folder: str | None, device_id: int | None) -> BandOut:
    folder = None if folder is None else valid_folder(folder)
    with write_tx(con):
        # Pasta ou aparelho novo: a próxima leitura olha o arquivo de novo.
        con.execute(
            "UPDATE band_import_state SET folder=?, device_id=?, file_size=NULL,"
            " file_mtime_ns=NULL, unreadable_file_date=NULL WHERE id=1",
            (folder, device_id),
        )
        if folder is None:
            con.execute(
                "UPDATE integration_state SET status='desligada', last_error_code=NULL"
                " WHERE name='band'"
            )
        else:
            con.execute(
                "UPDATE integration_state SET status='atrasada'"
                " WHERE name='band' AND status='desligada'"
            )
    return status(con)


def _mark(con: sqlite3.Connection, state: str, code: str | None, now: datetime) -> None:
    ok = state == "ok"
    con.execute(
        "UPDATE integration_state SET status=?, last_error_code=?,"
        " last_success_at=CASE WHEN ? THEN ? ELSE last_success_at END WHERE name='band'",
        (state, code, ok, now.isoformat(timespec="seconds")),
    )


def _longest_per_day(sessions: list[SleepSession], now: datetime) -> list[SleepSession]:
    by_day: dict[date, SleepSession] = {}
    for item in sessions:
        if item.wake_at > now:
            continue
        key = item.wake_at.astimezone(FUSO).date()
        current = by_day.get(key)
        if current is None or item.wake_at - item.bed_at > current.wake_at - current.bed_at:
            by_day[key] = item
    return [by_day[key] for key in sorted(by_day)]


def import_now(con: sqlite3.Connection, *, now: datetime | None = None) -> BandOut:
    now = now or datetime.now(UTC)
    state = con.execute("SELECT * FROM band_import_state WHERE id=1").fetchone()
    if not state["folder"]:
        return status(con)
    source = Path(state["folder"]) / DB_NAME
    stamp = now.isoformat(timespec="seconds")

    def unavailable() -> BandOut:
        with write_tx(con):
            _mark(con, "atrasada", "unavailable", now)
            con.execute("UPDATE band_import_state SET last_checked_at=? WHERE id=1", (stamp,))
        return status(con)

    try:
        info = source.stat()
    except OSError:
        return unavailable()
    if (info.st_size, info.st_mtime_ns) == (state["file_size"], state["file_mtime_ns"]):
        with write_tx(con):
            con.execute("UPDATE band_import_state SET last_checked_at=? WHERE id=1", (stamp,))
        return status(con)
    file_date = datetime.fromtimestamp(info.st_mtime, FUSO).date().isoformat()
    cursor = con.execute("SELECT max(cursor_wake_at) FROM sleep_import_batch").fetchone()[0]
    since = datetime.fromisoformat(cursor) if cursor else None
    try:
        with tempfile.TemporaryDirectory(prefix="tomorrowpath-gb-") as tmp:
            copy = Path(tmp) / DB_NAME
            shutil.copyfile(source, copy)
            sessions = read_sessions(copy, since)
    except GadgetbridgeUnreadable:
        with write_tx(con):
            _mark(con, "erro", "invalid_response", now)
            con.execute(
                "UPDATE band_import_state SET file_size=?, file_mtime_ns=?,"
                " unreadable_file_date=?, last_checked_at=? WHERE id=1",
                (info.st_size, info.st_mtime_ns, file_date, stamp),
            )
        return status(con)
    except OSError:
        return unavailable()
    devices = sorted({item.device_id for item in sessions})
    device = state["device_id"]
    if device is None and len(devices) == 1:
        device = devices[0]
    with write_tx(con):
        pending_choice = device is None and bool(devices)
        con.execute(
            "UPDATE band_import_state SET file_size=?, file_mtime_ns=?, unreadable_file_date=NULL,"
            " devices_seen=?, last_checked_at=? WHERE id=1",
            (
                # Sem escolha de aparelho, a próxima leitura olha o mesmo arquivo de novo.
                None if pending_choice else info.st_size,
                None if pending_choice else info.st_mtime_ns,
                json.dumps(devices),
                stamp,
            ),
        )
        if pending_choice:
            _mark(con, "atrasada", "unavailable", now)
            return status(con)
        nights = _longest_per_day([s for s in sessions if s.device_id == device], now)
        if nights:
            batch = con.execute(
                "INSERT INTO sleep_import_batch(cursor_wake_at, night_count, created_at)"
                " VALUES (?,?,?)",
                (max(n.wake_at for n in nights).isoformat(), len(nights), stamp),
            ).lastrowid
            for night in nights:
                day = night.wake_at.astimezone(FUSO).date()
                con.execute(
                    "INSERT INTO sleep_night(wake_date,bed_at,wake_at,asleep_min,source,"
                    "recorded_at,import_batch_id) VALUES (?,?,?,?,'gadgetbridge',?,?)"
                    " ON CONFLICT(wake_date,source) DO UPDATE SET bed_at=excluded.bed_at,"
                    "wake_at=excluded.wake_at,asleep_min=excluded.asleep_min,"
                    "recorded_at=excluded.recorded_at,import_batch_id=excluded.import_batch_id",
                    (
                        day.isoformat(),
                        night.bed_at.astimezone(FUSO).isoformat(),
                        night.wake_at.astimezone(FUSO).isoformat(),
                        night.asleep_min,
                        stamp,
                        batch,
                    ),
                )
                sleep._sync_habits(con, day)
        _mark(con, "ok", None, now)
    return status(con)


def undo_batch(con: sqlite3.Connection, batch_id: int, *, now: datetime | None = None) -> BandOut:
    stamp = (now or datetime.now(UTC)).isoformat(timespec="seconds")
    with write_tx(con):
        batch = con.execute(
            "SELECT state FROM sleep_import_batch WHERE id=?", (batch_id,)
        ).fetchone()
        if batch is None:
            raise api_error(404, "band_batch_not_found", "Leitura não encontrada.")
        if batch["state"] != "committed":
            raise api_error(409, "band_batch_undone", "Essa leitura já foi desfeita.")
        days = [
            date.fromisoformat(row[0])
            for row in con.execute(
                "SELECT wake_date FROM sleep_night WHERE import_batch_id=?", (batch_id,)
            )
        ]
        con.execute("DELETE FROM sleep_night WHERE import_batch_id=?", (batch_id,))
        con.execute(
            "UPDATE sleep_import_batch SET state='undone', undone_at=? WHERE id=?",
            (stamp, batch_id),
        )
        for day in days:
            sleep._sync_habits(con, day)
    return status(con)
