"""X-9: resumo anual do Last.fm. Sem rede ou com a chave recusada, o último valor fica datado."""

import json
import sqlite3
from datetime import UTC, datetime
from typing import Literal

from pydantic import BaseModel

from app.db import write_tx
from app.services.rituals.year import YearBlock, register_year_block
from core.integrations.lastfm import LastFm, LastFmError
from core.time.capacity import FUSO


class LastFmStatus(BaseModel):
    enabled: bool
    username: str | None = None
    status: Literal["ok", "atrasada", "precisa_entrar"] | None = None
    error_code: Literal["unavailable", "unauthorized", "invalid_response"] | None = None
    last_success_at: str | None = None


def status(conn: sqlite3.Connection) -> LastFmStatus:
    row = conn.execute(
        "SELECT c.username,s.status,s.last_error_code,s.last_success_at FROM lastfm_config c,"
        " integration_state s WHERE c.id=1 AND s.name='lastfm'"
    ).fetchone()
    if row is None:
        return LastFmStatus(enabled=False)
    return LastFmStatus(
        enabled=True,
        username=row["username"],
        status=row["status"],
        error_code=row["last_error_code"],
        last_success_at=row["last_success_at"],
    )


def _current(conn: sqlite3.Connection, connection: str) -> bool:
    return (
        conn.execute("SELECT 1 FROM lastfm_config WHERE connection=?", (connection,)).fetchone()
        is not None
    )


def record_failure(conn: sqlite3.Connection, connection: str, code: str) -> None:
    with write_tx(conn):
        if _current(conn, connection):
            conn.execute(
                "UPDATE integration_state SET status=?,last_error_code=? WHERE name='lastfm'",
                ("precisa_entrar" if code == "unauthorized" else "atrasada", code),
            )


def _years(conn: sqlite3.Connection, now: datetime) -> list[tuple[int, datetime]]:
    """Ano corrente até agora e, uma vez, o anterior até o último instante dele."""
    year = now.astimezone(FUSO).year
    result = [(year, now)]
    previous = conn.execute(
        "SELECT fetched_at FROM lastfm_year WHERE year=?", (year - 1,)
    ).fetchone()
    closed = datetime(year, 1, 1, tzinfo=FUSO)
    if previous and datetime.fromisoformat(previous["fetched_at"]) < closed:
        result.insert(0, (year - 1, closed))
    return result


def sync(
    conn: sqlite3.Connection, lastfm: LastFm, username: str, connection: str, *, now: datetime
) -> None:
    """Grava só enquanto `connection` é a conexão atual; a consulta HTTP roda sem transação."""
    stamp = now.astimezone(UTC).isoformat()
    try:
        for year, end in _years(conn, now):
            summary = lastfm.year_summary(username, datetime(year, 1, 1, tzinfo=FUSO), end)
            artists = [{"name": a.name, "plays": a.plays} for a in summary.artists]
            tracks = [
                {"name": t.name, "artist": t.artist, "plays": t.plays} for t in summary.tracks
            ]
            with write_tx(conn):
                if not _current(conn, connection):
                    return
                conn.execute(
                    "INSERT INTO lastfm_year(year,scrobbles,artists_json,tracks_json,fetched_at)"
                    " VALUES(?,?,?,?,?) ON CONFLICT(year) DO UPDATE SET"
                    " scrobbles=excluded.scrobbles,artists_json=excluded.artists_json,"
                    "tracks_json=excluded.tracks_json,fetched_at=excluded.fetched_at",
                    (year, summary.scrobbles, json.dumps(artists), json.dumps(tracks), stamp),
                )
    except LastFmError as error:
        record_failure(conn, connection, error.code)
        return
    with write_tx(conn):
        if _current(conn, connection):
            conn.execute(
                "UPDATE integration_state SET status='ok',last_error_code=NULL,last_success_at=?"
                " WHERE name='lastfm'",
                (stamp,),
            )


def _year_block(conn: sqlite3.Connection, year: int) -> YearBlock | None:
    config = conn.execute("SELECT status FROM integration_state WHERE name='lastfm'").fetchone()
    row = conn.execute("SELECT * FROM lastfm_year WHERE year=?", (year,)).fetchone()
    if config is None or config["status"] == "desligada" or row is None:
        return None
    return YearBlock(
        key="lastfm",
        data={
            "scrobbles": row["scrobbles"],
            "artists": json.loads(row["artists_json"]),
            "tracks": json.loads(row["tracks_json"]),
            "fetched_at": row["fetched_at"],
            "stale": config["status"] != "ok",
        },
    )


register_year_block("lastfm", _year_block)
