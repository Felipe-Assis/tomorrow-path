from contextlib import closing
from datetime import UTC, date, datetime, timedelta
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.investments import coingecko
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
    quote = gecko(gecko_handler()).price_brl("ZZT", DAY)
    assert quote.value == "12.345678901234567"
    assert quote.source == "coingecko"
    assert quote.date == DAY
    with pytest.raises(QuoteError):
        gecko(gecko_handler("ambiguous.json")).price_brl("ZZT", DAY)


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(429, text="{}"),
        httpx.Response(302, headers={"Location": "https://example.invalid/"}),
        httpx.Response(200, text="{}"),
        httpx.Response(200, text='{"zz-token": {"brl": 0}}'),
        httpx.Response(200, text='{"zz-token": {"usd": 1}}'),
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
