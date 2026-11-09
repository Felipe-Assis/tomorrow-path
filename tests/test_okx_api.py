import asyncio
import io
import threading
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing, contextmanager
from datetime import timedelta
from zipfile import ZipFile

import httpx
import keyring
import pytest

from app.db import get_conn
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.test_okx_client import NOW, make_client
from tests.test_okx_sync import responses as okx_responses
from tests.test_okx_sync import transport

client = money_client
db_path = money_db_path
responses = okx_responses
CREDENTIALS = {
    "api_key": "fake-okx-key-private",
    "secret_key": "fake-okx-secret-private",
    "passphrase": "fake-okx-phrase-private",
}


@pytest.fixture
def injected(client, responses):
    @contextmanager
    def factory():
        yield make_client(transport(responses, []))

    client.app.state.okx_client_factory = factory
    return client


def test_secrets_only_in_vault_never_exports_logs_or_api(injected, db_path, caplog):
    response = injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS)
    assert response.status_code == 200
    for name, value in CREDENTIALS.items():
        assert keyring.get_password("tomorrowpath", f"okx.{name}") == value
    assert injected.get("/api/health").status_code == 200
    assert injected.post("/api/okx/sync", headers=HEADERS).status_code == 202
    injected.app.state.jobs.join()
    with closing(get_conn(db_path)) as con:
        dump = "\n".join(con.iterdump())
    exported = injected.get("/api/exports?format=csv")
    assert exported.status_code == 200
    with ZipFile(io.BytesIO(exported.content)) as archive:
        text = "\n".join(archive.read(name).decode("utf-8-sig") for name in archive.namelist())
    status = injected.get("/api/okx").text + injected.get("/api/settings").text
    for value in CREDENTIALS.values():
        assert value not in dump + text + caplog.text + response.text + status
    assert injected.delete("/api/okx/credentials", headers=HEADERS).status_code == 200
    assert not injected.get("/api/okx").json()["enabled"]
    assert all(keyring.get_password("tomorrowpath", f"okx.{name}") is None for name in CREDENTIALS)


def test_get_does_not_start_network_or_mutate(injected, db_path):
    with closing(get_conn(db_path)) as con:
        before = list(con.iterdump())
    assert injected.get("/api/okx").status_code == 200
    with closing(get_conn(db_path)) as con:
        assert list(con.iterdump()) == before
    assert injected.put("/api/okx/credentials", json=CREDENTIALS).status_code == 403


def test_okx_secrets_never_reach_mcp_tools(injected, db_path, tmp_path, caplog):
    from mcp import Client

    from mcp_server.server import create_server

    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 200
    )
    assert injected.post("/api/okx/sync", headers=HEADERS).status_code == 202
    injected.app.state.jobs.join()
    with closing(get_conn(db_path)) as conn, conn:
        conn.execute("UPDATE settings SET mcp_enabled=1")

    async def check_tools():
        from tests.mcp.proposal_args import proposal_arguments

        proposal_args = proposal_arguments(db_path)
        outputs = []
        async with Client(
            create_server(db_path, tmp_path / "mcp-audit", now=lambda: NOW)
        ) as client:
            for tool in (await client.list_tools()).tools:
                fields = tool.input_schema["properties"]
                args = (
                    {"mes": "2026-10"}
                    if "mes" in fields
                    else ({"inicio": "2026-10-19"} if "inicio" in fields else {})
                )
                result = await client.call_tool(tool.name, proposal_args.get(tool.name, args))
                assert not result.is_error, tool.name
                outputs.append(result.model_dump_json())
        return "\n".join(outputs)

    outputs = asyncio.run(check_tools())
    audit = "\n".join(
        p.read_text(encoding="utf8") for p in (tmp_path / "mcp-audit").glob("*.jsonl")
    )
    for secret in CREDENTIALS.values():
        assert secret not in outputs + audit + caplog.text


def test_vault_failure_has_no_file_fallback(injected, db_path, monkeypatch, caplog):
    def fail(*args):
        raise RuntimeError("fake-sensitive-vault")

    monkeypatch.setattr(keyring, "set_password", fail)
    response = injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS)
    assert response.status_code == 503
    assert "fake-sensitive-vault" not in response.text + caplog.text
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM okx_connection").fetchone()[0] == 0


def test_daily_job_is_registered_once_per_day(injected, db_path):
    from app.jobs.okx_sync import enqueue_daily

    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 200
    )
    enqueue_daily(injected.app, now=NOW)
    injected.app.state.jobs.join()
    enqueue_daily(injected.app, now=NOW)
    injected.app.state.jobs.join()
    with closing(get_conn(db_path)) as con:
        jobs = con.execute("SELECT kind,status FROM job WHERE kind='okx_sync'").fetchall()
    assert [tuple(r) for r in jobs] == [("okx_sync", "succeeded")]


def test_daily_offline_keeps_health_and_last_read(injected, db_path):
    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 200
    )
    injected.post("/api/okx/sync", headers=HEADERS)
    injected.app.state.jobs.join()
    previous = injected.get("/api/okx").json()["last_success_at"]

    @contextmanager
    def offline_factory():
        def offline(request):
            raise httpx.ConnectError("fake-private-network-error", request=request)

        client = make_client(offline)
        client.clock = lambda: NOW + timedelta(days=1)
        yield client

    injected.app.state.okx_client_factory = offline_factory
    injected.post("/api/okx/sync", headers=HEADERS)
    injected.app.state.jobs.join()
    result = injected.get("/api/okx").json()
    assert result["status"] == "atrasada"
    assert result["last_success_at"] == previous
    assert injected.get("/api/health").status_code == 200


def test_partial_vault_write_cleans_credentials(injected, monkeypatch):
    original = keyring.set_password

    def fail_second(service, name, value):
        if name == "okx.secret_key":
            raise RuntimeError("fake-vault-error")
        original(service, name, value)

    monkeypatch.setattr(keyring, "set_password", fail_second)
    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 503
    )
    assert keyring.get_password("tomorrowpath", "okx.api_key") is None


def test_multiple_accounts_require_selection_and_reconnect_resets_cursors(injected, db_path):
    with closing(get_conn(db_path)) as conn, conn:
        for i in (1, 2):
            conn.execute(
                "INSERT INTO account(id,name,kind,currency,custodian,opening_date)"
                " VALUES(?,'OKX','investimento','BRL','OKX','2021-01-01')",
                (i,),
            )
    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 422
    )
    assert (
        injected.put(
            "/api/okx/credentials", headers=HEADERS, json={**CREDENTIALS, "account_id": 1}
        ).status_code
        == 200
    )
    injected.post("/api/okx/sync", headers=HEADERS)
    injected.app.state.jobs.join()
    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 409
    )
    injected.delete("/api/okx/credentials", headers=HEADERS)
    assert (
        injected.put(
            "/api/okx/credentials", headers=HEADERS, json={**CREDENTIALS, "account_id": 2}
        ).status_code
        == 200
    )
    with closing(get_conn(db_path)) as conn:
        row = conn.execute("SELECT account_id,funding_ts,fills_id FROM okx_connection").fetchone()
        assert tuple(row) == (2, None, None)


def test_daily_vault_read_failure_updates_integration(injected, db_path, monkeypatch, caplog):
    from app.jobs.okx_sync import open_client

    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 200
    )
    injected.post("/api/okx/sync", headers=HEADERS)
    injected.app.state.jobs.join()
    with closing(get_conn(db_path)) as conn, conn:
        conn.execute("UPDATE okx_connection SET last_success_at='2026-10-25T00:00:00+00:00'")

    def fail_read(*args):
        raise RuntimeError("fake-private-vault-error")

    monkeypatch.setattr(keyring, "get_password", fail_read)
    injected.app.state.okx_client_factory = open_client
    injected.post("/api/okx/sync", headers=HEADERS)
    injected.app.state.jobs.join()
    status = injected.get("/api/okx").json()
    assert status["error_code"] == "okx_vault"
    assert status["status"] == "atrasada"
    assert injected.get("/api/health").status_code == 200
    assert "fake-private-vault-error" not in caplog.text


def test_reconnect_preserves_last_read_for_same_account(injected, db_path):
    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 200
    )
    injected.post("/api/okx/sync", headers=HEADERS)
    injected.app.state.jobs.join()
    last = injected.get("/api/okx").json()["last_success_at"]
    injected.delete("/api/okx/credentials", headers=HEADERS)
    result = injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).json()
    assert result["last_success_at"] == last


def test_concurrent_connect_cannot_overwrite_credentials(injected, monkeypatch):
    from app.routers import money_core

    original_conn = money_core.get_conn
    original_set = keyring.set_password
    second_begin = threading.Event()
    lock = threading.Lock()
    begins = 0

    def connection(path):
        conn = original_conn(path)

        def trace(sql):
            nonlocal begins
            if sql == "BEGIN IMMEDIATE":
                with lock:
                    begins += 1
                    if begins == 2:
                        second_begin.set()

        conn.set_trace_callback(trace)
        return conn

    def slow_set(service, name, value):
        assert second_begin.wait(3)
        original_set(service, name, value)

    monkeypatch.setattr(money_core, "get_conn", connection)
    monkeypatch.setattr(keyring, "set_password", slow_set)
    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(
            pool.map(
                lambda _: (
                    injected.put(
                        "/api/okx/credentials", headers=HEADERS, json=CREDENTIALS
                    ).status_code
                ),
                range(2),
            )
        )
    assert sorted(results) == [200, 409]


@pytest.mark.parametrize("destination", [1, 2], ids=["same", "other"])
def test_old_credentials_cannot_write_after_reconnect(injected, db_path, responses, destination):
    loaded = threading.Event()
    release = threading.Event()
    with closing(get_conn(db_path)) as conn, conn:
        for account_id in (1, 2):
            conn.execute(
                "INSERT INTO account(id,name,kind,currency,custodian,opening_date)"
                " VALUES(?,'OKX','investimento','BRL','OKX','2021-01-01')",
                (account_id,),
            )
    assert (
        injected.put(
            "/api/okx/credentials", headers=HEADERS, json={**CREDENTIALS, "account_id": 1}
        ).status_code
        == 200
    )

    @contextmanager
    def paused_factory():
        values = [keyring.get_password("tomorrowpath", f"okx.{name}") for name in CREDENTIALS]
        assert values == list(CREDENTIALS.values())
        loaded.set()
        assert release.wait(10)
        yield make_client(transport(responses, []))

    injected.app.state.okx_client_factory = paused_factory
    try:
        assert injected.post("/api/okx/sync", headers=HEADERS).status_code == 202
        assert loaded.wait(5)
        assert injected.delete("/api/okx/credentials", headers=HEADERS).status_code == 200
        assert (
            injected.put(
                "/api/okx/credentials",
                headers=HEADERS,
                json={
                    **{name: value + "-new" for name, value in CREDENTIALS.items()},
                    "account_id": destination,
                },
            ).status_code
            == 200
        )
    finally:
        release.set()
        injected.app.state.jobs.join()
    with closing(get_conn(db_path)) as conn:
        assert conn.execute("SELECT count(*) FROM position").fetchone()[0] == 0
        assert conn.execute("SELECT count(*) FROM investment_movement").fetchone()[0] == 0
        assert conn.execute("SELECT count(*) FROM okx_api_event").fetchone()[0] == 0
    state = injected.get("/api/okx").json()
    assert state["last_success_at"] is None
    assert state["error_code"] is None


def test_failed_vault_cleanup_remains_visible_and_can_be_retried(injected, monkeypatch):
    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 200
    )
    original = keyring.delete_password

    def fail(*args):
        raise RuntimeError("fake-vault-removal")

    monkeypatch.setattr(keyring, "delete_password", fail)
    assert injected.delete("/api/okx/credentials", headers=HEADERS).status_code == 503
    state = injected.get("/api/okx").json()
    assert state["enabled"] is False
    assert state["error_code"] == "okx_vault_cleanup"
    monkeypatch.setattr(keyring, "delete_password", original)
    assert injected.delete("/api/okx/credentials", headers=HEADERS).status_code == 200
    assert injected.get("/api/okx").json()["error_code"] is None
    assert all(keyring.get_password("tomorrowpath", f"okx.{name}") is None for name in CREDENTIALS)


@pytest.mark.parametrize("where", ["transport", "factory"])
def test_unexpected_failure_records_attempt_and_waits_for_next_day(injected, db_path, where):
    from app.jobs.okx_sync import enqueue_daily

    assert (
        injected.put("/api/okx/credentials", headers=HEADERS, json=CREDENTIALS).status_code == 200
    )
    calls = []

    @contextmanager
    def broken_factory():
        calls.append(1)
        if where == "factory":
            raise RuntimeError("fake-unexpected")

        def broken(request):
            raise RuntimeError("fake-unexpected")

        yield make_client(broken)

    injected.app.state.okx_client_factory = broken_factory
    enqueue_daily(injected.app, now=NOW)
    injected.app.state.jobs.join()
    with closing(get_conn(db_path)) as con:
        row = con.execute("SELECT last_attempt_at,error_code FROM okx_connection").fetchone()
    assert row["last_attempt_at"] and row["error_code"]
    enqueue_daily(injected.app, now=NOW)
    injected.app.state.jobs.join()
    assert len(calls) == 1
