"""Fichas permitidas (07 §5.1), com os cálculos usados pelas telas.

A conexão é fornecida pelo chamador. Projeções explícitas impedem que novos campos das telas,
como respostas privadas da revisão e sono, entrem no contrato MCP sem uma decisão.
"""

import sqlite3
from dataclasses import asdict
from datetime import date
from typing import Any

from app.services.money.installments import list_installments
from app.services.money.invoices import get_invoice, month_date
from app.services.money.limits import month_limits
from app.services.rituals.week import _goals, build_sheet
from core.money.consolidation import FlowEntry
from core.money.flow import category_consumption
from core.money.types import ReviewState, TransactionKind


def week_sheet(conn: sqlite3.Connection, start: date, *, today: date) -> dict[str, Any]:
    sheet = build_sheet(conn, start, today, None).model_dump(mode="json")
    result = {
        key: sheet[key]
        for key in (
            "start",
            "end",
            "planned_min",
            "planned_count",
            "unestimated_count",
            "actual_min",
            "reported_count",
            "done_count",
            "spent_cents",
            "pending_cents",
            "areas",
            "over_limit",
            "habits",
            "goals",
        )
    }
    # Nomes de contas e de contas fixas podem conter identificação pessoal.
    result["upcoming"] = [
        {
            "on": item["on"],
            "kind": item["kind"],
            "name": "Fatura do cartão" if item["kind"].startswith("fatura_") else "Conta fixa",
            "amount_cents": item["amount_cents"],
            "month": item["month"],
        }
        for item in sheet["upcoming"]
    ]
    return result


def month_sheet(conn: sqlite3.Connection, month: str, *, today: date) -> dict[str, Any]:
    # month_date também recusa meses impossíveis; o MCP valida antes de chegar aqui.
    month_date(month, 1)
    limits = month_limits(conn, month)
    invoices = invoice_sheet(conn, month)
    installments = list_installments(conn, month, month)
    return {
        "mes": month,
        "fluxo": limits.flow.model_dump(mode="json"),
        "categorias": category_sheet(conn, month)["categorias"],
        "metas": [
            asdict(item)
            for item in _goals(conn, min(today, month_date(month, 31)), month_date(month, 1, 1))
        ],
        "faturas": invoices,
        "parcelas": [
            {"mes": i.expected_month, "valor_cents": i.obligation_cents, "fonte": i.source}
            for i in installments
        ],
    }


def invoice_sheet(
    conn: sqlite3.Connection, month: str, card: str | None = None
) -> list[dict[str, Any]]:
    invoices = []
    for row in conn.execute(
        "SELECT i.id FROM invoice i JOIN account a ON a.id=i.account_id"
        " WHERE i.competence_month=? AND (? IS NULL OR a.name=?) ORDER BY i.id",
        (month, card, card),
    ):
        invoice = get_invoice(conn, row[0])
        invoices.append(
            {
                "total_cents": invoice.informed_total_cents,
                "old_installments_cents": invoice.old_installments_cents,
                "new_purchases_cents": invoice.new_purchases_cents,
                "closes_on": invoice.closes_on.isoformat(),
                "due_on": invoice.due_on.isoformat(),
            }
        )
    return invoices


def category_sheet(conn: sqlite3.Connection, month: str) -> dict[str, Any]:
    entries = [
        (
            r["category_id"],
            FlowEntry(
                TransactionKind(r["kind"]), r["amount_cents"], ReviewState(r["review_state"])
            ),
        )
        for r in conn.execute(
            "SELECT category_id,kind,amount_cents,review_state FROM [transaction]"
            " WHERE competence_month=? AND voided_at IS NULL",
            (month,),
        )
    ]
    limits = {item.category_id: item for item in month_limits(conn, month).items}
    items = []
    for row in conn.execute(
        "SELECT id,name,parent_id FROM category WHERE type='despesa' ORDER BY id"
    ):
        ids = {row["id"]} | {
            r[0] for r in conn.execute("SELECT id FROM category WHERE parent_id=?", (row["id"],))
        }
        flow = category_consumption(entries, ids)
        limit = limits.get(row["id"])
        if flow.saidas_cents or flow.saidas_pendentes_cents or limit:
            items.append(
                {
                    "categoria": row["name"],
                    "total_cents": flow.saidas_cents,
                    "pendente_cents": flow.saidas_pendentes_cents,
                    "limite_cents": limit.limit_cents if limit else None,
                    "excedido_cents": limit.exceeded_cents if limit else None,
                }
            )
    return {"mes": month, "categorias": items}
