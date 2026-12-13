"""O que se repete: lê os gastos revisados e entrega as linhas da tela. Só leitura."""

import sqlite3
from dataclasses import asdict
from datetime import date

from pydantic import BaseModel

from core.money.recurring_spend import MAX_MONTHS, SpendEntry, SpendGroup, recurring_spend

# O estorno ligado segue a compra e sai junto com ela.
# Sem o filtro de revisão, que separa o que entra no cálculo do que a tela pede para revisar.
_ELIGIBLE = (
    " FROM [transaction] t JOIN account a ON a.id = t.account_id"
    " LEFT JOIN [transaction] p ON p.id = t.reversal_of_id"
    " WHERE a.currency = 'BRL' AND t.kind IN ('despesa', 'estorno') AND t.voided_at IS NULL"
    " AND t.installment_id IS NULL AND t.iof_of_id IS NULL AND p.voided_at IS NULL"
    " AND p.installment_id IS NULL AND p.iof_of_id IS NULL"
    # IOF sem compra ligada; o espaço no fim deixa passar loja com nome parecido.
    " AND COALESCE(p.description_normalized, t.description_normalized) || ' '"
    " NOT GLOB 'IOF[^A-Z0-9]*'"
)


class RecurringSpendStore(BaseModel):
    name: str
    total_cents: int


class RecurringSpendLine(BaseModel):
    group: SpendGroup
    name: str | None
    category_id: int | None
    category_name: str | None
    monthly_cents: int
    average_cents: int
    total_cents: int
    month_cents: list[int]
    change_cents: int | None
    change_month: str | None
    stopped: bool
    # Meses de Lançamentos com as compras de cada mês: no cartão, o mês é o da fatura.
    month_ledgers: list[list[str]]
    stores: list[RecurringSpendStore]


class RecurringSpendOut(BaseModel):
    months: list[str]
    monthly_cents: int
    lines: list[RecurringSpendLine]
    pending_count: int
    # Mês de Lançamentos com o item mais antigo para revisar.
    pending_month: str | None
    # Estornos revisados, sem categoria, que podem ser de mais de uma linha.
    refund_count: int
    refund_month: str | None


def overview(con: sqlite3.Connection, today: date) -> RecurringSpendOut:
    # Somados uma vez só: reversal_of_id não tem índice, e uma busca por linha seria quadrática.
    refunds = dict(
        con.execute(
            "SELECT reversal_of_id, SUM(amount_cents) FROM [transaction]"
            " WHERE reversal_of_id IS NOT NULL AND voided_at IS NULL AND review_state = 'revisado'"
            " GROUP BY reversal_of_id"
        ).fetchall()
    )
    rows = con.execute(
        "SELECT t.id, t.account_id, t.posted_on, t.description_normalized, t.category_id,"
        f" t.amount_cents, t.competence_month{_ELIGIBLE}"
        " AND t.review_state = 'revisado' AND t.reversal_of_id IS NULL ORDER BY t.posted_on, t.id"
    ).fetchall()
    last_movements = dict(
        con.execute(
            "SELECT account_id, MAX(posted_on) FROM [transaction] WHERE voided_at IS NULL"
            " GROUP BY account_id"
        ).fetchall()
    )
    accounts = {
        row["account_id"] for row in rows if row["amount_cents"] + refunds.get(row["id"], 0) < 0
    }
    result = recurring_spend(
        [
            SpendEntry(
                purchased_on=date.fromisoformat(row["posted_on"]),
                # O estorno ligado desconta da própria cobrança, que some se foi toda devolvida.
                cents=-(row["amount_cents"] + refunds.get(row["id"], 0)),
                description=row["description_normalized"],
                category_id=row["category_id"],
                ledger_month=row["competence_month"],
            )
            for row in rows
        ],
        today,
        [date.fromisoformat(last_movements[account]) for account in accounts],
    )
    # Com a janela cheia, pendência anterior não muda a conta; antes disso, pode abrir meses.
    full = len(result.months) == MAX_MONTHS
    pending_count, pending_month = con.execute(
        f"SELECT COUNT(*), MIN(t.competence_month){_ELIGIBLE}"
        " AND t.review_state = 'pendente' AND t.posted_on >= ?",
        (f"{result.months[0]}-01" if full else "",),
    ).fetchone()
    names = dict(con.execute("SELECT id, name FROM category").fetchall())
    return RecurringSpendOut(
        months=result.months,
        monthly_cents=result.monthly_cents,
        lines=[
            RecurringSpendLine.model_validate(
                {**asdict(line), "category_name": names.get(line.category_id)}
            )
            for line in result.lines
        ],
        pending_count=pending_count,
        pending_month=pending_month,
        refund_count=len(result.loose_refunds),
        refund_month=min(result.loose_refunds, default=None),
    )
