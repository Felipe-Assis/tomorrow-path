"""Leituras da tela de transferências (F-2): pontas na sugestão e lista das confirmadas."""

from contextlib import closing

from app.db import get_conn
from tests.test_money_api import CORRENTE, HEADERS, post  # noqa: F401
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.test_money_links_api import accounts, invoice, transfer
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
    assert listed[0]["out_leg"]["amount_cents"] == -2000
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


# Correção das revisões da F-2 (código: achados 1 a 4).

LEG_FIELDS = {
    "id",
    "account_id",
    "posted_on",
    "competence_month",
    "description_original",
    "amount_cents",
    "revision",
}


def payment_leg(db_path, amount, account_id=1, description="PAGAMENTO DE FATURA"):
    # Lançamento de transferência só nasce pela importação: aqui entra por SQL, já reconhecido.
    with closing(get_conn(db_path)) as con:
        cursor = con.execute(
            "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
            " description_original, description_normalized, review_state, source, content_key)"
            " VALUES (?, '2026-10-20', '2026-10', ?, 'transferencia', ?, ?, 'pendente', 'manual',"
            " 'k')",
            (account_id, amount, description, description),
        )
        con.commit()
    return {"id": cursor.lastrowid, "revision": 1, "amount_cents": amount}


def test_legs_carry_only_what_the_screen_uses(client):
    accounts(client)
    out, incoming = tx(client, -1000), tx(client, 1000, "receita", account_id=2)
    [item] = client.get("/api/money/transfer-suggestions").json()
    assert set(item["out_leg"]) == LEG_FIELDS
    assert set(item["in_leg"]) == LEG_FIELDS
    transfer(client, out, incoming)
    [listed] = client.get("/api/money/transfers").json()
    assert set(listed["out_leg"]) == LEG_FIELDS
    assert set(listed["in_leg"]) == LEG_FIELDS


def test_pair_from_checking_to_card_is_a_payment_that_settles_the_invoice(client, db_path):
    accounts(client)
    bill = invoice(client)
    out = payment_leg(db_path, -431280)
    incoming = payment_leg(db_path, 431280, account_id=2, description="PAGAMENTO RECEBIDO")
    found = client.get("/api/money/transfer-suggestions").json()
    [both] = [s for s in found if s["out_leg"] and s["in_leg"]]
    assert both["reason"] == "pagamento_fatura"
    assert both["invoice_candidates"] == [
        {
            "id": bill["id"],
            "competence_month": "2026-10",
            "due_on": "2026-11-01",
            "informed_total_cents": 431280,
        }
    ]
    # As pontas também aparecem sozinhas nas sugestões reconhecidas: o par não é inequívoco.
    assert both["ambiguous"] is True
    transfer(client, out, incoming, kind="pagamento_fatura", invoice_id=bill["id"])
    paid = client.get(f"/api/money/invoices/{bill['id']}").json()
    assert (paid["paid_cents"], paid["payment_status"]) == (431280, "paga")
    assert client.get("/api/money/transfer-suggestions").json() == []


def test_invoice_candidates_ignore_how_many_invoices_exist(client, db_path):
    accounts(client)
    # 501 faturas antigas do mesmo cartão vêm antes na ordem de competência.
    with closing(get_conn(db_path)) as con:
        con.executemany(
            "INSERT INTO invoice(account_id, competence_month, closes_on, due_on, statement_status)"
            " VALUES (2, ?, '1980-01-24', '1980-02-01', 'fechada')",
            [(f"{1960 + n // 12}-{n % 12 + 1:02d}",) for n in range(501)],
        )
        con.commit()
    october = invoice(client)
    early = post(
        client,
        "/api/money/invoices",
        dict(account_id=2, competence_month="2026-09", due_on="2026-10-28"),
    )
    payment_leg(db_path, -431280)
    [item] = client.get("/api/money/transfer-suggestions").json()
    assert item["reason"] == "pagamento_fatura"
    assert [c["id"] for c in item["invoice_candidates"]] == [early["id"], october["id"]]


def test_ambiguity_is_judged_on_the_whole_set_before_the_page(client, db_path):
    accounts(client)
    post(client, "/api/money/accounts", {**CORRENTE, "name": "Outra"})
    rows = []
    for n in range(99):
        rows += [(1, -(1000 + n), "despesa"), (3, 1000 + n, "receita")]
    # A última saída tem duas entradas candidatas; a segunda só cabe na página seguinte.
    rows += [(1, -5000, "despesa"), (3, 5000, "receita"), (3, 5000, "receita")]
    with closing(get_conn(db_path)) as con:
        con.executemany(
            "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
            " description_original, description_normalized, review_state, source, content_key)"
            " VALUES (?, '2026-10-20', '2026-10', ?, ?, 'PIX', 'PIX', 'pendente',"
            " 'manual', 'k')",
            rows,
        )
        con.commit()
    first = client.get("/api/money/transfer-suggestions?limit=100").json()
    second = client.get("/api/money/transfer-suggestions?limit=100&offset=100").json()
    assert (len(first), len(second)) == (100, 1)
    assert [s["ambiguous"] for s in first] == [False] * 99 + [True]
    assert second[0]["ambiguous"] is True
    assert second[0]["out_transaction_id"] == first[-1]["out_transaction_id"]
