"""F-1: o que a tela da fatura precisa do backend (autorizado pelo orquestrador em 02/11/2026).

Desligar estorno e IOF da compra pelo mesmo PATCH que liga (valor null explícito) e ler as compras
parceladas de um cartão. Nenhuma outra regra de dinheiro muda: desligar devolve a compra ao estado
sem IOF e o total da fatura e o resumo do mês ficam iguais aos de antes da ligação.
"""

from contextlib import closing

from app.db import get_conn
from tests.test_money_api import CARTAO, IOF, STEAM, patch, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


def created(client, body):
    return post(client, "/api/money/transactions", body)["transaction"]


def snapshot(client, invoice_id):
    """Totais da fatura e do mês, sem as revisões que toda escrita incrementa."""
    invoice = client.get(f"/api/money/invoices/{invoice_id}").json()
    totals = {k: v for k, v in invoice.items() if k.endswith("_cents")}
    flow = client.get("/api/money/limits?month=2026-10").json()["flow"]
    return totals, flow


def close_october(db_path):
    with closing(get_conn(db_path)) as con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10', 'fechado')")
        con.commit()


def card_invoice(client):
    post(client, "/api/money/accounts", CARTAO)
    return post(
        client,
        "/api/money/invoices",
        {"account_id": 1, "competence_month": "2026-10", "informed_total_cents": 11352},
    )


def test_invoice_created_by_pdf_is_available_for_item_review(client, tmp_path):
    from tests.fixtures.pdf.gerador import gerar_pdf, linhas_inter

    post(client, "/api/money/accounts", {**CARTAO, "opening_date": "2025-01-01"})
    content = gerar_pdf(linhas_inter(), tmp_path / "screen.pdf").read_bytes()
    accepted = client.post(
        "/api/imports/preview",
        params={"account_id": 1, "format": "pdf", "filename": "screen.pdf"},
        content=content,
        headers={"X-TomorrowPath": "1"},
    )
    assert accepted.status_code == 202
    client.app.state.jobs.join()
    batch_id = accepted.json()["batch_id"]
    batch = client.get(f"/api/imports/{batch_id}").json()["batch"]
    checked = patch(
        client,
        f"/api/imports/{batch_id}/card-statement",
        {
            "expected_revision": batch["revision"],
            "competence_month": "2026-10",
            "closes_on": "2026-10-30",
        },
    )
    applied = post(
        client,
        f"/api/imports/{batch_id}/commit",
        {"expected_revision": checked["revision"]},
        status=200,
    )
    invoice = client.get(f"/api/money/invoices/{applied['card_statement']['invoice_id']}").json()
    assert invoice["reconciled_at"] is None
    assert invoice["payment_status"] == "em_aberto"
    assert len(invoice["items"]) == 116 and len(invoice["payments"]) == 0
    assert invoice["items_total_cents"] == invoice["informed_total_cents"] == 16880


def test_iof_unlink_restores_purchase_and_totals(client):
    inv = card_invoice(client)
    purchase = created(client, {**STEAM, "invoice_id": inv["id"]})
    iof = created(client, {**IOF, "invoice_id": inv["id"]})
    before = snapshot(client, inv["id"])
    linked = patch(
        client,
        f"/api/money/transactions/{iof['id']}",
        {"expected_revision": 1, "iof_of_id": purchase["id"]},
    )
    assert linked["iof_of_id"] == purchase["id"]
    assert client.get(f"/api/money/invoices/{inv['id']}").json()["new_purchases_cents"] == 0
    unlinked = patch(
        client,
        f"/api/money/transactions/{iof['id']}",
        {"expected_revision": 2, "iof_of_id": None},
    )
    assert unlinked["iof_of_id"] is None
    assert unlinked["revision"] == 3
    after = client.get("/api/money/transactions?account_id=1").json()["items"]
    restored = next(t for t in after if t["id"] == purchase["id"])
    assert (restored["iof_cents"], restored["iof_mode"]) == (None, None)
    assert {k: restored[k] for k in purchase if k != "revision"} == {
        k: purchase[k] for k in purchase if k != "revision"
    }
    assert snapshot(client, inv["id"]) == before


def test_reversal_unlink_keeps_category_and_totals(client):
    inv = card_invoice(client)
    purchase = created(client, {**STEAM, "invoice_id": inv["id"], "category_id": 2})
    credit = created(
        client,
        {**IOF, "amount_cents": 1000, "kind": "estorno", "description": "ESTORNO STEAM"}
        | {"invoice_id": inv["id"]},
    )
    linked = patch(
        client,
        f"/api/money/transactions/{credit['id']}",
        {"expected_revision": 1, "reversal_of_id": purchase["id"]},
    )
    before = snapshot(client, inv["id"])
    unlinked = patch(
        client,
        f"/api/money/transactions/{credit['id']}",
        {"expected_revision": linked["revision"], "reversal_of_id": None},
    )
    assert unlinked["reversal_of_id"] is None
    assert (unlinked["category_id"], unlinked["category_source"]) == (2, "manual")
    assert snapshot(client, inv["id"]) == before
    # Desligado, o estorno volta a aceitar categoria própria.
    own = patch(
        client,
        f"/api/money/transactions/{credit['id']}",
        {"expected_revision": unlinked["revision"], "category_id": 1},
    )
    assert own["category_id"] == 1


def test_unlink_rejects_stale_revision_and_closed_month(client, db_path):
    inv = card_invoice(client)
    purchase = created(client, {**STEAM, "invoice_id": inv["id"]})
    iof = created(client, {**IOF, "invoice_id": inv["id"]})
    credit = created(
        client,
        {**IOF, "amount_cents": 500, "kind": "estorno", "description": "ESTORNO STEAM"},
    )
    patch(
        client,
        f"/api/money/transactions/{iof['id']}",
        {"expected_revision": 1, "iof_of_id": purchase["id"]},
    )
    patch(
        client,
        f"/api/money/transactions/{credit['id']}",
        {"expected_revision": 1, "reversal_of_id": purchase["id"]},
    )
    for item, field in ((iof, "iof_of_id"), (credit, "reversal_of_id")):
        stale = patch(
            client,
            f"/api/money/transactions/{item['id']}",
            {"expected_revision": 1, field: None},
            409,
        )
        assert stale["code"] == "revision_conflict"
    close_october(db_path)
    for item, field in ((iof, "iof_of_id"), (credit, "reversal_of_id")):
        closed = patch(
            client,
            f"/api/money/transactions/{item['id']}",
            {"expected_revision": 2, field: None},
            409,
        )
        assert closed["code"] == "month_closed"
    rows = {t["id"]: t for t in client.get("/api/money/transactions?account_id=1").json()["items"]}
    assert rows[iof["id"]]["iof_of_id"] == purchase["id"]
    assert rows[credit["id"]]["reversal_of_id"] == purchase["id"]
    assert rows[purchase["id"]]["iof_mode"] == "separate"


def test_iof_unlink_refused_when_purchase_month_is_closed(client, db_path):
    post(client, "/api/money/accounts", CARTAO)
    purchase = created(client, STEAM)
    iof = created(client, {**IOF, "posted_on": "2026-11-03"})
    patch(
        client,
        f"/api/money/transactions/{iof['id']}",
        {"expected_revision": 1, "iof_of_id": purchase["id"]},
    )
    close_october(db_path)
    closed = patch(
        client,
        f"/api/money/transactions/{iof['id']}",
        {"expected_revision": 2, "iof_of_id": None},
        409,
    )
    assert closed["code"] == "month_closed"


def test_list_purchases_by_card(client, db_path):
    post(client, "/api/money/accounts", CARTAO)
    post(client, "/api/money/accounts", {**CARTAO, "name": "Inter"})
    with closing(get_conn(db_path)) as con:
        for account, description in ((1, "Compra A"), (2, "Compra B"), (1, "Compra C")):
            con.execute(
                "INSERT INTO installment_purchase(account_id, description, total_count,"
                " quality, first_month) VALUES(?, ?, 3, 'estimado', '2026-10')",
                (account, description),
            )
        con.execute("UPDATE installment_purchase SET cancelled_at = '2026-10-02' WHERE id = 3")
        con.commit()
    listed = client.get("/api/money/installment-purchases?account_id=1").json()
    assert [(p["id"], p["description"], p["revision"]) for p in listed] == [
        (1, "Compra A", 1),
        (3, "Compra C", 1),
    ]
    assert listed[1]["cancelled_at"] is not None
    assert len(client.get("/api/money/installment-purchases").json()) == 3
    assert client.get("/api/money/installment-purchases?account_id=0").status_code == 422
