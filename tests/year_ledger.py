"""Ano fictício com cerca de 1.100 lançamentos, para os testes e as capturas do Ano.

`python -m tests.year_ledger <cenário> <pasta>` escreve o JSON de `/api/rituals/years/2026`.
"""

import random
import sqlite3
import sys
from contextlib import closing
from datetime import UTC, date, datetime
from pathlib import Path

from app.db import get_conn, init_db
from app.services.rituals import month as month_service
from app.services.rituals.year import year_view
from core import clock

TODAY = date(2026, 11, 29)
INSTANT = datetime(2026, 11, 29, 12, tzinfo=UTC)
# categoria: (lançamentos por mês, valor médio em centavos, meses, lojas)
ROUTINE = {
    "Moradia": (1, 145_000, range(1, 12), ("ALUGUEL JARDIM",)),
    "Mercado": (22, 3_000, range(1, 12), ("MERCADO FLOR DO VALE", "QUITANDA IPE", "EMPORIO LAGO")),
    "Restaurantes": (20, 2_500, range(1, 12), ("IFD*CANTINA SOL", "PADARIA NORTE", "BK *102")),
    "Transporte": (18, 2_000, range(1, 12), ("POSTO SERRA", "METRO CIDADE")),
    "Assinaturas": (4, 3_200, range(1, 12), ("FILMES EM CASA", "MUSICA CLARA")),
    "Lazer": (4, 4_500, range(1, 12), ("CINE PRACA",)),
    "IA e software": (2, 5_500, range(1, 12), ("DL *NUVEM IA",)),
    "Internet e celular": (2, 6_000, range(1, 12), ("FIBRA CENTRAL",)),
    "Saúde": (3, 8_000, (2, 5, 6, 10), ("DROGARIA LUZ",)),
    "Viagens": (6, 120_000, (7,), ("POUSADA DA SERRA", "VIACAO AZUL")),
    "Presentes": (2, 9_000, (5, 11), ("FLORICULTURA RAMO",)),
    "Educação": (1, 24_000, (2, 3, 4, 8, 9), ("ESCOLA DE CERAMICA",)),
    "Impostos": (1, 64_000, (1, 2, 3), ("IPTU MUNICIPAL",)),
    "Animais": (2, 7_000, (3, 6, 9), ("PET QUINTAL",)),
    "Passeio da turma": (1, 12_000, (8,), ("CHACARA BOA VISTA",)),
}
SHOPS = {
    "Eletrônicos": ("TECNO CEDRO", "PONTO AZULAO"),
    "Roupas e acessórios": ("MODA LAGUNA", "SAPATARIA PASSO"),
    "Compras diversas": ("LOJA TREVO", "BAZAR ONZE", "MAGAZINE PIPA"),
    "Casa e manutenção": ("CASA TIJOLO", "MOVEIS JACARE"),
}


def add(con, month, day, cents, *, kind="despesa", text, category=None, state="revisado", **extra):
    values = {
        "account_id": 2 if kind == "despesa" else 1,
        "posted_on": f"{month}-{day:02d}",
        "competence_month": month,
        "amount_cents": cents,
        "kind": kind,
        "description_original": text,
        "description_normalized": text.upper(),
        "category_id": category,
        "review_state": state,
        "source": "manual",
        "content_key": "sintetico",
        **extra,
    }
    return con.execute(
        f"INSERT INTO [transaction]({','.join(values)}) VALUES({','.join('?' * len(values))})",
        tuple(values.values()),
    ).lastrowid


def seed(con: sqlite3.Connection, months: int = 11, missing: int | None = None) -> None:
    chance = random.Random(2026)
    con.execute(
        "INSERT INTO account(name,kind,currency,opening_date) VALUES"
        "('Conta fictícia','corrente','BRL','2026-01-01')"
    )
    con.execute(
        "INSERT INTO account(name,kind,currency,opening_date,closing_day,due_day) VALUES"
        "('Cartão fictício','cartao','BRL','2026-01-01',24,1)"
    )
    ids = dict(con.execute("SELECT name,id FROM category").fetchall())
    for name in [*ROUTINE, *SHOPS]:
        if name not in ids:
            ids[name] = con.execute(
                "INSERT INTO category(name,type) VALUES(?,'despesa')", (name,)
            ).lastrowid
    for number in range(1, months + 1):
        month = f"2026-{number:02d}"
        income = 620_000 + 35_000 * (number % 3) + (180_000 if number == 11 else 0)
        add(con, month, 5, income, kind="receita", text="SALARIO", category=ids["Salário"])
        if number == missing:
            continue
        for name, (count, average, active, places) in ROUTINE.items():
            for index in range(count if number in active else 0):
                cents = -round(average * chance.uniform(0.75, 1.25))
                add(
                    con,
                    month,
                    chance.randint(1, 28),
                    cents,
                    text=places[index % len(places)],
                    category=ids[name],
                )
        add(con, month, 6, -300_000, kind="transferencia", text="PAGAMENTO DA FATURA")
        if number in (5, 10, 11):
            for day in (7, 14, 21):
                add(con, month, day, -8_900, text=f"LOJA SEM NOME {day}")
        if number >= 10:
            for day in range(1, 13):
                add(con, month, day, -5_000, text="A CONFERIR", state="pendente")
        if number == 6:
            bought = add(con, month, 9, -25_900, text="MODA LAGUNA", category=ids["Lazer"])
            add(
                con,
                month,
                12,
                25_900,
                kind="estorno",
                text="ESTORNO MODA LAGUNA",
                category=ids["Lazer"],
                reversal_of_id=bought,
            )
    for index in range(72):
        name = list(SHOPS)[index % len(SHOPS)]
        shop = SHOPS[name][index % len(SHOPS[name])]
        count = (2, 3, 4, 5, 6)[index % 5]
        first = index % 14 - 2
        amount = round(chance.uniform(2_500, 9_500))
        purchase = con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality,"
            "first_month) VALUES(2,?,?,'informado',?)",
            (shop, count, _month(first)),
        ).lastrowid
        for number in range(1, count + 1):
            month = _month(first + number - 1)
            posted = "2026-01" <= month <= f"2026-{months:02d}"
            installment = con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(?,?,?,?,'informado',?)",
                (purchase, number, month, amount, "lancada" if posted else "prevista"),
            ).lastrowid
            if posted and month != f"2026-{missing or 0:02d}":
                add(
                    con,
                    month,
                    10 + index % 18,
                    -amount,
                    text=f"{shop} *{4100 + index} (Parcela {number:02d} de {count:02d})",
                    category=ids[name],
                    installment_id=installment,
                )


def _month(number: int) -> str:
    return f"{2026 + (number - 1) // 12:04d}-{(number - 1) % 12 + 1:02d}"


def close_months(con: sqlite3.Connection, months: list[str]) -> None:
    for month in months:
        view = month_service.get_month(con, month)
        body = month_service.MonthReviewIn(
            expected_revision=0, account_ids=view.account_ids, invoice_ids=[]
        )
        month_service.review_month(con, month, body)
        month_service.close_month(con, month, 1)


def main() -> None:
    scenario, folder = sys.argv[1], Path(sys.argv[2])
    clock.now = INSTANT.astimezone
    path = folder / f"{scenario}.db"
    init_db(path)
    with closing(get_conn(path)) as con:
        if scenario != "vazio":
            months = {"cheio": 11, "faltando": 11, "poucos": 2}[scenario]
            with con:
                seed(con, months, 3 if scenario == "faltando" else None)
            close_months(con, [f"2026-{n:02d}" for n in (1, 2, 4, 6, 7, 8, 9) if n <= months])
        today = date(2026, 2, 20) if scenario == "poucos" else TODAY
        text = year_view(con, 2026, today).model_dump_json()
    (folder / f"{scenario}.json").write_text(text, encoding="utf-8")


if __name__ == "__main__":
    main()
