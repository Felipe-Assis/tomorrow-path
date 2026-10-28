import importlib.util
import json
from contextlib import closing
from datetime import date, timedelta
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


@pytest.mark.parametrize("situation", ["", "livre", "staking"], ids=["total", "free", "stake"])
def test_api_snapshot_supersedes_manual_parts_same_day(con, responses, situation):
    from app.services.investments.assets import resolve_asset
    from app.services.investments.valuation import summary

    asset_id = resolve_asset(con, service()._ref("BTC"))[0]
    for day in ("2026-10-27", "2026-10-28"):
        con.execute(
            "INSERT INTO position(account_id,asset_id,as_of,venue,situation,quantity,"
            "value_cents,origin,quality) VALUES(1,?,?, '',?,'6',30000,'manual','medida')",
            (asset_id, day, situation),
        )
    con.commit()
    assert service().sync(con, make_client(transport(responses, []))).status == "ok"
    current = summary(con, on=date(2026, 10, 28))
    assert current.total.vale_hoje_cents == 30000
    assert summary(con, on=date(2026, 10, 27)).total.vale_hoje_cents == 30000
    assert (
        con.execute("SELECT quantity FROM position WHERE as_of='2026-10-27'").fetchone()[0] == "6"
    )


def test_manual_aggregate_without_symbol_does_not_block_or_double_api(con, responses):
    from app.services.investments.valuation import summary

    con.execute(
        "INSERT INTO asset(name,kind,market,quote_currency,price_source)"
        " VALUES('Saldo OKX','outro','okx','BRL','nenhuma')"
    )
    asset_id = con.execute("SELECT last_insert_rowid()").fetchone()[0]
    con.execute(
        "INSERT INTO position(account_id,asset_id,as_of,quantity,value_cents,origin,quality)"
        " VALUES(1,?,'2026-10-27','1',30000,'manual','medida')",
        (asset_id,),
    )
    con.commit()
    result = service().sync(con, make_client(transport(responses, [])))
    assert result.status == "ok"
    assert result.last_success_at == NOW.isoformat()
    assert summary(con, on=date(2026, 10, 28)).total.vale_hoje_cents == 30000
    assert summary(con, on=date(2026, 10, 27)).total.vale_hoje_cents == 30000


def test_direct_brl_without_usdt_fx_preserves_known_value(con, responses):
    from app.services.investments.valuation import summary

    responses["public/instruments"] = [{"instId": "BTC-BRL"}]
    responses["market/ticker:BTC-BRL"] = [{"last": "50"}]
    result = service().sync(con, make_client(transport(responses, [])))
    assert result.status == "ok"
    assert "okx_price_missing" not in result.warnings
    assert "okx_valuation_incomplete" in result.warnings
    assert [
        tuple(r)
        for r in con.execute("SELECT value_cents,origin,fx_source FROM position ORDER BY venue")
    ] == [(15000, "api", None), (10000, "api", None), (5000, "api", None)]
    assert summary(con, on=date(2026, 10, 28)).total.vale_hoje_cents == 30000
    assert con.execute("SELECT count(*) FROM price").fetchone()[0] == 0
    assert con.execute("SELECT DISTINCT value_source,as_of FROM position").fetchall()[0][:] == (
        "okx market/ticker BTC-BRL",
        "2026-10-28",
    )


@pytest.mark.parametrize("has_usdt_pair", [False, True], ids=["only-brl", "both"])
def test_direct_brl_today_wins_over_previous_usdt_price(con, responses, has_usdt_pair):
    from app.services.investments.valuation import summary

    assert service().sync(con, make_client(transport(responses, []))).status == "ok"
    responses["public/instruments"] = [{"instId": "BTC-BRL"}]
    if has_usdt_pair:
        responses["public/instruments"].append({"instId": "BTC-USDT"})
    responses["market/ticker:BTC-BRL"] = [{"last": "60"}]
    calls = []
    client = make_client(transport(responses, calls))
    client.clock = lambda: NOW + timedelta(days=1)
    assert service().sync(con, client).status == "ok"
    assert summary(con, on=date(2026, 10, 29)).total.vale_hoje_cents == 36000
    assert summary(con, on=date(2026, 10, 28)).total.vale_hoje_cents == 30000
    assert not any(call.url.params.get("instId") == "BTC-USDT" for call in calls)


def test_csv_gap_survives_daily_sync_until_trading_csv_covers_interval(con, responses):
    from app.services.imports.okx import import_okx
    from tests.test_okx_csv import csv_rows, encode_rows

    con.execute("UPDATE okx_connection SET last_success_at='2026-01-01T12:00:00+00:00'")
    con.commit()
    for offset in (0, 1):
        client = make_client(transport(responses, []))
        client.clock = lambda offset=offset: NOW + timedelta(days=offset)
        assert "okx_csv_needed" in service().sync(con, client).warnings
    # Funding, outra conta e CSV posterior à lacuna não cobrem o histórico de trading.
    import_okx(con, account_id=1, content=encode_rows(csv_rows("funding")))
    assert "okx_csv_needed" in service().status(con).warnings
    rows = csv_rows("trading")
    rows[2][2] = "2026-01-01 08:00:00"
    rows[3][2] = "2026-08-29 08:00:00"
    con.execute(
        "INSERT INTO account(id,name,kind,currency,custodian,opening_date)"
        " VALUES(2,'OKX 2','investimento','BRL','OKX','2021-01-01')"
    )
    con.commit()
    import_okx(con, account_id=2, content=encode_rows(rows[:4]))
    assert "okx_csv_needed" in service().status(con).warnings
    late = [row.copy() for row in rows[:4]]
    late[2][2], late[3][2] = "2026-09-01 08:00:00", "2026-10-28 08:00:00"
    import_okx(con, account_id=1, content=encode_rows(late))
    assert "okx_csv_needed" in service().status(con).warnings
    rows[2][0], rows[3][0] = "90000000000000000007", "90000000000000000008"
    import_okx(con, account_id=1, content=encode_rows(rows[:4]))
    assert "okx_csv_needed" not in service().status(con).warnings


def test_manual_replacement_clears_previous_api_value_source(con, responses):
    from app.models.investments import ManualPositionIn
    from app.services.investments.positions import put_manual

    assert service().sync(con, make_client(transport(responses, []))).status == "ok"
    asset_id = con.execute("SELECT asset_id FROM position LIMIT 1").fetchone()[0]
    updated = put_manual(
        con,
        ManualPositionIn(
            account_id=1,
            asset_id=asset_id,
            as_of=date(2026, 10, 28),
            venue="trading",
            quantity="1",
            value_cents=7000,
        ),
    )
    assert updated.value_source is None
    assert updated.value_cents == 7000


def test_snapshot_imutavel_apos_sincronizacao_okx(con, responses, monkeypatch):
    from app.services.rituals import month

    monkeypatch.setattr(month, "_today", lambda: date(2026, 11, 1))
    reviewed = month.review_month(
        con,
        "2026-10",
        month.MonthReviewIn(
            expected_revision=0,
            account_ids=[1],
            invoice_ids=[],
        ),
    )
    closed = month.close_month(con, "2026-10", reviewed.revision)
    before = con.execute("SELECT snapshot_json FROM month_close WHERE month='2026-10'").fetchone()[
        0
    ]
    event_before = con.execute(
        "SELECT snapshot_json FROM month_event WHERE to_state='fechado'"
    ).fetchone()[0]
    assert service().sync(con, make_client(transport(responses, []))).status == "ok"
    assert (
        con.execute("SELECT snapshot_json FROM month_close WHERE month='2026-10'").fetchone()[0]
        == before
    )
    assert month.get_month(con, "2026-10").investments == closed.investments
    assert (
        con.execute("SELECT snapshot_json FROM month_event WHERE to_state='fechado'").fetchone()[0]
        == event_before
    )
    reopened = month.reopen_month(con, "2026-10", "Conferir histórico OKX", closed.revision)
    assert reopened.investments.total.vale_hoje_cents == 30000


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
    version = next(n for n, p in _MIGRATIONS if p.name == "okx_sync.sql")
    previous = [(n, p.read_text(encoding="utf8")) for n, p in _MIGRATIONS if n < version]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con:
        before = con.execute("SELECT count(*) FROM asset").fetchone()[0]
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT count(*) FROM asset").fetchone()[0] == before
        assert con.execute("SELECT count(*) FROM okx_api_event").fetchone()[0] == 0
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
