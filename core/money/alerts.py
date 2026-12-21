"""F-45: alertas pontuais do fechamento do mês. Uma linha por alerta, sem painel."""

import sqlite3
from collections.abc import Set
from dataclasses import dataclass
from datetime import date

DUPLICATE_WINDOW_DAYS = 3


@dataclass(frozen=True)
class MonthAlert:
    kind: str
    message: str


def _money(cents: int, currency: str) -> str:
    units, remainder = divmod(abs(cents), 100)
    symbol = "US$" if currency == "USD" else "R$"
    return f"{symbol} {units:,}".replace(",", ".") + f",{remainder:02d}"


def _name(description: str) -> str:
    # A descrição normalizada vem em caixa alta; "NETFLIX" vira "Netflix". O texto não leva artigo
    # ("Netflix subiu..."): o gênero do nome não dá para saber.
    return description.capitalize() if description.isupper() else description


def _charges(con: sqlite3.Connection, month: str) -> list[sqlite3.Row]:
    # Parcela não é cobrança repetida nem assinatura: o valor e a data seguem o parcelamento.
    return con.execute(
        "SELECT t.id,t.account_id,t.posted_on,-t.amount_cents AS cents,"
        " t.description_normalized AS name,a.currency"
        " FROM [transaction] t JOIN account a ON a.id=t.account_id"
        " WHERE t.competence_month=? AND t.kind='despesa' AND t.voided_at IS NULL"
        " AND t.installment_id IS NULL ORDER BY name,t.account_id,t.posted_on,t.id",
        (month,),
    ).fetchall()


def _previous(month: str, back: int) -> str:
    year, number = int(month[:4]), int(month[5:])
    index = year * 12 + number - 1 - back
    return f"{index // 12:04d}-{index % 12 + 1:02d}"


def _day(iso: str) -> str:
    return f"{iso[8:10]}/{iso[5:7]}"


def _duplicates(charges: list[sqlite3.Row], distinct: Set[tuple[int, int]]) -> list[MonthAlert]:
    alerts: list[MonthAlert] = []
    last: dict[tuple[str, int, int], sqlite3.Row] = {}
    for row in charges:
        key = (row["name"], row["account_id"], row["cents"])
        before = last.get(key)
        last[key] = row
        if before is None:
            continue
        if (min(before["id"], row["id"]), max(before["id"], row["id"])) in distinct:
            continue
        gap = (date.fromisoformat(row["posted_on"]) - date.fromisoformat(before["posted_on"])).days
        if gap <= DUPLICATE_WINDOW_DAYS:
            name = _name(row["name"])
            alerts.append(
                MonthAlert(
                    "cobranca_duplicada",
                    f"{name} cobrou duas vezes {_money(row['cents'], row['currency'])},"
                    f" em {_day(before['posted_on'])} e {_day(row['posted_on'])}.",
                )
            )
    return alerts


def _raised(con: sqlite3.Connection, month: str, charges: list[sqlite3.Row]) -> list[MonthAlert]:
    # Assinatura: uma cobrança por mês, com o mesmo valor nos dois meses anteriores.
    def single(rows: list[sqlite3.Row]) -> dict[tuple[str, int], sqlite3.Row | None]:
        found: dict[tuple[str, int], sqlite3.Row | None] = {}
        for row in rows:
            key = (row["name"], row["account_id"])
            found[key] = None if key in found else row
        return found

    now = single(charges)
    last = single(_charges(con, _previous(month, 1)))
    before = single(_charges(con, _previous(month, 2)))
    alerts = []
    for key, row in now.items():
        last_charge = last.get(key)
        previous_charge = before.get(key)
        if row is None or last_charge is None or previous_charge is None:
            continue
        cents, old = row["cents"], last_charge["cents"]
        if previous_charge["cents"] != old or cents <= old:
            continue
        currency = row["currency"]
        name = _name(key[0])
        alerts.append(
            MonthAlert(
                "assinatura_subiu",
                f"{name} subiu de {_money(old, currency)} para {_money(cents, currency)}.",
            )
        )
    return alerts


def month_alerts(
    conn: sqlite3.Connection, month: str, distinct: Set[tuple[int, int]] = frozenset()
) -> list[MonthAlert]:
    """`distinct`: pares (menor id, maior id) que a pessoa já disse serem duas compras."""
    charges = _charges(conn, month)
    return _duplicates(charges, distinct) + _raised(conn, month, charges)
