"""Metas que contam pelo resumo anual das salas (03 §4.3; 04 §3.3, §3.4).

Cada resumo válido vira uma observação absoluta da meta ligada; o progresso é a última
observação, nunca a soma delas. Só o refresh e o vínculo gravam; nenhuma leitura grava.
"""

import sqlite3
from datetime import UTC, datetime
from typing import Any

from app.errors import api_error
from core import clock as wall_clock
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


def validate_plan(plan: dict[str, Any], room: str, measure: str, year: int) -> None:
    if MEASURE_UNIT.get((room, measure)) != plan["unit"]:
        raise api_error(422, "incompatible_source", "A fonte não mede a unidade da meta.")
    due = plan["due_date"]
    if int(plan["start_date"][:4]) != year or (due is not None and int(due[:4]) != year):
        raise api_error(
            422, "room_year", "O resumo da sala conta um ano. Use início e prazo no mesmo ano."
        )


def link_fields(con: sqlite3.Connection, plan: dict[str, Any], body: LinkCreate) -> dict[str, Any]:
    """Valida o vínculo e devolve o leitor e o ano gravados com ele."""
    assert body.room is not None and body.measure is not None
    if body.role != "progresso":
        raise api_error(422, "room_role", "O resumo da sala só serve para contar a meta.")
    year = body.room_year or int(plan["start_date"][:4])
    validate_plan(plan, body.room, body.measure, year)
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
    observed_at = datetime.fromisoformat(payload.generated_at).isoformat()
    key = (
        f"room:{link['room']}:{link['room_reader']}:{link['room_year']}:{link['measure']}:"
        f"{observed_at}:link:{link['id']}"
    )
    # A data persistida também reconhece chaves antigas, que usavam o texto cru do resumo.
    if con.execute(
        "SELECT 1 FROM goal_progress WHERE goal_id=? AND source='sala' "
        "AND observed_at=? AND source_key GLOB ?",
        (link["goal_id"], observed_at, f"room:*:link:{link['id']}"),
    ).fetchone():
        return
    unit = con.execute("SELECT unit FROM goal WHERE id=?", (link["goal_id"],)).fetchone()[0]
    con.execute(
        "INSERT INTO goal_progress(goal_id,observed_at,value,unit,source,quality,source_key) "
        "VALUES (?,?,?,?,'sala',?,?)",
        (
            link["goal_id"],
            observed_at,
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


def source_pattern(con: sqlite3.Connection, goal_id: int) -> str:
    """O vínculo distingue fontes antigas mesmo quando sala e leitor são os mesmos."""
    link = con.execute(
        "SELECT id FROM goal_link WHERE goal_id=? AND kind='resumo_sala'", (goal_id,)
    ).fetchone()
    return f"room:*:link:{link['id']}" if link else ""


def unlink(con: sqlite3.Connection, goal_id: int, link_id: int) -> None:
    """Sem a sala, volta ao registro manual guardando a última medida conhecida."""
    last = con.execute(
        "SELECT * FROM goal_progress WHERE goal_id=? AND source='sala' AND source_key GLOB ? "
        "AND id NOT IN (SELECT supersedes_id FROM goal_progress WHERE supersedes_id IS NOT NULL) "
        "ORDER BY observed_at DESC,id DESC LIMIT 1",
        (goal_id, f"room:*:link:{link_id}"),
    ).fetchone()
    unit = con.execute("SELECT unit FROM goal WHERE id=?", (goal_id,)).fetchone()[0]
    # A escolha manual vale a partir do desligamento; um cache antigo não revive outra fonte.
    con.execute(
        "INSERT INTO goal_progress(goal_id,observed_at,value,unit,source,quality,source_key) "
        "VALUES (?,?,?,?,'manual',?,?)",
        (
            goal_id,
            wall_clock.now(UTC).isoformat(),
            last["value"] if last else None,
            unit,
            last["quality"] if last else "unknown",
            f"unlinked:room-link:{link_id}",
        ),
    )
    con.execute(
        "UPDATE goal SET progress_source='manual',revision=revision+1 WHERE id=?", (goal_id,)
    )
