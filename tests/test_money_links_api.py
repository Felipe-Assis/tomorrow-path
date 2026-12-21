"""Aceites do WP 1.6 com números sintéticos do apêndice (03 §5.5–6)."""

import re
from contextlib import closing
from dataclasses import replace
from datetime import date

import pytest

from app.db import get_conn
from app.models.import_profiles import ProfileIn
from app.models.money_links import TransferLeg
from app.services.imports import batches, profiles
from app.services.imports.readers import READERS, ParsedDocument
from core.imports.normalized import NormalizedRow
from core.imports.tabular import PARSER_VERSION as TABULAR_PARSER_VERSION
from core.money.consolidation import FlowEntry, month_totals
from core.money.types import ReviewState, TransactionKind
from tests.test_imports_service import commit, parse_lines, preview
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, patch, post  # noqa: F401
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.test_money_links_followups import tx
from tests.test_money_links_imports import parcel_reader
from tests.test_tabular import mapping as tabular_mapping

client = money_client
db_path = money_db_path


@pytest.mark.parametrize(
    "changes,expected",
    [
        ({"total_count": 4}, [(3, "2026-11", 15790), (4, "2026-12", 15790)]),
        ({"total_cents": 60001}, [(3, "2026-11", 20000)]),
        ({"first_month": "2026-10"}, [(3, "2026-12", 15790)]),
    ],
)
def test_reactivate_purchase_rebuilds_forecasts(client, db_path, monkeypatch, changes, expected):
    accounts(client)
    monkeypatch.setitem(READERS, "ofx", parcel_reader)
    commit(db_path, preview(db_path, b"2", account_id=2))
    url = "/api/money/installment-purchases/1"
    observed = client.get("/api/money/installments?from=2026-10&to=2026-10").json()[0]
    patch(client, url, {"expected_revision": 1, "cancelled": True})
    patch(client, url, {"expected_revision": 2, **changes})
    patch(client, url, {"expected_revision": 3, "cancelled": False})
    future = client.get("/api/money/installments?from=2026-11&to=2026-12").json()
    assert [(i["number"], i["expected_month"], i["obligation_cents"]) for i in future] == expected
    october = client.get("/api/money/installments?from=2026-10&to=2026-10").json()
    assert next(i for i in october if i["id"] == observed["id"]) == observed


@pytest.mark.parametrize("closed_month", ["2026-10", "2026-11", "2026-12"])
def test_reactivate_purchase_checks_affected_months_atomically(
    client, db_path, monkeypatch, closed_month
):
    accounts(client)
    monkeypatch.setitem(READERS, "ofx", parcel_reader)
    commit(db_path, preview(db_path, b"2", account_id=2))
    url = "/api/money/installment-purchases/1"
    patch(client, url, {"expected_revision": 1, "cancelled": True})
    patch(client, url, {"expected_revision": 2, "total_count": 4})
    with closing(get_conn(db_path)) as con, con:
        before_purchase = tuple(con.execute("SELECT * FROM installment_purchase").fetchone())
        before_rows = [tuple(r) for r in con.execute("SELECT * FROM installment ORDER BY id")]
        con.execute("INSERT INTO month_close(month,state) VALUES(?, 'fechado')", (closed_month,))
    result = patch(client, url, {"expected_revision": 3, "cancelled": False}, 409)
    assert result["code"] == "month_closed"
    with closing(get_conn(db_path)) as con:
        assert (
            tuple(con.execute("SELECT * FROM installment_purchase").fetchone()) == before_purchase
        )
        assert [
            tuple(r) for r in con.execute("SELECT * FROM installment ORDER BY id")
        ] == before_rows


@pytest.mark.parametrize("another_card", [False, True])
def test_card_payment_first_suggests_current_account(client, db_path, monkeypatch, another_card):
    accounts(client)
    if another_card:
        post(client, "/api/money/accounts", {**CARTAO, "name": "Outro cartão sintético"})

    def payment_reader(data):
        return ParsedDocument(
            rows=[
                NormalizedRow(
                    date(2026, 11, 1),
                    431280,
                    "PAGAMENTO RECEBIDO",
                    "PAGAMENTO RECEBIDO",
                    kind=TransactionKind.transferencia,
                )
            ],
            namespace="teste:cartao",
            parser_version="sintetico-1",
            competence_month="2026-11",
        )

    monkeypatch.setitem(READERS, "ofx", payment_reader)
    commit(db_path, preview(db_path, b"pagamento sintetico", account_id=2))
    entries = client.get("/api/money/transactions").json()["items"]
    assert len(entries) == 1
    incoming = entries[0]
    assert (incoming["kind"], incoming["review_state"]) == ("transferencia", "pendente")
    response = client.get("/api/money/transfer-suggestions")
    assert response.status_code == 200
    assert response.json() == [
        {
            "from_account_id": 1,
            "to_account_id": 2,
            "amount_cents": 431280,
            "out_transaction_id": None,
            "in_transaction_id": incoming["id"],
            "reason": "pagamento_fatura",
            "out_leg": None,
            "in_leg": {k: incoming[k] for k in TransferLeg.model_fields},
            "between_own_accounts": False,
            "ambiguous": False,
            "invoice_candidates": [],
        }
    ]
    assert client.get("/api/money/transfer-suggestions").json() == response.json()
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT COUNT(*) FROM transfer").fetchone()[0] == 0
    assert client.get("/api/money/transactions").json()["items"] == entries


@pytest.mark.parametrize("mixed_batch", [False, True])
def test_undo_fitid_restore_with_closed_invoice_is_atomic(
    client, db_path, monkeypatch, mixed_batch
):
    accounts(client)
    inv = invoice(client)
    monkeypatch.setitem(READERS, "csv", lambda data: parse_lines(data, "csv:077"))
    monkeypatch.setitem(READERS, "ofx", lambda data: parse_lines(data, "ofx:077"))
    with closing(get_conn(db_path)) as con, con:
        profiles.create_profile(
            con,
            ProfileIn(
                name="Leitor simulado",
                header_fingerprint="a" * 64,
                mapping=tabular_mapping(),
                origin="manual",
            ),
        )
    monkeypatch.setattr(
        batches,
        "read_tabular",
        lambda content, mapping, *, account_currency: replace(
            READERS["csv"](content), parser_version=TABULAR_PARSER_VERSION
        ),
    )
    commit(db_path, preview(db_path, b"2026-10-20;-1000;COMPRA SINTETICA", fmt="csv", account_id=2))
    content = b"2026-10-20;-1000;COMPRA SINTETICA;SYNTH1"
    if mixed_batch:
        content += b"\n2026-11-02;-2000;OUTRA COMPRA SINTETICA;SYNTH2"
    batch_id = preview(db_path, content, account_id=2)
    batch = commit(db_path, batch_id)
    assert batch.changed_count == 1
    assert batch.created_count == int(mixed_batch)
    inv = client.get(f"/api/money/invoices/{inv['id']}").json()
    patch(
        client,
        f"/api/money/invoices/{inv['id']}",
        {
            "expected_revision": inv["revision"],
            "statement_status": "fechada",
        },
    )
    entries = client.get("/api/money/transactions").json()["items"]
    response = client.post(f"/api/imports/{batch_id}/undo-preview", headers=HEADERS)
    assert response.status_code == 200
    plan = response.json()
    result = post(
        client,
        f"/api/imports/{batch_id}/undo",
        {
            "expected_revision": batch.revision,
        },
        409,
    )
    assert result["code"] == "undo_dependency"
    assert plan["can_undo"] is False
    assert plan["restore_count"] == 1
    assert plan["dependent_count"] == 1
    assert plan["void_count"] == int(mixed_batch)
    assert client.get("/api/money/transactions").json()["items"] == entries
    assert client.get(f"/api/imports/{batch_id}").json()["batch"]["state"] == "committed"


def test_unlink_transfer_used_by_investment_movement_returns_conflict(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    post(
        client,
        "/api/money/accounts",
        dict(name="Investimento sintético", kind="investimento", opening_date="2026-01-01"),
    )
    out = tx(client, -1000)
    linked = transfer(client, out)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO investment_movement(account_id, posted_on, kind, amount_cents,"
            " brl_quality, transfer_id)"
            " VALUES(2, '2026-10-20', 'entrada_de_dinheiro', 1000, 'medido', ?)",
            (linked["id"],),
        )
    response = client.delete(
        f"/api/money/transfers/{linked['id']}?expected_revision=1", headers=HEADERS
    )
    assert response.status_code == 409
    assert response.json()["code"] == "transfer_dependency"
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT COUNT(*) FROM transfer").fetchone()[0] == 1


def test_suggestion_pagination_keeps_single_leg_candidates_after_pairs(client, db_path):
    accounts(client)
    tx(client, -1000)
    tx(client, 1000, "receita", account_id=2)
    post(
        client,
        "/api/money/accounts",
        dict(name="Carteira sintética", kind="investimento", opening_date="2026-01-01"),
    )
    item = tx(client, -2000)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia',"
            " description_normalized = 'APLICACAO CDB' WHERE id = ?",
            (item["id"],),
        )
    all_items = client.get("/api/money/transfer-suggestions").json()
    pages = [
        client.get(f"/api/money/transfer-suggestions?limit=1&offset={i}").json()
        for i in range(len(all_items))
    ]
    assert [item for page in pages for item in page] == all_items


def test_pair_currency_is_filtered_before_pagination_and_ambiguity(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", {**CORRENTE, "name": "Corrente USD", "currency": "USD"})
    post(client, "/api/money/accounts", {**CORRENTE, "name": "Outra corrente"})
    tx(client, -1000, account_id=2)
    brl = tx(client, -1000)
    credit = tx(client, 1000, "receita", account_id=3)
    query = "/api/money/transfer-suggestions?limit=1"
    [first] = client.get(query).json()
    assert (first["out_transaction_id"], first["in_transaction_id"], first["ambiguous"]) == (
        brl["id"],
        credit["id"],
        False,
    )
    assert client.get(f"{query}&offset=1").json() == []

    post(client, "/api/money/accounts", {**CORRENTE, "name": "Terceira corrente"})
    another_brl = tx(client, -1000, account_id=4)
    [first] = client.get(query).json()
    [second] = client.get(f"{query}&offset=1").json()
    assert {first["out_transaction_id"], second["out_transaction_id"]} == {
        brl["id"],
        another_brl["id"],
    }
    assert first["ambiguous"] and second["ambiguous"]
    assert client.get(f"{query}&offset=2").json() == []


@pytest.mark.parametrize(
    "source,target,observed,status",
    [
        ("BRL", "USD", "both", 422),
        ("BRL", "USD", "out", 422),
        ("BRL", "USD", "in", 422),
        ("USD", "BRL", "both", 422),
        ("USD", "USD", "both", 201),
        ("BRL", "BRL", "both", 201),
    ],
)
def test_invoice_payment_uses_account_currency(client, source, target, observed, status):
    post(client, "/api/money/accounts", {**CORRENTE, "currency": source})
    post(client, "/api/money/accounts", {**CARTAO, "currency": target})
    inv = invoice(client)
    out = tx(client, -431280)
    credit = tx(
        client,
        431280,
        "receita",
        account_id=2,
        original_currency="USD",
        original_minor_units=1600,
        original_scale=2,
    )
    revisions = {t["id"]: t["revision"] for t in (out, credit)}
    actual = post(
        client,
        "/api/money/transfers",
        {
            "from_account_id": 1,
            "to_account_id": 2,
            "amount_cents": 431280,
            "out_transaction_id": out["id"] if observed != "in" else None,
            "in_transaction_id": credit["id"] if observed != "out" else None,
            "invoice_id": inv["id"],
            "kind": "pagamento_fatura",
            "leg_revisions": revisions,
        },
        status,
    )
    [readback] = client.get("/api/money/invoices").json()
    if status == 201:
        assert actual["invoice_id"] == inv["id"]
        assert readback["paid_cents"] == 431280
    else:
        assert actual["code"] == "transfer_currency"
        assert readback["paid_cents"] == 0
        assert client.get("/api/money/transfers").json() == []


def test_recognized_payment_excludes_other_currency_accounts(client, db_path):
    accounts(client)
    post(client, "/api/money/accounts", {**CORRENTE, "name": "Corrente USD", "currency": "USD"})
    post(client, "/api/money/accounts", {**CARTAO, "name": "Cartão USD", "currency": "USD"})
    invoice(client)
    out = tx(client, -1300)
    credit = tx(client, 1000, "receita", account_id=2)
    with closing(get_conn(db_path)) as con, con:
        con.executemany(
            "UPDATE [transaction] SET kind = 'transferencia',"
            " description_normalized = 'PAGAMENTO DE FATURA' WHERE id = ?",
            [(out["id"],), (credit["id"],)],
        )
    items = client.get("/api/money/transfer-suggestions").json()
    assert [(item["from_account_id"], item["to_account_id"]) for item in items] == [(1, 2), (1, 2)]
    assert all(item["invoice_candidates"] and not item["ambiguous"] for item in items)


@pytest.mark.parametrize(
    "description,allowed",
    [
        ("REMESSA INTERNACIONAL", True),
        ("PIX PARA A OKX", True),
        ("APLICACAO CDB", False),
        ("PIX SINTETICO", False),
    ],
)
def test_only_recognized_remittance_can_record_sole_brl_leg(client, db_path, description, allowed):
    post(client, "/api/money/accounts", CORRENTE)
    post(
        client,
        "/api/money/accounts",
        dict(
            name="Investimento USD", kind="investimento", opening_date="2026-01-01", currency="USD"
        ),
    )
    out = tx(client, -5000)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia', description_normalized = ?"
            " WHERE id = ?",
            (description, out["id"]),
        )
    items = client.get("/api/money/transfer-suggestions").json()
    assert [
        (item["to_account_id"], item["amount_cents"], item["in_transaction_id"]) for item in items
    ] == ([(2, 5000, None)] if allowed else [])
    body = dict(
        from_account_id=1,
        to_account_id=2,
        amount_cents=5000,
        out_transaction_id=out["id"],
        leg_revisions={out["id"]: out["revision"]},
    )
    if not allowed:
        assert post(client, "/api/money/transfers", body, 422)["code"] == "transfer_currency"
        return
    linked = post(client, "/api/money/transfers", body)
    incoming = tx(client, 5000, "receita", account_id=2)
    body.update(
        transfer_id=linked["id"],
        expected_revision=linked["revision"],
        in_transaction_id=incoming["id"],
        leg_revisions={out["id"]: out["revision"] + 1, incoming["id"]: incoming["revision"]},
    )
    assert post(client, "/api/money/transfers", body, 422)["code"] == "transfer_currency"
    [history] = client.get("/api/money/transfers").json()
    assert (history["out_leg"]["amount_cents"], history["in_leg"]) == (-5000, None)
    deleted = client.delete(
        f"/api/money/transfers/{linked['id']}?expected_revision={linked['revision']}",
        headers=HEADERS,
    )
    assert deleted.status_code == 204


@pytest.mark.parametrize(
    "amount,kind", [(-500, TransactionKind.estorno), (500, TransactionKind.despesa)]
)
def test_invalid_reader_sign_returns_safe_failed_batch(client, monkeypatch, caplog, amount, kind):
    accounts(client)

    def invalid_reader(data):
        return ParsedDocument(
            rows=[
                NormalizedRow(
                    date(2026, 10, 20),
                    amount,
                    "LINHA SINTÉTICA RESERVADA",
                    "LINHA SINTÉTICA RESERVADA",
                    kind=kind,
                )
            ],
            namespace="teste:1",
            parser_version="1",
        )

    monkeypatch.setitem(READERS, "ofx", invalid_reader)
    response = client.post(
        "/api/imports/preview",
        params={"account_id": 1, "format": "ofx", "filename": "sintetico.ofx"},
        content=b"linha sintetica",
        headers={**HEADERS, "Content-Type": "application/octet-stream"},
    )
    assert response.status_code == 202
    accepted = response.json()
    client.app.state.jobs.join()
    response = client.get(f"/api/imports/{accepted['batch_id']}")
    assert response.status_code == 200
    batch = response.json()["batch"]
    assert (batch["state"], batch["error_code"]) == ("failed", "reader_failed")
    assert client.get(f"/api/jobs/{accepted['job_id']}").json()["status"] == "succeeded"
    assert "LINHA SINTÉTICA RESERVADA" not in response.text + caplog.text
    # O valor não pode vazar; o número isolado evita casar com milissegundos (".500Z").
    assert not re.search(rf"(?<![\d.]){amount}(?![\d])", response.text + caplog.text)


def test_link_errors_do_not_echo_values_or_descriptions(client, caplog):
    accounts(client)
    out = tx(client, -431280)
    response = client.post(
        "/api/money/transfers",
        headers=HEADERS,
        json={
            "from_account_id": 2,
            "to_account_id": 1,
            "amount_cents": 431280,
            "out_transaction_id": out["id"],
            "leg_revisions": {str(out["id"]): 1},
        },
    )
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}
    assert "431280" not in response.text + caplog.text
    assert "Compra sintética" not in response.text + caplog.text


def invoice(client, **extra):
    return post(
        client,
        "/api/money/invoices",
        dict(account_id=2, competence_month="2026-10", informed_total_cents=431280, **extra),
    )


def accounts(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)


def transfer(client, out, incoming=None, **extra):
    return post(
        client,
        "/api/money/transfers",
        dict(
            from_account_id=1,
            to_account_id=2,
            amount_cents=abs(out["amount_cents"]),
            out_transaction_id=out["id"],
            in_transaction_id=incoming["id"] if incoming else None,
            leg_revisions={str(t["id"]): t["revision"] for t in (out, incoming) if t},
            **extra,
        ),
    )


def test_invoice_dates_document_and_partial_payment_are_independent(client):
    accounts(client)
    inv = invoice(client)
    assert (inv["closes_on"], inv["due_on"]) == ("2026-10-24", "2026-11-01")
    assert inv["payment_status"] == "em_aberto"
    assert client.get("/api/money/transactions").json()["total"] == 0
    out = tx(client, -100000)
    transfer(client, out, kind="pagamento_fatura", invoice_id=inv["id"])
    inv = client.get(f"/api/money/invoices/{inv['id']}").json()
    assert inv["payment_status"] == "parcial"
    assert inv["statement_status"] == "aberta"
    assert inv["remaining_cents"] == 331280
    patch(
        client,
        f"/api/money/invoices/{inv['id']}",
        {"expected_revision": inv["revision"], "statement_status": "fechada"},
    )
    out = tx(client, -331280)
    transfer(client, out, kind="pagamento_fatura", invoice_id=inv["id"])
    inv = client.get(f"/api/money/invoices/{inv['id']}").json()
    assert (inv["payment_status"], inv["statement_status"]) == ("paga", "fechada")


def test_transfer_second_leg_no_duplicate_expense_or_invented_balance(client, db_path):
    accounts(client)
    inv = invoice(client)
    purchase = tx(client, -987035, account_id=2)
    patch(
        client,
        f"/api/money/transactions/{purchase['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    out = tx(client, -431280)
    linked = transfer(client, out, kind="pagamento_fatura", invoice_id=inv["id"])
    assert client.get("/api/money/transactions").json()["total"] == 2
    assert client.get("/api/money/accounts").json()[1]["balance_cents"] == -987035
    for second in (False, True):
        if second:
            incoming = tx(client, 431280, "receita", account_id=2)
            out = next(
                t
                for t in client.get("/api/money/transactions").json()["items"]
                if t["id"] == out["id"]
            )
            linked = transfer(
                client,
                out,
                incoming,
                kind="pagamento_fatura",
                invoice_id=inv["id"],
                transfer_id=linked["id"],
                expected_revision=linked["revision"],
            )
        entries = client.get("/api/money/transactions").json()["items"]
        total = month_totals(
            FlowEntry(TransactionKind(t["kind"]), t["amount_cents"], ReviewState(t["review_state"]))
            for t in entries
        )
        assert total.saidas_cents == 987035
        assert total.entradas_cents == 0
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT COUNT(*) FROM transfer").fetchone()[0] == 1
    response = client.delete(
        f"/api/money/transfers/{linked['id']}?expected_revision={linked['revision']}",
        headers=HEADERS,
    )
    assert response.status_code == 204
    entries = client.get("/api/money/transactions").json()["items"]
    assert all(t["review_state"] == "pendente" for t in entries if t["id"] != purchase["id"])


def test_suggestions_read_only_and_transfer_validation(client, db_path):
    accounts(client)
    out, incoming = tx(client, -1000), tx(client, 1000, "receita", account_id=2)
    first = client.get("/api/money/transfer-suggestions").json()
    assert any(
        s["out_transaction_id"] == out["id"] and s["in_transaction_id"] == incoming["id"]
        for s in first
    )
    assert client.get("/api/money/transfer-suggestions").json() == first
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT COUNT(*) FROM transfer").fetchone()[0] == 0
    bad = dict(
        from_account_id=2,
        to_account_id=1,
        amount_cents=1000,
        out_transaction_id=out["id"],
        leg_revisions={str(out["id"]): 1},
    )
    post(client, "/api/money/transfers", bad, 422)
    linked = transfer(client, out, incoming)
    post(
        client,
        "/api/money/transfers",
        dict(
            from_account_id=1,
            to_account_id=2,
            amount_cents=1000,
            out_transaction_id=out["id"],
            leg_revisions={str(out["id"]): 2},
        ),
        409,
    )
    with closing(get_conn(db_path)) as con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10', 'fechado')")
        con.commit()
    response = client.delete(
        f"/api/money/transfers/{linked['id']}?expected_revision=1", headers=HEADERS
    )
    assert response.status_code == 409
    assert response.json()["code"] == "month_closed"


def seed_purchase(db_path):
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count,"
            " quality, first_month)"
            " VALUES(2, 'Compra sintética', 3, 'estimado', '2026-09')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id, number, expected_month,"
            " expected_amount_cents, quality, state)"
            " VALUES(1, 2, '2026-10', 118000, 'informado', 'prevista')"
        )
        con.commit()


def test_manual_installment_observation_replaces_estimate_and_refuses_cancelled(client, db_path):
    accounts(client)
    seed_purchase(db_path)
    item = tx(client, -119000, account_id=2, installment_id=1)
    patch(
        client,
        f"/api/money/transactions/{item['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    rows = client.get("/api/money/installments?from=2026-10&to=2026-10").json()
    assert rows[0]["state"] == "lancada"
    assert rows[0]["expected_amount_cents"] == 119000
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE installment SET state = 'cancelada'")
        con.execute("UPDATE [transaction] SET voided_at = '2026-10-26' WHERE id = ?", (item["id"],))
    post(
        client,
        "/api/money/transactions",
        dict(
            account_id=2,
            posted_on="2026-10-20",
            amount_cents=-119000,
            kind="despesa",
            description="Sintético",
            installment_id=1,
        ),
        422,
    )


def test_invoice_separates_old_installments_and_reconciles_items(client, db_path):
    accounts(client)
    inv = invoice(client)
    seed_purchase(db_path)
    for amount, extra in [(-118000, {"installment_id": 1}), (-313280, {})]:
        item = tx(client, amount, account_id=2, invoice_id=inv["id"], category_id=2, **extra)
        patch(
            client,
            f"/api/money/transactions/{item['id']}",
            {"expected_revision": 1, "review_state": "revisado"},
        )
    revision = client.get(f"/api/money/invoices/{inv['id']}").json()["revision"]
    inv = patch(
        client,
        f"/api/money/invoices/{inv['id']}",
        {"expected_revision": revision, "reconcile": True},
    )
    assert inv["old_installments_cents"] == 118000
    assert inv["new_purchases_cents"] == 313280
    assert inv["reconciled_at"] is not None
    assert len(inv["items"]) == 2


def test_reconcile_rejects_unknown_total_or_difference_and_closed_month(client, db_path):
    accounts(client)
    inv = invoice(client)
    patch(
        client, f"/api/money/invoices/{inv['id']}", {"expected_revision": 1, "reconcile": True}, 409
    )
    with closing(get_conn(db_path)) as con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10', 'fechado')")
        con.commit()
    patch(
        client,
        f"/api/money/invoices/{inv['id']}",
        {"expected_revision": 1, "due_on": "2026-11-02"},
        409,
    )


def test_forecast_replaced_by_reviewed_actual_with_explicit_identity(client, db_path):
    accounts(client)
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count,"
            " quality, first_month)"
            " VALUES(2, 'Compra sintética', 3, 'estimado', '2026-11')"
        )
        for number, month in enumerate(("2026-11", "2027-01", "2027-03"), 1):
            con.execute(
                "INSERT INTO installment(purchase_id, number, expected_month,"
                " expected_amount_cents, quality, state)"
                " VALUES(1, ?, ?, 98000, 'estimado', 'prevista')",
                (number, month),
            )
        con.commit()
    url = "/api/money/installments?from=2026-11&to=2027-03"
    before = client.get(url).json()
    assert sum(i["obligation_cents"] for i in before) == 294000
    item = tx(client, -98000, account_id=2, competence_month="2026-11")
    patch(
        client,
        f"/api/money/transactions/{item['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    patch(
        client,
        "/api/money/installment-purchases/1",
        {
            "expected_revision": 1,
            "links": [{"installment_id": 1, "transaction_id": item["id"], "expected_revision": 2}],
        },
    )
    after = client.get(url).json()
    assert sum(i["obligation_cents"] for i in after) == 294000
    assert sum(i["committed_cents"] for i in after) == 196000
    assert after[0]["source"] == "realizado"
    # Estorno parcial não cancela previsão futura.
    reversal = tx(client, 100, "estorno", account_id=2)
    patch(
        client,
        f"/api/money/transactions/{reversal['id']}",
        {"expected_revision": 1, "reversal_of_id": item["id"]},
    )
    assert client.get(url).json() == after


def test_reconciliation_is_invalidated_by_new_item_and_closed_month_rejects_edits(client, db_path):
    accounts(client)
    inv = invoice(client)
    item = tx(client, -431280, account_id=2, invoice_id=inv["id"], category_id=2)
    patch(
        client,
        f"/api/money/transactions/{item['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    revision = client.get(f"/api/money/invoices/{inv['id']}").json()["revision"]
    patch(
        client,
        f"/api/money/invoices/{inv['id']}",
        {"expected_revision": revision, "reconcile": True},
    )
    tx(client, -100, account_id=2, invoice_id=inv["id"])
    view = client.get(f"/api/money/invoices/{inv['id']}").json()
    assert view["reconciled_at"] is None
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10', 'fechado')")
    patch(
        client,
        f"/api/money/transactions/{item['id']}",
        {"expected_revision": 2, "category_id": 3},
        409,
    )
    post(
        client,
        "/api/money/transactions",
        dict(
            account_id=2,
            posted_on="2026-10-20",
            amount_cents=-1,
            kind="despesa",
            description="Sintético",
            invoice_id=inv["id"],
        ),
        409,
    )


def test_invoice_created_after_import_attaches_existing_month_items(client):
    accounts(client)
    item = tx(client, -431280, account_id=2)
    inv = invoice(client)
    assert [t["id"] for t in inv["items"]] == [item["id"]]


def test_imported_transfer_cannot_be_reviewed_without_confirmation(client, db_path):
    accounts(client)
    item = tx(client)
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE [transaction] SET kind = 'transferencia' WHERE id = ?", (item["id"],))
    patch(
        client,
        f"/api/money/transactions/{item['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
        422,
    )


def test_reversal_reduces_category_without_touching_purchase(client):
    accounts(client)
    purchase = tx(client, -1000, account_id=2, category_id=2)
    reversal = tx(client, 250, "estorno", account_id=2)
    patch(
        client,
        f"/api/money/transactions/{purchase['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    patch(
        client,
        f"/api/money/transactions/{reversal['id']}",
        {"expected_revision": 1, "review_state": "revisado", "reversal_of_id": purchase["id"]},
    )
    rows = client.get("/api/money/transactions?category_id=2").json()["items"]
    totals = month_totals(
        FlowEntry(TransactionKind(t["kind"]), t["amount_cents"], ReviewState(t["review_state"]))
        for t in rows
    )
    assert (totals.saidas_cents, totals.entradas_cents) == (750, 0)


def test_explicit_card_dates_and_year_boundary(client):
    accounts(client)
    inv = post(client, "/api/money/invoices", dict(account_id=2, competence_month="2026-12"))
    assert inv["due_on"] == "2027-01-01"
    inv = patch(
        client,
        f"/api/money/invoices/{inv['id']}",
        {"expected_revision": 1, "closes_on": "2026-12-23", "due_on": "2027-01-02"},
    )
    assert (inv["closes_on"], inv["due_on"]) == ("2026-12-23", "2027-01-02")


def test_november_payment_of_closed_october_invoice_links_and_unlinks_without_reopening(
    client, db_path
):
    accounts(client)
    inv = invoice(client)
    out = post(
        client,
        "/api/money/transactions",
        dict(
            account_id=1,
            posted_on="2026-11-01",
            amount_cents=-431280,
            kind="despesa",
            description="PAGAMENTO DE FATURA",
        ),
    )["transaction"]
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10', 'fechado')")
    linked = transfer(client, out, kind="pagamento_fatura", invoice_id=inv["id"])
    assert client.get(f"/api/money/invoices/{inv['id']}").json()["payment_status"] == "paga"
    # Auditoria A5 (09/11/2026): desfazer segue a mesma regra de confirmar. A foto de outubro
    # está guardada no fechamento; o vínculo só muda o estado derivado da fatura.
    response = client.delete(
        f"/api/money/transfers/{linked['id']}?expected_revision=1", headers=HEADERS
    )
    assert response.status_code == 204, response.text
    assert client.get(f"/api/money/invoices/{inv['id']}").json()["payment_status"] == "em_aberto"
