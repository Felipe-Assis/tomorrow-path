import importlib.util
import json
from contextlib import closing
from datetime import timedelta
from pathlib import Path

import httpx
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from tests.test_okx_client import NOW, make_client


def service():
    assert importlib.util.find_spec("app.services.investments.okx_sync"), "Falta sincronizar a OKX."
    from app.services.investments import okx_sync

    return okx_sync


@pytest.fixture
def con(tmp_path):
    service()
    path = tmp_path / "okx.db"
    init_db(path)
    with closing(get_conn(path)) as conn:
        conn.execute(
            "INSERT INTO account(id,name,kind,currency,custodian,opening_date)"
            " VALUES(1,'OKX','investimento','BRL','OKX','2021-01-01')"
        )
        conn.execute("INSERT INTO okx_connection(id,account_id,enabled) VALUES(1,1,1)")
        conn.commit()
        yield conn


@pytest.fixture
def responses():
    return json.loads(Path("tests/fixtures/okx/sync.json").read_text(encoding="utf8"))


def transport(responses, requests):
    def handler(request):
        requests.append(request)
        endpoint = request.url.path.removeprefix("/api/v5/")
        key = endpoint + (":" + request.url.params["instId"] if endpoint == "market/ticker" else "")
        return httpx.Response(200, json={"code": "0", "data": responses[key]})

    return handler


def test_sync_sums_three_venues_and_aggregates_income(con, responses):
    calls = []
    result = service().sync(con, make_client(transport(responses, calls)))
    assert result.status == "ok"
    positions = con.execute(
        "SELECT venue,quantity,value_cents,origin,quality,fx_source FROM position ORDER BY venue"
    ).fetchall()
    assert [tuple(p) for p in positions] == [
        ("earn", "3", 15000, "api", "medida", "usdt-brl"),
        ("funding", "2", 10000, "api", "medida", "usdt-brl"),
        ("trading", "1", 5000, "api", "medida", "usdt-brl"),
    ]
    movements = con.execute(
        "SELECT kind,quantity,amount_cents FROM investment_movement ORDER BY kind"
    ).fetchall()
    assert [tuple(m) for m in movements] == [
        ("conversao", "0.5", None),
        ("entrada_de_dinheiro", None, 10000),
        ("rendimento", "0.03", None),
        ("retirada", None, -2000),
    ]
    assert calls[0].url.path == "/api/v5/account/config"
    assert all(c.method == "GET" for c in calls)
    before = list(con.iterdump())
    service().sync(con, make_client(transport(responses, calls)))
    assert list(con.iterdump()) == before
    assert len([c for c in calls if c.url.path.endswith("market/ticker")]) == 2


@pytest.mark.parametrize("total,warning", [("61.2", False), ("61.3", True)], ids=["below", "above"])
def test_valuation_difference_above_two_percent_warns(con, responses, total, warning):
    responses["asset/asset-valuation"] = [{"totalBal": total}]
    result = service().sync(con, make_client(transport(responses, [])))
    assert ("okx_valuation_difference" in result.warnings) is warning


def test_missing_price_is_null_and_warns(con, responses):
    responses["public/instruments"] = [{"instId": "USDT-BRL"}]
    result = service().sync(con, make_client(transport(responses, [])))
    assert "okx_price_missing" in result.warnings
    assert all(row[0] is None for row in con.execute("SELECT value_cents FROM position"))


def test_okx_sem_rede_mantem_ultimo_valor_com_data(con, responses, caplog):
    service().sync(con, make_client(transport(responses, [])))
    before = [tuple(r) for r in con.execute("SELECT * FROM position")]
    last = service().status(con).last_success_at

    def offline(request):
        raise httpx.ConnectError("fake-private-secret", request=request)

    client = make_client(offline)
    client.clock = lambda: NOW + timedelta(days=1)
    result = service().sync(con, client)
    assert result.status == "atrasada"
    assert result.last_success_at == last
    assert [tuple(r) for r in con.execute("SELECT * FROM position")] == before
    assert "fake-private-secret" not in caplog.text


def test_permission_failure_preserves_data(con, responses):
    responses["account/config"] = [{"perm": "trade"}]
    calls = []
    result = service().sync(con, make_client(transport(responses, calls)))
    assert result.error_code == "okx_permission"
    assert len(calls) == 1
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 0


def test_incremental_and_new_csv_cutoff_do_not_duplicate(con, responses):
    service().sync(con, make_client(transport(responses, [])))
    con.execute(
        "INSERT INTO okx_import_record VALUES(1,'funding','csv1',?)",
        (json.dumps({"posted_on": "2026-10-27"}),),
    )
    con.commit()
    calls = []
    client = make_client(transport(responses, calls))
    client.clock = lambda: NOW + timedelta(days=1)
    service().sync(con, client)
    assert (
        con.execute(
            "SELECT count(*) FROM investment_movement WHERE external_namespace='okx:api:funding'"
        ).fetchone()[0]
        == 0
    )
    assert (
        con.execute("SELECT count(*) FROM investment_movement WHERE kind='conversao'").fetchone()[0]
        == 1
    )
    funding = next(r for r in calls if r.url.path.endswith("asset/bills-history"))
    assert funding.url.params["before"] == "1793156399999"
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 6


def test_removed_balance_writes_zero_today_preserving_yesterday(con, responses):
    service().sync(con, make_client(transport(responses, [])))
    responses["account/balance"] = [{"details": []}]
    responses["asset/balances"] = []
    responses["finance/staking-defi/orders-active"] = []
    responses["asset/asset-valuation"] = [{"totalBal": "0"}]
    client = make_client(transport(responses, []))
    client.clock = lambda: NOW + timedelta(days=1)
    service().sync(con, client)
    assert (
        con.execute("SELECT sum(value_cents) FROM position WHERE as_of='2026-10-29'").fetchone()[0]
        == 0
    )
    assert (
        con.execute("SELECT sum(value_cents) FROM position WHERE as_of='2026-10-28'").fetchone()[0]
        == 30000
    )


def test_stale_fills_require_csv(con, responses):
    con.execute("UPDATE okx_connection SET last_success_at='2026-08-01T00:00:00+00:00'")
    con.commit()
    assert "okx_csv_needed" in service().sync(con, make_client(transport(responses, []))).warnings


def test_completed_pix_created_before_last_sync_is_not_lost(con, responses):
    service().sync(con, make_client(transport(responses, [])))
    calls = []
    client = make_client(transport(responses, calls))
    client.clock = lambda: NOW + timedelta(days=1)
    service().sync(con, client)
    fiat = [r for r in calls if "/fiat/" in r.url.path]
    assert all("after" not in r.url.params for r in fiat)


def test_funding_pages_with_shared_timestamp_are_all_aggregated(con, responses):
    original = transport(responses, [])

    def handler(request):
        if request.url.path.endswith("asset/bills-history"):
            page = [
                {
                    "billId": f"b{i}",
                    "ccy": "BTC",
                    "balChg": "0.01",
                    "type": "89",
                    "ts": "1793102400000",
                }
                for i in range(100)
            ]
            if request.url.params.get("after"):
                page = [
                    {
                        "billId": "b100",
                        "ccy": "BTC",
                        "balChg": "0.01",
                        "type": "89",
                        "ts": "1793102400000",
                    }
                ]
                assert request.url.params["pagingType"] == "2"
            return httpx.Response(200, json={"code": "0", "data": page})
        return original(request)

    assert service().sync(con, make_client(handler)).status == "ok"
    assert (
        con.execute("SELECT quantity FROM investment_movement WHERE kind='rendimento'").fetchone()[
            0
        ]
        == "1.01"
    )


def test_direct_brl_pair_uses_decimal_price_without_losing_precision(con, responses):
    responses["public/instruments"] = [{"instId": "BTC-BRL"}, {"instId": "USDT-BRL"}]
    responses["market/ticker:USDT-BRL"] = [{"last": "5.13"}]
    responses["market/ticker:BTC-BRL"] = [{"last": "50.13"}]
    result = service().sync(con, make_client(transport(responses, [])))
    assert result.status == "ok"
    assert con.execute("SELECT sum(value_cents) FROM position").fetchone()[0] == 30078


def test_initial_csv_sets_incremental_history_boundary(con, responses):
    con.execute(
        "INSERT INTO okx_import_record VALUES(1,'funding','csv1',?)",
        (json.dumps({"posted_on": "2026-10-26"}),),
    )
    con.execute(
        "INSERT INTO okx_import_record VALUES(1,'trading','csv2',?)",
        (json.dumps({"posted_on": "2026-10-26"}),),
    )
    con.commit()
    calls = []
    service().sync(con, make_client(transport(responses, calls)))
    bills = next(r for r in calls if r.url.path.endswith("asset/bills-history"))
    fills = next(r for r in calls if r.url.path.endswith("trade/fills-history"))
    assert bills.url.params["before"] == "1793069999999"
    assert fills.url.params["begin"] == "1793070000000"


def test_daily_income_keeps_all_eighteen_decimal_places(con, responses):
    responses["asset/bills-history"] = [
        {
            "billId": "b1",
            "ccy": "BTC",
            "balChg": "1000000000000000.000000000000000001",
            "type": "89",
            "ts": "1793102400000",
        },
        {
            "billId": "b2",
            "ccy": "BTC",
            "balChg": "0.000000000000000001",
            "type": "89",
            "ts": "1793102400000",
        },
    ]
    assert service().sync(con, make_client(transport(responses, []))).status == "ok"
    quantity = con.execute(
        "SELECT quantity FROM investment_movement WHERE kind='rendimento'"
    ).fetchone()[0]
    assert quantity == "1000000000000000.000000000000000002"


def test_crypto_deposit_and_withdrawal_do_not_change_brl_saved(con, responses):
    responses["asset/bills-history"] += [
        {"billId": "b4", "ccy": "BTC", "balChg": "0.1", "type": "1", "ts": "1793102400000"},
        {"billId": "b5", "ccy": "BTC", "balChg": "-0.05", "type": "2", "ts": "1793102400000"},
    ]
    assert service().sync(con, make_client(transport(responses, []))).status == "ok"
    events = con.execute(
        "SELECT quantity,amount_cents FROM investment_movement"
        " WHERE kind='evento' ORDER BY quantity"
    ).fetchall()
    assert [tuple(row) for row in events] == [("-0.05", None), ("0.1", None)]
    assert (
        con.execute(
            "SELECT sum(amount_cents) FROM investment_movement"
            " WHERE kind IN ('entrada_de_dinheiro','retirada')"
        ).fetchone()[0]
        == 8000
    )


def test_csv_after_api_same_day_reconciles_immediately(con, responses):
    from app.services.imports.okx import import_okx

    service().sync(con, make_client(transport(responses, [])))
    before = [tuple(row) for row in con.execute("SELECT * FROM position ORDER BY venue")]
    csv = (
        b"UID:0000000000,Account Type:Funding,Time Zone:UTC-3\n"
        b"id,Time,Type,Amount,Before Balance,After Balance,Symbol,Amount-BRL\n"
        b"101,2026-10-27 08:00:00,Deposit,100,0,100,BRL,100\n"
        b"102,2026-10-27 09:00:00,Withdrawal,-20,100,80,BRL,-20\n"
    )
    import_okx(con, account_id=1, content=csv)
    saved = con.execute(
        "SELECT sum(amount_cents) FROM investment_movement"
        " WHERE kind IN ('entrada_de_dinheiro','retirada')"
    ).fetchone()[0]
    assert saved == 8000
    assert [tuple(row) for row in con.execute("SELECT * FROM position ORDER BY venue")] == before


def test_migration_upgrade_preserves_investments(tmp_path):
    service()
    path = tmp_path / "upgrade.db"
    previous = [
        (n, p.read_text(encoding="utf8")) for n, p in _MIGRATIONS if p.name != "okx_sync.sql"
    ]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con:
        before = con.execute("SELECT count(*) FROM asset").fetchone()[0]
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT count(*) FROM asset").fetchone()[0] == before
        assert con.execute("SELECT count(*) FROM okx_api_event").fetchone()[0] == 0
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
