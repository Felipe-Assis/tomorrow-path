import json
from contextlib import closing
from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient

from app.db import get_conn, init_db
from app.main import create_app
from app.settings import Settings
from tests.test_money_api import CARTAO, HEADERS, STEAM, patch, post

TODAY = datetime.fromisoformat("2026-10-26T12:00:00+00:00")
MONTH_URL = "/api/rituals/months/2026-10"


@pytest.fixture
def db_path(tmp_path):
    path = tmp_path / "invoices.db"
    init_db(path)
    return path


@pytest.fixture
def client(tmp_path, db_path, monkeypatch):
    from core import clock

    monkeypatch.setattr(clock, "now", TODAY.astimezone)
    app = create_app(Settings(app_db_path=db_path, frontend_dist_path=tmp_path))
    # O banco já foi iniciado, então o cliente não precisa ligar jobs do lifespan.
    client = TestClient(app, base_url="http://127.0.0.1:8792")
    try:
        yield client
    finally:
        client.close()


def card_with_invoice(client, currency, total):
    card = post(
        client,
        "/api/money/accounts",
        {**CARTAO, "name": f"Cartão {currency}", "currency": currency},
    )
    invoice = post(
        client,
        "/api/money/invoices",
        {"account_id": card["id"], "competence_month": "2026-10", "informed_total_cents": total},
    )
    return card, invoice


@pytest.mark.parametrize("include_brl", [False, True])
def test_live_invoices_use_account_currency_and_keep_lines_separate(client, include_brl):
    card, usd = card_with_invoice(client, "USD", 2200)
    for day, amount, kind, description in [
        (20, -2500, "despesa", "Compra em dólar"),
        (21, 500, "estorno", "Estorno em dólar"),
    ]:
        post(
            client,
            "/api/money/transactions",
            {
                "account_id": card["id"],
                "invoice_id": usd["id"],
                "posted_on": date(2026, 10, day).isoformat(),
                "amount_cents": amount,
                "kind": kind,
                "description": description,
            },
        )
    expected_today = [(usd["id"], "USD", 2000)]
    expected_invoices = [(usd["id"], "USD", 2200)]

    if include_brl:
        card, brl = card_with_invoice(client, "BRL", 10915)
        post(
            client,
            "/api/money/transactions",
            {**STEAM, "account_id": card["id"], "invoice_id": brl["id"]},
        )
        brl_detail = client.get(f"/api/money/invoices/{brl['id']}").json()
        original = brl_detail["items"][0]
        assert (
            original["amount_cents"],
            original["original_currency"],
            original["original_minor_units"],
        ) == (-10915, "USD", 1999)
        expected_today.append((brl["id"], "BRL", 10915))
        expected_invoices.append((brl["id"], "BRL", 10915))

    detail = client.get(f"/api/money/invoices/{usd['id']}").json()
    assert (detail["currency"], detail["items_total_cents"], detail["remaining_cents"]) == (
        "USD",
        2000,
        2200,
    )
    listed = client.get("/api/money/invoices").json()
    assert [
        (i["id"], i["currency"], i["informed_total_cents"]) for i in listed
    ] == expected_invoices
    today = client.get("/api/rituals/today").json()
    assert [(i["id"], i["currency"], i["total_cents"]) for i in today["invoices"]] == expected_today
    assert today["free_today"] is None


def test_legacy_closed_snapshot_with_invoice_preserves_the_record(client, db_path):
    card, invoice = card_with_invoice(client, "USD", 0)
    invoice_url = f"/api/money/invoices/{invoice['id']}"
    patch(client, invoice_url, {"expected_revision": invoice["revision"], "reconcile": True})
    reviewed = post(
        client,
        f"{MONTH_URL}/review",
        {"expected_revision": 0, "account_ids": [card["id"]], "invoice_ids": [invoice["id"]]},
        status=200,
    )
    closed = post(
        client, f"{MONTH_URL}/close", {"expected_revision": reviewed["revision"]}, status=200
    )
    assert closed["invoices"][0]["currency"] == "USD"
    post(
        client,
        f"{MONTH_URL}/reopen",
        {"expected_revision": closed["revision"], "reason": "Preparar carga sintética legada"},
        status=200,
    )
    with closing(get_conn(db_path)) as con, con:
        legacy = json.loads(con.execute("SELECT snapshot_json FROM month_close").fetchone()[0])
        del legacy["invoices"][0]["currency"]
        raw = json.dumps(legacy, ensure_ascii=False)
        con.execute(
            "UPDATE month_close SET state = 'fechado', snapshot_json = ?, closed_at = ?",
            (raw, closed["closed_at"]),
        )

    found = client.get(MONTH_URL).json()
    assert found["state"] == "fechado"
    assert found["invoices"] == legacy["invoices"]
    assert client.get(invoice_url).json()["currency"] == "USD"
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT snapshot_json FROM month_close").fetchone()[0] == raw

    reopened = client.post(
        f"{MONTH_URL}/reopen",
        headers=HEADERS,
        json={"expected_revision": found["revision"], "reason": "Revisão sintética"},
    )
    assert reopened.status_code == 200, reopened.text
    assert reopened.json()["invoices"][0]["currency"] == "USD"
