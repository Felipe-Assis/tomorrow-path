"""Serviços de dinheiro. Erros viram `api_error` plano `{code, message}` sem ecoar dados."""

import sqlite3
from datetime import UTC

from app.errors import api_error
from core import clock as wall_clock


def now_iso() -> str:
    return wall_clock.now(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


def fetch_one(con: sqlite3.Connection, sql: str, *params: object) -> sqlite3.Row | None:
    row: sqlite3.Row | None = con.execute(sql, params).fetchone()
    return row


def require_revision(
    con: sqlite3.Connection, table: str, record_id: int, expected_revision: int
) -> sqlite3.Row:
    row = fetch_one(con, f"SELECT * FROM [{table}] WHERE id = ?", record_id)
    if row is None:
        raise api_error(404, "not_found", "Registro não encontrado.")
    if row["revision"] != expected_revision:
        raise api_error(409, "revision_conflict", "O registro mudou desde a última leitura.")
    return row
