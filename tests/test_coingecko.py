from contextlib import closing
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.investments import benchmarks, coingecko
from app.services.investments.valuation import valued_positions
from app.settings import Settings
from core.integrations.coingecko import CoinGecko
from core.integrations.okx import OkxClient
from core.integrations.tiingo import QuoteError

FIXTURES = Path(__file__).parent / "fixtures/coingecko"
NOW = datetime(2026, 10, 28, 12, tzinfo=UTC)
DAY = date(2026, 10, 28)


def gecko_handler(name="price.json", calls=None):
    def handler(request):
        if calls is not None:
            calls.append(request)
        assert request.url.host == "api.coingecko.com"
        assert request.url.params["symbols"] == "zzt"
        assert request.url.params["vs_currencies"] == "brl"
        return httpx.Response(200, text=(FIXTURES / name).read_text())

    return handler


def gecko(handler):
    return CoinGecko(httpx.Client(transport=httpx.MockTransport(handler)))


def offline(request):
    raise httpx.ConnectError("sem rede")


def test_client_keeps_decimal_and_rejects_ambiguous_symbol():
    from core.integrations.coingecko import AmbiguousSymbol

    quote = gecko(gecko_handler()).price_brl("ZZT", DAY)
    assert quote.value == "12.345678901234567"
    assert quote.source == "coingecko"
    assert quote.date == DAY
    with pytest.raises(AmbiguousSymbol):
        gecko(gecko_handler("ambiguous.json")).price_brl("ZZT", DAY)


def test_client_asks_for_every_coin_with_the_symbol_and_the_source_timestamp():
    # Sem include_tokens=all a API devolve só a moeda mais bem ranqueada e esconde a ambiguidade.
    calls = []
    gecko(gecko_handler(calls=calls)).price_brl("ZZT", DAY)
    params = calls[0].url.params
    assert params["include_tokens"] == "all"
    assert params["include_last_updated_at"] == "true"


def test_client_dates_the_price_by_the_source_timestamp_never_by_today():
    stale = gecko(gecko_handler("stale.json")).price_brl("ZZT", DAY)
    assert stale.date == date(2025, 10, 28)
    # 2026-10-29T02:00:00Z ainda é 28/10 em São Paulo.
    late = '{"zz-token": {"brl": 1, "last_updated_at": 1793239200}}'
    assert gecko(lambda r: httpx.Response(200, text=late)).price_brl("ZZT", DAY).date == DAY


@pytest.mark.parametrize(
    "body",
    [
        '{"zz-token": {"brl": 1}}',
        '{"zz-token": {"brl": 1, "last_updated_at": "ontem"}}',
        '{"zz-token": {"brl": 1, "last_updated_at": 1793275200}}',
    ],
    ids=["sem-timestamp", "timestamp-texto", "timestamp-futuro"],
)
def test_client_rejects_missing_or_future_timestamp(body):
    with pytest.raises(QuoteError):
        gecko(lambda request: httpx.Response(200, text=body)).price_brl("ZZT", DAY)


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(429, text="{}"),
        httpx.Response(302, headers={"Location": "https://example.invalid/"}),
        httpx.Response(200, text="{}"),
        httpx.Response(200, text='{"zz-token": {"brl": 0, "last_updated_at": 1793188800}}'),
        httpx.Response(200, text='{"zz-token": {"usd": 1, "last_updated_at": 1793188800}}'),
        httpx.Response(200, text="não é json"),
    ],
    ids=["429", "redirect", "vazio", "zero", "sem-brl", "texto"],
)
def test_client_rejects_bad_responses(response):
    with pytest.raises(QuoteError):
        gecko(lambda request: response).price_brl("ZZT", DAY)


def test_client_rejects_symbol_that_is_not_plain():
    with pytest.raises(QuoteError):
        gecko(gecko_handler()).price_brl("zz,btc", DAY)


def okx_client(pairs, *, fail=False):
    def handler(request):
        if fail:
            raise httpx.ConnectError("sem rede")
        assert request.url.path == "/api/v5/public/instruments"
        return httpx.Response(200, json={"code": "0", "data": [{"instId": p} for p in pairs]})

    return OkxClient(httpx.Client(transport=httpx.MockTransport(handler)))


@pytest.fixture
def con(tmp_path):
    init_db(tmp_path / "gecko.db")
    with closing(get_conn(tmp_path / "gecko.db")) as conn:
        conn.execute(
            "INSERT INTO account(id,name,kind,opening_date)"
            " VALUES (1,'OKX','investimento','2026-01-01')"
        )
        for asset_id, symbol in ((100, "ZZT"), (101, "BTC")):
            conn.execute(
                "INSERT INTO asset(id,name,kind,market,symbol,quote_currency,price_source)"
                " VALUES (?,?,'cripto','okx',?,'USDT','okx')",
                (asset_id, symbol, symbol),
            )
            conn.execute(
                "INSERT INTO position(account_id,asset_id,as_of,quantity,origin,quality)"
                " VALUES (1,?,?,'2','api','medida')",
                (asset_id, DAY.isoformat()),
            )
        usdt = conn.execute("SELECT id FROM asset WHERE symbol='USDT' AND market='okx'").fetchone()
        conn.execute(
            "INSERT INTO price(asset_id,date,source,price,currency)"
            " VALUES (?,?,'okx','5.0111','BRL')",
            (usdt[0], DAY.isoformat()),
        )
        conn.commit()
        yield conn


def put_usdt(conn, day, rate):
    usdt = conn.execute("SELECT id FROM asset WHERE symbol='USDT' AND market='okx'").fetchone()
    conn.execute(
        "INSERT INTO price(asset_id,date,source,price,currency) VALUES (?,?,'okx',?,'BRL')"
        " ON CONFLICT(asset_id,date,source) DO UPDATE SET price=excluded.price",
        (usdt[0], day.isoformat(), rate),
    )
    conn.commit()


def stored(conn):
    return [
        tuple(row)
        for row in conn.execute(
            "SELECT asset_id,date,source,price,currency FROM price WHERE source='coingecko'"
        )
    ]


def test_only_coin_without_okx_pair_is_quoted_and_converted_to_usdt(con):
    calls = []
    coingecko.refresh(
        con, gecko(gecko_handler(calls=calls)), okx_client(["BTC-USDT", "BTC-BRL"]), now=NOW
    )
    assert len(calls) == 1
    # 12.345678901234567 BRL ÷ 5.0111 BRL por USDT
    [(asset_id, day, source, price, currency)] = stored(con)
    assert (asset_id, day, source, currency) == (100, "2026-10-28", "coingecko", "USDT")
    assert price.startswith("2.4636")
    state = con.execute("SELECT * FROM integration_state WHERE name='coingecko'").fetchone()
    assert state["status"] == "ok"
    assert state["last_success_at"] == NOW.isoformat()


def test_cache_of_24_hours(con):
    calls = []
    client = gecko(gecko_handler(calls=calls))
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW)
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW + timedelta(hours=23))
    assert len(calls) == 1
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW + timedelta(hours=25))
    assert len(calls) == 2


def test_coingecko_sem_rede_mantem_ultimo_valor_com_data(tmp_path, con):
    coingecko.refresh(con, gecko(gecko_handler()), okx_client(["BTC-USDT"]), now=NOW)
    before = stored(con)
    later = NOW + timedelta(days=2)
    coingecko.refresh(con, gecko(offline), okx_client(["BTC-USDT"]), now=later)
    assert stored(con) == before
    state = con.execute("SELECT * FROM integration_state WHERE name='coingecko'").fetchone()
    assert (state["status"], state["last_success_at"]) == ("atrasada", NOW.isoformat())
    # A OKX fora do ar também não derruba nada.
    coingecko.refresh(con, gecko(gecko_handler()), okx_client(["BTC-USDT"], fail=True), now=later)
    assert stored(con) == before
    config = Settings(app_db_path=tmp_path / "gecko.db", frontend_dist_path=tmp_path)
    with TestClient(create_app(config), base_url="http://127.0.0.1:8792") as client:
        assert client.get("/api/health").status_code == 200


def test_valuation_names_coingecko_as_the_price_source(con):
    coingecko.refresh(con, gecko(gecko_handler()), okx_client(["BTC-USDT"]), now=NOW)
    sources = {p.symbol: p.price_source for p in valued_positions(con, on=DAY)}
    assert sources["ZZT"] == "coingecko"


def test_migration_upgrade_accepts_the_new_source(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, p in _MIGRATIONS if p.name == "coingecko.sql")
    previous = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as conn:
        conn.execute(
            "INSERT INTO asset(id,name,kind,market,symbol,quote_currency,price_source)"
            " VALUES (100,'Z','cripto','okx','ZZT','USDT','okx')"
        )
        conn.execute(
            "INSERT INTO price(asset_id,date,source,price,currency)"
            " VALUES (100,'2026-10-27','okx','1','USDT')"
        )
        conn.commit()
    init_db(path)
    with closing(get_conn(path)) as conn:
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        assert conn.execute("SELECT count(*) FROM price").fetchone()[0] == 1
        conn.execute(
            "INSERT INTO price(asset_id,date,source,price,currency)"
            " VALUES (100,'2026-10-28','coingecko','1','USDT')"
        )
        state = conn.execute("SELECT status FROM integration_state WHERE name='coingecko'")
        assert state.fetchone()["status"] == "desligada"


def test_asset_cannot_choose_coingecko_as_its_source():
    from pydantic import ValidationError

    from app.models.investments import AssetIn

    with pytest.raises(ValidationError):
        AssetIn(
            name="Z",
            kind="cripto",
            market="okx",
            symbol="ZZT",
            quote_currency="USDT",
            price_source="coingecko",
        )


def test_log_has_no_price_or_response(con, caplog):
    caplog.set_level("DEBUG")
    coingecko.refresh(con, gecko(gecko_handler()), okx_client(["BTC-USDT"]), now=NOW)
    assert "12.3456" not in caplog.text
    assert "zz-token" not in caplog.text


def usd_quote(brl, stamp=1793188800):
    return httpx.Response(200, json={"zz-token": {"brl": brl, "last_updated_at": stamp}})


def gecko_state(conn):
    return conn.execute("SELECT * FROM integration_state WHERE name='coingecko'").fetchone()


def test_ambiguous_symbol_stays_without_price_and_warns(con):
    ambiguous = (FIXTURES / "ambiguous.json").read_text()
    client = gecko(lambda request: httpx.Response(200, text=ambiguous))
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW)
    assert stored(con) == []
    state = gecko_state(con)
    # A tela de Cotações traduz este código em "mais de uma moeda com esse símbolo".
    assert (state["status"], state["last_error_code"]) == ("atrasada", "invalid_response")
    later = NOW + timedelta(hours=1)
    coingecko.refresh(con, gecko(gecko_handler()), okx_client(["BTC-USDT"]), now=later)
    assert (gecko_state(con)["status"], gecko_state(con)["last_error_code"]) == ("ok", None)


def test_old_response_is_stored_with_its_own_date_and_marks_the_source_late(con):
    old = date(2025, 10, 28)
    put_usdt(con, old, "4")
    coingecko.refresh(con, gecko(gecko_handler("stale.json")), okx_client(["BTC-USDT"]), now=NOW)
    [(_, day, _, price, _)] = stored(con)
    assert (day, price) == (old.isoformat(), "3.085")
    assert gecko_state(con)["status"] == "atrasada"


def test_price_waits_for_the_usdt_brl_of_its_own_date(con):
    # Converter pelo câmbio de ontem gravaria um valor que o câmbio de hoje alteraria depois.
    con.execute("DELETE FROM price WHERE source='okx'")
    put_usdt(con, DAY - timedelta(days=1), "5")
    client = gecko(lambda request: usd_quote(10))
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW)
    assert stored(con) == []
    assert gecko_state(con)["status"] == "atrasada"
    put_usdt(con, DAY, "6")
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW + timedelta(hours=1))
    assert [row[3] for row in stored(con)] == ["1.666666666666666667"]
    assert gecko_state(con)["status"] == "ok"


def test_value_in_brl_keeps_the_source_value_when_a_newer_fx_arrives(con):
    con.execute("DELETE FROM price WHERE source='okx'")
    put_usdt(con, DAY, "5")
    coingecko.refresh(con, gecko(lambda r: usd_quote(10)), okx_client(["BTC-USDT"]), now=NOW)
    tomorrow = DAY + timedelta(days=1)
    put_usdt(con, tomorrow, "6")
    zzt = next(p for p in valued_positions(con, on=tomorrow) if p.symbol == "ZZT")
    # 2 unidades a R$ 10 informados pela fonte, não 2 × (10 ÷ 5) × 6.
    assert zzt.vale_hoje_cents == 2000
    assert zzt.quality == "estimada"
    assert zzt.fx_date == DAY


def test_value_from_coingecko_is_estimated_even_on_the_same_day(con):
    coingecko.refresh(con, gecko(gecko_handler()), okx_client(["BTC-USDT"]), now=NOW)
    zzt = next(p for p in valued_positions(con, on=DAY) if p.symbol == "ZZT")
    assert zzt.quality == "estimada"


@pytest.mark.parametrize("keep_okx", [True, False], ids=["com-okx", "sem-okx"])
def test_value_from_coingecko_requires_okx_fx_of_quote_date(con, keep_okx):
    put_usdt(con, DAY - timedelta(days=1), "4")
    put_usdt(con, DAY, "5")
    con.execute("UPDATE price SET fetched_at=? WHERE source='okx'", (NOW.isoformat(),))
    con.execute(
        "INSERT INTO price(asset_id,date,source,price,currency,fetched_at)"
        " SELECT asset_id,date,'manual','6',currency,? FROM price WHERE source='okx' AND date=?",
        ((NOW + timedelta(hours=1)).isoformat(), DAY.isoformat()),
    )
    coingecko.refresh(con, gecko(lambda r: usd_quote(10)), okx_client(["BTC-USDT"]), now=NOW)
    assert [row[3] for row in stored(con)] == ["2"]
    if not keep_okx:
        con.execute("DELETE FROM price WHERE source='okx' AND date=?", (DAY.isoformat(),))

    zzt = next(p for p in valued_positions(con, on=DAY) if p.symbol == "ZZT")
    assert (zzt.vale_hoje_cents, zzt.vale_hoje_reason, zzt.fx_rate) == (
        (2000, None, "5") if keep_okx else (None, "sem_cambio", None)
    )
    assert zzt.fx_price_source == ("okx" if keep_okx else None)


def test_benchmark_uses_coingecko_brl_value_and_dates_after_new_fx(con):
    put_usdt(con, DAY, "5")
    coingecko.refresh(con, gecko(lambda r: usd_quote(10)), okx_client(["BTC-USDT"]), now=NOW)
    start = DAY - timedelta(days=1)
    end = DAY + timedelta(days=1)
    put_usdt(con, end, "6")
    con.execute("DELETE FROM position WHERE asset_id=101")
    con.execute("UPDATE position SET as_of=?, value_cents=1000", (start.isoformat(),))
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
        " VALUES(1,?,'entrada_de_dinheiro',1000,'medido')",
        (start.isoformat(),),
    )

    comparison = benchmarks.compare(con, start, end)
    assert comparison.current_cents == 2000
    assert Decimal(comparison.time_weighted_pct) == 100
    assert comparison.photo_dates == [start, DAY]


def test_tiny_price_is_kept_as_decimal_not_rounded_to_zero(con):
    client = gecko(lambda r: usd_quote("0.00000001"))
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW)
    # 1e-8 BRL ÷ 5.0111 BRL por USDT
    [(_, _, _, price, _)] = stored(con)
    assert price.startswith("0.000000001995")


def test_price_that_would_become_zero_is_unavailable_and_keeps_the_previous_one(con):
    coingecko.refresh(con, gecko(gecko_handler()), okx_client(["BTC-USDT"]), now=NOW)
    before = stored(con)
    tiny = gecko(lambda r: usd_quote("0.000000000000000001"))
    coingecko.refresh(con, tiny, okx_client(["BTC-USDT"]), now=NOW + timedelta(hours=25))
    assert stored(con) == before
    assert gecko_state(con)["status"] == "atrasada"


def test_huge_price_does_not_abort_the_other_coins(con):
    con.execute(
        "INSERT INTO asset(id,name,kind,market,symbol,quote_currency,price_source)"
        " VALUES (102,'YYT','cripto','okx','YYT','USDT','okx')"
    )
    con.execute(
        "INSERT INTO position(account_id,asset_id,as_of,quantity,origin,quality)"
        " VALUES (1,102,?,'2','api','medida')",
        (DAY.isoformat(),),
    )
    con.commit()

    def handler(request):
        if request.url.params["symbols"] == "yyt":
            return httpx.Response(
                200, json={"yy-token": {"brl": 100000000000, "last_updated_at": 1793188800}}
            )
        return usd_quote(12)

    coingecko.refresh(con, gecko(handler), okx_client(["BTC-USDT"]), now=NOW)
    prices = {row[0]: Decimal(row[3]) for row in stored(con)}
    assert set(prices) == {100, 102}
    assert abs(prices[102] * Decimal("5.0111") - 10**11) < Decimal("0.000001")


def test_price_beyond_the_decimal_contract_is_unavailable_for_that_coin_only(con):
    # Câmbio abaixo de 1 faz o preço em USDT passar de 16 dígitos inteiros.
    con.execute("DELETE FROM price WHERE source='okx'")
    put_usdt(con, DAY, "0.001")
    client = gecko(lambda r: usd_quote("1000000000000000"))
    coingecko.refresh(con, client, okx_client(["BTC-USDT"]), now=NOW)
    assert stored(con) == []
    assert gecko_state(con)["status"] == "atrasada"
