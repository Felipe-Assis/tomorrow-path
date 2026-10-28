from contextlib import closing
from datetime import UTC, date, datetime
from decimal import Decimal
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.investments import prices
from app.services.money.exports import export_data
from app.settings import Settings
from core.integrations.ptax import Ptax
from core.integrations.secrets import Secrets
from core.integrations.tiingo import QuoteError, Tiingo

NOW = datetime(2026, 10, 25, 12, tzinfo=UTC)
DAY = NOW.date()


@pytest.fixture
def con(tmp_path):
    init_db(tmp_path / "quotes.db")
    with closing(get_conn(tmp_path / "quotes.db")) as conn:
        conn.execute(
            "INSERT INTO "
            "asset(id,name,kind,market,symbol,quote_currency,price_source) "
            "VALUES (100,'Exemplo','acao','eua','BRK.B','USD','tiingo')"
        )
        conn.commit()
        yield conn


def handler(request):
    if request.url.host == "api.tiingo.com":
        assert request.url.path.endswith("/BRK-B/prices")
        assert request.headers["Authorization"].startswith("Token ")
        return httpx.Response(
            200, text=(Path(__file__).parent / "fixtures/tiingo/close.json").read_text()
        )
    assert "CotacaoDolarPeriodo" in request.url.path
    assert request.url.params["$orderby"] == "dataHoraCotacao desc"
    return httpx.Response(200, text=(Path(__file__).parent / "fixtures/ptax/sale.json").read_text())


def test_clients_preserve_decimal_close_sale_and_dates():
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        quote = Tiingo(client, "chave-ficticia").latest("BRK.B", DAY)
        assert quote.value == "100.123456789012345678"
        assert quote.date == date(2026, 10, 23)
        assert quote.source == "tiingo"
        fx = Ptax(client).latest(DAY)
        assert fx.rate == "5.0377"
        assert fx.date == date(2026, 10, 23)


@pytest.mark.parametrize(
    "body",
    [
        "[]",
        '[{"date":"2026-10-26","close":2}]',
        '[{"date":"2026-10-23","close":0}]',
        '[{"date":"2026-10-23","close":"NaN"}]',
    ],
    ids=["empty", "future", "zero", "nan"],
)
def test_invalid_close_is_unavailable(body):
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: httpx.Response(200, text=body))
    ) as client:
        with pytest.raises(QuoteError):
            Tiingo(client, "ficticia").latest("ABCD", DAY)


def test_daily_fetch_is_once_per_asset_with_restart(con):
    Secrets().set("tiingo.api_key", "teste-cofre-tiingo")
    calls = []

    def counted(request):
        calls.append(request)
        return handler(request)

    with httpx.Client(transport=httpx.MockTransport(counted)) as client:
        prices.refresh(con, client, now=NOW)
        con.commit()
        prices.refresh(con, client, now=NOW)
    assert len(calls) == 2
    quote = prices.latest_price(con, 100, DAY)
    assert quote.value == "100.123456789012345678"
    fx = prices.fx_rate(con, "USD", DAY)
    assert fx.rate == "5.0377"
    assert prices.fx_rate(con, "USDT", DAY) is None
    assert prices.latest_price(con, 100, date(2026, 10, 22)) is None


@pytest.mark.parametrize("source", ["drivewealth-extrato", "b3-consolidado"], ids=["dw", "b3"])
def test_month_end_file_needs_no_tiingo_call(con, source):
    Secrets().set("tiingo.api_key", "ficticia")
    con.execute(
        "INSERT INTO price(asset_id,date,source,price,currency) VALUES(100,?,?,?,?)",
        ("2026-10-31", source, "102", "USD"),
    )
    calls = []
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: (calls.append(r), handler(r))[1])
    ) as client:
        prices.refresh(con, client, now=NOW.replace(day=31))
    assert all(r.url.host != "api.tiingo.com" for r in calls)
    assert prices.latest_price(con, 100, date(2026, 10, 31)).source == source


def test_tiingo_sem_rede_mantem_ultimo_valor_com_data(con, caplog):
    Secrets().set("tiingo.api_key", "teste-segredo-tiingo")
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        prices.refresh(con, client, now=NOW)

    def offline(request):
        raise httpx.ConnectError("teste-segredo-tiingo", request=request)

    with httpx.Client(transport=httpx.MockTransport(offline)) as client:
        prices.refresh(con, client, now=NOW.replace(day=26))
    assert prices.latest_price(con, 100, date(2026, 10, 26)).date == date(2026, 10, 23)
    assert prices.fx_rate(con, "USD", date(2026, 10, 26)).rate == "5.0377"
    state = prices.get_settings(con)
    assert next(s for s in state.sources if s.name == "tiingo").status == "atrasada"
    assert next(s for s in state.sources if s.name == "ptax").last_success_at == NOW.isoformat()
    assert "teste-segredo-tiingo" not in caplog.text


def test_secret_never_in_settings_export_or_logs(con, caplog):
    caplog.set_level("INFO")
    secret = "teste-segredo-cofre-tiingo"
    Secrets().set("tiingo.api_key", secret)
    Secrets().set("alpha_vantage.api_key", "teste-segredo-cofre-alpha")
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        prices.refresh(con, client, now=NOW)
    con.commit()
    assert secret not in prices.get_settings(con).model_dump_json()
    with ZipFile(BytesIO(export_data(con, "csv"))) as archive:
        assert all(secret.encode() not in archive.read(n) for n in archive.namelist())
    assert secret not in caplog.text


def test_migration_upgrade_and_export_tables(tmp_path):
    path = tmp_path / "upgrade.db"
    previous = [
        (n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if p.name != "quotes.sql"
    ]
    init_db(path, migrations=previous)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert prices.get_settings(con).fallback_enabled is False
        with ZipFile(BytesIO(export_data(con, "csv"))) as archive:
            assert "quote_attempt.csv" in archive.namelist()


def test_settings_api_health_and_vault_failure(tmp_path, monkeypatch):
    config = Settings(app_db_path=tmp_path / "api.db", frontend_dist_path=tmp_path)
    app = create_app(config)
    with TestClient(
        app, base_url="http://127.0.0.1:8792", headers={"X-TomorrowPath": "1"}
    ) as client:
        assert client.get("/api/health").status_code == 200
        response = client.put("/api/quotes/keys/tiingo", json={"key": "teste-chave-nao-retornada"})
        assert response.status_code == 200
        assert "teste-chave-nao-retornada" not in response.text
        assert Secrets().get("tiingo.api_key") == "teste-chave-nao-retornada"
        assert client.get("/api/quotes").json()["tiingo_configured"] is True
        assert client.delete("/api/quotes/keys/tiingo").status_code == 200

        def broken(*args):
            raise RuntimeError("teste-chave-nao-retornada")

        monkeypatch.setattr(Secrets, "set", broken)
        response = client.put("/api/quotes/keys/tiingo", json={"key": "teste-chave-nao-retornada"})
        assert response.status_code == 503
        assert "teste-chave-nao-retornada" not in response.text


def test_fx_source_is_not_fabricated_for_manual_price(con):
    con.execute(
        "INSERT INTO price(asset_id,date,source,price,currency) "
        "VALUES(1,'2026-10-23','manual','5','BRL')"
    )
    assert prices.fx_rate(con, "USD", DAY) is None


def test_evolution_uses_same_quantities_and_multiplicative_fx(con):
    con.execute(
        "INSERT INTO "
        "account(name,kind,currency,custodian,opening_balance_cents,openin"
        "g_date) "
        "VALUES('Inter','investimento','USD','DriveWealth',0,'2026-01-01')"
    )
    con.execute(
        "INSERT INTO "
        "position(account_id,asset_id,as_of,quantity,origin,quality) "
        "VALUES(1,100,'2026-10-02','2','manual','medida')"
    )
    for aid, day, value, currency, source in [
        (100, "2026-10-01", "100", "USD", "tiingo"),
        (100, "2026-10-23", "103", "USD", "tiingo"),
        (1, "2026-10-01", "5", "BRL", "bcb"),
        (1, "2026-10-23", "4.95", "BRL", "bcb"),
    ]:
        con.execute(
            "INSERT INTO price(asset_id,date,price,currency,source) VALUES(?,?,?,?,?)",
            (aid, day, value, currency, source),
        )
    result = prices.evolution(con, on=DAY)
    assert Decimal(result.usd_pct) == Decimal("3")
    assert Decimal(result.brl_pct) == Decimal("1.97")
    assert Decimal(result.fx_pct) == Decimal("-1")
    assert result.native_end == "206"
    assert result.brl_end_cents == 101970
    con.execute("DELETE FROM price WHERE date='2026-10-01'")
    assert prices.evolution(con, on=DAY).brl_pct is None


def test_fallback_only_after_primary_failure_and_secrets_stay_private(con, caplog):
    caplog.set_level("DEBUG")
    primary = "teste-cofre-tiingo-reserva"
    backup = "teste-cofre-alpha-reserva"
    Secrets().set("tiingo.api_key", primary)
    Secrets().set("alpha_vantage.api_key", backup)
    calls = []

    def fail_primary(request):
        calls.append(request.url.host)
        if request.url.host == "api.tiingo.com":
            return httpx.Response(401, text=primary)
        if request.url.host == "www.alphavantage.co":
            assert request.url.params["apikey"] == backup
            return httpx.Response(
                200, text=(Path(__file__).parent / "fixtures/tiingo/alpha.json").read_text()
            )
        return handler(request)

    with httpx.Client(transport=httpx.MockTransport(fail_primary)) as client:
        prices.refresh(con, client, now=NOW)
        assert "www.alphavantage.co" not in calls
        con.execute("UPDATE quote_config SET fallback_enabled=1 WHERE id=1")
        prices.refresh(con, client, now=NOW.replace(day=26))
    assert calls.count("www.alphavantage.co") == 1
    assert prices.latest_price(con, 100, date(2026, 10, 26)).source == "alpha-vantage"
    assert primary not in caplog.text
    assert backup not in caplog.text
    con.commit()
    with ZipFile(BytesIO(export_data(con, "csv"))) as archive:
        for name in archive.namelist():
            assert backup.encode() not in archive.read(name)
            assert primary.encode() not in archive.read(name)


def test_health_and_quotes_read_survive_offline_api(tmp_path):
    from app.routers.quotes import get_client, get_now

    config = Settings(app_db_path=tmp_path / "offline.db", frontend_dist_path=tmp_path)
    app = create_app(config)

    def offline(request):
        raise httpx.ConnectError("dado-privado-ficticio", request=request)

    def mock_client():
        with httpx.Client(transport=httpx.MockTransport(offline)) as client:
            yield client

    app.dependency_overrides[get_client] = mock_client
    app.dependency_overrides[get_now] = lambda: NOW
    with TestClient(
        app, base_url="http://127.0.0.1:8792", headers={"X-TomorrowPath": "1"}
    ) as client:
        Secrets().set("tiingo.api_key", "teste-segredo-offline")
        with closing(get_conn(config.app_db_path)) as conn, conn:
            conn.execute(
                "INSERT INTO asset(id,name,kind,market,symbol,quote_currency,price_source)"
                " VALUES(100,'Exemplo','acao','eua','BRK.B','USD','tiingo')"
            )
            conn.execute(
                "INSERT INTO price(asset_id,date,source,price,currency)"
                " VALUES(100,'2026-10-23','tiingo','100','USD')"
            )
        response = client.post("/api/quotes/refresh")
        assert response.status_code == 200
        assert "dado-privado-ficticio" not in response.text
        assert client.get("/api/health").status_code == 200
        assert client.get("/api/quotes").status_code == 200


def test_daily_job_registered_without_duplicates(con):
    from app.jobs.prices import DailyPrices
    from app.jobs.queue import JobQueue

    path = Path(con.execute("PRAGMA database_list").fetchone()[2])
    queue = JobQueue(path)
    daily = DailyPrices(queue, clock=lambda: NOW)
    daily.tick()
    daily.tick()
    assert queue.pending.qsize() == 1
    row = con.execute("SELECT kind,dedup_key FROM job").fetchone()
    assert tuple(row) == ("quotes_sync", "2026-10-25")


def test_precision_and_stale_fx_reach_current_position(con):
    from app.services.investments.valuation import valued_positions

    con.execute(
        "INSERT INTO account(id,name,kind,currency,custodian,opening_balance_cents,opening_date)"
        " VALUES(100,'Inter','investimento','USD','DriveWealth',0,'2026-01-01')"
    )
    con.execute(
        "INSERT INTO position(account_id,asset_id,as_of,quantity,origin,quality)"
        " VALUES(100,100,'2026-10-01','2','manual','medida')"
    )
    Secrets().set("tiingo.api_key", "teste-ficticio")
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        prices.refresh(con, client, now=NOW)
    position = valued_positions(con, on=DAY)[0]
    assert position.vale_hoje_cents == 100878
    assert position.quality == "estimada"
    assert position.fx_source == "ptax"
    assert position.fx_date == date(2026, 10, 23)


def test_alpha_vantage_is_only_a_price_source():
    from pydantic import ValidationError

    from app.models.investments import AssetIn, AssetPatch, PriceIn

    with pytest.raises(ValidationError):
        AssetIn(
            name="Exemplo",
            kind="acao",
            market="eua",
            symbol="ABCD",
            quote_currency="USD",
            price_source="alpha-vantage",
        )
    with pytest.raises(ValidationError):
        AssetPatch(expected_revision=1, price_source="alpha-vantage")
    assert (
        PriceIn(asset_id=100, date=DAY, source="alpha-vantage", price="10", currency="USD").source
        == "alpha-vantage"
    )


def test_ptax_sem_rede_mantem_ultimo_valor_com_data(con):
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        prices.refresh(con, client, now=NOW)

    def offline(request):
        raise httpx.ConnectError("indisponivel", request=request)

    with httpx.Client(transport=httpx.MockTransport(offline)) as client:
        prices.refresh(con, client, now=NOW.replace(day=26))
    quote = prices.fx_rate(con, "USD", date(2026, 10, 26))
    assert quote.rate == "5.0377"
    assert quote.date == date(2026, 10, 23)
    state = next(s for s in prices.get_settings(con).sources if s.name == "ptax")
    assert state.last_success_at == NOW.isoformat()
    assert state.status == "atrasada"


def test_cash_in_usd_also_updates_ptax(con):
    con.execute("DELETE FROM asset WHERE id=100")
    con.execute(
        "INSERT INTO asset(id,name,kind,market,symbol,quote_currency,price_source)"
        " VALUES(100,'Saldo em dólar','moeda','eua','CASH','USD','nenhuma')"
    )
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        prices.refresh(con, client, now=NOW)
    assert prices.fx_rate(con, "USD", DAY) is not None
