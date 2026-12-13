"""O que se repete: lê os gastos revisados e entrega as linhas da tela. Só leitura."""

import sqlite3
from dataclasses import asdict
from datetime import date

from pydantic import BaseModel

from core.money.recurring_spend import SpendEntry, SpendGroup, recurring_spend

# O estorno ligado segue a compra: mesma data, descrição e categoria, e sai junto com ela.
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
    ledger_month: str


class RecurringSpendOut(BaseModel):
    months: list[str]
    monthly_cents: int
    lines: list[RecurringSpendLine]
    pending_count: int
    # Mês de Lançamentos com o item mais antigo para revisar.
    pending_month: str | None


def overview(con: sqlite3.Connection, today: date) -> RecurringSpendOut:
    rows = con.execute(
        "SELECT COALESCE(p.posted_on, t.posted_on) AS purchased_on, t.amount_cents,"
        " COALESCE(p.description_normalized, t.description_normalized) AS description,"
        " CASE WHEN p.id IS NULL THEN t.category_id ELSE p.category_id END AS category_id,"
        f" t.competence_month{_ELIGIBLE}"
        " AND t.review_state = 'revisado' AND COALESCE(p.review_state, 'revisado') = 'revisado'"
        " ORDER BY t.posted_on, t.id"
    )
    result = recurring_spend(
        [
            SpendEntry(
                purchased_on=date.fromisoformat(row["purchased_on"]),
                cents=-row["amount_cents"],
                description=row["description"],
                category_id=row["category_id"],
                ledger_month=row["competence_month"],
            )
            for row in rows
        ],
        today,
    )
    # Pendência anterior à janela não muda a conta; sem janela, qualquer uma pode abri-la.
    pending_count, pending_month = con.execute(
        f"SELECT COUNT(*), MIN(t.competence_month){_ELIGIBLE}"
        " AND t.review_state = 'pendente' AND t.posted_on >= ?",
        (f"{result.months[0]}-01" if result.months else "",),
    ).fetchone()
    names = dict(con.execute("SELECT id, name FROM category").fetchall())
    return RecurringSpendOut(
        months=result.months,
        monthly_cents=result.monthly_cents,
        lines=[
            RecurringSpendLine(
                **asdict(line),
                category_name=None if line.category_id is None else names[line.category_id],
            )
            for line in result.lines
        ],
        pending_count=pending_count,
        pending_month=pending_month,
    )
