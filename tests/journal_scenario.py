"""Respostas do Diário para os e2e: um ano fictício, gravado num banco descartável.

Uso: `python -m tests.journal_scenario <cenário>`; escreve um JSON com a visão,
as semanas e os dias.
O banco compartilhado dos e2e fica de fora, para não mudar o que os outros testes esperam.
"""

import json
import random
import sqlite3
import sys
import tempfile
from contextlib import closing
from datetime import date, timedelta
from pathlib import Path

from app.db import get_conn, init_db
from app.services.rituals.journal import journal_day, journal_view, journal_weeks

TODAY = date(2026, 12, 2)
UNTIL = date(2026, 11, 29)
SHEET_DAYS = 100
STORES = (
    ("PADARIA GIRASSOL", "Restaurantes", 900, 2600, 5),
    ("MERCADO FLOR DO VALE", "Mercado", 3200, 9800, 4),
    ("CANTINA DO PORTO", "Restaurantes", 3400, 7800, 2),
    ("PAG*TAXI JA", "Transporte", 1100, 2900, 3),
    ("FARMACIA SERENA", "Saúde", 1900, 6400, 1),
    ("LIVRARIA FAROL", "Lazer", 3100, 8900, 1),
    ("CINE AURORA", "Lazer", 3000, 6000, 1),
    ("QUITANDA BEIRA RIO", None, 1200, 4100, 1),
)
LINES = {
    date(2026, 11, 5): "Choveu forte. Fiquei em casa com o livro.",
    date(2026, 11, 21): "Almoço comprido; voltamos a pé pela orla.",
    date(2026, 11, 28): "Feira cedo e o resto do dia sem pressa.",
}


class Year:
    def __init__(self, con: sqlite3.Connection) -> None:
        self.con = con
        self.random = random.Random(2026)
        self.categories = {row[1]: row[0] for row in con.execute("SELECT id,name FROM category")}
        con.execute(
            "INSERT INTO account(name,kind,opening_date,closing_day,due_day)"
            " VALUES('Cartão sintético','cartao','2025-01-01',28,5)"
        )

    def buy(self, day, cents, text, category=None, *, state="revisado", installment=None):
        self.con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
            "description_original,description_normalized,category_id,review_state,source,"
            "installment_id,content_key) VALUES(1,?,?,?,'despesa',?,?,?,?,'pdf',?,'sintetico')",
            (
                day.isoformat(), day.isoformat()[:7], -cents, text, text,
                self.categories.get(category), state, installment,
            ),
        )  # fmt: skip

    def split(self, day, cents, text, category, count, seen):
        """Compra parcelada da qual só as `seen` primeiras parcelas foram importadas."""
        purchase = self.con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality)"
            " VALUES(1,?,?,'estimado')",
            (text, count),
        ).lastrowid
        for number in range(1, seen + 1):
            installment = self.con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(?,?,'2026-11',?,'informado','lancada')",
                (purchase, number, cents),
            ).lastrowid
            label = f"{text} (Parcela {number:02} de {count:02})"
            self.buy(day, cents, label, category, installment=installment)

    def days(self, start=date(2025, 12, 1), until=UNTIL):
        return [start + timedelta(days=n) for n in range((until - start).days + 1)]

    def fill(self, per_day=3, *, state="revisado", scale=lambda day, category: 1.0, until=UNTIL):
        weights = [store[4] for store in STORES]
        for day in self.days(until=until):
            for text, category, low, high, _ in self.random.choices(STORES, weights, k=per_day):
                cents = int(self.random.randint(low, high) * scale(day, category))
                self.buy(day, cents, text, category, state=state)

    def life(self):
        for day, line in LINES.items():
            self.con.execute(
                "INSERT INTO day_close(local_date,state,diary,mood,closed_at)"
                " VALUES(?,'encerrado',?,'leve','2026-12-01T00:00:00Z')",
                (day.isoformat(), line),
            )
        self.con.execute(
            "INSERT INTO habit(name,frequency_n,frequency_days,period_anchor,frequency_segments,"
            "start_date,created_at,updated_at)"
            " VALUES('Caminhada',1,1,'2026-01-01',"
            """'[{"start":"2026-01-01","n":1,"d":1}]','2026-01-01',"""
            "'2026-01-01T12:00:00Z','2026-01-01T12:00:00Z')"
        )
        self.con.executemany(
            "INSERT INTO habit_record(habit_id,local_date,result,recorded_at)"
            " VALUES(1,?,'feito','2026-12-01T12:00:00Z')",
            [(day.isoformat(),) for day in self.days(date(2026, 11, 1)) if day.day % 3 == 0],
        )
        self.con.execute(
            "INSERT INTO sleep_night(wake_date,bed_at,wake_at,source,recorded_at) VALUES"
            "('2026-11-21','2026-11-20T23:20:00-03:00','2026-11-21T07:00:00-03:00','manual',"
            "'2026-11-21T07:05:00-03:00')"
        )
        self.con.execute("UPDATE settings SET sleep_enabled=1")
        self.con.execute("INSERT INTO life_area(name) VALUES('Estudo')")
        self.con.execute(
            "INSERT INTO goal(area_id,title,unit,start_date,target,initial_value,tolerance,state,"
            "contribution_cents) VALUES(1,'Ler 12 livros','livro','2026-01-01','12','0','0',"
            "'concluida',0)"
        )
        self.con.execute(
            "INSERT INTO goal_state_event(goal_id,from_state,to_state,happened_at,operation_id)"
            " VALUES(1,'ativa','concluida','2026-11-13T13:00:00+00:00','op')"
        )
        self.con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")


def semanas(year: Year) -> None:
    """Semana fora do costume, sábado caro e mês concentrado, com dias encerrados."""

    def scale(day, _category):
        return (3.5 if day.weekday() == 5 else 0.8) * (2.4 if day > date(2026, 11, 22) else 1)

    year.fill(scale=scale)
    year.split(date(2026, 11, 21), 8990, "CASA TIJOLO", "Casa e manutenção", 3, 1)
    year.life()


def fatura(year: Year) -> None:
    """Só a fatura importada, nenhum dia encerrado: lugar, compras pequenas e categoria."""

    def scale(day, category):
        if category == "Restaurantes":
            return 1.7 if day >= date(2026, 9, 1) else 0.8
        return 1.0

    year.categories[None] = year.categories["Presentes"]
    # A folha da semana tem um dia sem compra, para o contorno aparecer.
    year.fill(scale=scale, until=date(2026, 11, 30))
    year.con.execute("DELETE FROM [transaction] WHERE posted_on IN ('2026-11-18','2026-11-25')")


def revisar(year: Year) -> None:
    """Quase tudo ainda para revisar, e a importação parou em novembro."""
    year.fill(2, state="pendente", until=date(2026, 11, 20))
    for day in (date(2026, 11, 3), date(2026, 11, 11)):
        year.buy(day, 4200, "CANTINA DO PORTO", "Restaurantes")


def pouco(year: Year) -> None:
    """Duas semanas: nada chega ao mínimo, e a manchete é um fato. Um dia só tem estorno."""
    for n, day in enumerate(year.days(date(2026, 11, 16))):
        if n % 4 != 2:
            year.buy(day, 2800 + 700 * n, f"LOJA {'ABCDEFGHIJKLMN'[n]}X SINTETICA", "Lazer")
    year.con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,review_state,source,content_key)"
        " VALUES(1,'2026-11-18','2026-11',2000,'estorno','CINE AURORA','CINE AURORA','revisado',"
        "'pdf','sintetico')"
    )


def vazio(year: Year) -> None:
    """Nada gravado."""


SCENARIOS = {item.__name__: item for item in (semanas, fatura, revisar, pouco, vazio)}


def answers(scenario: str) -> dict[str, object]:
    with tempfile.TemporaryDirectory(prefix="diario-") as folder:
        path = Path(folder) / "diario.db"
        init_db(path)
        with closing(get_conn(path)) as con:
            with con:
                SCENARIOS[scenario](Year(con))
            view = journal_view(con, TODAY)
            # Folhas só dos últimos dias: os testes não abrem as outras.
            days = [TODAY - timedelta(days=back) for back in range(SHEET_DAYS)]
            return {
                "entries": con.execute("SELECT count(*) FROM [transaction]").fetchone()[0],
                "view": view.model_dump(mode="json"),
                "weeks": {
                    item.month: [
                        week.model_dump(mode="json")
                        for week in journal_weeks(con, TODAY, item.month)
                    ]
                    for item in view.months
                },
                "days": {
                    day.isoformat(): journal_day(con, TODAY, day).model_dump(mode="json")
                    for day in days
                },
            }


if __name__ == "__main__":
    sys.stdout.buffer.write(json.dumps(answers(sys.argv[1])).encode())
