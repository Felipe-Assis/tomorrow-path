import sqlite3
from collections.abc import Callable
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import httpx
from pydantic import BaseModel

from app.db import write_tx
from core.integrations.rooms import RoomState, RoomSummary, fetch_summary
from core.integrations.rooms_probe import Room


class CachedSummary(BaseModel):
    room: Room
    reader_id: int | None
    year: int
    state: RoomState
    message: str | None
    last_consultation: str | None
    fetched_at: datetime | None
    last_attempt_at: datetime | None
    error_code: str | None
    stale: bool
    payload: RoomSummary | None


def selected_reader(con: sqlite3.Connection) -> int:
    return int(con.execute("SELECT reading_reader_id FROM settings WHERE id=1").fetchone()[0])


def select_reader(con: sqlite3.Connection, reader_id: int) -> None:
    with write_tx(con):
        con.execute(
            "UPDATE settings SET reading_reader_id=?, revision=revision+1 WHERE id=1",
            (reader_id,),
        )


def cached_summary(
    con: sqlite3.Connection, room: Room, year: int, *, now: datetime, reader_id: int | None = None
) -> CachedSummary:
    reader_id = (reader_id or selected_reader(con)) if room == "reading" else None
    row = con.execute(
        "SELECT * FROM room_summary_cache WHERE room=? AND reader_key=? AND year=?",
        (room, str(reader_id) if reader_id is not None else "", year),
    ).fetchone()
    fetched_at = datetime.fromisoformat(row["fetched_at"]) if row and row["fetched_at"] else None
    error = row["last_error_code"] if row else None
    state: RoomState = "open" if fetched_at else "unknown"
    if error:
        if error == "room_unavailable":
            state = "closed"
        elif error == "room_error":
            state = "error"
        else:
            state = "incompatible"
    date = (
        fetched_at.astimezone(ZoneInfo("America/Sao_Paulo")).strftime("%d/%m/%Y às %H:%M")
        if fetched_at
        else None
    )
    name = "Reading Room" if room == "reading" else "Gaming Room"
    activity = "lendo" if room == "reading" else "jogando"
    message = None
    if state == "closed":
        message = f"Sala fechada · O {name} não está rodando. "
        message += (
            f"Estes dados são da última consulta, {date}."
            if date
            else f"Quando ele abrir, o que você está {activity} aparece aqui."
        )
    elif state == "incompatible":
        message = (
            f"Sala com versão incompatível · O {name} respondeu num formato que o TomorrowPath "
            "não conhece. Atualize os dois apps."
        )
        if date:
            message += f" Mostrando a última leitura, de {date}."
    elif state == "error":
        message = f"O {name} respondeu com erro."
        if date:
            message += f" Mostrando a última leitura, de {date}."
    return CachedSummary(
        room=room,
        reader_id=reader_id,
        year=year,
        state=state,
        message=message,
        last_consultation=f"última consulta em {date}" if date else None,
        fetched_at=fetched_at,
        last_attempt_at=datetime.fromisoformat(row["last_attempt_at"]) if row else None,
        error_code=error,
        stale=fetched_at is None or now - fetched_at > timedelta(minutes=5),
        payload=RoomSummary.model_validate_json(row["payload"]) if row and row["payload"] else None,
    )


async def refresh_summary(
    con: sqlite3.Connection,
    client: httpx.AsyncClient,
    room: Room,
    year: int,
    *,
    force: bool,
    now: Callable[[], datetime],
) -> CachedSummary:
    attempted_at = now()
    # Reserva a tentativa antes do I/O: duas requisições simultâneas respeitam os 60 s.
    with write_tx(con):
        reader_id = selected_reader(con) if room == "reading" else None
        cached = cached_summary(con, room, year, now=attempted_at, reader_id=reader_id)
        latest = con.execute(
            "SELECT MAX(last_attempt_at) FROM room_summary_cache WHERE room=?", (room,)
        ).fetchone()[0]
        if not force and (
            not cached.stale
            or (latest and attempted_at - datetime.fromisoformat(latest) < timedelta(seconds=60))
        ):
            return cached
        key = (room, str(reader_id) if reader_id is not None else "", year)
        con.execute(
            "INSERT INTO room_summary_cache(room,reader_key,year,last_attempt_at) VALUES (?,?,?,?) "
            "ON CONFLICT(room,reader_key,year) DO UPDATE "
            "SET last_attempt_at=excluded.last_attempt_at",
            (*key, attempted_at.isoformat()),
        )
    result = await fetch_summary(client, room, year=year, reader_id=reader_id or 1, now=now)
    with write_tx(con):
        if result.payload is not None:
            con.execute(
                "UPDATE room_summary_cache SET schema_version=?,generated_at=?,fetched_at=?,"
                "payload=?,last_error_code=NULL WHERE room=? AND reader_key=? AND year=?",
                (
                    result.payload.schema_version,
                    result.payload.generated_at,
                    now().isoformat(),
                    result.payload.model_dump_json(exclude_unset=True),
                    *key,
                ),
            )
        else:
            con.execute(
                "UPDATE room_summary_cache SET last_error_code=? "
                "WHERE room=? AND reader_key=? AND year=?",
                (result.error_code, *key),
            )
    return cached_summary(con, room, year, now=now(), reader_id=reader_id)
