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
    # O histórico de fevereiro já está dentro do saldo de 01/03; importá-lo soma de novo.
    lancamento(client, "2026-02-05", -120000)
    lancamento(client, "2026-02-20", 300000)
    assert conta(client)["balance_cents"] == before + 180000
    body = previa(client, "2026-02-05")
    account = conta(client)
    moved = patch(
        client,
        "/api/money/accounts/1",
        {
            "expected_revision": account["revision"],
            "opening_date": body["opening_date"],
            "opening_balance_cents": body["opening_balance_cents"],
        },
    )
    assert moved["opening_date"] == "2026-02-05"
    assert moved["opening_balance_cents"] == 320000
    assert moved["balance_cents"] == before


@pytest.mark.parametrize("opening_date", ["2026-03-01", "2026-03-02"], ids=["mesma", "depois"])
def test_date_must_move_back(client, opening_date):
    post(client, "/api/money/accounts", ABERTA)
    body = previa(client, opening_date, status=422)
    assert body["code"] == "abertura_nao_recua"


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
