"""Contas que se repetem: a mesma despesa em 3 meses seguidos, que ainda não é conta fixa.

Só sugere; criar a conta fixa é decisão da pessoa, pelo POST /api/money/fixed-bills.
"""

import sqlite3
from collections import Counter, defaultdict
from datetime import date
from statistics import median_low

from pydantic import BaseModel

from app.services.money.invoices import month_date
from core.imports.normalized import normalize_description

MONTHS = 3
MAX_SPREAD_PERCENT = 15  # maior valor até 15% acima do menor
MAX_DAY_SPREAD = 3  # dias entre o primeiro e o último lançamento
NAME_MAX = 120  # limite do nome da conta fixa


class RecurringSuggestion(BaseModel):
    description: str
    description_normalized: str
    account_id: int
    amount_cents: int
    day_of_month: int
    category_id: int | None
    category_name: str | None
    months: list[str]


def previous_months(month: str, count: int) -> list[str]:
    """`month` e os anteriores, do mais antigo ao mais novo."""
    return [month_date(month, 1, -back).isoformat()[:7] for back in range(count - 1, -1, -1)]


def steady(amounts: list[int], days: list[int]) -> bool:
    return (
        max(amounts) * 100 <= min(amounts) * (100 + MAX_SPREAD_PERCENT)
        and max(days) - min(days) <= MAX_DAY_SPREAD
    )


def suggestions(con: sqlite3.Connection, today: date) -> list[RecurringSuggestion]:
    this_month = today.isoformat()[:7]
    # A sequência precisa terminar neste mês ou no anterior: conta cancelada não é sugerida.
    runs = [
        previous_months(this_month, MONTHS),
        previous_months(month_date(this_month, 1, -1).isoformat()[:7], MONTHS),
    ]
    rows = con.execute(
        "SELECT t.id, t.account_id, t.posted_on, t.amount_cents, t.description_original,"
        " t.description_normalized, t.category_id, c.name AS category_name FROM [transaction] t"
        " JOIN account a ON a.id = t.account_id"
        " LEFT JOIN category c ON c.id = t.category_id AND c.archived_at IS NULL"
        " AND c.type = 'despesa'"
        " WHERE t.voided_at IS NULL AND t.review_state = 'revisado' AND t.kind = 'despesa'"
        " AND t.installment_id IS NULL AND t.iof_of_id IS NULL AND a.currency = 'BRL'"
        " AND a.archived_at IS NULL AND t.posted_on BETWEEN ? AND ?"
        " AND NOT EXISTS (SELECT 1 FROM fixed_bill_link l WHERE l.transaction_id = t.id)"
        " AND NOT EXISTS (SELECT 1 FROM [transaction] r WHERE r.reversal_of_id = t.id"
        " AND r.voided_at IS NULL)"
        " ORDER BY t.posted_on, t.id",
        (month_date(runs[1][0], 1).isoformat(), today.isoformat()),
    ).fetchall()
    known = {
        normalize_description(row["name"]) for row in con.execute("SELECT name FROM fixed_bill")
    }

    groups: dict[tuple[int, str], dict[str, list[sqlite3.Row]]] = defaultdict(
        lambda: defaultdict(list)
    )
    for row in rows:
        groups[(row["account_id"], row["description_normalized"])][row["posted_on"][:7]].append(row)

    found = []
    for (account_id, normalized), by_month in groups.items():
        if normalized in known:
            continue
        # Um mês com dois lançamentos não conta: não dá para dizer qual é "a conta".
        single = {month for month, items in by_month.items() if len(items) == 1}
        run = next((months for months in runs if single.issuperset(months)), None)
        if run is None:
            continue
        picked = [by_month[month][0] for month in run]
        amounts = [-row["amount_cents"] for row in picked]
        days = [int(row["posted_on"][8:10]) for row in picked]
        if not steady(amounts, days):
            continue
        categories = [
            (row["category_id"], row["category_name"])
            for row in reversed(picked)
            if row["category_name"]
        ]
        top = Counter(categories).most_common(1)
        found.append(
            RecurringSuggestion(
                description=picked[-1]["description_original"].strip()[:NAME_MAX],
                description_normalized=normalized,
                account_id=account_id,
                amount_cents=median_low(amounts),
                day_of_month=median_low(days),
                category_id=top[0][0][0] if top else None,
                category_name=top[0][0][1] if top else None,
                months=run,
            )
        )
    return sorted(found, key=lambda item: (-item.amount_cents, item.description_normalized))
