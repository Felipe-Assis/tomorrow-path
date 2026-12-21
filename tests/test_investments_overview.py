"""Leitura da tela com banco descartável; valores inteiramente sintéticos."""

import json
import sqlite3
from contextlib import closing
from datetime import date

import pytest

from app.db import get_conn
from app.services.investments.valuation import valued_positions
from tests.test_investments_api import (
    ABCD4,
    B3,
    EUA,
    HEADERS,
    OKX,
    USD_ASSET_ID,
    USDT_ASSET_ID,
    XAAA,
    get,
    patch,
    post,
    put,
)
from tests.test_investments_api import client as client
from tests.test_investments_api import db_path as db_path


@pytest.mark.parametrize("change", ["create", "archive"], ids=["nova", "arquivada"])
def test_account_changes_preserve_previous_months(client, change):
    account = post(client, "/api/money/accounts", B3)
    asset = post(client, "/api/investments/assets", ABCD4)["id"]
    put(
        client,
        "/api/investments/positions/manual",
        {
            "account_id": account["id"],
            "asset_id": asset,
            "as_of": "2026-08-31",
            "value_cents": 15000,
        },
    )
    post(
        client,
        "/api/investments/movements",
        {
            "account_id": account["id"],
            "posted_on": "2026-08-31",
            "kind": "compra",
            "amount_cents": 10000,
            "brl_quality": "medido",
        },
    )
    before = get(client, "/api/investments/overview?as_of=2026-10-24")["history"][-2]
    assert before["summary"]["total"]["rendeu_cents"] == 5000
    if change == "create":
        post(client, "/api/money/accounts", {**EUA, "opening_date": "2026-10-20"})
    else:
        patch(
            client,
            f"/api/money/accounts/{account['id']}",
            {"expected_revision": account["revision"], "archived": True},
        )
    after = get(client, "/api/investments/overview?as_of=2026-10-24")["history"][-2]
    assert after == before


def test_overview_empty_has_no_invented_value(client):
    response = client.get("/api/investments/overview?as_of=2026-10-24")
    assert response.status_code == 200
    data = response.json()
    assert data["positions"] == []
    assert len(data["history"]) == 13
    assert data["history"][0]["as_of"] == "2025-10-31"
    assert data["history"][-1]["as_of"] == "2026-10-24"
    assert all(point["summary"]["total"]["vale_hoje_cents"] is None for point in data["history"])
    assert data["staking"]["month_cents"] is None
    assert response.headers["cache-control"] == "no-store"


def test_history_uses_only_positions_and_prices_known_at_month_end(client):
    account = post(client, "/api/money/accounts", B3)["id"]
    asset = post(client, "/api/investments/assets", ABCD4)["id"]
    for day, value in [("2026-08-31", 10000), ("2026-09-30", 15000), ("2026-10-23", 17000)]:
        put(
            client,
            "/api/investments/positions/manual",
            {
                "account_id": account,
                "asset_id": asset,
                "as_of": day,
                "value_cents": value,
            },
        )
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    assert [point["summary"]["total"]["vale_hoje_cents"] for point in data["history"][-3:]] == [
        10000,
        15000,
        17000,
    ]
    assert data["positions"][0]["as_of"] == "2026-10-23"


@pytest.mark.parametrize("selected", [True, False], ids=["uma-conta", "todas"])
def test_positions_load_latest_parts_once_at_cutoff(client, db_path, selected):
    account = post(client, "/api/money/accounts", OKX)["id"]
    other = post(client, "/api/money/accounts", B3)["id"]
    asset = post(client, "/api/investments/assets", ABCD4)["id"]
    photos = [
        (account, "2026-10-01", "trading", "", 500, "arquivo", "5", "2026-10-01"),
        (account, "2026-10-09", "trading", "", 1000, "arquivo", "5", "2026-10-09"),
        (account, "2026-10-09", "funding", "livre", 120, "arquivo", "6", "2026-10-08"),
        (account, "2026-10-09", "funding", "", 80, "arquivo", "7", "2026-10-07"),
        (account, "2026-10-09", "earn", "", 8000, "calculada", "8", "2026-10-06"),
        (account, "2026-10-11", "earn", "", 9000, "arquivo", "5", "2026-10-11"),
        (other, "2026-10-10", "", "", 3000, "arquivo", "5", "2026-10-10"),
    ]
    with closing(get_conn(db_path)) as con:
        con.executemany(
            "INSERT INTO position(asset_id,account_id,as_of,venue,situation,value_cents,origin,"
            " quality,fx_rate,fx_source,fx_date,batch_key,value_source)"
            " VALUES(?,?,?,?,?,?,?,'medida',?,'remessa',?,'lote:a','saldo-informado')",
            ((asset, *photo) for photo in photos),
        )
        loaded_photos = set()

        def record_position_rows(cursor, values):
            row = sqlite3.Row(cursor, values)
            if "venue" in row.keys() and "as_of" in row.keys():
                loaded_photos.add((row["account_id"], row["as_of"]))
            return row

        con.row_factory = record_position_rows
        statements = []
        con.set_trace_callback(statements.append)
        position, *remaining = valued_positions(
            con, on=date(2026, 10, 10), account_id=account if selected else None
        )

    expected_photos = {(account, "2026-10-09")}
    if not selected:
        expected_photos.add((other, "2026-10-10"))
    assert loaded_photos == expected_photos
    assert [p.account_id for p in remaining] == ([] if selected else [other])
    assert position.vale_hoje_cents == 1200
    assert position.fx_date == date(2026, 10, 7 if selected else 9)
    assert position.fx_price_source is None
    assert [(part.venue, part.situation) for part in position.parts] == [
        ("funding", ""),
        ("funding", "livre"),
        ("trading", ""),
    ]
    assert {(part.batch_key, part.value_source) for part in position.parts} == {
        ("lote:a", "saldo-informado")
    }
    assert len(statements) == 1, statements


def test_closed_snapshot_wins_over_later_corrections(client, db_path):
    frozen = get(client, "/api/investments/summary?as_of=2026-09-30")
    frozen["total"]["vale_hoje_cents"] = 12345
    # Snapshot antigo permanece como foi fechado, inclusive o zero anterior à decisão 61.
    frozen["total"]["guardado_cents"] = 0
    frozen["total"]["guardado_reason"] = None
    frozen["total"]["rendeu_cents"] = 12345
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO month_close(month,state,snapshot_json) VALUES (?, ?, ?)",
            (
                "2026-09",
                "fechado",
                json.dumps({"investments": frozen}),
            ),
        )
        con.commit()
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    assert data["history"][-2]["source"] == "month_close"
    assert data["history"][-2]["summary"]["total"]["vale_hoje_cents"] == 12345
    assert data["history"][-2]["summary"] == frozen
    with closing(get_conn(db_path)) as con:
        stored = con.execute(
            "SELECT snapshot_json FROM month_close WHERE month='2026-09'"
        ).fetchone()[0]
        assert json.loads(stored)["investments"] == frozen


def test_staking_is_funding_income_and_excludes_dividends_and_future(client):
    account = post(client, "/api/money/accounts", OKX)["id"]
    for day, cents, namespace, kind in [
        ("2026-01-20", 19080, "okx:csv:funding", "rendimento"),
        ("2026-10-20", 2380, "okx:csv:funding", "rendimento"),
        ("2026-10-20", 99900, "dividendos", "rendimento"),
        ("2026-10-20", 680000, "okx:csv:funding", "entrada_de_dinheiro"),
        ("2026-10-25", 500, "okx:csv:funding", "rendimento"),
    ]:
        post(
            client,
            "/api/investments/movements",
            {
                "account_id": account,
                "posted_on": day,
                "kind": kind,
                "amount_cents": cents,
                "brl_quality": "medido",
                "external_namespace": namespace,
                "external_id": f"yield:{day}:{kind}",
            },
        )
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    assert data["staking"]["month_cents"] == 2380
    assert data["staking"]["year_cents"] == 21460
    assert data["summary"]["total"]["guardado_cents"] == 680000
    assert data["staking"]["last_on"] == "2026-10-20"


def test_staking_missing_brl_is_unknown_not_zero(client):
    account = post(client, "/api/money/accounts", OKX)["id"]
    post(
        client,
        "/api/investments/movements",
        {
            "account_id": account,
            "posted_on": "2026-10-20",
            "kind": "rendimento",
            "external_namespace": "okx:csv:funding",
            "external_id": "yield:2026-10-20:USDT",
            "native_amount": "0.2",
            "native_currency": "USDT",
        },
    )
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    assert data["staking"]["month_cents"] is None
    assert data["staking"]["year_cents"] is None


def test_airdrop_in_funding_is_not_staking(client):
    account = post(client, "/api/money/accounts", OKX)["id"]
    for external_id, cents in [("yield:2026-10-20:ETH", 2380), ("received-example", 40000)]:
        post(
            client,
            "/api/investments/movements",
            {
                "account_id": account,
                "posted_on": "2026-10-20",
                "kind": "rendimento",
                "external_namespace": "okx:csv:funding",
                "external_id": external_id,
                "amount_cents": cents,
                "brl_quality": "medido",
            },
        )
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    assert data["staking"]["month_cents"] == 2380


def test_airdrop_is_neither_staking_nor_contribution(client):
    account = post(client, "/api/money/accounts", OKX)["id"]
    for kind, external_id, cents in [
        ("entrada_de_dinheiro", "90000000004", 50000),
        ("rendimento", "yield:2026-10-20:ETH", 2380),
        ("airdrop", "90000000002", 40000),
        # Nem um ID parecido com o do rendimento faz o airdrop virar staking.
        ("airdrop", "yield:2026-10-21:ABC", 1),
    ]:
        post(
            client,
            "/api/investments/movements",
            {
                "account_id": account,
                "posted_on": "2026-10-20",
                "kind": kind,
                "external_namespace": "okx:csv:funding",
                "external_id": external_id,
                "amount_cents": cents,
                "brl_quality": "medido",
            },
        )
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    staking = data["staking"]
    assert (staking["month_cents"], staking["year_cents"], staking["last_on"]) == (
        2380,
        2380,
        "2026-10-20",
    )
    assert data["summary"]["total"]["guardado_cents"] == 50000
    page = get(client, "/api/investments/movements?kind=airdrop")
    assert [item["amount_cents"] for item in page["items"]] == [40000, 1]
    refused = client.post(
        "/api/investments/movements",
        headers=HEADERS,
        json={
            "account_id": account,
            "posted_on": "2026-10-20",
            "kind": "airdrop",
            "amount_cents": -1,
            "brl_quality": "medido",
        },
    )
    assert refused.status_code == 422


def test_position_without_movements_does_not_invent_profit(client):
    account = post(client, "/api/money/accounts", B3)["id"]
    asset = post(client, "/api/investments/assets", ABCD4)["id"]
    put(
        client,
        "/api/investments/positions/manual",
        {
            "account_id": account,
            "asset_id": asset,
            "as_of": "2026-09-30",
            "value_cents": 15000,
        },
    )
    # Rendimento e movimento futuro não comprovam quanto foi guardado nessa data.
    for day, kind in [("2026-09-30", "rendimento"), ("2026-10-25", "compra")]:
        post(
            client,
            "/api/investments/movements",
            {
                "account_id": account,
                "posted_on": day,
                "kind": kind,
                "amount_cents": 10000,
                "brl_quality": "medido",
            },
        )
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    for totals in [
        data["summary"]["total"],
        data["summary"]["accounts"][0],
        data["history"][-2]["summary"]["total"],
    ]:
        assert totals["vale_hoje_cents"] == 15000
        assert totals["guardado_cents"] is None
        assert totals["guardado_reason"] == "sem_movimentacao"
        assert totals["rendeu_cents"] is None


def test_known_zero_is_preserved_but_incomplete_total_is_unknown(client):
    account = post(client, "/api/money/accounts", OKX)["id"]
    for kind in ["entrada_de_dinheiro", "retirada"]:
        post(
            client,
            "/api/investments/movements",
            {
                "account_id": account,
                "posted_on": "2026-10-01",
                "kind": kind,
                "amount_cents": 10000 if kind == "entrada_de_dinheiro" else -10000,
                "brl_quality": "medido",
            },
        )
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    assert data["summary"]["total"]["guardado_cents"] == 0
    post(client, "/api/money/accounts", B3)
    data = get(client, "/api/investments/overview?as_of=2026-10-24")
    assert data["summary"]["accounts"][0]["guardado_cents"] == 0
    assert data["summary"]["total"]["guardado_cents"] is None


def test_manual_us_balance_survives_read_and_replaces_same_date(client):
    account = post(client, "/api/money/accounts", EUA)["id"]
    asset = post(client, "/api/investments/assets", XAAA)["id"]
    put(
        client,
        "/api/investments/prices",
        {
            "asset_id": USD_ASSET_ID,
            "date": "2026-10-23",
            "price": "5.0377",
            "currency": "BRL",
            "source": "manual",
        },
    )
    for balance, cents in [("2480.00", 1249350), ("2486.30", 1252523)]:
        put(
            client,
            "/api/investments/positions/manual",
            {
                "account_id": account,
                "asset_id": asset,
                "as_of": "2026-09-09",
                "value_native": balance,
            },
        )
        data = get(client, "/api/investments/overview?as_of=2026-10-24")
        assert len(data["positions"]) == 1
        current = data["positions"][0]
        assert current["value_native"] == balance
        assert current["vale_hoje_cents"] == cents
        assert current["fx_price_source"] == "manual"
        assert (current["as_of"], current["fx_date"], current["origin"]) == (
            "2026-09-09",
            "2026-10-23",
            "manual",
        )
        assert data["summary"]["total"]["rendeu_cents"] is None


@pytest.mark.parametrize(
    ("source", "rate", "cents"), [("bcb", "5.0377", 5038), ("okx", "5.50", 5500)]
)
def test_usd_position_reports_the_selected_price_row(client, db_path, source, rate, cents):
    account = post(client, "/api/money/accounts", EUA)["id"]
    asset = post(client, "/api/investments/assets", XAAA)["id"]
    day = "2026-10-24"
    put(
        client,
        "/api/investments/positions/manual",
        {"account_id": account, "asset_id": asset, "as_of": day, "value_native": "10"},
    )
    with closing(get_conn(db_path)) as con, con:
        con.executemany(
            "INSERT INTO price(asset_id,date,source,price,currency,fetched_at)"
            " VALUES(?,?,?,?,'BRL',?)",
            [
                (USD_ASSET_ID, day, "manual", "6", f"{day}T10:00:00Z"),
                (USD_ASSET_ID, day, source, rate, f"{day}T11:00:00Z"),
                (USDT_ASSET_ID, day, "okx", "7", f"{day}T12:00:00Z"),
            ],
        )
        statements = []
        con.set_trace_callback(statements.append)
        [position] = valued_positions(con, on=date.fromisoformat(day))
        con.set_trace_callback(None)

    assert len(statements) == 3, statements
    assert (position.fx_rate, position.fx_source, position.fx_date) == (
        rate,
        "ptax",
        date.fromisoformat(day),
    )
    assert (position.fx_price_source, position.vale_hoje_cents) == (source, cents)
    [position_out] = get(client, f"/api/investments/overview?as_of={day}")["positions"]
    assert position_out == position.model_dump(mode="json")
