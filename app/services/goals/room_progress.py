"""Metas que contam pelo resumo anual das salas (03 §4.3; 04 §3.3, §3.4).

Cada resumo válido vira uma observação absoluta da meta ligada; o progresso é a última
observação, nunca a soma delas. Só o refresh e o vínculo gravam; nenhuma leitura grava.
"""

import sqlite3
from datetime import datetime
from typing import Any

from app.errors import api_error
from core.goals.model import LinkCreate
from core.integrations.rooms import RoomSummary

# Medida do contrato v1 → unidade da meta. `reading_minutes` fica de fora: a sala não cronometra
# leitura (decisão 43), e horas de leitura e de jogo nunca se misturam (04 §3.5).
MEASURE_UNIT = {
    ("reading", "books_finished"): "livro",
    ("reading", "pages_read"): "pagina",
    ("gaming", "games_finished"): "jogo",
    ("gaming", "play_minutes"): "minuto",
}


def link_fields(con: sqlite3.Connection, plan: dict[str, Any], body: LinkCreate) -> dict[str, Any]:
    """Valida o vínculo e devolve o leitor e o ano gravados com ele."""
    assert body.room is not None and body.measure is not None
    if body.role != "progresso":
        raise api_error(422, "room_role", "O resumo da sala só serve para contar a meta.")
    if MEASURE_UNIT.get((body.room, body.measure)) != plan["unit"]:
        raise api_error(422, "incompatible_source", "A fonte não mede a unidade da meta.")
    year = body.room_year or int(plan["start_date"][:4])
    due = plan["due_date"]
    if int(plan["start_date"][:4]) != year or (due is not None and int(due[:4]) != year):
        raise api_error(
            422, "room_year", "O resumo da sala conta um ano. Use início e prazo no mesmo ano."
        )
    reader = ""
    if body.room == "reading":
        reader = str(con.execute("SELECT reading_reader_id FROM settings WHERE id=1").fetchone()[0])
    return {"room_reader": reader, "room_year": year}


def _cached(con: sqlite3.Connection, link: sqlite3.Row) -> RoomSummary | None:
    row = con.execute(
        "SELECT payload FROM room_summary_cache WHERE room=? AND reader_key=? AND year=?",
        (link["room"], link["room_reader"], link["room_year"]),
    ).fetchone()
    return RoomSummary.model_validate_json(row[0]) if row and row[0] else None


def _observe(con: sqlite3.Connection, link: sqlite3.Row, payload: RoomSummary) -> None:
    measure = next((item for item in payload.year.measures if item.key == link["measure"]), None)
    if measure is None:
        # Medida fora do resumo: a meta fica sem atualização, sem virar zero (03 §4.3).
        return
    key = (
        f"room:{link['room']}:{link['room_reader']}:{link['room_year']}:{link['measure']}:"
        f"{payload.generated_at}:link:{link['id']}"
    )
    if con.execute(
        "SELECT 1 FROM goal_progress WHERE goal_id=? AND source_key=?", (link["goal_id"], key)
    ).fetchone():
        return
    unit = con.execute("SELECT unit FROM goal WHERE id=?", (link["goal_id"],)).fetchone()[0]
    con.execute(
        "INSERT INTO goal_progress(goal_id,observed_at,value,unit,source,quality,source_key) "
        "VALUES (?,?,?,?,'sala',?,?)",
        (
            link["goal_id"],
            datetime.fromisoformat(payload.generated_at).isoformat(),
            None if measure.value is None else str(int(measure.value)),
            unit,
            measure.quality,
            key,
        ),
    )


def observe_summary(
    con: sqlite3.Connection, room: str, reader_key: str, year: int, payload: RoomSummary
) -> None:
    """Grava o resumo novo nas metas ligadas a esta sala, leitor e ano (dentro da transação)."""
    for link in con.execute(
        "SELECT * FROM goal_link WHERE kind='resumo_sala' AND room=? AND room_reader=? "
        "AND room_year=?",
        (room, reader_key, year),
    ).fetchall():
        _observe(con, link, payload)


def select_source(con: sqlite3.Connection, goal_id: int, link_id: int) -> None:
    link = con.execute("SELECT * FROM goal_link WHERE id=?", (link_id,)).fetchone()
    con.execute("UPDATE goal SET progress_source='sala',revision=revision+1 WHERE id=?", (goal_id,))
    payload = _cached(con, link)
    if payload is not None:
        _observe(con, link, payload)


def unlink(con: sqlite3.Connection, goal_id: int) -> None:
    """Sem a sala, volta ao registro manual guardando a última medida conhecida."""
    last = con.execute(
        "SELECT * FROM goal_progress WHERE goal_id=? AND source='sala' "
        "AND id NOT IN (SELECT supersedes_id FROM goal_progress WHERE supersedes_id IS NOT NULL) "
        "ORDER BY observed_at DESC,id DESC LIMIT 1",
        (goal_id,),
    ).fetchone()
    if last:
        con.execute(
            "INSERT OR IGNORE INTO goal_progress(goal_id,observed_at,value,unit,source,quality,"
            "source_key) VALUES (?,?,?,?,'manual',?,?)",
            (
                goal_id,
                last["observed_at"],
                last["value"],
                last["unit"],
                last["quality"],
                f"unlinked:{last['id']}",
            ),
        )
    con.execute(
        "UPDATE goal SET progress_source='manual',revision=revision+1 WHERE id=?", (goal_id,)
    )
