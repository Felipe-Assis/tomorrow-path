import sqlite3
from collections.abc import Callable
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import httpx
from pydantic import BaseModel

from app.db import write_tx
from app.services.goals import room_progress
from core.integrations.rooms import RoomState, RoomSummary, fetch_summary
from core.integrations.rooms_probe import Room

FUSO = ZoneInfo("America/Sao_Paulo")


class CachedSummary(BaseModel):
    room: Room
    reader_id: int | None
    year: int
    state: RoomState
    # O título vai em negrito na tela e o texto vem depois (04 §3.6); o erro 5xx não tem título.
    title: str | None
    message: str | None
    last_consultation: str | None
    fetched_at: datetime | None
    last_attempt_at: datetime | None
    error_code: str | None
    stale: bool
    payload: RoomSummary | None


def relative_moment(when: datetime, now: datetime) -> str:
    """Data em São Paulo como pede a voz: hoje/ontem com hora, dd/mm no ano, dd/mm/aaaa fora."""
    local, today = when.astimezone(FUSO), now.astimezone(FUSO).date()
    days = (today - local.date()).days
    if days in (0, 1):
        return f"{'hoje' if days == 0 else 'ontem'} às {local:%H:%M}"
    return f"{local:%d/%m}" if local.year == today.year else f"{local:%d/%m/%Y}"


def consultation(when: datetime, now: datetime) -> str:
    """Rodapé do 04 §3.6: "última consulta às 11:58" hoje, "ontem às 22:10", "em 20/10"."""
    moment = relative_moment(when, now)
    if moment.startswith("hoje "):
        return f"última consulta {moment.removeprefix('hoje ')}"
    return f"última consulta {'' if moment.startswith('ontem') else 'em '}{moment}"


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
        elif error == "reader_not_found":
            state = "reader_not_found"
        else:
            state = "incompatible"
    moment = relative_moment(fetched_at, now) if fetched_at else None
    name = "Reading Room" if room == "reading" else "Gaming Room"
    activity = "lendo" if room == "reading" else "jogando"
    title = None
    message = None
    if state == "closed":
        title = "Sala fechada"
        message = f"O {name} não está rodando. " + (
            f"Estes dados são da última consulta, {moment}."
            if moment
            else f"Quando ele abrir, o que você está {activity} aparece aqui."
        )
    elif state == "incompatible":
        title = "Sala com versão incompatível"
        message = (
            f"O {name} respondeu num formato que o TomorrowPath não conhece. Atualize os dois apps."
        )
    elif state == "reader_not_found":
        title = "Leitor não encontrado"
        message = "O Reading Room não tem o leitor escolhido. Volte ao leitor principal."
    elif state == "error":
        message = f"O {name} respondeu com erro."
    if moment and state in ("incompatible", "reader_not_found", "error"):
        message = f"{message} Mostrando a última leitura, de {moment}."
    return CachedSummary(
        room=room,
        reader_id=reader_id,
        year=year,
        state=state,
        title=title,
        message=message,
        last_consultation=consultation(fetched_at, now) if fetched_at else None,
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
        # Mantém as reservas distintas mesmo se o relógio repetir ou recuar.
        if cached.last_attempt_at is not None and attempted_at <= cached.last_attempt_at:
            attempted_at = cached.last_attempt_at + timedelta(microseconds=1)
        reservation = attempted_at.isoformat()
        con.execute(
            "INSERT INTO room_summary_cache(room,reader_key,year,last_attempt_at) VALUES (?,?,?,?) "
            "ON CONFLICT(room,reader_key,year) DO UPDATE "
            "SET last_attempt_at=excluded.last_attempt_at",
            (*key, reservation),
        )
    result = await fetch_summary(client, room, year=year, reader_id=reader_id or 1, now=now)
    with write_tx(con):
        if result.payload is not None:
            updated = con.execute(
                "UPDATE room_summary_cache SET schema_version=?,generated_at=?,fetched_at=?,"
                "payload=?,last_error_code=NULL "
                "WHERE room=? AND reader_key=? AND year=? AND last_attempt_at=?",
                (
                    result.payload.schema_version,
                    result.payload.generated_at,
                    now().isoformat(),
                    result.payload.model_dump_json(exclude_unset=True),
                    *key,
                    reservation,
                ),
            )
            if updated.rowcount == 1:
                room_progress.observe_summary(con, *key, result.payload)
        else:
            con.execute(
                "UPDATE room_summary_cache SET last_error_code=? "
                "WHERE room=? AND reader_key=? AND year=? AND last_attempt_at=?",
                (result.error_code, *key, reservation),
            )
    return cached_summary(con, room, year, now=now(), reader_id=reader_id)
