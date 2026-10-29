import asyncio
import io
from contextlib import closing
from datetime import date
from urllib.parse import parse_qs, urlsplit
from zipfile import ZipFile

import httpx
import keyring
import pytest

from app.db import get_conn
from tests.test_google_calendar import NOW, event
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


@pytest.fixture
def google(client):
    calls = []

    def handler(request):
        calls.append(request)
        if request.url.path == "/token":
            return httpx.Response(
                200,
                json={
                    "access_token": "fake-google-access",
                    "refresh_token": "fake-google-refresh",
                    "expires_in": 3600,
                    "scope": "https://www.googleapis.com/auth/calendar.events.readonly https://www.googleapis.com/auth/calendar.calendarlist.readonly",
                },
            )
        if request.url.path == "/revoke":
            return httpx.Response(200)
        if request.url.path.endswith("calendarList"):
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "id": "primary",
                            "summary": "Principal",
                            "primary": True,
                            "timeZone": "America/Sao_Paulo",
                        },
                        {
                            "id": "extra",
                            "summary": "Outra",
                            "selected": False,
                            "timeZone": "America/Sao_Paulo",
                        },
                        {"id": "gone", "summary": "Removida", "deleted": True},
                    ],
                    "nextSyncToken": "list-cursor",
                },
            )
        return httpx.Response(200, json={"items": [event()], "nextSyncToken": "events-cursor"})

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler)
    )
    client.app.state.google_now = lambda: NOW
    client.app.state.google_sleep = lambda _: None
    return calls


def connect(client):
    saved = client.put(
        "/api/time/calendar/credentials",
        headers=HEADERS,
        json={"client_id": "fake-google-client", "client_secret": "fake-google-secret"},
    )
    assert saved.status_code == 200, saved.text
    start = client.post("/api/time/calendar/connect", headers=HEADERS)
    assert start.status_code == 200, start.text
    query = parse_qs(urlsplit(start.json()["authorization_url"]).query)
    assert client.app.state.google_oauth.complete(query["state"][0], "fake-code")


def test_connect_select_sync_read_and_disconnect(client, db_path, google, caplog):
    connect(client)
    result = client.post("/api/time/calendar/sync", headers=HEADERS)
    assert result.status_code == 200, result.text
    state = client.get("/api/time/calendar/status").json()
    assert state["connected"] and state["configured"]
    assert [(c["calendar_id"], c["selected"]) for c in state["calendars"]] == [
        ("primary", True),
        ("extra", False),
    ]
    found = client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").json()
    assert found["events"][0]["title"] == "Reunião sintética"
    assert (
        client.put(
            "/api/time/calendar/calendars", headers=HEADERS, json={"calendar_ids": ["extra"]}
        ).status_code
        == 200
    )
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200
    found = client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").json()
    assert {e["calendar_id"] for e in found["events"]} == {"extra"}
    assert client.delete("/api/time/calendar/connection", headers=HEADERS).status_code == 200
    with closing(get_conn(db_path)) as conn:
        assert conn.execute("SELECT count(*) FROM external_event").fetchone()[0] == 0
    assert keyring.get_password("tomorrowpath", "google.refresh_token") is None
    assert all(
        request.method == "GET" or request.url.path in ("/token", "/revoke") for request in google
    )
    assert "fake-google-secret" not in caplog.text


def test_secrets_absent_from_database_exports_and_responses(client, db_path, google, caplog):
    from app.services.money.exports import export_data

    connect(client)
    client.post("/api/time/calendar/sync", headers=HEADERS)
    with closing(get_conn(db_path)) as conn:
        dump = "\n".join(conn.iterdump())
        archive = export_data(conn, "csv")
    with ZipFile(io.BytesIO(archive)) as zipped:
        exported = "".join(zipped.read(name).decode("utf-8-sig") for name in zipped.namelist())
    responses = client.get("/api/time/calendar/status").text + client.get("/api/settings").text
    for secret in (
        "fake-google-client",
        "fake-google-secret",
        "fake-google-refresh",
        "fake-google-access",
    ):
        assert secret not in dump + exported + responses + caplog.text


def test_google_secrets_never_enter_mcp(client, db_path, google, tmp_path):
    from mcp import Client

    from mcp_server.server import create_server

    connect(client)
    with closing(get_conn(db_path)) as conn:
        conn.execute("UPDATE settings SET mcp_enabled=1")
        conn.commit()

    async def query():
        async with Client(create_server(db_path, tmp_path / "mcp-logs")) as mcp:
            output = []
            for name, args in [
                ("ficha_da_semana", {"inicio": "2026-10-26"}),
                ("fluxo_do_mes", {"mes": "2026-10"}),
            ]:
                result = await mcp.call_tool(name, args)
                assert not result.is_error
                output.append(result.model_dump_json())
            return "".join(output)

    result = asyncio.run(query())
    for secret in (
        "fake-google-client",
        "fake-google-secret",
        "fake-google-refresh",
        "fake-google-access",
    ):
        assert secret not in result


def test_get_never_calls_google_and_mutations_need_header(client, google):
    assert client.get("/api/time/calendar/status").status_code == 200
    assert client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").status_code == 200
    assert google == []
    assert client.post("/api/time/calendar/connect").status_code == 403
    assert client.get("/api/time/calendar?from=2026-10-30&to=2026-10-29").status_code == 422


def test_google_sem_rede_mantem_ultimo_valor_com_data(client, google):
    connect(client)
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200

    def offline(request):
        raise httpx.ConnectError("fake-private", request=request)

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(offline)
    )
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 503
    result = client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").json()
    assert result["last_success_at"] == NOW.isoformat()
    assert result["status"] == "atrasada" and len(result["events"]) == 1
    assert client.get("/api/health").status_code == 200


def test_vault_failure_does_not_mix_credentials(client, monkeypatch):
    vault = client.app.state.google.vault
    vault.set("google.client_id", "fake-old-client")
    vault.set("google.client_secret", "fake-old-secret")
    original = vault.set

    def fail(name, value):
        if value == "fake-new-secret":
            raise RuntimeError("fake-private-vault-error")
        original(name, value)

    monkeypatch.setattr(vault, "set", fail)
    response = client.put(
        "/api/time/calendar/credentials",
        headers=HEADERS,
        json={"client_id": "fake-new-client", "client_secret": "fake-new-secret"},
    )
    assert response.status_code == 503
    assert vault.get("google.client_id") == "fake-old-client"
    assert vault.get("google.client_secret") == "fake-old-secret"
    assert "fake-private" not in response.text


def test_partial_scope_uses_primary_and_syncs_on_connect(client, google):
    def handler(request):
        if request.url.path == "/token":
            return httpx.Response(
                200,
                json={
                    "access_token": "fake-access",
                    "refresh_token": "fake-refresh",
                    "expires_in": 3600,
                    "scope": "https://www.googleapis.com/auth/calendar.events.readonly",
                },
            )
        assert request.url.path.endswith("/calendars/primary/events")
        return httpx.Response(200, json={"items": [event()], "nextSyncToken": "cursor"})

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler)
    )
    connect(client)
    state = client.get("/api/time/calendar/status").json()
    assert state["list_allowed"] is False
    assert state["status"] == "ok" and state["calendars"][0]["calendar_id"] == "primary"


def test_today_uses_cached_busy_events(client, google):
    from app.routers.time_habits import get_today

    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 29)
    connect(client)
    client.post("/api/time/calendar/sync", headers=HEADERS)
    today = client.get("/api/rituals/today").json()
    assert today["calendar_connected"] is True
    assert today["events"][0]["title"] == "Reunião sintética"
