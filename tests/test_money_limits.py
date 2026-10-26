"""Dados sintéticos do apêndice do brief, 03 §5.6; gerados em memória."""

from contextlib import closing

import pytest

from app.db import get_conn
from tests.test_money_api import HEADERS, patch, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


def category(client, name="Sintética", parent=None, kind="despesa"):
    return post(client, "/api/money/categories", {"name": name, "type": kind, "parent_id": parent})[
        "id"
    ]


def put_limit(client, cat, amount, revision=0, month="2026-10"):
    return client.put(
        f"/api/money/limits/{month}/{cat}",
        headers=HEADERS,
        json={"limit_cents": amount, "expected_revision": revision},
    )


def insert_entry(
    con, amount, kind="despesa", cat=None, state="revisado", month="2026-10", voided=None
):
    con.execute(
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, category_id, review_state, source,"
        " content_key, voided_at) VALUES(1, '2026-10-10', ?, ?, ?, 'Sintético', 'SINTÉTICO',"
        " ?, ?, 'manual', 'sintetico', ?)",
        (month, amount, kind, cat, state, voided),
    )


def test_appendix_flow_limits_pending_and_transfers(client, db_path):
    cats = [
        category(client, name)
        for name in [
            "Moradia",
            "Mercado",
            "Restaurantes",
            "Transporte",
            "Assinaturas",
            "Lazer",
            "Saúde",
            "Casa",
            "Educação",
            "Presentes",
        ]
    ]
    assert put_limit(client, cats[1], 160000).status_code == 200
    assert put_limit(client, cats[2], 60000).status_code == 200
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO account(name, kind, opening_date, opening_balance_cents)"
            " VALUES('Sintética', 'cartao', '2026-01-01', 50000)"
        )
        for cat, amount in zip(
            cats,
            [320000, 148022, 81240, 64000, 21470, 38990, 52000, 112313, 89000, 60000],
            strict=True,
        ):
            insert_entry(con, -amount, cat=cat)
        insert_entry(con, 1240000, "receita")
        insert_entry(con, -431280, "transferencia")
        insert_entry(con, 431280, "transferencia")
        insert_entry(con, -3800, cat=cats[2], state="pendente")
        insert_entry(con, 700, "receita", state="pendente")
        insert_entry(con, -999, voided="2026-10-10")
        insert_entry(con, -999, month="2026-11")
        before = con.total_changes
    response = client.get("/api/money/limits?month=2026-10")
    assert response.status_code == 200
    body = response.json()
    assert body["flow"] == {
        "entradas_cents": 1240000,
        "saidas_cents": 987035,
        "fluxo_cents": 252965,
        "entradas_pendentes_cents": 700,
        "saidas_pendentes_cents": 3800,
    }
    items = {i["category_id"]: i for i in body["items"]}
    assert items[cats[1]]["remaining_cents"] == 11978
    assert items[cats[2]]["exceeded_cents"] == 21240
    assert items[cats[2]]["pending_cents"] == 3800
    assert body["basis"] == "competence_month"
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM [transaction]").fetchone()[0] == before - 1


@pytest.mark.parametrize("parent_first", [True, False])
def test_parent_child_limit_conflict_both_orders(client, parent_first):
    parent = category(client)
    child = category(client, parent=parent)
    first, second = (parent, child) if parent_first else (child, parent)
    assert put_limit(client, first, 0).status_code == 200
    result = put_limit(client, second, 100)
    assert result.status_code == 409
    assert result.json()["code"] == "limit_overlap"
    assert put_limit(client, second, 100, month="2026-11").status_code == 200


def test_parent_consumption_refund_and_revision(client, db_path):
    parent = category(client)
    child = category(client, parent=parent)
    assert put_limit(client, parent, 100).json()["revision"] == 1
    assert put_limit(client, parent, 200).status_code == 409
    assert put_limit(client, parent, 200, revision=1).json()["revision"] == 2
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO account(name, kind, opening_date)"
            " VALUES('Sintética','corrente','2026-01-01')"
        )
        insert_entry(con, -100, cat=parent)
        insert_entry(con, -250, cat=child)
        insert_entry(con, 175, kind="estorno", cat=child)
    item = client.get("/api/money/limits?month=2026-10").json()["items"][0]
    assert (item["spent_cents"], item["remaining_cents"]) == (175, 25)
    url = f"/api/money/limits/2026-10/{parent}"
    assert client.delete(url + "?expected_revision=1", headers=HEADERS).status_code == 409
    assert client.delete(url + "?expected_revision=2", headers=HEADERS).status_code == 204
    assert client.get("/api/money/limits?month=2026-10").json()["items"] == []


@pytest.mark.parametrize("operation", ["put", "delete"])
def test_stale_limit_after_recreation(client, operation):
    cat = category(client)
    url = f"/api/money/limits/2026-10/{cat}"
    assert put_limit(client, cat, 100).json()["revision"] == 1
    assert client.delete(url + "?expected_revision=1", headers=HEADERS).status_code == 204
    assert client.get("/api/money/limits?month=2026-10").json()["items"] == []
    recreated = put_limit(client, cat, 300)
    assert recreated.status_code == 200
    if operation == "put":
        stale = put_limit(client, cat, 200, revision=1)
    else:
        stale = client.delete(url + "?expected_revision=1", headers=HEADERS)
    assert stale.status_code == 409
    assert stale.json()["code"] == "revision_conflict"
    assert client.get("/api/money/limits?month=2026-10").json()["items"] == [recreated.json()]
    revision = recreated.json()["revision"]
    updated = put_limit(client, cat, 400, revision=revision)
    assert updated.status_code == 200
    revision = updated.json()["revision"]
    assert client.delete(url + f"?expected_revision={revision}", headers=HEADERS).status_code == 204


@pytest.mark.parametrize("deleted", ["parent", "child"])
def test_deleted_limit_does_not_block_hierarchy(client, deleted):
    parent = category(client)
    child = category(client)
    removed, active = (parent, child) if deleted == "parent" else (child, parent)
    assert put_limit(client, removed, 100).status_code == 200
    assert (
        client.delete(
            f"/api/money/limits/2026-10/{removed}?expected_revision=1", headers=HEADERS
        ).status_code
        == 204
    )
    assert put_limit(client, active, 200).status_code == 200
    patch(client, f"/api/money/categories/{child}", {"parent_id": parent, "expected_revision": 1})
    assert put_limit(client, removed, 300).json()["code"] == "limit_overlap"
    assert (
        client.delete(
            f"/api/money/limits/2026-10/{active}?expected_revision=1", headers=HEADERS
        ).status_code
        == 204
    )
    assert put_limit(client, removed, 300).status_code == 200


@pytest.mark.parametrize("amount", [-1, 0.5, True, "100", 9007199254740992])
def test_invalid_limit_amount(client, amount):
    assert put_limit(client, category(client), amount).status_code == 422


def test_expense_only_and_closed_month(client, db_path):
    assert put_limit(client, category(client, kind="receita"), 100).status_code == 422
    cat = category(client)
    assert put_limit(client, cat, 100).status_code == 200
    with closing(get_conn(db_path)) as con, con:
        con.execute("CREATE TABLE month_close(month TEXT PRIMARY KEY, state TEXT)")
        con.execute("INSERT INTO month_close VALUES('2026-10','fechado')")
    assert put_limit(client, cat, 200, 1).status_code == 409
    assert (
        client.delete(
            f"/api/money/limits/2026-10/{cat}?expected_revision=1", headers=HEADERS
        ).status_code
        == 409
    )


def test_forecasts_explicit_validated_and_revision(client):
    cat = category(client)
    initial = client.get("/api/settings")
    assert initial.status_code == 200
    assert {
        key: initial.json()[key] for key in ("revision", "reading_reader_id", "money_forecasts")
    } == {"revision": 1, "reading_reader_id": 1, "money_forecasts": []}
    forecast = {
        "month": "2026-11",
        "income_cents": 1240000,
        "reserve_cents": 0,
        "expenses": [{"category_id": cat, "amount_cents": 60000}],
    }
    updated = patch(
        client, "/api/settings", {"expected_revision": 1, "money_forecasts": [forecast]}
    )
    assert updated["money_forecasts"] == [forecast]
    assert updated["reading_reader_id"] == 1
    patch(client, "/api/settings", {"expected_revision": 1, "money_forecasts": []}, 409)
    for forecasts in [
        [forecast, forecast],
        [{**forecast, "extra": 1}],
        [{**forecast, "expenses": [{"category_id": 9999, "amount_cents": 1}]}],
        [{**forecast, "expenses": forecast["expenses"] * 2}],
    ]:
        patch(client, "/api/settings", {"expected_revision": 2, "money_forecasts": forecasts}, 422)
    assert client.get("/api/settings").json() == updated


def test_safe_validation_and_mutation_header(client, caplog):
    result = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={"expected_revision": 1, "money_forecasts": "sentinela-privada"},
    )
    assert result.status_code == 422
    assert set(result.json()) == {"code", "message"}
    assert "sentinela-privada" not in result.text + caplog.text
    assert (
        client.put(
            "/api/money/limits/2026-10/1", json={"limit_cents": 1, "expected_revision": 0}
        ).status_code
        == 403
    )


def test_net_refund_and_overflow_return_safe_amounts(client, db_path):
    cat = category(client)
    assert put_limit(client, cat, 0).status_code == 200
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date)"
            " VALUES('Sintética','corrente','2026-01-01')"
        )
        insert_entry(con, 100, kind="estorno", cat=cat)
    item = client.get("/api/money/limits?month=2026-10").json()["items"][0]
    assert (item["spent_cents"], item["remaining_cents"], item["exceeded_cents"]) == (-100, 100, 0)
    with closing(get_conn(db_path)) as con, con:
        insert_entry(con, 9007199254740991, kind="receita")
    result = client.get("/api/money/limits?month=2026-10")
    assert result.status_code == 422
    assert result.json()["code"] == "out_of_range"


def test_large_category_ids_are_validation_errors(client):
    large = 10**30
    assert put_limit(client, large, 100).status_code == 422
    assert (
        client.delete(
            f"/api/money/limits/2026-10/{large}?expected_revision=1", headers=HEADERS
        ).status_code
        == 422
    )
    response = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": 1,
            "money_forecasts": [
                {
                    "month": "2026-11",
                    "income_cents": 0,
                    "reserve_cents": 0,
                    "expenses": [{"category_id": large, "amount_cents": 1}],
                }
            ],
        },
    )
    assert response.status_code == 422
