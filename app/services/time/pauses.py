"""Pausas de hábito (F-23; 03 §4.2, §6 `/pauses`).

Fim exclusivo; encerrar ou corrigir muda o intervalo e conserva a linha. A sobreposição no
mesmo alvo é recusada pelo gatilho da migração. A pausa de meta (F-32) chega com as metas.
"""

import sqlite3
from datetime import date
from typing import Any

from app.db import write_tx
from app.errors import api_error
from app.services.time.habits import now_utc, pause_view

CAMPOS = ("start_date", "end_date", "reason")


def _overlap() -> Exception:
    return api_error(409, "pause_overlap", "Já existe uma pausa neste período.")


def _check_order(start: str, end: str | None) -> None:
    if end is not None and end < start:
        raise api_error(422, "invalid_interval", "O fim da pausa vem depois do início.")


def create_pause(con: sqlite3.Connection, data: dict[str, Any]) -> dict[str, Any]:
    start: date = data["start_date"]
    end: date | None = data.get("end_date")
    _check_order(start.isoformat(), end.isoformat() if end else None)
    stamp = now_utc()
    try:
        with write_tx(con):
            if (
                con.execute("SELECT 1 FROM habit WHERE id = ?", (data["habit_id"],)).fetchone()
                is None
            ):
                raise api_error(404, "habit_not_found", "Hábito não encontrado.")
            cursor = con.execute(
                "INSERT INTO pause(habit_id, start_date, end_date, reason, created_at, updated_at)"
                " VALUES (?, ?, ?, ?, ?, ?)",
                (
                    data["habit_id"],
                    start.isoformat(),
                    end.isoformat() if end else None,
                    data.get("reason") or None,
                    stamp,
                    stamp,
                ),
            )
    except sqlite3.IntegrityError as error:
        if "pause_overlap" in str(error):
            raise _overlap() from None
        raise
    row = con.execute("SELECT * FROM pause WHERE id = ?", (cursor.lastrowid,)).fetchone()
    return pause_view(row)


def update_pause(
    con: sqlite3.Connection, pause_id: int, expected_revision: int, changes: dict[str, Any]
) -> dict[str, Any]:
    try:
        with write_tx(con):
            row = con.execute("SELECT * FROM pause WHERE id = ?", (pause_id,)).fetchone()
            if row is None:
                raise api_error(404, "pause_not_found", "Pausa não encontrada.")
            if row["revision"] != expected_revision:
                raise api_error(
                    409,
                    "revision_conflict",
                    "A pausa mudou em outra tela. Recarregue e tente de novo.",
                )
            values: dict[str, Any] = {}
            for field in CAMPOS:
                if field in changes:
                    value = changes[field]
                    values[field] = value.isoformat() if isinstance(value, date) else value or None
            if values.get("start_date", row["start_date"]) is None:
                raise api_error(422, "validation_error", "A pausa precisa de um início.")
            _check_order(
                values.get("start_date", row["start_date"]), values.get("end_date", row["end_date"])
            )
            if values:
                assignments = ", ".join(f"{name} = ?" for name in values)
                con.execute(
                    f"UPDATE pause SET {assignments}, updated_at = ?, revision = revision + 1"
                    " WHERE id = ?",
                    (*values.values(), now_utc(), pause_id),
                )
    except sqlite3.IntegrityError as error:
        if "pause_overlap" in str(error):
            raise _overlap() from None
        raise
    return pause_view(con.execute("SELECT * FROM pause WHERE id = ?", (pause_id,)).fetchone())
