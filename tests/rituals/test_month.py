"""F-17: dados sintéticos, fechamento atômico e histórico preservado (ADR-11 item 9)."""

import json
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import date
from io import BytesIO
from threading import Barrier
from zipfile import ZipFile

import pytest
from fastapi import HTTPException

from app.db import _MIGRATIONS, get_conn, init_db
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, patch, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
URL = "/api/rituals/months/2026-10"


@pytest.fixture(autouse=True)
def clock(monkeypatch):
    from app.services.rituals import month

    monkeypatch.setattr(month, "_today", lambda: date(2026, 11, 1), raising=False)


def action(client, action, revision, **body):
    return client.post(
        f"{URL}/{action}", headers=HEADERS, json={"expected_revision": revision, **body}
    )


def review(client, revision=0, accounts=(), invoices=()):
    return action(
        client, "review", revision, account_ids=list(accounts), invoice_ids=list(invoices)
    )


def entry(con, amount=-100, *, category=None, state="revisado", kind="despesa", month="2026-10"):
    return con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,category_id,review_state,source,content_key)"
        " VALUES(1,?,?,?,?, 'DESCRICAO-SINTETICA-PRIVADA','SINTETICO',?,?,'manual','sintetico')",
        (month + "-20", month, amount, kind, category, state),
    ).lastrowid


def test_get_empty_is_read_only_and_alerts_are_reserved(client, db_path):
    with closing(get_conn(db_path)) as con:
        before = "\n".join(con.iterdump())
    response = client.get(URL)
    assert response.status_code == 200
    data = response.json()
    assert (data["state"], data["revision"], data["pending"], data["alerts"]) == (
        "importado",
        0,
        [],
        [],
    )
    assert response.headers["cache-control"] == "no-store"
    assert data["investments"]["total"]["vale_hoje_cents"] is None
    with closing(get_conn(db_path)) as con:
        assert "\n".join(con.iterdump()) == before


def refund(con, purchase, cents, month):
    row = entry(con, cents, kind="estorno", month=month)
    con.execute("UPDATE [transaction] SET reversal_of_id=? WHERE id=?", (purchase, row))
    return row


def test_biggest_purchases_net_linked_refunds_across_months_and_freeze_at_close(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        full = entry(con, -20000, category=1)
        partial = entry(con, -10000, category=1)
        plain = entry(con, -8000, category=1)
        refund(con, full, 20000, "2026-11")
        same = refund(con, partial, 1001, "2026-10")
        con.execute("UPDATE [transaction] SET category_id=1 WHERE id=?", (same,))
        refund(con, partial, 2200, "2026-11")
        voided = refund(con, partial, 6799, "2026-11")
        con.execute("UPDATE [transaction] SET voided_at='2026-11-30' WHERE id=?", (voided,))
    purchases = client.get(URL).json()["biggest_purchases"]
    assert [(p["id"], p["net_cents"]) for p in purchases] == [(plain, 8000), (partial, 6799)]
    assert review(client, accounts=[1]).status_code == 200
    closed = action(client, "close", 1).json()
    assert closed["biggest_purchases"] == purchases
    with closing(get_conn(db_path)) as con, con:
        refund(con, partial, 6799, "2026-11")
    assert client.get(URL).json() == closed


def test_biggest_purchases_rank_the_whole_month_and_only_new_purchases(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        small = [entry(con, -100) for _ in range(500)]
        large = entry(con, -10000)
        con.execute(
            "INSERT INTO installment_purchase(account_id,description,quality,total_count)"
            " VALUES(1,'Compra parcelada','informado',3)"
        )
        for number in (1, 2):
            con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(1,?,'2026-10',20000,'informado','lancada')",
                (number,),
            )
            purchase = entry(con, -20000)
            con.execute("UPDATE [transaction] SET installment_id=? WHERE id=?", (number, purchase))
            if number == 1:
                first_installment = purchase
        iof = entry(con, -1500)
        con.execute("UPDATE [transaction] SET iof_of_id=? WHERE id=?", (large, iof))
        entry(con, -30000, kind="transferencia")
        entry(con, 50000, kind="receita")
    purchases = client.get(URL).json()["biggest_purchases"]
    assert [p["id"] for p in purchases] == [first_installment, large, *small[:3]]
    assert [p["installment_count"] for p in purchases] == [3, None, None, None, None]


def test_older_closed_snapshot_keeps_its_original_contents(client, db_path):
    from app.services.rituals.month import MonthSnapshot

    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        entry(con, -1000, category=1)
    snapshot = MonthSnapshot.model_validate(client.get(URL).json())
    original = snapshot.model_dump_json(exclude={"biggest_purchases"})
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO month_close(month,state,snapshot_json,closed_at)"
            " VALUES('2026-10','fechado',?,'2026-10-31T20:00:00Z')",
            (original,),
        )
    assert [p["net_cents"] for p in client.get(URL).json()["biggest_purchases"]] == [1000]
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT snapshot_json FROM month_close").fetchone()[0] == original


def test_month_schemas_preserve_names_consumed_by_other_screens(client):
    schemas = client.app.openapi()["components"]["schemas"]
    assert "ReviewIn" in schemas
    assert "ReopenIn" in schemas
    assert "MonthReviewIn" in schemas
    assert "MonthReopenIn" in schemas


def test_review_close_reopen_revision_and_events(client, db_path):
    assert action(client, "close", 0).status_code == 409
    reviewed = review(client)
    assert reviewed.status_code == 200, reviewed.text
    assert (reviewed.json()["state"], reviewed.json()["revision"]) == ("revisado", 1)
    closed = action(client, "close", 1)
    assert closed.status_code == 200, closed.text
    assert (closed.json()["state"], closed.json()["revision"]) == ("fechado", 2)
    assert action(client, "close", 1).json()["code"] == "revision_conflict"
    assert action(client, "close", 2).status_code == 409
    assert review(client, 2).status_code == 409
    assert action(client, "reopen", 2, reason="   ").status_code == 422
    assert action(client, "reopen", 1, reason="Ajuste sintético").status_code == 409
    reopened = action(client, "reopen", 2, reason="Ajuste sintético")
    assert reopened.status_code == 200, reopened.text
    assert (reopened.json()["state"], reopened.json()["revision"]) == ("importado", 3)
    assert review(client, 3).status_code == 200
    assert action(client, "close", 4).status_code == 200
    with closing(get_conn(db_path)) as con:
        events = list(con.execute("SELECT * FROM month_event ORDER BY id"))
        assert [row["to_state"] for row in events] == [
            "revisado",
            "fechado",
            "importado",
            "revisado",
            "fechado",
        ]
        assert events[2]["reason"] == "Ajuste sintético"
        assert events[1]["snapshot_json"] == events[4]["snapshot_json"]
        assert len({row["operation_id"] for row in events}) == 5


def test_pending_uses_competence_excludes_voided_and_transfers(client, db_path, caplog):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        pending_id = entry(con)
        entry(con, kind="transferencia")
        entry(con, month="2026-11")
        voided = entry(con)
        con.execute("UPDATE [transaction] SET voided_at='2026-10-22' WHERE id=?", (voided,))
    data = client.get(URL).json()
    assert [(p["kind"], p["transaction_id"]) for p in data["pending"]] == [
        ("sem_categoria", pending_id)
    ]
    for operation in ("review", "close"):
        response = action(
            client,
            operation,
            0,
            **({"account_ids": [1], "invoice_ids": []} if operation == "review" else {}),
        )
        assert response.status_code == 409
        assert response.json()["code"] == "month_pending"
        assert set(response.json()) == {"code", "message"}
        assert "DESCRICAO-SINTETICA-PRIVADA" not in response.text + caplog.text
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM month_event").fetchone()[0] == 0


def test_review_requires_explicit_coverage_and_selected_reconciled_invoices(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    post(
        client, "/api/money/accounts", {**CORRENTE, "name": "Futura", "opening_date": "2026-11-01"}
    )
    post(
        client,
        "/api/money/accounts",
        {
            "name": "Cartão sintético",
            "kind": "cartao",
            "opening_date": "2026-01-01",
            "closing_day": 24,
            "due_day": 1,
        },
    )
    invoice = post(
        client,
        "/api/money/invoices",
        {
            "account_id": 3,
            "competence_month": "2026-10",
            "informed_total_cents": 0,
        },
    )
    assert client.get(URL).json()["pending"][0]["kind"] == "fatura_sem_conciliar"
    assert (
        review(client, accounts=[1, 3], invoices=[invoice["id"]]).json()["code"] == "month_pending"
    )
    assert review(client, accounts=[1]).json()["code"] == "month_coverage"
    assert review(client, accounts=[1, 2, 3]).status_code == 422
    next_invoice = post(
        client,
        "/api/money/invoices",
        {"account_id": 3, "competence_month": "2026-11", "informed_total_cents": 0},
    )
    patch(
        client,
        f"/api/money/invoices/{next_invoice['id']}",
        {"expected_revision": 1, "reconcile": True},
    )
    assert (
        review(client, accounts=[1, 3], invoices=[next_invoice["id"]]).json()["code"]
        == "month_selection"
    )
    # A seleção explícita pode deixar uma fatura fora deste fechamento.
    assert review(client, accounts=[1, 3]).status_code == 200
    assert action(client, "close", 1).status_code == 200
    assert action(client, "reopen", 2, reason="Conferir fatura").status_code == 200
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE invoice SET reconciled_at='2026-10-24T10:00:00Z' WHERE id=?", (invoice["id"],)
        )
    assert review(client, 3, [1, 3], [invoice["id"]]).status_code == 200


@pytest.mark.parametrize(
    ("opening_date", "archived"),
    [("2026-01-01", True), ("2026-11-01", False)],
    ids=["archived", "opened-after-month"],
)
def test_can_close_with_selected_invoice_from_card_outside_account_coverage(
    client, opening_date, archived
):
    card = post(client, "/api/money/accounts", {**CARTAO, "opening_date": opening_date})
    bill = post(
        client,
        "/api/money/invoices",
        {"account_id": card["id"], "competence_month": "2026-10", "informed_total_cents": 0},
    )
    patch(client, f"/api/money/invoices/{bill['id']}", {"expected_revision": 1, "reconcile": True})
    if archived:
        patch(
            client, f"/api/money/accounts/{card['id']}", {"expected_revision": 1, "archived": True}
        )

    view = client.get(URL).json()
    assert (view["account_ids"], view["invoice_ids"], view["pending"]) == ([], [bill["id"]], [])
    reviewed = review(client, accounts=view["account_ids"], invoices=view["invoice_ids"])
    assert reviewed.status_code == 200, reviewed.text
    closed = action(client, "close", reviewed.json()["revision"])
    assert closed.status_code == 200, closed.text
    assert [item["id"] for item in closed.json()["invoices"]] == [bill["id"]]
    assert closed.json()["account_ids"] == []


def test_reopened_month_displays_new_invoice_and_review_keeps_explicit_selection(client, db_path):
    cards = [
        post(client, "/api/money/accounts", {**CARTAO, "name": f"Cartão {n}"})["id"] for n in (1, 2)
    ]
    original_id = post(
        client,
        "/api/money/invoices",
        {"account_id": cards[0], "competence_month": "2026-10", "informed_total_cents": 0},
    )["id"]
    assert review(client, accounts=cards).json()["invoice_ids"] == []
    assert client.get(URL).json()["pending"] == []
    assert action(client, "close", 1).json()["invoice_ids"] == []
    assert action(client, "reopen", 2, reason="Conferir nova fatura").status_code == 200
    new_id = post(
        client,
        "/api/money/invoices",
        {"account_id": cards[1], "competence_month": "2026-10", "informed_total_cents": 0},
    )["id"]
    view = client.get(URL).json()
    assert view["invoice_ids"] == [original_id, new_id]
    assert [item["invoice_id"] for item in view["pending"]] == [original_id, new_id]
    patch(client, f"/api/money/invoices/{new_id}", {"expected_revision": 1, "reconcile": True})
    assert review(client, 3, cards, [new_id]).json()["invoice_ids"] == [new_id]
    assert client.get(URL).json()["invoice_ids"] == [new_id]
    assert action(client, "close", 4).json()["invoice_ids"] == [new_id]
    with closing(get_conn(db_path)) as con:
        closed_events = con.execute(
            "SELECT snapshot_json FROM month_event WHERE to_state='fechado' ORDER BY id"
        )
        assert [json.loads(row[0])["invoice_ids"] for row in closed_events] == [[], [new_id]]


@pytest.mark.parametrize("source", ["ofx", "csv", "xlsx", "pdf"], ids=["ofx", "csv", "xlsx", "pdf"])
def test_open_preview_from_any_source_is_pending(client, db_path, source):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO import_batch(account_id,file_sha256,display_name,format,parser_version,"
            "namespace,state,competence_month) VALUES(1,?,'Sintético',?,'1',?,'preview','2026-10')",
            ("a" * 64, source, source),
        )
    assert client.get(URL).json()["pending"] == [
        {
            "kind": "importacao_aberta",
            "transaction_id": None,
            "invoice_id": None,
            "batch_id": 1,
        }
    ]
    assert review(client, accounts=[1]).json()["code"] == "month_pending"


def test_undated_preview_blocks_until_parsing_identifies_period(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO import_batch(account_id,file_sha256,display_name,format,parser_version,"
            "namespace,state) VALUES(1,?,'Sintético','ofx','1','ofx','preview')",
            ("b" * 64,),
        )
    assert client.get(URL).json()["pending"][0]["kind"] == "importacao_aberta"
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE import_batch SET competence_month='2026-11'")
    assert client.get(URL).json()["pending"] == []


def test_close_rechecks_reviewed_content_and_pending_atomically(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    assert review(client, accounts=[1]).status_code == 200
    category = post(
        client, "/api/money/categories", {"name": "Receita sintética", "type": "receita"}
    )
    with closing(get_conn(db_path)) as con, con:
        entry(con, 100, kind="receita", category=category["id"])
    assert action(client, "close", 1).json()["code"] == "month_changed"
    assert review(client, 1, [1]).status_code == 200
    with closing(get_conn(db_path)) as con, con:
        entry(con)
    assert action(client, "close", 2).json()["code"] == "month_pending"
    assert client.get(URL).json()["state"] == "revisado"


def test_close_rejects_category_swap_preserving_month_totals(client, db_path):
    from app.models.money import TransactionPatch
    from app.services.money.transactions import update_transaction

    post(client, "/api/money/accounts", CORRENTE)
    categories = [
        post(client, "/api/money/categories", {"name": name, "type": "receita"})["id"]
        for name in ("Categoria A", "Categoria B")
    ]
    with closing(get_conn(db_path)) as con, con:
        # Receitas não aparecem na lista de compras: a troca mantém toda a prévia idêntica.
        first = entry(con, 100, kind="receita", category=categories[0])
        second = entry(con, 100, kind="receita", category=categories[1])
    reviewed = review(client, accounts=[1])
    assert reviewed.status_code == 200
    revision = reviewed.json()["revision"]
    with closing(get_conn(db_path)) as con, con:
        for transaction_id, category in ((first, categories[1]), (second, categories[0])):
            updated = update_transaction(
                con, transaction_id, TransactionPatch(expected_revision=1, category_id=category)
            )
            assert (updated.revision, updated.review_state) == (2, "revisado")
    assert client.get(URL).json() == reviewed.json()

    refused = action(client, "close", revision)
    assert refused.status_code == 409
    assert refused.json()["code"] == "month_changed"
    assert client.get(URL).json() == reviewed.json()
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM month_event").fetchone()[0] == 1
        assert con.execute("SELECT snapshot_json FROM month_close").fetchone()[0] is None

    rereviewed = review(client, revision, [1])
    assert rereviewed.status_code == 200
    closed = action(client, "close", rereviewed.json()["revision"])
    assert closed.status_code == 200
    assert closed.json()["state"] == "fechado"
    with closing(get_conn(db_path)) as con:
        assert [row[0] for row in con.execute("SELECT to_state FROM month_event ORDER BY id")] == [
            "revisado",
            "revisado",
            "fechado",
        ]


@pytest.mark.parametrize("change", ["insert", "void", "move_in", "move_out", "replace"])
def test_close_rejects_transaction_set_changes_without_flow_change(client, db_path, change):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        transaction_id = entry(
            con, kind="transferencia", month="2026-11" if change == "move_in" else "2026-10"
        )
    reviewed = review(client, accounts=[1])
    assert reviewed.status_code == 200
    with closing(get_conn(db_path)) as con, con:
        if change in ("insert", "replace"):
            entry(con, kind="transferencia")
        if change in ("void", "replace"):
            con.execute(
                "UPDATE [transaction] SET voided_at='2026-10-22' WHERE id=?", (transaction_id,)
            )
        if change in ("move_in", "move_out"):
            con.execute(
                "UPDATE [transaction] SET competence_month=? WHERE id=?",
                ("2026-10" if change == "move_in" else "2026-11", transaction_id),
            )
    assert client.get(URL).json() == reviewed.json()
    refused = action(client, "close", reviewed.json()["revision"])
    assert refused.status_code == 409
    assert refused.json()["code"] == "month_changed"
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM month_event").fetchone()[0] == 1


def test_snapshot_flow_limits_and_foreign_positions_are_frozen(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    post(
        client,
        "/api/money/accounts",
        {
            "name": "EUA sintético",
            "kind": "investimento",
            "currency": "USD",
            "custodian": "DriveWealth",
            "opening_date": "2026-01-01",
        },
    )
    expense = post(
        client, "/api/money/categories", {"name": "Despesa sintética", "type": "despesa"}
    )
    income = post(client, "/api/money/categories", {"name": "Receita sintética", "type": "receita"})
    with closing(get_conn(db_path)) as con, con:
        entry(con, 1240000, kind="receita", category=income["id"])
        entry(con, -987035, category=expense["id"])
        entry(con, -431280, kind="transferencia")
        entry(con, 431280, kind="transferencia")
        con.execute(
            "INSERT INTO monthly_limit(month,category_id,limit_cents) VALUES('2026-10',?,60000)",
            (expense["id"],),
        )
    asset = post(
        client,
        "/api/investments/assets",
        {
            "name": "Ativo sintético",
            "symbol": "SYN",
            "kind": "etf",
            "market": "eua",
            "quote_currency": "USD",
            "price_source": "tiingo",
        },
    )
    response = client.put(
        "/api/investments/balance/manual",
        headers=HEADERS,
        json={
            "account_id": 2,
            "asset_id": asset["id"],
            "as_of": "2026-10-31",
            "value_native": "100.00",
            "fx_rate": "5.00",
            "fx_date": "2026-10-31",
            "expected_revision": client.get("/api/investments/overview?as_of=2026-10-31").json()[
                "manual_balances"
            ][0]["revision"],
        },
    )
    assert response.status_code == 200, response.text
    reviewed = review(client, accounts=[1, 2])
    assert reviewed.status_code == 200
    assert reviewed.json()["investment_positions"][0]["fx_price_source"] == "manual"
    closed = action(client, "close", 1).json()
    assert closed["flow"]["fluxo_cents"] == 252965
    assert closed["flow"]["saidas_cents"] == 987035
    assert closed["limits"][0]["spent_cents"] == 987035
    position = closed["investment_positions"][0]
    assert (
        position["kind"],
        position["quote_currency"],
        position["fx_rate"],
        position["fx_date"],
    ) == ("etf", "USD", "5.00", "2026-10-31")
    assert position["fx_price_source"] is None
    assert position["vale_hoje_cents"] == 50000
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE price SET price='9.00'")
        snapshot = con.execute("SELECT snapshot_json FROM month_close").fetchone()[0]
        assert (
            snapshot
            == con.execute(
                "SELECT snapshot_json FROM month_event WHERE to_state='fechado'"
            ).fetchone()[0]
        )
        stored = json.loads(snapshot)
        assert stored["formula_version"] == "month-v1"
        assert "fx_price_source" not in stored["investment_positions"][0]
    assert client.get(URL).json() == closed
    history = client.get("/api/investments/overview?as_of=2026-11-01").json()["history"]
    assert history[-2]["source"] == "month_close"
    assert history[-2]["summary"]["total"]["vale_hoje_cents"] == 50000


def test_snapshot_imutavel_apos_importacao(client, db_path):
    from app.services.imports.b3 import commit_import, preview_import
    from tests.test_b3_service import fixture_bytes

    account = post(
        client,
        "/api/money/accounts",
        {
            "name": "B3 sintética",
            "kind": "investimento",
            "custodian": "B3",
            "opening_date": "2026-01-01",
        },
    )
    assert review(client, accounts=[account["id"]]).status_code == 200
    closed = action(client, "close", 1).json()
    with closing(get_conn(db_path)) as con:
        frozen = con.execute(
            "SELECT snapshot_json FROM month_event WHERE to_state='fechado'"
        ).fetchone()[0]
        document = preview_import(
            fixture_bytes(), filename="sintetico.xlsx", confirmed_month="2026-10"
        )
        commit_import(con, account_id=account["id"], document=document)
        assert (
            con.execute(
                "SELECT snapshot_json FROM month_event WHERE to_state='fechado'"
            ).fetchone()[0]
            == frozen
        )
    assert client.get(URL).json() == closed
    assert closed["investment_positions"] == []
    reopened = action(client, "reopen", 2, reason="Conferir importação B3")
    assert reopened.status_code == 200, reopened.text
    assert len(client.get(URL).json()["investment_positions"]) == 5
    assert client.get(URL).json()["investments"]["total"]["vale_hoje_cents"] == 499150


def test_same_revision_can_close_only_once(client, db_path):
    from app.services.rituals.month import close_month

    assert review(client).status_code == 200
    barrier = Barrier(2)

    def close():
        with closing(get_conn(db_path)) as con:
            barrier.wait(timeout=5)
            try:
                return close_month(con, "2026-10", 1).state
            except HTTPException as error:
                return error.detail["code"]

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(lambda _: close(), range(2)))
    assert sorted(results) == ["fechado", "revision_conflict"]
    with closing(get_conn(db_path)) as con:
        assert (
            con.execute("SELECT count(*) FROM month_event WHERE to_state='fechado'").fetchone()[0]
            == 1
        )


def test_export_contains_month_state_and_event_history(client, db_path):
    from app.services.money.exports import export_data

    assert review(client).status_code == 200
    assert action(client, "close", 1).status_code == 200
    with closing(get_conn(db_path)) as con:
        exported = export_data(con, "csv")
    with ZipFile(BytesIO(exported)) as archive:
        manifest = json.loads(archive.read("manifest.json"))
        assert manifest["tables"]["month_close"]["row_count"] == 1
        assert manifest["tables"]["month_event"]["row_count"] == 2
        assert {"month_close.csv", "month_event.csv"}.issubset(archive.namelist())


def test_category_boundary_returns_safe_validation_error(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    expense = post(
        client, "/api/money/categories", {"name": "Despesa sintética", "type": "despesa"}
    )
    with closing(get_conn(db_path)) as con, con:
        # O total cabe, mas uma categoria isolada ultrapassa os inteiros exatos do cliente.
        entry(con, -(2**53 - 1), category=expense["id"])
        entry(con, -1, category=expense["id"])
        entry(con, 1, kind="estorno")
    response = client.get(URL)
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}


@pytest.mark.parametrize(
    "day", [date(2026, 10, 24), date(2026, 11, 1)], ids=["antecipado", "depois"]
)
def test_investment_cutoff_uses_local_today_or_month_end(client, monkeypatch, day):
    from app.services.rituals import month
    from tests.test_investments_balance import setup_balance

    monkeypatch.setattr(month, "_today", lambda: day, raising=False)
    position, price = setup_balance(client)
    newer = client.put(
        "/api/investments/positions/manual",
        headers=HEADERS,
        json={
            **position,
            "as_of": "2026-10-31",
            "value_native": "2000.00",
        },
    )
    assert newer.status_code == 200, newer.text
    newer = client.put(
        "/api/investments/prices",
        headers=HEADERS,
        json={
            **price,
            "date": "2026-10-31",
            "price": "9",
        },
    )
    assert newer.status_code == 200, newer.text
    assert review(client, accounts=[position["account_id"]]).status_code == 200
    data = action(client, "close", 1).json()
    early = day.month == 10
    assert data["as_of"] == ("2026-10-24" if early else "2026-10-31")
    assert data["investments"]["total"]["vale_hoje_cents"] == (500000 if early else 1800000)
    assert data["investment_positions"][0]["fx_date"] == ("2026-10-23" if early else "2026-10-31")


def test_future_month_cannot_close_but_current_month_can(client, db_path):
    # O relógio do teste está em 01/11/2026: novembro é o mês corrente, dezembro ainda não começou.
    def call(month, name, revision):
        return client.post(
            f"/api/rituals/months/{month}/{name}",
            headers=HEADERS,
            json={"expected_revision": revision, "account_ids": [], "invoice_ids": []}
            if name == "review"
            else {"expected_revision": revision},
        )

    assert call("2026-12", "review", 0).status_code == 200
    refused = call("2026-12", "close", 1)
    assert refused.status_code == 422
    assert refused.json()["code"] == "month_future"
    with closing(get_conn(db_path)) as con:
        row = con.execute("SELECT state FROM month_close WHERE month='2026-12'").fetchone()
        assert row["state"] == "revisado"
    assert call("2026-11", "review", 0).status_code == 200
    closed = call("2026-11", "close", 1)
    assert closed.status_code == 200, closed.text
    assert closed.json()["state"] == "fechado"


@pytest.mark.parametrize(
    "month", ["2026-00", "2026-13", "0000-10", "outubro"], ids=["zero", "13", "year0", "text"]
)
def test_month_validation_is_safe(client, month):
    response = client.get("/api/rituals/months/" + month)
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}


@pytest.mark.parametrize(
    "revision", [-1, True, 1.0, "1"], ids=["negative", "bool", "float", "text"]
)
def test_revision_is_strict(client, revision):
    assert action(client, "close", revision).status_code == 422


def test_migration_upgrades_and_enforces_append_only_events(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, p in _MIGRATIONS if p.name == "month_close.sql")
    migrations = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    init_db(path, migrations=migrations)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date)"
            " VALUES('Sintética','corrente','2026-01-01')"
        )
    init_db(path)
    with closing(get_conn(path)) as con, con:
        assert con.execute("SELECT name FROM account").fetchone()[0] == "Sintética"
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','importado')")
        con.execute(
            "INSERT INTO month_event(month,from_state,to_state,operation_id)"
            " VALUES('2026-10','importado','revisado','op1')"
        )
        for sql in ("UPDATE month_event SET reason='alterado'", "DELETE FROM month_event"):
            with pytest.raises(sqlite3.IntegrityError):
                con.execute(sql)
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO month_event(month,from_state,to_state,operation_id)"
                " VALUES('2026-10','importado','revisado','op1')"
            )
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
