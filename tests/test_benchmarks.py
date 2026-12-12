from contextlib import closing
from datetime import UTC, date, datetime
from decimal import Decimal
from io import BytesIO
from zipfile import ZipFile

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.investments import benchmarks
from app.services.money.exports import export_data
from app.settings import Settings

NOW = datetime(2026, 3, 31, 12, tzinfo=UTC)
START = date(2026, 1, 1)
END = NOW.date()


@pytest.fixture
def con(tmp_path):
    path = tmp_path / "bench.db"
    init_db(path)
    with closing(get_conn(path)) as conn:
        conn.execute(
            "INSERT INTO account(id,name,kind,custodian,opening_date)"
            " VALUES(100,'Sintética','investimento','OKX','2026-01-01')"
        )
        conn.execute(
            "INSERT INTO asset(id,name,kind,market,quote_currency,price_source)"
            " VALUES(100,'Sintético','renda_fixa','b3','BRL','nenhuma')"
        )
        conn.execute(
            "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
            " VALUES(100,'2026-01-01','entrada_de_dinheiro',100000,'medido')"
        )
        conn.commit()
        yield conn


def handler(request):
    if ".12/" in request.url.path:
        return httpx.Response(
            200, json=[{"data": "02/01/2026", "valor": "1"}, {"data": "30/03/2026", "valor": "2"}]
        )
    return httpx.Response(
        200, json=[{"data": "01/01/2026", "valor": "99"}, {"data": "01/02/2026", "valor": "1"}]
    )


def refresh(con, now=NOW):
    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        return benchmarks.refresh(con, client, now=now)


def test_opt_in_and_persisted_daily_limit(con):
    assert not benchmarks.get_settings(con).enabled
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: pytest.fail("rede desligada"))
    ) as client:
        benchmarks.refresh(con, client, now=NOW)
    benchmarks.set_enabled(con, True)
    refresh(con)
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: pytest.fail("segunda chamada"))
    ) as client:
        benchmarks.refresh(con, client, now=NOW)
    result = benchmarks.compare(con, START, END)
    assert result.cdi_cents == 103020
    assert result.ipca_cents == 101000
    assert result.cdi_as_of == date(2026, 3, 30)
    assert result.ipca_as_of == date(2026, 2, 1)


def test_sgs_sem_rede_mantem_ultimo_valor_com_data(con, caplog, tmp_path):
    benchmarks.set_enabled(con, True)
    refresh(con)
    before = benchmarks.compare(con, START, END)

    def offline(request):
        raise httpx.ConnectError("payload-financeiro-ficticio", request=request)

    with httpx.Client(transport=httpx.MockTransport(offline)) as client:
        settings = benchmarks.refresh(con, client, now=NOW.replace(day=1, month=4))
    after = benchmarks.compare(con, START, END)
    assert (after.cdi_cents, after.cdi_as_of, after.ipca_cents, after.ipca_as_of) == (
        before.cdi_cents,
        before.cdi_as_of,
        before.ipca_cents,
        before.ipca_as_of,
    )
    assert all(
        s.status == "atrasada" and s.last_success_at == NOW.isoformat() for s in settings.sources
    )
    assert "payload-financeiro-ficticio" not in caplog.text
    config = Settings(app_db_path=tmp_path / "health.db", frontend_dist_path=tmp_path)
    with TestClient(create_app(config), base_url="http://127.0.0.1:8792") as client:
        assert client.get("/api/health").status_code == 200


def test_missing_history_or_brl_does_not_return_partial_total(con):
    benchmarks.set_enabled(con, True)
    refresh(con)
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind)"
        " VALUES(100,'2026-02-01','retirada')"
    )
    assert benchmarks.compare(con, START, END).cdi_cents is None
    con.execute("DELETE FROM investment_movement WHERE amount_cents IS NULL")
    con.execute("UPDATE investment_movement SET posted_on='2025-12-01'")
    result = benchmarks.compare(con, START, END)
    assert result.cdi_cents is None
    assert result.reason == "historico_incompleto"


def photo(con, on, cents):
    con.execute(
        "INSERT INTO position(account_id,asset_id,as_of,value_cents,origin,quality)"
        " VALUES(100,100,?,?,'manual','medida')",
        (on, cents),
    )


def test_twr_approximate_reference_example_with_photo_dates(con):
    photo(con, "2026-01-01", 100000)
    photo(con, "2026-06-30", 110000)
    photo(con, "2026-12-31", 1054500)
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
        " VALUES(100,'2026-07-01','entrada_de_dinheiro',1000000,'medido')"
    )
    result = benchmarks.compare(con, START, date(2026, 12, 31))
    assert Decimal(result.time_weighted_pct) == Decimal("4.5")
    assert result.time_weighted_approximate is True
    assert date(2026, 6, 30) in result.photo_dates
    con.execute("DELETE FROM position WHERE as_of='2026-06-30'")
    assert benchmarks.compare(con, START, date(2026, 12, 31)).time_weighted_pct is None


def test_internal_events_do_not_count_and_withdrawal_keeps_its_date(con):
    benchmarks.set_enabled(con, True)
    refresh(con)
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
        " VALUES(100,'2026-01-02','retirada',-20000,'medido'),"
        "(100,'2026-02-02','aplicacao_interna',500000,'medido'),"
        "(100,'2026-02-03','rendimento',500000,'medido')"
    )
    result = benchmarks.compare(con, START, END)
    assert result.cdi_cents == 82620
    assert result.ipca_cents == 80800


def test_upgrade_and_full_export(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, p in _MIGRATIONS if p.name == "benchmarks.sql")
    init_db(
        path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    )
    init_db(path)
    with closing(get_conn(path)) as conn:
        assert not benchmarks.get_settings(conn).enabled
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        with ZipFile(BytesIO(export_data(conn, "csv"))) as archive:
            assert {"sgs_rate.csv", "sgs_sync.csv", "benchmark_config.csv"} <= set(
                archive.namelist()
            )


def test_api_read_only_validation_and_opt_in(tmp_path):
    config = Settings(app_db_path=tmp_path / "api.db", frontend_dist_path=tmp_path)
    with TestClient(
        create_app(config), base_url="http://127.0.0.1:8792", headers={"X-TomorrowPath": "1"}
    ) as client:
        path = "/api/investments/benchmarks"
        assert client.get(path + "/settings").json()["enabled"] is False
        assert client.patch(path + "/settings", json={"enabled": True}).json()["enabled"] is True
        with closing(get_conn(config.app_db_path)) as conn:
            before = list(conn.iterdump())
            response = client.get(path + "?start=2026-01-01&end=2026-03-31")
            assert list(conn.iterdump()) == before
        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        assert response.json()["cdi_cents"] is None
        assert client.get(path + "?start=2026-04-01&end=2026-03-31").status_code == 400


@pytest.mark.parametrize("with_position", [False, True], ids=["sem-posicao", "com-posicao"])
def test_account_without_cash_history_cannot_make_partial_comparison(con, with_position):
    benchmarks.set_enabled(con, True)
    refresh(con)
    photo(con, "2026-01-01", 100000)
    photo(con, "2026-03-31", 110000)
    con.execute(
        "INSERT INTO account(id,name,kind,custodian,opening_date)"
        " VALUES(101,'Outra sintética','investimento','B3','2025-01-01')"
    )
    if with_position:
        con.execute(
            "INSERT INTO position(account_id,asset_id,as_of,value_cents,origin,quality)"
            " VALUES(101,100,'2026-03-01',40000,'manual','medida')"
        )
    result = benchmarks.compare(con, START, END)
    assert result.cdi_cents is None
    assert result.ipca_cents is None
    assert result.reason == "sem_movimentacao"
    assert result.time_weighted_pct is None
    assert result.time_weighted_approximate is False


@pytest.mark.parametrize(
    ("history", "reason"),
    [
        ("absent", "sem_movimentacao"),
        ("unknown", "valor_desconhecido"),
        ("late", "historico_incompleto"),
    ],
    ids=["ausente", "valor-desconhecido", "tardio"],
)
def test_insufficient_cash_history_cannot_publish_twr(con, history, reason):
    benchmarks.set_enabled(con, True)
    refresh(con)
    photo(con, "2026-01-01", 100000)
    photo(con, "2026-03-31", 110000)
    con.execute("DELETE FROM investment_movement")
    if history == "unknown":
        con.execute(
            "INSERT INTO investment_movement(account_id,posted_on,kind)"
            " VALUES(100,'2026-01-01','entrada_de_dinheiro')"
        )
    elif history == "late":
        con.execute(
            "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
            " VALUES(100,'2026-03-31','entrada_de_dinheiro',100000,'medido')"
        )
    result = benchmarks.compare(con, START, END)
    assert result.reason == reason
    assert result.current_cents == 110000
    assert result.cdi_cents is None
    assert result.ipca_cents is None
    assert result.time_weighted_pct is None
    assert result.time_weighted_approximate is False


def test_ipca_gap_is_not_treated_as_zero(con):
    benchmarks.set_enabled(con, True)
    refresh(con)
    con.execute(
        "INSERT INTO sgs_rate(series,on_date,pct,fetched_at)"
        " VALUES(433,'2026-03-01','1','2026-03-31')"
    )
    con.execute("DELETE FROM sgs_rate WHERE series=433 AND on_date='2026-02-01'")
    result = benchmarks.compare(con, START, END)
    assert result.ipca_cents is None
    assert result.cdi_cents == 103020


def test_missing_position_of_an_account_cannot_make_partial_current_value(con):
    benchmarks.set_enabled(con, True)
    refresh(con)
    photo(con, "2026-03-31", 110000)
    con.execute(
        "INSERT INTO account(id,name,kind,custodian,opening_date)"
        " VALUES(101,'Outra sintética','investimento','B3','2026-01-01')"
    )
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
        " VALUES(101,'2026-01-01','compra',40000,'medido')"
    )
    result = benchmarks.compare(con, START, END)
    assert result.current_cents is None
    assert result.cdi_cents == 144228
    assert result.ipca_cents == 141400
    assert result.reason is None


def test_job_ticks_once_a_day_and_never_queues_while_disabled(con):
    from unittest.mock import Mock

    from app.jobs.benchmarks import DailyBenchmarks

    queue = Mock(path=con.execute("PRAGMA database_list").fetchone()[2])
    job = DailyBenchmarks(queue, clock=lambda: NOW)
    job.tick()
    queue.submit.assert_not_called()
    benchmarks.set_enabled(con, True)
    job.tick()
    job.tick()
    assert queue.submit.call_count == 1
    assert queue.submit.call_args.args[:2] == ("benchmarks_sync", "2026-03-31")


def test_less_than_a_year_stays_unannualized_and_uses_v9_quotes(con):
    photo(con, "2026-01-01", 100000)
    photo(con, "2026-03-31", 110000)
    result = benchmarks.compare(con, START, END)
    assert Decimal(result.time_weighted_pct) == 10
    con.execute("UPDATE asset SET quote_currency='USD' WHERE id=100")
    con.execute("UPDATE position SET quantity='2',value_native='200'")
    con.execute(
        "INSERT INTO price(asset_id,date,source,price,currency)"
        " VALUES(100,'2026-04-01','tiingo','110','USD'),"
        "(1,'2026-04-01','bcb','5.0377','BRL')"
    )
    result = benchmarks.compare(con, START, date(2026, 4, 1))
    assert result.current_cents == 110829


def test_older_cached_fx_does_not_replace_newer_snapshot_fx(con):
    con.execute("UPDATE asset SET quote_currency='USD' WHERE id=100")
    con.execute(
        "INSERT INTO position(account_id,asset_id,as_of,quantity,value_native,value_cents,"
        "fx_rate,fx_source,fx_date,origin,quality)"
        " VALUES(100,100,'2026-03-31','2','200',100754,'5.0377','ptax','2026-03-31',"
        "'manual','medida')"
    )
    con.execute(
        "INSERT INTO price(asset_id,date,source,price,currency)"
        " VALUES(1,'2026-02-01','bcb','4','BRL')"
    )
    assert benchmarks.compare(con, START, END).current_cents == 100754


@pytest.mark.parametrize("revalued", [False, True], ids=["fx-gravado", "fx-externo"])
def test_twr_tracks_only_fx_dates_used_to_value_position_parts(con, revalued):
    con.execute("UPDATE asset SET quote_currency='USD' WHERE id=100")
    stale = date(2025, 12, 24)
    con.executemany(
        "INSERT INTO position(account_id,asset_id,as_of,venue,value_native,value_cents,"
        "fx_rate,fx_source,fx_date,origin,quality)"
        " VALUES(100,100,?,?, '100',50000,'5','ptax',?,'manual','medida')",
        [
            (START.isoformat(), "trading", START.isoformat()),
            (START.isoformat(), "funding", stale.isoformat()),
        ],
    )
    if revalued:
        con.execute(
            "INSERT INTO price(asset_id,date,source,price,currency) VALUES(1,?,'bcb','5','BRL')",
            (START.isoformat(),),
        )

    result = benchmarks.compare(con, START, date(2026, 1, 2))
    assert result.current_cents == 100000
    if revalued:
        assert result.photo_dates == [START]
        assert Decimal(result.time_weighted_pct) == 0
    else:
        assert result.photo_dates == [stale, START]
        assert result.time_weighted_pct is None


@pytest.mark.parametrize("closing", ["2026-01-01", "2026-01-04"], ids=["final", "entre"])
def test_twr_rejects_positions_before_already_counted_cash_flows(con, closing):
    photo(con, "2026-01-01", 100000)
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
        " VALUES(100,'2026-01-02','entrada_de_dinheiro',100000,'medido')"
    )
    if closing == "2026-01-04":
        con.execute(
            "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
            " VALUES(100,'2026-01-03','entrada_de_dinheiro',100000,'medido')"
        )
        photo(con, closing, 300000)
    result = benchmarks.compare(con, START, date(2026, 1, 4))
    assert result.time_weighted_pct is None
    assert result.time_weighted_approximate is False


@pytest.mark.parametrize("archived", ["2025-12-31", "2026-01-03"], ids=["antes", "durante"])
def test_archived_account_is_excluded_from_entire_comparison(con, archived):
    con.execute(
        "INSERT INTO account(id,name,kind,custodian,opening_date,archived_at)"
        " VALUES(101,'Arquivada','investimento','OKX','2025-12-01',?)",
        (f"{archived}T12:00:00-03:00",),
    )
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
        " VALUES(101,'2026-01-01','entrada_de_dinheiro',100000,'medido')"
    )
    con.execute(
        "INSERT INTO position(account_id,asset_id,as_of,value_cents,origin,quality)"
        " VALUES(101,100,'2026-01-01',100000,'manual','medida')"
    )
    photo(con, "2026-01-01", 100000)
    photo(con, "2026-01-04", 100000)
    benchmarks.set_enabled(con, True)
    refresh(con)
    result = benchmarks.compare(con, START, date(2026, 1, 4))
    assert result.current_cents == 100000
    assert result.cdi_cents == 101000
    assert result.ipca_cents == 100000
    assert Decimal(result.time_weighted_pct) == 0
    # O histórico incompleto de uma conta excluída não invalida a carteira ativa.
    con.execute("UPDATE position SET as_of='2025-12-30' WHERE account_id=101")
    assert benchmarks.compare(con, START, date(2026, 1, 4)).cdi_cents == 101000
