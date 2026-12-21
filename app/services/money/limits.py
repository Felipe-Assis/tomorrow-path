"""Limites não são previsão automática nem autorização de gasto."""

import sqlite3
from dataclasses import asdict

from app.errors import api_error
from app.models.money_limits import (
    FlowOut,
    LimitIn,
    LimitOut,
    LimitsOut,
)
from app.services.money import fetch_one, now_iso
from app.services.money.invoices import open_months, safe_cents
from core.money.consolidation import FlowEntry, month_totals
from core.money.flow import category_consumption
from core.money.types import ReviewState, TransactionKind


def month_limits(con: sqlite3.Connection, month: str) -> LimitsOut:
    entries = [
        (
            row["category_id"],
            FlowEntry(
                TransactionKind(row["kind"]), row["amount_cents"], ReviewState(row["review_state"])
            ),
        )
        for row in con.execute(
            "SELECT t.category_id,t.kind,t.amount_cents,t.review_state FROM [transaction] t"
            " JOIN account a ON a.id=t.account_id"
            " WHERE t.competence_month=? AND t.voided_at IS NULL AND a.currency='BRL'",
            (month,),
        )
    ]
    try:
        total = month_totals(entry for _, entry in entries)
        items = []
        for row in con.execute(
            "SELECT * FROM monthly_limit WHERE month = ? AND deleted_at IS NULL"
            " ORDER BY category_id",
            (month,),
        ):
            ids = {row["category_id"]} | {
                child[0]
                for child in con.execute(
                    "SELECT id FROM category WHERE parent_id = ?", (row["category_id"],)
                )
            }
            consumption = category_consumption(entries, ids)
            remaining = safe_cents(row["limit_cents"] - consumption.saidas_cents)
            items.append(
                LimitOut(
                    month=month,
                    category_id=row["category_id"],
                    limit_cents=row["limit_cents"],
                    revision=row["revision"],
                    spent_cents=consumption.saidas_cents,
                    pending_cents=consumption.saidas_pendentes_cents,
                    remaining_cents=remaining,
                    exceeded_cents=max(0, -remaining),
                )
            )
    except (ValueError, TypeError):
        raise api_error(422, "out_of_range", "Total fora da faixa suportada.") from None
    return LimitsOut(month=month, flow=FlowOut(**asdict(total)), items=items)


def set_limit(con: sqlite3.Connection, month: str, category_id: int, body: LimitIn) -> LimitOut:
    open_months(con, {month})
    category = fetch_one(con, "SELECT * FROM category WHERE id = ?", category_id)
    if category is None or category["archived_at"] is not None or category["type"] != "despesa":
        raise api_error(422, "limit_category", "Escolha uma categoria de despesa ativa.")
    current = fetch_one(
        con, "SELECT * FROM monthly_limit WHERE month = ? AND category_id = ?", month, category_id
    )
    expected = 0 if current is None or current["deleted_at"] is not None else current["revision"]
    if body.expected_revision != expected:
        raise api_error(409, "revision_conflict", "O limite mudou desde a última leitura.")
    if fetch_one(
        con,
        "SELECT 1 FROM monthly_limit WHERE month = ? AND deleted_at IS NULL"
        " AND (category_id = ? OR category_id IN"
        " (SELECT id FROM category WHERE parent_id = ?))",
        month,
        category["parent_id"],
        category_id,
    ):
        raise api_error(409, "limit_overlap", "Defina o limite na categoria mãe ou nas filhas.")
    con.execute(
        "INSERT INTO monthly_limit(month,category_id,limit_cents) VALUES(?,?,?)"
        " ON CONFLICT(month,category_id) DO UPDATE SET limit_cents=excluded.limit_cents,"
        " revision=monthly_limit.revision+1, deleted_at=NULL, updated_at=?",
        (month, category_id, body.limit_cents, now_iso()),
    )
    return next(item for item in month_limits(con, month).items if item.category_id == category_id)


def delete_limit(con: sqlite3.Connection, month: str, category_id: int, revision: int) -> None:
    open_months(con, {month})
    current = fetch_one(
        con,
        "SELECT revision FROM monthly_limit WHERE month=? AND category_id=? AND deleted_at IS NULL",
        month,
        category_id,
    )
    if current is None:
        raise api_error(404, "not_found", "Limite não encontrado.")
    if current["revision"] != revision:
        raise api_error(409, "revision_conflict", "O limite mudou desde a última leitura.")
    # A revisão sobrevive à exclusão para não validar uma aba anterior à recriação.
    timestamp = now_iso()
    con.execute(
        "UPDATE monthly_limit SET deleted_at=?, updated_at=?, revision=revision+1"
        " WHERE month=? AND category_id=?",
        (timestamp, timestamp, month, category_id),
    )
