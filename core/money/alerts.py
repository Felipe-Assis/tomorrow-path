"""F-45: alertas pontuais do fechamento do mês. Uma linha por alerta, sem painel."""

import sqlite3
from dataclasses import dataclass
from datetime import date

DUPLICATE_WINDOW_DAYS = 3


@dataclass(frozen=True)
class MonthAlert:
    kind: str
    message: str


def _brl(cents: int) -> str:
    reais, centavos = divmod(abs(cents), 100)
    return f"R$ {reais:,}".replace(",", ".") + f",{centavos:02d}"


def _name(description: str) -> str:
    # A descrição normalizada vem em caixa alta; "NETFLIX" vira "Netflix". O artigo é sempre "A",
    # como no texto do V§6 6.2: o gênero do nome não dá para saber.
    return description.capitalize() if description.isupper() else description


def _charges(con: sqlite3.Connection, month: str) -> list[sqlite3.Row]:
    # Parcela não é cobrança repetida nem assinatura: o valor e a data seguem o parcelamento.
    return con.execute(
        "SELECT account_id,posted_on,-amount_cents AS cents,description_normalized AS name"
        " FROM [transaction] WHERE competence_month=? AND kind='despesa' AND voided_at IS NULL"
        " AND installment_id IS NULL ORDER BY description_normalized,account_id,posted_on,id",
        (month,),
    ).fetchall()


def _previous(month: str, back: int) -> str:
    year, number = int(month[:4]), int(month[5:])
    index = year * 12 + number - 1 - back
    return f"{index // 12:04d}-{index % 12 + 1:02d}"


def _day(iso: str) -> str:
    return f"{iso[8:10]}/{iso[5:7]}"


def _duplicates(charges: list[sqlite3.Row]) -> list[MonthAlert]:
    alerts: list[MonthAlert] = []
    last: dict[tuple[str, int, int], sqlite3.Row] = {}
    for row in charges:
        key = (row["name"], row["account_id"], row["cents"])
        before = last.get(key)
        last[key] = row
        if before is None:
            continue
        gap = (date.fromisoformat(row["posted_on"]) - date.fromisoformat(before["posted_on"])).days
        if gap <= DUPLICATE_WINDOW_DAYS:
            name = _name(row["name"])
            alerts.append(
                MonthAlert(
                    "cobranca_duplicada",
                    f"A {name} cobrou duas vezes {_brl(row['cents'])},"
                    f" em {_day(before['posted_on'])} e {_day(row['posted_on'])}.",
                )
            )
    return alerts


def _raised(con: sqlite3.Connection, month: str, charges: list[sqlite3.Row]) -> list[MonthAlert]:
    # Assinatura: uma cobrança por mês, com o mesmo valor nos dois meses anteriores.
    def single(rows: list[sqlite3.Row]) -> dict[tuple[str, int], int | None]:
        found: dict[tuple[str, int], int | None] = {}
        for row in rows:
            key = (row["name"], row["account_id"])
            found[key] = None if key in found else row["cents"]
        return found

    now = single(charges)
    last = single(_charges(con, _previous(month, 1)))
    before = single(_charges(con, _previous(month, 2)))
    alerts = []
    for key, cents in now.items():
        old = last.get(key)
        if cents is None or old is None or before.get(key) != old or cents <= old:
            continue
        name = _name(key[0])
        alerts.append(
            MonthAlert(
                "assinatura_subiu",
                f"A {name} subiu de {_brl(old)} para {_brl(cents)}.",
            )
        )
    return alerts


def month_alerts(conn: sqlite3.Connection, month: str) -> list[MonthAlert]:
    charges = _charges(conn, month)
    return _duplicates(charges) + _raised(conn, month, charges)
