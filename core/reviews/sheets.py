"""Fichas permitidas (07 §5.1), com os cálculos usados pelas telas.

A conexão é fornecida pelo chamador. Projeções explícitas impedem que novos campos das telas,
como respostas privadas da revisão e sono, entrem no contrato MCP sem uma decisão.
"""

import sqlite3
from collections.abc import Iterable
from dataclasses import asdict
from datetime import date
from typing import Any

from app.models.money_links import InstallmentOut, InvoiceOut
from app.services.money.installments import list_installments
from app.services.money.invoices import get_invoice, month_date
from app.services.money.limits import month_limits
from app.services.rituals.month import MonthSnapshot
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
    sheet, _ = month_facts(conn, month, today=today)
    return sheet


def month_facts(
    conn: sqlite3.Connection, month: str, *, today: date
) -> tuple[dict[str, Any], list[int]]:
    """Ficha pública e IDs internos das faturas na mesma ordem, para conferir os caminhos."""
    goals, _ = _goals(conn, min(today, month_date(month, 31)), month_date(month, 1, 1))
    closed = _closed_snapshot(conn, month)
    invoices = _month_invoices(conn, month, closed)
    if closed is None:
        flow = month_limits(conn, month).flow
        categories = category_sheet(conn, month)["categorias"]
        installments = list_installments(conn, month, month)
    else:
        flow = closed.flow
        categories = _closed_categories(conn, closed)
        installments = [item for item in closed.installments if item.expected_month == month]
    sheet = {
        "mes": month,
        "fluxo": flow.model_dump(mode="json"),
        "categorias": categories,
        "metas": [asdict(item) for item in goals],
        "faturas": [facts for _, facts in invoices],
        "parcelas": _installment_facts(conn, installments),
    }
    return sheet, [invoice_id for invoice_id, _ in invoices]


def _closed_snapshot(conn: sqlite3.Connection, month: str) -> MonthSnapshot | None:
    row = conn.execute(
        "SELECT snapshot_json FROM month_close WHERE month=? AND state='fechado'", (month,)
    ).fetchone()
    return None if row is None else MonthSnapshot.model_validate_json(row[0])


def _closed_categories(conn: sqlite3.Connection, closed: MonthSnapshot) -> list[dict[str, Any]]:
    limits = {item.category_id: item for item in closed.limits}
    categories = []
    for row in conn.execute("SELECT id,name FROM category WHERE type='despesa' ORDER BY id"):
        ids = {row["id"]} | {
            item[0]
            for item in conn.execute("SELECT id FROM category WHERE parent_id=?", (row["id"],))
        }
        spent = sum(item.flow.saidas_cents for item in closed.categories if item.category_id in ids)
        pending = sum(
            item.flow.saidas_pendentes_cents
            for item in closed.categories
            if item.category_id in ids
        )
        limit = limits.get(row["id"])
        if spent or pending or limit:
            categories.append(
                {
                    "categoria": row["name"],
                    "total_cents": spent,
                    "pendente_cents": pending,
                    "limite_cents": limit.limit_cents if limit else None,
                    "excedido_cents": limit.exceeded_cents if limit else None,
                }
            )
    return categories


def _month_invoices(
    conn: sqlite3.Connection, month: str, closed: MonthSnapshot | None
) -> list[tuple[int, dict[str, Any]]]:
    frozen = [] if closed is None else closed.invoices
    selected = {item.id for item in frozen}
    currencies = (
        dict(conn.execute("SELECT id,currency FROM account"))
        if any(item.currency is None for item in frozen)
        else {}
    )
    rows = [
        (item.id, _invoice_facts(item, item.currency or currencies[item.account_id]))
        for item in frozen
    ]
    for invoice_id in _live_invoice_ids(conn, month):
        if invoice_id in selected:
            continue
        facts = _invoice_facts(get_invoice(conn, invoice_id))
        if closed is not None:
            facts["fora_do_fechamento"] = True
        rows.append((invoice_id, facts))
    return rows


def invoice_position(
    conn: sqlite3.Connection, month: str, invoice_id: int
) -> tuple[int, str] | None:
    """Localiza a fatura pelo ID interno e devolve só índice e vencimento para o prompt."""
    for index, (row_id, facts) in enumerate(
        _month_invoices(conn, month, _closed_snapshot(conn, month))
    ):
        if row_id == invoice_id:
            return index, str(facts["due_on"])
    return None


def invoice_sheet(
    conn: sqlite3.Connection, month: str, card: str | None = None
) -> list[dict[str, Any]]:
    return [_invoice_facts(get_invoice(conn, key)) for key in _live_invoice_ids(conn, month, card)]


def _live_invoice_ids(conn: sqlite3.Connection, month: str, card: str | None = None) -> list[int]:
    return [
        row[0]
        for row in conn.execute(
            "SELECT i.id FROM invoice i JOIN account a ON a.id=i.account_id"
            " WHERE i.competence_month=? AND (? IS NULL OR a.name=?) ORDER BY i.id",
            (month, card, card),
        )
    ]


def _invoice_facts(invoice: InvoiceOut, fallback_currency: str | None = None) -> dict[str, Any]:
    facts = {
        "total_cents": invoice.informed_total_cents,
        "old_installments_cents": invoice.old_installments_cents,
        "new_purchases_cents": invoice.new_purchases_cents,
        "closes_on": invoice.closes_on.isoformat(),
        "due_on": invoice.due_on.isoformat(),
    }
    currency = invoice.currency or fallback_currency
    if currency not in (None, "BRL"):
        facts["moeda"] = currency
    return facts


def _installment_facts(
    conn: sqlite3.Connection, installments: Iterable[InstallmentOut]
) -> list[dict[str, Any]]:
    foreign = dict(
        conn.execute(
            "SELECT p.id,a.currency FROM installment_purchase p JOIN account a ON a.id=p.account_id"
            " WHERE a.currency<>'BRL'"
        )
    )
    facts = []
    for item in installments:
        row = {
            "mes": item.expected_month,
            "valor_cents": item.obligation_cents,
            "fonte": item.source,
        }
        if item.purchase_id in foreign:
            row["moeda"] = foreign[item.purchase_id]
        facts.append(row)
    return facts


def category_sheet(conn: sqlite3.Connection, month: str) -> dict[str, Any]:
    entries = [
        (
            r["category_id"],
            FlowEntry(
                TransactionKind(r["kind"]), r["amount_cents"], ReviewState(r["review_state"])
            ),
        )
        for r in conn.execute(
            "SELECT t.category_id,t.kind,t.amount_cents,t.review_state FROM [transaction] t"
            " JOIN account a ON a.id=t.account_id WHERE t.competence_month=?"
            " AND t.voided_at IS NULL AND a.currency='BRL'",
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
