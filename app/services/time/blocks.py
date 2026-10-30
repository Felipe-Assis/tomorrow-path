"""Blocos de metas; o destino vem apenas da agenda criada pelo app."""

import json
import sqlite3
from datetime import timedelta
from uuid import UUID

from pydantic import AwareDatetime, BaseModel, ConfigDict, Field, model_validator

from app.db import write_tx
from app.errors import api_error
from core.integrations.google_calendar import BLOCKS_SCOPE, LIST_SCOPE, GoogleCalendar, GoogleError
from core.time.capacity import FUSO


class BlockInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    goal_id: int = Field(gt=0)
    start: AwareDatetime
    end: AwareDatetime

    @model_validator(mode="after")
    def interval(self):
        if not timedelta(0) < self.end - self.start <= timedelta(days=1):
            raise ValueError("Escolha um horário final depois do início, em até um dia.")
        return self


class TimeBlock(BlockInput):
    id: UUID
    title: str


class BlocksStatus(BaseModel):
    enabled: bool
    needs_read_consent: bool
    revocation_pending: bool


def status(conn: sqlite3.Connection) -> BlocksStatus:
    row = conn.execute(
        "SELECT b.*,c.scopes,c.status FROM block_calendar b"
        " JOIN calendar_connection c ON c.id=b.connection_id WHERE b.id=1"
    ).fetchone()
    return BlocksStatus(
        enabled=bool(row and row["enabled"] and BLOCKS_SCOPE in json.loads(row["scopes"])),
        needs_read_consent=bool(row and not row["enabled"] and row["status"] == "precisa_entrar"),
        revocation_pending=bool(
            (row and row["revocation_pending"])
            or conn.execute("SELECT 1 FROM google_disconnect").fetchone()
        ),
    )


def read(conn: sqlite3.Connection) -> list[TimeBlock]:
    return [
        TimeBlock.model_validate(dict(row))
        for row in conn.execute(
            "SELECT id,goal_id,title,start,end FROM time_block ORDER BY start,id"
        )
    ]


def _calendar(conn: sqlite3.Connection, client: GoogleCalendar) -> None:
    if not status(conn).enabled:
        raise api_error(409, "blocks_disabled", "Ligue os blocos de tempo em Ajustes › Google.")
    row = conn.execute(
        "SELECT b.calendar_id,b.ownership_marker,b.creation_pending,c.status,c.scopes"
        " FROM block_calendar b"
        " JOIN calendar_connection c ON c.id=b.connection_id WHERE b.id=1"
    ).fetchone()
    if row["status"] == "precisa_entrar":
        raise api_error(409, "blocks_login", "Entre de novo no Google em Ajustes.")
    identifier = row["calendar_id"]
    if identifier is None:
        if LIST_SCOPE not in json.loads(row["scopes"]):
            raise GoogleError("forbidden")
        identifier = client.find_blocks_calendar(row["ownership_marker"])
        if identifier is None:
            if row["creation_pending"]:
                # Uma resposta perdida pode ainda não aparecer na lista; não arriscar outro POST.
                raise GoogleError("unavailable")
            with write_tx(conn):
                conn.execute("UPDATE block_calendar SET creation_pending=1 WHERE id=1")
            identifier = client.create_blocks_calendar(row["ownership_marker"])
        with write_tx(conn):
            conn.execute(
                "UPDATE block_calendar SET calendar_id=?,creation_pending=0 WHERE id=1",
                (identifier,),
            )
    client.blocks_calendar_id = identifier
    client.blocks_calendar_marker = row["ownership_marker"]


def save(
    conn: sqlite3.Connection, client: GoogleCalendar, block_id: UUID, body: BlockInput
) -> TimeBlock:
    goal = conn.execute("SELECT title FROM goal WHERE id=?", (body.goal_id,)).fetchone()
    if not goal:
        raise api_error(404, "goal_not_found", "Esta meta não foi encontrada.")
    _calendar(conn, client)
    exists = conn.execute("SELECT 1 FROM time_block WHERE id=?", (str(block_id),)).fetchone()
    start, end = body.start.astimezone(FUSO), body.end.astimezone(FUSO)
    client.save_block(
        block_id.hex,
        {
            "summary": goal["title"],
            "start": {"dateTime": start.isoformat(), "timeZone": "America/Sao_Paulo"},
            "end": {"dateTime": end.isoformat(), "timeZone": "America/Sao_Paulo"},
        },
        create=not exists,
    )
    with write_tx(conn):
        conn.execute(
            "INSERT INTO time_block(id,goal_id,title,start,end) VALUES(?,?,?,?,?)"
            " ON CONFLICT(id) DO UPDATE SET goal_id=excluded.goal_id,title=excluded.title,"
            " start=excluded.start,end=excluded.end",
            (str(block_id), body.goal_id, goal["title"], start.isoformat(), end.isoformat()),
        )
    return TimeBlock(id=block_id, title=goal["title"], goal_id=body.goal_id, start=start, end=end)


def remove(conn: sqlite3.Connection, client: GoogleCalendar, block_id: UUID) -> None:
    if not conn.execute("SELECT 1 FROM time_block WHERE id=?", (str(block_id),)).fetchone():
        raise api_error(404, "block_not_found", "Este bloco de tempo não foi encontrado.")
    _calendar(conn, client)
    client.delete_block(block_id.hex)
    with write_tx(conn):
        conn.execute("DELETE FROM time_block WHERE id=?", (str(block_id),))


def disable(conn: sqlite3.Connection) -> None:
    with write_tx(conn):
        row = conn.execute("SELECT scopes FROM calendar_connection WHERE id=1").fetchone()
        if row is None:
            raise api_error(409, "google_disconnected", "Conecte o Google em Ajustes.")
        conn.execute("UPDATE block_calendar SET enabled=0,revocation_pending=1 WHERE id=1")
        conn.execute(
            "UPDATE calendar_connection SET scopes=?,status='precisa_entrar' WHERE id=1",
            (json.dumps([scope for scope in json.loads(row[0]) if scope != BLOCKS_SCOPE]),),
        )
