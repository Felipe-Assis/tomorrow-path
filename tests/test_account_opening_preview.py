"""I-2: recuar a data de abertura sem mudar o saldo atual (regra do orquestrador, 02/11).

Saldo de abertura novo = antigo menos a soma dos lançamentos ativos da conta entre a data nova
(inclusive) e a antiga (exclusive). Só dados sintéticos.
"""

from contextlib import closing

import pytest

from app.db import get_conn
from tests.test_money_api import HEADERS, patch, post
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path

ABERTA = {"name": "Inter", "kind": "corrente", "opening_date": "2026-03-01"}
URL = "/api/money/accounts/1/opening-preview"


def lancamento(client, posted_on, cents, description="LOJA SINTETICA"):
    kind = "despesa" if cents < 0 else "receita"
    body = {
        "account_id": 1,
        "posted_on": posted_on,
        "amount_cents": cents,
        "kind": kind,
        "description": description,
    }
    return post(client, "/api/money/transactions", body)["transaction"]


def previa(client, opening_date, status=200):
    response = client.get(URL, params={"opening_date": opening_date}, headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json()


def conta(client):
    return client.get("/api/money/accounts").json()[0]


@pytest.mark.parametrize(
    ("posted_on", "counted"),
    [
        ("2026-02-05", True),
        ("2026-02-28", True),
        ("2026-03-01", False),
        ("2026-02-04", False),
        ("2026-03-10", False),
    ],
    ids=["dia-novo", "vespera", "dia-antigo", "antes-do-novo", "depois"],
)
def test_sum_takes_new_day_inclusive_and_old_day_exclusive(client, posted_on, counted):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 500000})
    lancamento(client, posted_on, -120000)
    body = previa(client, "2026-02-05")
    assert body["opening_date"] == "2026-02-05"
    assert body["transactions_count"] == (1 if counted else 0)
    assert body["transactions_sum_cents"] == (-120000 if counted else 0)
    assert body["opening_balance_cents"] == (620000 if counted else 500000)


def test_voided_transaction_is_left_out(client, db_path):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 500000})
    voided = lancamento(client, "2026-02-10", -7777)
    lancamento(client, "2026-02-11", 300000)
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE [transaction] SET voided_at='2026-03-02' WHERE id=?", (voided["id"],))
    body = previa(client, "2026-02-05")
    assert body["transactions_count"] == 1
    assert body["opening_balance_cents"] == 200000


def test_closed_month_still_counts_because_the_balance_counts_it(client, db_path):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 500000})
    lancamento(client, "2026-02-10", -120000)
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES ('2026-02','fechado')")
    body = previa(client, "2026-02-01")
    assert body["transactions_count"] == 1
    assert body["opening_balance_cents"] == 620000


def test_values_are_integer_cents(client):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 1})
    lancamento(client, "2026-02-10", -10915)
    response = client.get(URL, params={"opening_date": "2026-02-01"}, headers=HEADERS)
    assert '"opening_balance_cents":10916' in response.text.replace(" ", "")
    assert all(
        isinstance(value, int) for key, value in response.json().items() if key != "opening_date"
    )


def test_moving_with_the_suggestion_keeps_the_current_balance(client):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 500000})
    lancamento(client, "2026-03-10", -4500)
    before = conta(client)["balance_cents"]
    # O histórico anterior à abertura não muda o saldo atual.
    lancamento(client, "2026-02-05", -120000)
    lancamento(client, "2026-02-20", 300000)
    assert conta(client)["balance_cents"] == before
    body = previa(client, "2026-02-05")
    account = conta(client)
    moved = patch(
        client,
        "/api/money/accounts/1",
        {
            "expected_revision": account["revision"],
            "opening_date": body["opening_date"],
            "opening_balance_cents": body["opening_balance_cents"],
            "transactions_count": body["transactions_count"],
            "transactions_sum_cents": body["transactions_sum_cents"],
        },
    )
    assert moved["opening_date"] == "2026-02-05"
    assert moved["opening_balance_cents"] == 320000
    assert moved["balance_cents"] == before


def test_same_date_keeps_opening_balance(client):
    post(client, "/api/money/accounts", ABERTA)
    body = previa(client, "2026-03-01")
    assert body["opening_balance_cents"] == 0
    assert body["transactions_count"] == 0


@pytest.mark.parametrize(
    ("posted_on", "voided", "expected"),
    [("2026-03-01", False, 499000), ("2026-02-28", False, 500000), ("2026-03-01", True, 500000)],
    ids=["abertura", "vespera", "anulado"],
)
def test_balance_counts_only_active_transactions_from_opening(
    client, db_path, posted_on, voided, expected
):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 500000})
    transaction = lancamento(client, posted_on, -1000)
    if voided:
        with closing(get_conn(db_path)) as con, con:
            con.execute(
                "UPDATE [transaction] SET voided_at='2026-03-02' WHERE id=?", (transaction["id"],)
            )
    assert conta(client)["balance_cents"] == expected


def test_advance_includes_old_day_excludes_new_day_and_voided_and_preserves_balance(
    client, db_path
):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 500000})
    lancamento(client, "2026-02-28", 9000)
    lancamento(client, "2026-03-01", -1000)
    lancamento(client, "2026-03-14", 4000)
    lancamento(client, "2026-03-15", -2000)
    voided = lancamento(client, "2026-03-10", -7000)
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE [transaction] SET voided_at='2026-03-16' WHERE id=?", (voided["id"],))
    body = previa(client, "2026-03-15")
    assert body["transactions_count"] == 2
    assert body["transactions_sum_cents"] == 3000
    assert body["opening_balance_cents"] == 503000
    before = conta(client)
    moved = patch(
        client,
        "/api/money/accounts/1",
        {
            "expected_revision": before["revision"],
            "opening_date": body["opening_date"],
            "opening_balance_cents": body["opening_balance_cents"],
            "transactions_count": body["transactions_count"],
            "transactions_sum_cents": body["transactions_sum_cents"],
        },
    )
    assert moved["balance_cents"] == before["balance_cents"] == 501000


def test_advancing_suggestion_out_of_range_is_refused(client):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 2**53 - 1})
    lancamento(client, "2026-03-01", 1)
    lancamento(client, "2026-03-02", -1)
    assert conta(client)["balance_cents"] == 2**53 - 1
    assert previa(client, "2026-03-02", status=422)["code"] == "out_of_range"


def test_unknown_account_is_404(client):
    response = client.get(URL, params={"opening_date": "2026-02-01"}, headers=HEADERS)
    assert response.status_code == 404
    assert response.json()["code"] == "not_found"


def test_suggestion_out_of_range_is_refused(client, db_path):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 2**53 - 1})
    lancamento(client, "2026-02-10", -1)
    body = previa(client, "2026-02-01", status=422)
    assert body["code"] == "out_of_range"


def test_preview_writes_nothing(client, db_path):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 500000})
    lancamento(client, "2026-02-10", -1000)
    before = conta(client)
    previa(client, "2026-02-01")
    assert conta(client) == before


@pytest.mark.parametrize("target", ["2026-02-01", "2026-04-01"], ids=["recuar", "avancar"])
@pytest.mark.parametrize("change", ["insert", "void", "amount", "zero_sum"])
def test_changed_interval_requires_new_preview(client, db_path, target, change):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 100000})
    day = "2026-02-10" if target < ABERTA["opening_date"] else "2026-03-10"
    transaction = lancamento(client, day, 20000)
    preview = previa(client, target)
    if change == "void":
        with closing(get_conn(db_path)) as con, con:
            con.execute(
                "UPDATE [transaction] SET voided_at='2026-04-02' WHERE id=?", (transaction["id"],)
            )
    elif change == "amount":
        with closing(get_conn(db_path)) as con, con:
            con.execute(
                "UPDATE [transaction] SET amount_cents=30000 WHERE id=?", (transaction["id"],)
            )
    else:
        lancamento(client, day, 7000)
        if change == "zero_sum":
            lancamento(client, day, -7000)
    before = conta(client)
    response = client.patch(
        "/api/money/accounts/1",
        headers=HEADERS,
        json={"expected_revision": before["revision"], **preview, "name": "Nome novo"},
    )
    assert response.status_code == 409, response.text
    assert response.json()["code"] == "opening_preview_changed"
    assert conta(client) == before
    # Uma nova conferência permite gravar e preserva o saldo observado antes da mudança.
    refreshed = previa(client, target)
    moved = patch(
        client, "/api/money/accounts/1", {"expected_revision": before["revision"], **refreshed}
    )
    assert moved["balance_cents"] == before["balance_cents"]


@pytest.mark.parametrize("target", ["2026-02-01", "2026-04-01"], ids=["recuar", "avancar"])
@pytest.mark.parametrize(
    "missing", ["all", "transactions_sum_cents", "transactions_count", "opening_balance_cents"]
)
def test_date_change_without_preview_is_refused(client, target, missing):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 100000})
    body = {"expected_revision": 1, **previa(client, target)}
    if missing == "all":
        del body["transactions_sum_cents"], body["transactions_count"]
    else:
        del body[missing]
    before = conta(client)
    response = client.patch("/api/money/accounts/1", headers=HEADERS, json=body)
    assert response.status_code == 422, response.text
    assert response.json()["code"] == "opening_preview_required"
    assert conta(client) == before


def test_fresh_preview_allows_manual_balance_and_ignores_transactions_outside_interval(client):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": 100000})
    preview = previa(client, "2026-02-01")
    lancamento(client, "2026-01-31", 7000)
    lancamento(client, "2026-03-01", 2000)
    moved = patch(
        client,
        "/api/money/accounts/1",
        {"expected_revision": 1, **preview, "opening_balance_cents": 90000},
    )
    assert moved["opening_balance_cents"] == 90000
    assert moved["balance_cents"] == 92000


@pytest.mark.parametrize("sign", [-1, 1], ids=["minimo", "maximo"])
def test_manual_opening_with_balance_out_of_range_rolls_back(client, sign):
    post(client, "/api/money/accounts", ABERTA)
    lancamento(client, "2026-03-10", sign)
    preview = previa(client, "2026-02-01")
    before = conta(client)
    response = client.patch(
        "/api/money/accounts/1",
        headers=HEADERS,
        json={
            "expected_revision": before["revision"],
            **preview,
            "opening_balance_cents": sign * (2**53 - 1),
        },
    )
    assert response.status_code == 422, response.text
    assert response.json()["code"] == "out_of_range"
    assert conta(client) == before


@pytest.mark.parametrize("sign", [-1, 1], ids=["minimo", "maximo"])
def test_preview_refuses_unsafe_interval_sum_even_when_suggestion_fits(client, sign):
    post(client, "/api/money/accounts", {**ABERTA, "opening_balance_cents": sign * (2**53 - 1)})
    lancamento(client, "2026-02-10", sign * (2**53 - 1))
    lancamento(client, "2026-02-11", sign * 2)
    before = conta(client)
    body = previa(client, "2026-02-01", status=422)
    assert body["code"] == "out_of_range"
    assert conta(client) == before


@pytest.mark.parametrize("sign", [-1, 1], ids=["minimo", "maximo"])
def test_patch_refuses_interval_sum_outside_exact_integer_range(client, sign):
    post(client, "/api/money/accounts", ABERTA)
    before = conta(client)
    response = client.patch(
        "/api/money/accounts/1",
        headers=HEADERS,
        json={
            "expected_revision": 1,
            **previa(client, "2026-02-01"),
            "transactions_sum_cents": sign * 2**53,
        },
    )
    assert response.status_code == 422, response.text
    assert response.json()["code"] == "validation_error"
    assert conta(client) == before
