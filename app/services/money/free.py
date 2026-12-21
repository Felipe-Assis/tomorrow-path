"""Livre de verdade e quanto cabe por dia (D-13, C-10): a conta que a pessoa faz de cabeça.

Saldo das contas correntes em reais, menos o que falta pagar das faturas de cartões em reais
que vencem até o fim do mês (inclusive as vencidas), menos as parcelas e os gastos desses
cartões no mês que nenhuma fatura carrega.
Um número só para Hoje, celular e Fechamento.
"""

import calendar
import sqlite3
from datetime import date

from pydantic import BaseModel

from app.services.money.accounts import checking_balances_on
from app.services.money.cents_sum import query_cents_sum, read_cents_sum
from app.services.money.installments import list_installments
from app.services.money.invoices import due_brl_invoices_on, safe_cents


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
    balances = checking_balances_on(con, day)
    if not balances:
        return None
    day_key = day.isoformat()
    month = day.strftime("%Y-%m")
    last = calendar.monthrange(day.year, day.month)[1]
    end = date(day.year, day.month, last)
    first = date(day.year, day.month, 1)

    invoices = 0
    for invoice in due_brl_invoices_on(con, first, end, day):
        if invoice.remaining_cents is not None:
            invoices += invoice.remaining_cents
        elif invoice.due_on >= first:
            # Sem total informado: vale o que já foi lançado na fatura, menos o já pago. A de mês
            # anterior, vencida e sem total, costuma ser fatura paga sem o pagamento ligado.
            invoices += max(0, invoice.items_total_cents - invoice.paid_cents)

    # A parcela só sai da conta quando uma fatura a carrega: pelo total informado da fatura do
    # mês ou por estar lançada nela. Fatura vazia ou parcela revisada sem fatura não quitam nada.
    installments = sum(
        item.obligation_cents
        for item in list_installments(con, month, month, through=day, unbilled_brl_only=True)
    )

    # Gasto de cartão ainda sem fatura cadastrada também sai da conta; a parcela já foi somada.
    ((movements,),) = query_cents_sum(
        con,
        "SELECT COALESCE({sum_cents}(t.amount_cents), 0) FROM [transaction] t"
        " JOIN account a ON a.id = t.account_id WHERE a.kind = 'cartao' AND a.currency = 'BRL'"
        " AND t.competence_month = ? AND t.invoice_id IS NULL AND t.installment_id IS NULL"
        " AND t.voided_at IS NULL AND t.posted_on <= ? AND t.kind IN ('despesa', 'estorno')"
        " AND a.id NOT IN ("
        " SELECT account_id FROM invoice WHERE competence_month = ?"
        " AND informed_total_cents IS NOT NULL)",
        (month, day_key, month),
    )
    loose = max(0, -read_cents_sum(movements))
    invoices = safe_cents(invoices + loose)

    balance = safe_cents(sum(safe_cents(value) for value in balances))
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
