"""Livre de verdade e quanto cabe por dia (D-13, C-10): a conta que a pessoa faz de cabeça.

Saldo das contas correntes em real, menos o que falta pagar das faturas que vencem até o fim
do mês (inclusive as vencidas), menos as parcelas e os gastos de cartão do mês que nenhuma
fatura carrega.
Um número só para Hoje, celular e Fechamento.
"""

import calendar
import sqlite3
from datetime import date

from pydantic import BaseModel

from app.services.money.accounts import list_accounts
from app.services.money.installments import list_installments
from app.services.money.invoices import get_invoice, safe_cents


class FreeToday(BaseModel):
    free_cents: int
    # Nulo quando o livre é zero ou negativo: "por dia" negativo não ajuda a decidir na loja.
    per_day_cents: int | None
    days_left: int
    until_day: int
    accounts_cents: int
    invoices_cents: int
    installments_cents: int


def free_today(con: sqlite3.Connection, day: date) -> FreeToday | None:
    accounts = [
        a
        for a in list_accounts(con)
        if a.kind == "corrente" and a.currency == "BRL" and a.archived_at is None
    ]
    if not accounts:
        return None
    month = day.strftime("%Y-%m")
    last = calendar.monthrange(day.year, day.month)[1]
    end = date(day.year, day.month, last)
    first = date(day.year, day.month, 1)

    invoices = 0
    # O filtro poupa abrir as faturas já pagas do histórico; o valor sai de get_invoice.
    for row in con.execute(
        "SELECT i.id FROM invoice i WHERE i.due_on <= ? AND ("
        " (i.informed_total_cents IS NULL AND i.due_on >= ?)"
        " OR i.informed_total_cents > COALESCE((SELECT SUM(t.amount_cents) FROM transfer t"
        " WHERE t.invoice_id = i.id AND t.state = 'confirmada'), 0)) ORDER BY i.id",
        (end.isoformat(), first.isoformat()),
    ):
        invoice = get_invoice(con, row["id"])
        if invoice.remaining_cents is not None:
            invoices += invoice.remaining_cents
        elif invoice.due_on >= first:
            # Sem total informado: vale o que já foi lançado na fatura, menos o já pago. A de mês
            # anterior, vencida e sem total, costuma ser fatura paga sem o pagamento ligado.
            invoices += max(0, invoice.items_total_cents - invoice.paid_cents)

    # A parcela só sai da conta quando uma fatura a carrega: pelo total informado da fatura do
    # mês ou por estar lançada nela. Fatura vazia ou parcela revisada sem fatura não quitam nada.
    with_total = {
        r[0]
        for r in con.execute(
            "SELECT account_id FROM invoice WHERE competence_month = ?"
            " AND informed_total_cents IS NOT NULL",
            (month,),
        )
    }
    links = {
        r["id"]: r
        for r in con.execute(
            "SELECT i.id, p.account_id, t.invoice_id FROM installment i"
            " JOIN installment_purchase p ON p.id = i.purchase_id"
            " LEFT JOIN [transaction] t ON t.installment_id = i.id AND t.voided_at IS NULL"
            " WHERE i.expected_month = ?",
            (month,),
        )
    }
    installments = sum(
        item.obligation_cents
        for item in list_installments(con, month, month)
        if links[item.id]["invoice_id"] is None and links[item.id]["account_id"] not in with_total
    )

    # Gasto de cartão ainda sem fatura cadastrada também sai da conta; a parcela já foi somada.
    loose = con.execute(
        "SELECT MAX(0, COALESCE(SUM(-t.amount_cents), 0)) FROM [transaction] t"
        " JOIN account a ON a.id = t.account_id WHERE a.kind = 'cartao' AND a.currency = 'BRL'"
        " AND t.competence_month = ? AND t.invoice_id IS NULL AND t.installment_id IS NULL"
        " AND t.voided_at IS NULL AND t.kind IN ('despesa', 'estorno') AND a.id NOT IN ("
        " SELECT account_id FROM invoice WHERE competence_month = ?"
        " AND informed_total_cents IS NOT NULL)",
        (month, month),
    ).fetchone()[0]
    invoices = safe_cents(invoices + loose)

    balance = safe_cents(sum(a.balance_cents for a in accounts))
    free = safe_cents(balance - safe_cents(invoices) - safe_cents(installments))
    days_left = last - day.day + 1
    return FreeToday(
        free_cents=free,
        per_day_cents=free // days_left if free > 0 else None,
        days_left=days_left,
        until_day=last,
        accounts_cents=balance,
        invoices_cents=invoices,
        installments_cents=installments,
    )
