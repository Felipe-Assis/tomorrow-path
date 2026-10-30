"""Consentimento compartilhado de blocos e Tasks, com contas sintéticas."""

import hashlib
import json
from contextlib import closing
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest

from app.db import get_conn
from app.jobs.google_calendar import GoogleRuntime
from core.integrations.google_calendar import BLOCKS_SCOPE, SCOPES
from core.integrations.google_tasks import TASKS_SCOPE
from tests.test_money_api import HEADERS
from tests.test_time_blocks import BLOCK, BODY, finish
from tests.test_time_blocks import client as google_client
from tests.test_time_blocks import db_path as google_db_path
from tests.test_time_blocks import remote as blocks_remote

client = google_client
db_path = google_db_path
remote = blocks_remote
TASKS = "/api/time/google-tasks"


@pytest.fixture
def combined(client, remote):
    original = client.app.state.google_client_factory
    runtime = client.app.state.google

    def handler(request):
        if request.url.path == "/token":
            remote["calls"].append(request)
            return httpx.Response(
                200,
                json={
                    "access_token": "fake-access-" + remote["account"],
                    "refresh_token": "fake-refresh-" + remote["account"],
                    "expires_in": 3600,
                    "scope": " ".join(remote["scopes"]),
                },
            )
        if request.url.host == "tasks.googleapis.com":
            remote["calls"].append(request)
            assert request.method == "GET"
            items = (
                [{"id": "same-list"}]
                if request.url.path.endswith("/@me/lists")
                else [{"id": "same-task", "title": "Tarefa sintética", "status": "needsAction"}]
            )
            return httpx.Response(200, json={"items": items})
        with original() as delegated:
            return delegated.send(request)

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler), trust_env=False
    )
    try:
        yield remote
    finally:
        client.app.state.google = runtime


def test_tasks_enabled_preserves_blocks_scope(client, combined):
    combined["scopes"] = [*SCOPES, BLOCKS_SCOPE]
    finish(client, client.post("/api/time/blocks/enable", headers=HEADERS))
    combined["scopes"].append(TASKS_SCOPE)
    query = finish(client, client.post(TASKS + "/connect", headers=HEADERS))
    scopes = query["scope"][0].split()
    assert set(scopes) == {*SCOPES, BLOCKS_SCOPE, TASKS_SCOPE}
    assert len(scopes) == len(set(scopes))
    assert client.get("/api/time/blocks/status").json()["enabled"]
    assert client.get(TASKS + "/status").json()["enabled"]
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200


@pytest.mark.parametrize("restart", [False, True], ids=["current", "restart"])
def test_disable_blocks_requests_tasks_without_write_scope(client, combined, db_path, restart):
    combined["scopes"] = [*SCOPES, TASKS_SCOPE]
    finish(client, client.post(TASKS + "/connect", headers=HEADERS))
    combined["scopes"].append(BLOCKS_SCOPE)
    finish(client, client.post("/api/time/blocks/enable", headers=HEADERS))
    assert client.post(TASKS + "/import", headers=HEADERS).json()["new_count"] == 1
    before = client.get(TASKS + "/status").json()
    if restart:
        combined["revoke_status"] = 503
        assert client.post("/api/time/blocks/disable", headers=HEADERS).status_code == 503
        client.app.state.google = GoogleRuntime(client.app)
        combined["revoke_status"] = 200
        response = client.post("/api/time/calendar/connect", headers=HEADERS)
    else:
        response = client.post("/api/time/blocks/disable", headers=HEADERS)
    assert response.status_code == 200
    scopes = parse_qs(urlsplit(response.json()["authorization_url"]).query)["scope"][0].split()
    assert set(scopes) == {*SCOPES, TASKS_SCOPE}
    assert len(scopes) == len(set(scopes))
    assert not client.get("/api/time/blocks/status").json()["enabled"]
    assert client.post(TASKS + "/import", headers=HEADERS).status_code == 503
    combined["scopes"] = [*SCOPES, TASKS_SCOPE]
    finish(client, response)
    assert client.get(TASKS + "/status").json() == before
    assert client.post(TASKS + "/import", headers=HEADERS).json()["new_count"] == 0
    with closing(get_conn(db_path)) as conn:
        assert set(
            json.loads(conn.execute("SELECT scopes FROM calendar_connection").fetchone()[0])
        ) == {
            *SCOPES,
            TASKS_SCOPE,
        }
    assert any(r.url.path == "/revoke" for r in combined["calls"])


def test_account_switch_keeps_blocks_and_task_origins_separate(client, combined, db_path):
    combined["scopes"] = [*SCOPES, BLOCKS_SCOPE]
    finish(client, client.post("/api/time/blocks/enable", headers=HEADERS))
    combined["scopes"].append(TASKS_SCOPE)
    finish(client, client.post(TASKS + "/connect", headers=HEADERS))
    assert client.post(TASKS + "/import", headers=HEADERS).json()["new_count"] == 1
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    with closing(get_conn(db_path)) as conn:
        old = dict(conn.execute("SELECT * FROM block_calendar").fetchone())
    for account, count in [("account-b@example.invalid", 1), ("account-a@example.invalid", 0)]:
        combined["account"] = account
        combined["calendars"].clear()
        combined["events"].clear()
        combined["calls"].clear()
        finish(client, client.post("/api/time/calendar/connect", headers=HEADERS))
        assert client.get("/api/time/blocks").json() == []
        assert client.get(TASKS + "/status").json()["last_success_at"] is None
        with closing(get_conn(db_path)) as conn:
            current = dict(conn.execute("SELECT * FROM block_calendar").fetchone())
            assert current["account_id"] == account
            assert current["calendar_id"] is None
            assert current["ownership_marker"] != old["ownership_marker"]
            assert conn.execute("SELECT account_key FROM google_tasks_config").fetchone()[0] == (
                hashlib.sha256(account.encode()).hexdigest()
            )
            assert conn.execute("SELECT COUNT(*) FROM external_event").fetchone()[0] == 0
            assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        client.app.state.google = GoogleRuntime(client.app)
        assert client.post(TASKS + "/import", headers=HEADERS).json()["new_count"] == count
        assert (
            client.app.state.google.vault.get("google.refresh_token") == "fake-refresh-" + account
        )
        assert all(
            r.headers["authorization"] == "Bearer fake-access-" + account
            for r in combined["calls"]
            if r.method == "GET"
        )
        assert (
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
        )
        old = current
    with closing(get_conn(db_path)) as conn:
        rows = conn.execute(
            "SELECT external_account,external_list_id,external_id FROM task"
        ).fetchall()
        assert {tuple(row) for row in rows} == {
            (hashlib.sha256(account.encode()).hexdigest(), "same-list", "same-task")
            for account in ("account-a@example.invalid", "account-b@example.invalid")
        }
