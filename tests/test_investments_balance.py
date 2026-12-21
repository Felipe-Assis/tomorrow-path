"""Regressões do saldo agregado e da edição concorrente, com dados sintéticos."""

from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

import pytest

from tests.test_investments_api import EUA, HEADERS, USD_ASSET_ID, XAAA, get, post, put
from tests.test_investments_api import client as client
from tests.test_investments_api import db_path as db_path


def setup_balance(client):
    account = post(client, "/api/money/accounts", EUA)["id"]
    asset = post(client, "/api/investments/assets", XAAA)["id"]
    price = {
        "asset_id": USD_ASSET_ID,
        "date": "2026-10-23",
        "price": "5",
        "currency": "BRL",
        "source": "manual",
    }
    put(client, "/api/investments/prices", price)
    position = {
        "account_id": account,
        "asset_id": asset,
        "as_of": "2026-10-23",
        "value_native": "1000.00",
        "situation": "livre",
    }
    put(client, "/api/investments/positions/manual", position)
    return position, price


def draft(client, position):
    overview = get(client, "/api/investments/overview?as_of=2026-10-24")
    revision = next(
        (
            item["revision"]
            for item in overview.get("manual_balances", [])
            if item["account_id"] == position["account_id"]
            and item["asset_id"] == position["asset_id"]
        ),
        "0" * 64,
    )
    return {
        "account_id": position["account_id"],
        "asset_id": position["asset_id"],
        "as_of": position["as_of"],
        "value_native": "1100.00",
        "fx_rate": "5",
        "fx_date": "2026-10-23",
        "expected_revision": revision,
    }


@pytest.mark.parametrize("multiple", [False, True], ids=["livre", "partes"])
def test_balance_replaces_all_parts_only_on_requested_date(client, multiple):
    position, _ = setup_balance(client)
    put(
        client,
        "/api/investments/positions/manual",
        {**position, "as_of": "2026-09-30", "value_native": "900.00"},
    )
    if multiple:
        put(
            client,
            "/api/investments/positions/manual",
            {**position, "situation": "", "value_native": "500.00"},
        )
    put(client, "/api/investments/balance/manual", draft(client, position))
    current = get(client, "/api/investments/overview?as_of=2026-10-24")["positions"][0]
    assert current["value_native"] == "1100.00"
    assert current["vale_hoje_cents"] == 550000
    assert (current["fx_source"], current["fx_price_source"]) == ("ptax", "manual")
    assert len(current["parts"]) == 1
    history = get(
        client,
        f"/api/investments/positions/history?account_id={position['account_id']}&asset_id={position['asset_id']}",
    )
    assert history[0]["as_of"] == "2026-09-30"
    assert history[0]["value_native"] == "900.00"


@pytest.mark.parametrize("change", ["position", "price", "new_date"], ids=["saldo", "ptax", "data"])
def test_stale_balance_rejects_both_writes(client, change):
    position, price = setup_balance(client)
    stale = draft(client, position)
    if change == "price":
        put(client, "/api/investments/prices", {**price, "price": "6"})
    else:
        newer = {**position, "value_native": "2000.00"}
        if change == "new_date":
            newer["as_of"] = "2026-10-24"
        put(client, "/api/investments/positions/manual", newer)
    before = get(client, "/api/investments/overview?as_of=2026-10-24")["positions"]
    prices = get(client, f"/api/investments/prices?asset_id={USD_ASSET_ID}")
    response = put(client, "/api/investments/balance/manual", {**stale, "fx_rate": "7"}, 409)
    assert response["code"] == "revision_conflict"
    assert get(client, "/api/investments/overview?as_of=2026-10-24")["positions"] == before
    assert get(client, f"/api/investments/prices?asset_id={USD_ASSET_ID}") == prices


def test_two_forms_with_same_revision_only_one_saves(client):
    position, _ = setup_balance(client)
    first = draft(client, position)
    put(client, "/api/investments/balance/manual", {**first, "value_native": "2000.00"})
    put(client, "/api/investments/balance/manual", first, 409)
    assert (
        get(client, "/api/investments/overview?as_of=2026-10-24")["positions"][0]["value_native"]
        == "2000.00"
    )


def test_simultaneous_forms_keep_balance_and_ptax_from_same_writer(client):
    position, _ = setup_balance(client)
    observed = draft(client, position)
    barrier = Barrier(2)

    def save(value, rate):
        barrier.wait(timeout=5)
        response = client.put(
            "/api/investments/balance/manual",
            json={**observed, "value_native": value, "fx_rate": rate},
            headers=HEADERS,
        )
        return response.status_code, value, rate

    with ThreadPoolExecutor(max_workers=2) as pool:
        first = pool.submit(save, "2000.00", "6")
        second = pool.submit(save, "3000.00", "7")
        results = [first.result(timeout=10), second.result(timeout=10)]
    assert sorted(result[0] for result in results) == [200, 409]
    _, value, rate = next(result for result in results if result[0] == 200)
    current = get(client, "/api/investments/overview?as_of=2026-10-24")["positions"][0]
    assert (current["value_native"], current["fx_rate"]) == (value, rate)


def test_first_balance_has_revision_without_position(client):
    account = post(client, "/api/money/accounts", EUA)["id"]
    asset = post(client, "/api/investments/assets", XAAA)["id"]
    body = draft(client, {"account_id": account, "asset_id": asset, "as_of": "2026-10-23"})
    put(client, "/api/investments/balance/manual", body)
    put(client, "/api/investments/balance/manual", body, 409)


def test_invalid_balance_rolls_back_ptax(client):
    position, _ = setup_balance(client)
    body = draft(client, position)
    prices = get(client, f"/api/investments/prices?asset_id={USD_ASSET_ID}")
    result = put(
        client,
        "/api/investments/balance/manual",
        {**body, "value_native": "9999999999999999", "fx_rate": "7"},
        422,
    )
    assert result["code"] == "investment_value_out_of_range"
    assert get(client, f"/api/investments/prices?asset_id={USD_ASSET_ID}") == prices
    assert (
        get(client, "/api/investments/overview?as_of=2026-10-24")["positions"][0]["value_native"]
        == "1000.00"
    )
