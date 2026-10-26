from contextlib import closing

from app.db import get_conn
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.test_money_api import patch
from tests.test_money_limits import category, put_limit

client = money_client
db_path = money_db_path


def test_reparent_cannot_overlap_limits(client):
    parent = category(client)
    child = category(client)
    assert put_limit(client, parent, 100).status_code == 200
    assert put_limit(client, child, 100).status_code == 200
    result = patch(
        client, f"/api/money/categories/{child}", {"expected_revision": 1, "parent_id": parent}, 409
    )
    assert result["code"] == "limit_overlap"


def test_future_appendix_commitments_are_not_transactions(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date) VALUES('Sintética','cartao','2026-01-01')"
        )
        con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality)"
            " VALUES(1,'Sintética',3,'estimado')"
        )
        for number, month in enumerate(["2026-11", "2027-01", "2027-03"], 1):
            con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                " quality,state)"
                " VALUES(1,?,?,98000,'estimado','prevista')",
                (number, month),
            )
    result = client.get("/api/money/installments?from=2026-11&to=2027-03")
    assert sum(i["committed_cents"] for i in result.json()) == 294000
    flow = client.get("/api/money/limits?month=2026-11")
    assert flow.status_code == 200
    assert flow.json()["flow"]["saidas_cents"] == 0
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
            "description_original,description_normalized,review_state,source,content_key,installment_id)"
            " VALUES(1,'2026-11-10','2026-11',-98000,'despesa','Sintética','SINTÉTICA',"
            "'revisado','manual','parcela',1)"
        )
        con.execute("UPDATE installment SET state='lancada' WHERE id=1")
    items = client.get("/api/money/installments?from=2026-11&to=2027-03").json()
    assert sum(i["obligation_cents"] for i in items) == 294000
    assert sum(i["committed_cents"] for i in items) == 196000
    assert client.get("/api/money/limits?month=2026-11").json()["flow"]["saidas_cents"] == 98000
