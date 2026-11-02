"""Leituras da tela de transferências (F-2): pontas na sugestão e lista das confirmadas."""

from tests.test_money_api import HEADERS, post  # noqa: F401
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.test_money_links_api import accounts, transfer
from tests.test_money_links_followups import tx

client = money_client
db_path = money_db_path


def test_suggestion_carries_both_legs(client):
    accounts(client)
    out, incoming = tx(client, -1000), tx(client, 1000, "receita", account_id=2)
    [item] = [
        s
        for s in client.get("/api/money/transfer-suggestions").json()
        if s["out_transaction_id"] == out["id"]
    ]
    assert item["out_leg"]["id"] == out["id"]
    assert item["out_leg"]["revision"] == out["revision"]
    assert item["out_leg"]["posted_on"] == out["posted_on"]
    assert item["in_leg"]["id"] == incoming["id"]


def test_confirmed_transfers_listed_with_legs_and_gone_after_unlink(client):
    accounts(client)
    assert client.get("/api/money/transfers").json() == []
    first = transfer(client, tx(client, -1000), tx(client, 1000, "receita", account_id=2))
    second = transfer(client, tx(client, -2000))
    listed = client.get("/api/money/transfers").json()
    assert [t["id"] for t in listed] == [second["id"], first["id"]]
    assert listed[0]["in_leg"] is None
    assert listed[0]["out_leg"]["kind"] == "transferencia"
    assert listed[1]["in_leg"]["amount_cents"] == 1000
    assert listed[1]["revision"] == first["revision"]
    assert [t["id"] for t in client.get("/api/money/transfers?limit=1&offset=1").json()] == [
        first["id"]
    ]
    response = client.delete(
        f"/api/money/transfers/{first['id']}?expected_revision={first['revision']}",
        headers=HEADERS,
    )
    assert response.status_code == 204
    assert [t["id"] for t in client.get("/api/money/transfers").json()] == [second["id"]]
