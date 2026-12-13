"""GET /api/money/recurring-spend: o que entra na conta e o contrato da tela."""

from contextlib import closing
from datetime import date

from app.db import get_conn
from app.services.money.recurring_spend import overview
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path
from tests.test_money_recurring import ACCOUNTS, add, category, months

URL = "/api/money/recurring-spend"


def test_empty_database(client):
    response = client.get(URL)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {
        "months": [],
        "monthly_cents": 0,
        "lines": [],
        "pending_count": 0,
        "pending_month": None,
        "refund_count": 0,
        "refund_month": None,
    }


def test_only_reviewed_spending_enters_by_purchase_date(client, db_path, monkeypatch):
    monkeypatch.setattr("app.services.rituals.calendar.today", lambda: date(2026, 11, 9))
    with closing(get_conn(db_path)) as con:
        con.executescript(ACCOUNTS)
        streaming = category(con, "Streaming")
        add(con, "2026-06-20", desc="Ponta")
        add(con, "2026-11-02", desc="Ponta")
        # A mesma fatura traz duas compras de meses diferentes: vale a data de cada uma.
        add(con, "2026-07-30", account=2, category_id=streaming, competence_month="2026-09")
        add(con, "2026-08-30", account=2, category_id=streaming, competence_month="2026-09")
        last = add(con, "2026-10-01", account=2, category_id=streaming, competence_month="2026-11")
        # O estorno ligado desconta da compra, mesmo lançado depois e com outra descrição.
        add(con, "2026-11-03", 990, desc="Crédito", account=2, kind="estorno", reversal_of_id=last)
        days = ["2026-08-05", "2026-09-05", "2026-10-05"]
        # IOF sem compra ligada também fica fora; IOFLEX é só uma loja com nome parecido.
        months(con, days, -15, desc="IOF COMPRA INTERNACIONAL")
        months(con, days, -15, desc="IOF COMPRA INTERNACIONAL", review_state="pendente", account=2)
        months(con, days, -2000, desc="IOFLEX")
        con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality)"
            " VALUES(2,'Geladeira',3,'estimado')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
            "quality,state) VALUES(1,1,'2026-08',5000,'estimado','lancada')"
        )
        add(con, "2026-03-05", -5000, desc="Geladeira", account=2, installment_id=1)
        months(con, days, desc="Reserva", kind="transferencia")
        months(con, days, desc="Dólar", account=3)
        months(con, days, desc="Anulado", voided_at="2026-10-20T00:00:00Z")
        add(con, "2026-10-01", -15, account=2, category_id=streaming, iof_of_id=last)
        months(con, days, desc="Academia", review_state="pendente")
        con.commit()
    body = client.get(URL).json()
    assert body["months"] == ["2026-07", "2026-08", "2026-09", "2026-10"]
    assert (body["pending_count"], body["pending_month"]) == (3, "2026-08")
    assert [(line["group"], line["name"]) for line in body["lines"]] == [
        ("fixo", "IOFLEX"),
        ("habito", "NETFLIX"),
    ]
    assert body["lines"][1:] == [
        {
            "group": "habito",
            "name": "NETFLIX",
            "category_id": streaming,
            "category_name": "Streaming",
            "monthly_cents": 2745,
            "average_cents": 2745,
            "total_cents": 10980,
            "month_cents": [3990, 3990, 0, 3000],
            "change_cents": None,
            "change_month": None,
            "stopped": False,
            "month_ledgers": [["2026-09"], ["2026-09"], [], ["2026-11"]],
            "stores": [],
        }
    ]
    assert body["monthly_cents"] == 4745


def seeded(db_path, monkeypatch):
    monkeypatch.setattr("app.services.rituals.calendar.today", lambda: date(2026, 11, 9))
    con = get_conn(db_path)
    con.executescript(ACCOUNTS)
    return con


def test_duplicate_charge_given_back_keeps_the_fixed_value(client, db_path, monkeypatch):
    with closing(seeded(db_path, monkeypatch)) as con:
        months(con, ["2026-06-10", "2026-07-10", "2026-08-10", "2026-09-10", "2026-10-10"])
        copy = add(con, "2026-09-11")
        add(con, "2026-09-15", 3990, desc="Crédito", kind="estorno", reversal_of_id=copy)
        add(con, "2026-11-02", desc="Ponta")
        con.commit()
    [line] = client.get(URL).json()["lines"]
    assert (line["group"], line["month_cents"]) == ("fixo", [3990] * 4)


def test_window_ends_where_the_statements_end(client, db_path, monkeypatch):
    with closing(seeded(db_path, monkeypatch)) as con:
        months(con, [f"2026-{month:02d}-10" for month in range(1, 8)], account=2)
        # Só uma transferência em agosto: o cartão tem movimento, mesmo sem gasto.
        add(con, "2026-08-04", 100, desc="Pagamento", account=2, kind="transferencia")
        add(con, "2026-10-01", desc="Anulado", account=2, voided_at="2026-10-20T00:00:00Z")
        # Conta em dólar não tem gasto nesta tela e não segura a janela.
        add(con, "2026-07-01", desc="Dólar", account=3)
        add(con, "2026-11-03", -800, desc="Café")
        con.commit()
    body = client.get(URL).json()
    assert body["months"][-1] == "2026-07"
    assert [line["stopped"] for line in body["lines"]] == [False]


def test_old_pending_counts_until_the_window_is_full(client, db_path, monkeypatch):
    with closing(seeded(db_path, monkeypatch)) as con:
        add(con, "2025-12-10", review_state="pendente")
        add(con, "2026-02-10", desc="Ponta")
        add(con, "2026-11-02", desc="Ponta")
        con.commit()
        # Revisar a pendência antiga ainda pode abrir meses na janela.
        assert client.get(URL).json()["pending_month"] == "2025-12"
        add(con, "2025-01-10", desc="Ponta")
        con.commit()
        add(con, "2025-10-10", review_state="pendente")
        con.commit()
    body = client.get(URL).json()
    assert len(body["months"]) == 12
    assert (body["pending_count"], body["pending_month"]) == (1, "2025-12")


def test_ambiguous_refund_is_counted_for_review(client, db_path, monkeypatch):
    with closing(seeded(db_path, monkeypatch)) as con:
        days = ["2026-07-10", "2026-08-10", "2026-09-10", "2026-10-10"]
        for name in ("Streaming", "Lazer"):
            own = category(con, name)
            for day in days:
                add(con, day, category_id=own, content_key=name + day)
        add(con, "2026-09-20", 500, desc="Estorno Netflix", kind="estorno")
        add(con, "2026-11-02", desc="Ponta")
        con.commit()
    body = client.get(URL).json()
    assert (body["refund_count"], body["refund_month"]) == (1, "2026-09")
    assert [line["total_cents"] for line in body["lines"]] == [11970, 11970]


def test_cost_grows_with_the_number_of_transactions_not_its_square(db_path):
    """Conta as instruções do SQLite, que não dependem da máquina, com 1x e 4x os lançamentos."""

    def steps(con):
        count = 0

        def tick():
            nonlocal count
            count += 1

        con.set_progress_handler(tick, 100)
        overview(con, date(2026, 11, 9))
        con.set_progress_handler(None, 0)
        return count

    def fill(con, start, stop):
        con.executemany(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
            "description_original,description_normalized,review_state,source,content_key)"
            " VALUES(1,?,?,-1000,'despesa',?,?,'revisado','manual',?)",
            [
                (f"2026-{n % 10 + 1:02d}-10", f"2026-{n % 10 + 1:02d}", name, name, name)
                for n in range(start, stop)
                for name in [f"LOJA N{n}"]
            ],
        )
        con.commit()

    with closing(get_conn(db_path)) as con:
        con.executescript(ACCOUNTS)
        fill(con, 0, 500)
        small = steps(con)
        fill(con, 500, 2000)
        assert steps(con) < 6 * small
