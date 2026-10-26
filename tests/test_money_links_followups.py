"""Regressões sintéticas da revisão 1.1, sem arquivos bancários reais."""

import sqlite3
from contextlib import closing
from datetime import date

import pytest

from app.db import get_conn
from core.imports.normalized import NormalizedRow
from core.money.cents import JS_SAFE_MAX
from core.money.consolidation import FlowEntry, month_totals
from core.money.types import ReviewState, TransactionKind
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, patch, post  # noqa: F401
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


def tx(client, amount=-1000, kind="despesa", account_id=1, **extra):
    return post(
        client,
        "/api/money/transactions",
        dict(
            account_id=account_id,
            posted_on="2026-10-20",
            amount_cents=amount,
            kind=kind,
            description="Compra sintética",
            **extra,
        ),
    )["transaction"]


def test_reversal_inherits_category_and_rejects_income(client):
    post(client, "/api/money/accounts", CARTAO)
    purchase = tx(client, category_id=2)
    credit = tx(client, 250, "estorno")
    linked = patch(
        client,
        f"/api/money/transactions/{credit['id']}",
        {"expected_revision": 1, "reversal_of_id": purchase["id"]},
    )
    assert linked["category_id"] == 2
    assert tx(client)["amount_cents"] == -1000
    income = tx(client, 250, "receita")
    patch(
        client,
        f"/api/money/transactions/{credit['id']}",
        {"expected_revision": 2, "reversal_of_id": income["id"]},
        422,
    )


def test_second_iof_line_cannot_overwrite_purchase(client):
    post(client, "/api/money/accounts", CARTAO)
    purchase = tx(client)
    first, second = tx(client, -43), tx(client, -55)
    patch(
        client,
        f"/api/money/transactions/{first['id']}",
        {"expected_revision": 1, "iof_of_id": purchase["id"]},
    )
    patch(
        client,
        f"/api/money/transactions/{second['id']}",
        {"expected_revision": 1, "iof_of_id": purchase["id"]},
        409,
    )


def test_category_type_checked_on_create_and_patch(client):
    post(client, "/api/money/accounts", CORRENTE)
    payload = dict(
        account_id=1,
        posted_on="2026-10-20",
        amount_cents=100,
        kind="receita",
        description="Entrada sintética",
        category_id=2,
    )
    post(client, "/api/money/transactions", payload, 422)
    entry = tx(client, 100, "receita")
    patch(
        client,
        f"/api/money/transactions/{entry['id']}",
        {"expected_revision": 1, "category_id": 2},
        422,
    )


def test_archiving_parent_archives_children_and_rejects_new_child(client):
    categories = client.get("/api/money/categories").json()
    parent = next(c for c in categories if c["name"] == "Taxas")
    patch(
        client, f"/api/money/categories/{parent['id']}", {"expected_revision": 1, "archived": True}
    )
    child = next(c for c in client.get("/api/money/categories").json() if c["name"] == "IOF")
    assert child["archived_at"] is not None
    post(
        client,
        "/api/money/categories",
        {"name": "Outra", "type": "despesa", "parent_id": parent["id"]},
        422,
    )


def test_account_balance_out_of_range_is_safe_error(client):
    post(client, "/api/money/accounts", {**CORRENTE, "opening_balance_cents": JS_SAFE_MAX})
    tx(client, 1, "receita")
    response = client.get("/api/money/accounts")
    assert response.status_code == 422
    assert response.json()["code"] == "out_of_range"


def test_month_total_out_of_range_is_rejected():
    with pytest.raises(ValueError):
        month_totals(
            [
                FlowEntry(TransactionKind.receita, JS_SAFE_MAX, ReviewState.revisado),
                FlowEntry(TransactionKind.receita, 1, ReviewState.revisado),
            ]
        )


@pytest.mark.parametrize(
    "kind,amount",
    [
        (TransactionKind.despesa, 1),
        (TransactionKind.receita, -1),
        (TransactionKind.estorno, -1),
        (TransactionKind.transferencia, 0),
    ],
)
def test_normalized_row_validates_sign(kind, amount):
    with pytest.raises(ValueError):
        NormalizedRow(date(2026, 10, 20), amount, "Sintético", "SINTÉTICO", kind=kind)


def test_non_card_rejects_card_days_on_create_and_patch(client):
    post(client, "/api/money/accounts", {**CORRENTE, "closing_day": 24}, 422)
    account = post(client, "/api/money/accounts", CORRENTE)
    patch(
        client, f"/api/money/accounts/{account['id']}", {"expected_revision": 1, "due_day": 1}, 422
    )


def test_purchase_total_cannot_be_lowered_below_existing_installment(client, db_path):
    post(client, "/api/money/accounts", CARTAO)
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count, quality)"
            " VALUES(1, 'Sintético', 3, 'estimado')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id, number, expected_month, expected_amount_cents,"
            " quality, state) VALUES(1, 3, '2026-11', 100, 'estimado', 'prevista')"
        )
        con.commit()
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE installment_purchase SET total_count = 2 WHERE id = 1")


def test_installment_cannot_belong_to_other_account(client, db_path):
    post(client, "/api/money/accounts", CARTAO)
    post(client, "/api/money/accounts", {**CARTAO, "name": "Outro cartão"})
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count, quality)"
            " VALUES(1, 'Sintético', 3, 'estimado')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id, number, expected_month, expected_amount_cents,"
            " quality, state) VALUES(1, 3, '2026-11', 100, 'estimado', 'prevista')"
        )
        con.commit()
    post(
        client,
        "/api/money/transactions",
        dict(
            account_id=2,
            posted_on="2026-10-20",
            amount_cents=-100,
            kind="despesa",
            description="Sintético",
            installment_id=1,
        ),
        422,
    )
