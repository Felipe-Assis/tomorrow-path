"""Documento da fatura; total informado nunca cria lançamento."""

import calendar
import sqlite3
from collections.abc import Iterator
from datetime import date
from typing import Literal, TypedDict

from app.errors import api_error
from app.models.money import TransactionOut
from app.models.money_links import InvoiceIn, InvoiceOut, InvoicePatch, TransferOut
from app.services.money import fetch_one, now_iso, require_revision
from core.money.cents import ensure_cents
from core.money.types import Currency


def open_months(con: sqlite3.Connection, months: set[str]) -> None:
    # O fechamento cria sua tabela na WP 1.9; a guarda já funciona quando ela existir.
    if fetch_one(con, "SELECT 1 FROM sqlite_master WHERE name = 'month_close' AND type = 'table'"):
        for month in months:
            if fetch_one(
                con, "SELECT 1 FROM month_close WHERE month = ? AND state = 'fechado'", month
            ):
                raise api_error(409, "month_closed", "Reabra o mês antes de alterar os vínculos.")


def safe_cents(value: int) -> int:
    try:
        return ensure_cents(value)
    except (TypeError, ValueError):
        raise api_error(422, "out_of_range", "Total fora da faixa suportada.") from None


def month_date(month: str, day: int, offset: int = 0) -> date:
    year, number = map(int, month.split("-"))
    year, zero_month = divmod(year * 12 + number - 1 + offset, 12)
    if not 1 <= year <= 9999:
        raise api_error(422, "date_range", "Data fora do intervalo suportado.")
    number = zero_month + 1
    return date(year, number, min(day, calendar.monthrange(year, number)[1]))


# Se as pontas têm datas diferentes, o saldo da corrente muda na data do débito.
_PAYMENT_ON_DAY = (
    " JOIN [transaction] leg ON leg.id = COALESCE(t.out_transaction_id, t.in_transaction_id)"
    " AND leg.voided_at IS NULL AND leg.posted_on <= :through"
)


def get_invoice(
    con: sqlite3.Connection, invoice_id: int, *, through: date | None = None
) -> InvoiceOut:
    row = fetch_one(
        con,
        "SELECT i.*, a.currency FROM invoice i JOIN account a ON a.id = i.account_id"
        " WHERE i.id = ?",
        invoice_id,
    )
    if row is None:
        raise api_error(404, "not_found", "Fatura não encontrada.")
    params = {"invoice_id": invoice_id, "through": through.isoformat() if through else None}
    items = list(
        con.execute(
            "SELECT t.*, i.number AS installment_number, c.name AS category_name,"
            " p.name AS parent_name FROM [transaction] t LEFT JOIN installment i ON"
            " i.id = t.installment_id"
            " LEFT JOIN category c ON c.id = t.category_id LEFT JOIN category p ON"
            " p.id = c.parent_id"
            " WHERE t.invoice_id = :invoice_id AND t.voided_at IS NULL"
            " AND (:through IS NULL OR t.posted_on <= :through) ORDER BY t.posted_on, t.id",
            params,
        )
    )
    payment_filter = _PAYMENT_ON_DAY if through is not None else ""
    payments = [
        TransferOut.model_validate(dict(t))
        for t in con.execute(
            f"SELECT t.* FROM transfer t{payment_filter}"
            " WHERE t.invoice_id = :invoice_id AND t.state = 'confirmada' ORDER BY t.id",
            params,
        )
    ]
    paid = safe_cents(sum(t.amount_cents for t in payments))
    total = row["informed_total_cents"]
    remaining = None if total is None else safe_cents(max(0, total - paid))
    status = (
        "desconhecido"
        if total is None
        else ("paga" if remaining == 0 else ("parcial" if paid else "em_aberto"))
    )
    expenses = [t for t in items if t["kind"] != "transferencia"]
    old = safe_cents(
        -sum(
            t["amount_cents"]
            for t in expenses
            if t["kind"] == "despesa"
            and t["installment_number"] is not None
            and t["installment_number"] > 1
        )
    )
    new = safe_cents(
        -sum(
            t["amount_cents"]
            for t in expenses
            if t["kind"] == "despesa"
            and t["installment_number"] in (None, 1)
            and t["category_id"] is not None
            and t["iof_of_id"] is None
            and t["category_name"] != "Taxas"
            and t["parent_name"] != "Taxas"
        )
    )
    items_total = safe_cents(-sum(t["amount_cents"] for t in expenses))
    return InvoiceOut.model_validate(
        {
            **dict(row),
            "paid_cents": paid,
            "remaining_cents": remaining,
            "payment_status": status,
            "items_total_cents": items_total,
            "old_installments_cents": old,
            "new_purchases_cents": new,
            "other_items_cents": safe_cents(items_total - old - new),
            "items": [TransactionOut.model_validate(dict(t)) for t in items],
            "payments": payments,
        }
    )


def list_invoices(con: sqlite3.Connection, limit: int, offset: int) -> list[InvoiceOut]:
    return [
        get_invoice(con, row["id"])
        for row in con.execute(
            "SELECT id FROM invoice ORDER BY competence_month, id LIMIT ? OFFSET ?", (limit, offset)
        )
    ]


class ClosedInvoiceFact(TypedDict):
    id: int
    account_name: str
    currency: Currency
    closes_on: date
    due_on: date
    total_cents: int
    payment_status: Literal["desconhecido", "em_aberto", "parcial"]


def closed_unpaid_invoices_on(con: sqlite3.Connection, day: date) -> list[ClosedInvoiceFact]:
    """Faturas do fechamento ao vencimento, com a situação de pagamento atual."""
    rows = con.execute(
        "SELECT i.id, a.name, a.currency FROM invoice i JOIN account a ON a.id = i.account_id"
        " WHERE i.closes_on <= ? AND i.due_on >= ? ORDER BY i.due_on, i.id",
        (day.isoformat(), day.isoformat()),
    ).fetchall()
    result: list[ClosedInvoiceFact] = []
    for row in rows:
        invoice = get_invoice(con, row["id"])
        if invoice.payment_status == "paga":
            continue
        result.append(
            {
                "id": invoice.id,
                "account_name": row["name"],
                "currency": Currency(row["currency"]),
                "closes_on": invoice.closes_on,
                "due_on": invoice.due_on,
                "total_cents": invoice.items_total_cents,
                "payment_status": invoice.payment_status,
            }
        )
    return result


def due_brl_invoices_on(
    con: sqlite3.Connection, first: date, end: date, through: date
) -> Iterator[InvoiceOut]:
    # Só abre faturas com saldo ou sem total, evitando percorrer todo o histórico pago.
    for row in con.execute(
        "SELECT i.id FROM invoice i JOIN account a ON a.id = i.account_id"
        " WHERE a.kind = 'cartao' AND a.currency = 'BRL' AND i.due_on <= :end AND ("
        " (i.informed_total_cents IS NULL AND i.due_on >= :first)"
        " OR i.informed_total_cents > COALESCE((SELECT SUM(t.amount_cents)"
        f" FROM transfer t{_PAYMENT_ON_DAY}"
        " WHERE t.invoice_id = i.id AND t.state = 'confirmada'), 0)) ORDER BY i.id",
        {"end": end.isoformat(), "first": first.isoformat(), "through": through.isoformat()},
    ):
        yield get_invoice(con, row["id"], through=through)


def create_invoice(
    con: sqlite3.Connection, body: InvoiceIn, *, attach_unassigned: bool = True
) -> InvoiceOut:
    account = fetch_one(
        con,
        "SELECT * FROM account WHERE id = ? AND kind = 'cartao' AND archived_at IS NULL",
        body.account_id,
    )
    if account is None:
        raise api_error(422, "invoice_account", "A fatura precisa de uma conta de cartão ativa.")
    open_months(con, {body.competence_month})
    if fetch_one(
        con,
        "SELECT 1 FROM invoice WHERE account_id = ? AND competence_month = ?",
        body.account_id,
        body.competence_month,
    ):
        raise api_error(409, "invoice_exists", "Já existe fatura nesse mês.")
    closes = body.closes_on
    if closes is None and account["closing_day"] is not None:
        closes = month_date(body.competence_month, account["closing_day"])
    if closes is None:
        raise api_error(422, "invoice_dates", "Informe a data de fechamento.")
    due = body.due_on
    if due is None and account["due_day"] is not None:
        due = month_date(closes.strftime("%Y-%m"), account["due_day"])
        if due <= closes:
            due = month_date(closes.strftime("%Y-%m"), account["due_day"], 1)
    if due is None or due < closes:
        raise api_error(422, "invoice_dates", "Confira as datas da fatura.")
    cursor = con.execute(
        "INSERT INTO invoice(account_id, competence_month, closes_on, due_on,"
        " informed_total_cents, previous_balance_cents, informed_adjustments_cents,"
        " statement_status)"
        " VALUES(?, ?, ?, ?, ?, ?, ?, ?)",
        (
            body.account_id,
            body.competence_month,
            closes.isoformat(),
            due.isoformat(),
            body.informed_total_cents,
            body.previous_balance_cents,
            body.informed_adjustments_cents,
            body.statement_status,
        ),
    )
    assert cursor.lastrowid is not None
    if attach_unassigned:
        con.execute(
            "UPDATE [transaction] SET invoice_id = ?, revision = revision + 1, updated_at = ?"
            " WHERE account_id = ? AND competence_month = ?"
            " AND invoice_id IS NULL AND voided_at IS NULL",
            (cursor.lastrowid, now_iso(), body.account_id, body.competence_month),
        )
    return get_invoice(con, cursor.lastrowid)


def update_invoice(con: sqlite3.Connection, invoice_id: int, body: InvoicePatch) -> InvoiceOut:
    current = require_revision(con, "invoice", invoice_id, body.expected_revision)
    open_months(con, {current["competence_month"]})
    changes = body.model_dump(exclude={"expected_revision", "reconcile"}, exclude_unset=True)
    for field in ("closes_on", "due_on"):
        if field in changes:
            changes[field] = changes[field].isoformat()
    effective = {**dict(current), **changes}
    if effective["due_on"] < effective["closes_on"]:
        raise api_error(422, "invoice_dates", "Confira as datas da fatura.")
    changes["reconciled_at"] = None
    if body.reconcile:
        view = get_invoice(con, invoice_id)
        computed = safe_cents(
            view.items_total_cents
            + (effective["previous_balance_cents"] or 0)
            + (effective["informed_adjustments_cents"] or 0)
        )
        if (
            effective["informed_total_cents"] is None
            or computed != effective["informed_total_cents"]
        ):
            raise api_error(
                409, "invoice_difference", "Os itens não conferem com o total informado."
            )
        if any(t.review_state == "pendente" for t in view.items if t.kind != "transferencia"):
            raise api_error(409, "invoice_pending", "Revise os itens antes de conciliar.")
        changes["reconciled_at"] = now_iso()
    changes.update(updated_at=now_iso(), revision=current["revision"] + 1)
    con.execute(
        "UPDATE invoice SET " + ", ".join(f"{k} = ?" for k in changes) + " WHERE id = ?",
        (*changes.values(), invoice_id),
    )
    return get_invoice(con, invoice_id)
