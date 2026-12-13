"""GET /api/money/recurring-spend: o que entra na conta e o contrato da tela."""

from contextlib import closing
from datetime import date

from app.db import get_conn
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
            "ledger_month": "2026-11",
        }
    ]
    assert body["monthly_cents"] == 4745
