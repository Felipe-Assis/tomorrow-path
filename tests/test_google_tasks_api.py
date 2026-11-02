import hashlib
import io
import json
from contextlib import closing
from urllib.parse import parse_qs, urlsplit
from zipfile import ZipFile

import httpx
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from core.integrations.google_calendar import EVENTS_SCOPE, LIST_SCOPE, GoogleError
from tests.test_google_api import client as google_client
from tests.test_google_api import connect
from tests.test_google_api import db_path as google_db_path
from tests.test_google_api import google as google_fixture
from tests.test_money_api import HEADERS

BASE = "/api/time/google-tasks"
SCOPE = "https://www.googleapis.com/auth/tasks.readonly"
client = google_client
db_path = google_db_path
google = google_fixture


@pytest.fixture
def tasks_google(client, google):
    state = {
        "account": "synthetic-a",
        "grant": True,
        "primary": True,
        "failure": None,
        "calls": [],
        "duplicate": False,
    }

    def handler(request):
        state["calls"].append(request)
        if request.url.path == "/token":
            return httpx.Response(
                200,
                json={
                    "access_token": "fake-access-" + state["account"],
                    "refresh_token": "fake-refresh-" + state["account"],
                    "expires_in": 3600,
                    "scope": " ".join(
                        [EVENTS_SCOPE, LIST_SCOPE] + ([SCOPE] if state["grant"] else [])
                    ),
                },
            )
        if request.url.path == "/revoke":
            return httpx.Response(200)
        if request.url.path.endswith("calendarList"):
            if state["failure"] == "identity_forbidden":
                return httpx.Response(403)
            return httpx.Response(
                200,
                json={
                    "items": [
                        {
                            "id": state["account"],
                            "primary": state["primary"],
                            "summary": "Principal",
                        }
                    ],
                    "nextSyncToken": "fake-list",
                },
            )
        if request.url.host == "tasks.googleapis.com":
            if state["failure"] == "network":
                raise httpx.ConnectError("private-network-detail", request=request)
            if request.url.path.endswith("/@me/lists"):
                return httpx.Response(200, json={"items": [{"id": "list-a"}, {"id": "list-b"}]})
            if state["failure"] == "page" and request.url.path.endswith("list-b/tasks"):
                return httpx.Response(200, json={"items": "invalid"})
            rows = state.get("rows") or [
                {
                    "id": "same-id",
                    "title": "Tarefa sintética",
                    "status": "needsAction",
                    "due": "2026-10-30T00:00:00Z",
                }
            ]
            if state["duplicate"]:
                rows += rows
            return httpx.Response(200, json={"items": rows})
        return httpx.Response(200, json={"items": [], "nextSyncToken": "fake-events"})

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler), trust_env=False
    )
    return state


def enable(client):
    response = client.post(BASE + "/connect", headers=HEADERS)
    assert response.status_code == 200, response.text
    query = parse_qs(urlsplit(response.json()["authorization_url"]).query)
    success = client.app.state.google_oauth.complete(query["state"][0], "fake-code")
    return query, success


def test_incremental_permission_only_on_enable_and_partial_denial(client, tasks_google):
    connect(client)
    ordinary = client.post("/api/time/calendar/connect", headers=HEADERS).json()
    assert SCOPE not in parse_qs(urlsplit(ordinary["authorization_url"]).query)["scope"][0]
    assert client.get(BASE + "/status").json()["enabled"] is False
    tasks_google["grant"] = False
    query, success = enable(client)
    assert set(query["scope"][0].split()) == {EVENTS_SCOPE, LIST_SCOPE, SCOPE}
    assert query["code_challenge_method"] == ["S256"]
    assert success
    assert not client.get(BASE + "/status").json()["enabled"]
    assert client.get("/api/time/calendar/status").json()["connected"]
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 409
    tasks_google["grant"] = True
    assert enable(client)[1]
    assert client.get(BASE + "/status").json()["enabled"]
    # Reconectar preserva permissões opcionais já concedidas.
    url = client.post("/api/time/calendar/connect", headers=HEADERS).json()["authorization_url"]
    assert SCOPE in parse_qs(urlsplit(url).query)["scope"][0]


def test_import_origin_idempotency_lists_accounts_and_local_edit(client, db_path, tasks_google):
    connect(client)
    assert enable(client)[1]
    tasks_google["duplicate"] = True
    response = client.post(BASE + "/import", headers=HEADERS)
    assert response.status_code == 200, response.text
    assert (response.json()["new_count"], response.json()["existing_count"]) == (2, 2)
    rows = client.get("/api/time/tasks").json()["items"]
    assert len(rows) == 2
    assert all(
        not ({"external_account", "external_list_id", "external_id"} & row.keys()) for row in rows
    )
    assert all(
        row["source"] == "google_tasks"
        and row["planned_on"] == "2026-10-30"
        and row["due_on"] == "2026-10-30"
        for row in rows
    )
    first = rows[0]
    edited = client.patch(
        f"/api/time/tasks/{first['id']}",
        headers=HEADERS,
        json={"expected_revision": 1, "title": "Edição local", "state": "feita"},
    ).json()
    replay = client.post(BASE + "/import", headers=HEADERS).json()
    assert (replay["new_count"], replay["existing_count"]) == (0, 4)
    assert edited in client.get("/api/time/tasks").json()["items"]
    # Desligar e reconectar a mesma conta não perde a proveniência.
    assert client.delete(BASE + "/connection", headers=HEADERS).status_code == 200
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 409
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 0
    tasks_google["account"] = "synthetic-b"
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 2
    with closing(get_conn(db_path)) as conn:
        assert (
            conn.execute(
                "SELECT COUNT(DISTINCT external_account) FROM task WHERE source='google_tasks'"
            ).fetchone()[0]
            == 2
        )
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    assert all(
        r.method == "GET" or r.url.path in ("/token", "/revoke") for r in tasks_google["calls"]
    )


@pytest.mark.parametrize("failure", ["network", "page"], ids=["network", "page"])
def test_import_atomic_failure_preserves_tasks_and_last_success(
    client, db_path, tasks_google, caplog, failure
):
    connect(client)
    assert enable(client)[1]
    good = client.post(BASE + "/import", headers=HEADERS).json()
    tasks_google["failure"] = failure
    failed = client.post(BASE + "/import", headers=HEADERS)
    assert failed.status_code == 503
    state = client.get(BASE + "/status").json()
    assert state["last_success_at"] == good["last_success_at"]
    assert state["last_error_code"]
    assert client.get("/api/time/tasks").json()["total"] == 2
    for private in ("private-network-detail", "fake-access", "fake-refresh", "Tarefa sintética"):
        assert private not in failed.text + caplog.text


def test_no_identity_refuses_candidate_and_keeps_previous_connection(client, db_path, tasks_google):
    connect(client)
    tasks_google["primary"] = False
    assert not enable(client)[1]
    assert not client.get(BASE + "/status").json()["enabled"]
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200


@pytest.mark.parametrize(
    ("operation", "imported"),
    [("consent", True), ("consent", False), ("import", True)],
    ids=["consent", "first-consent", "import"],
)
def test_calendar_list_forbidden_requests_identity_permission_and_preserves_connection(
    client, db_path, tasks_google, operation, imported
):
    connect(client)
    if imported:
        assert enable(client)[1]
        client.post(BASE + "/import", headers=HEADERS)
    good = client.get(BASE + "/status").json()
    runtime = client.app.state.google
    credentials = (runtime.access_token, runtime.vault.get("google.refresh_token"))
    with closing(get_conn(db_path)) as conn:
        connection = tuple(conn.execute("SELECT * FROM calendar_connection").fetchone())
        binding = conn.execute("SELECT * FROM google_tasks_config").fetchone()
        binding = dict(binding) if binding else None
    tasks_google["failure"] = "identity_forbidden"
    tasks_google["calls"].clear()
    if operation == "consent":
        from app.routers.time_google_tasks import unavailable

        tasks_google["account"] = "synthetic-b"
        started = client.post(BASE + "/connect", headers=HEADERS).json()
        query = parse_qs(urlsplit(started["authorization_url"]).query)
        flow = client.app.state.google_oauth
        with pytest.raises(GoogleError) as caught:
            flow.exchange("fake-code", "fake-verifier", query["redirect_uri"][0])
        assert caught.value.code == "tasks_identity"
        error = unavailable(caught.value)
        assert not flow.complete(query["state"][0], "fake-code")
    else:
        failed = client.post(BASE + "/import", headers=HEADERS)
        assert failed.status_code == 503
        error = failed.json()
        assert error["code"] == "google_tasks_identity"
    state = client.get(BASE + "/status").json()
    assert state == {**good, "last_error_code": "tasks_identity"}
    message = error.detail["message"] if operation == "consent" else error["message"]
    assert "Reconecte" in message and "lista de agendas" in message
    assert (runtime.access_token, runtime.vault.get("google.refresh_token")) == credentials
    with closing(get_conn(db_path)) as conn:
        saved = conn.execute("SELECT * FROM calendar_connection").fetchone()
        assert all(
            saved[key] == connection[index]
            for index, key in enumerate(saved.keys())
            if key != "last_error_code"
        )
        current = conn.execute("SELECT * FROM google_tasks_config").fetchone()
        assert (dict(current) if current else None) == (
            {**binding, "last_error_code": "tasks_identity"} if binding else None
        )
    assert client.get("/api/time/tasks").json()["total"] == (2 if imported else 0)
    assert not any(r.url.host == "tasks.googleapis.com" for r in tasks_google["calls"])


@pytest.mark.parametrize("disabled", [False, True], ids=["enabled", "disabled"])
def test_import_reconnect_and_reenable_preserve_same_account_summary(
    client, tasks_google, disabled
):
    connect(client)
    assert enable(client)[1]
    tasks_google["duplicate"] = True
    imported = client.post(BASE + "/import", headers=HEADERS).json()
    assert imported["last_success_at"] is not None
    assert (imported["new_count"], imported["existing_count"]) == (2, 2)
    if disabled:
        client.delete(BASE + "/connection", headers=HEADERS)
    started = client.post("/api/time/calendar/connect", headers=HEADERS).json()
    query = parse_qs(urlsplit(started["authorization_url"]).query)
    assert client.app.state.google_oauth.complete(query["state"][0], "fake-code")
    assert client.get(BASE + "/status").json() == {**imported, "enabled": not disabled}
    disabled = client.delete(BASE + "/connection", headers=HEADERS).json()
    assert disabled == {**imported, "enabled": False}
    assert enable(client)[1]
    assert client.get(BASE + "/status").json() == imported


@pytest.mark.parametrize("disabled", [False, True], ids=["enabled", "disabled"])
def test_other_account_never_inherits_last_import_summary(client, tasks_google, disabled):
    connect(client)
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 2
    if disabled:
        client.delete(BASE + "/connection", headers=HEADERS)
    tasks_google["account"] = "synthetic-b"
    assert enable(client)[1]
    assert client.get(BASE + "/status").json() == {
        "connected": True,
        "enabled": True,
        "last_success_at": None,
        "last_error_code": None,
        "new_count": 0,
        "existing_count": 0,
    }


@pytest.mark.parametrize("reconnect", [True, False], ids=["reconnect", "reenable"])
@pytest.mark.parametrize("account", ["synthetic-a", "synthetic-b"], ids=["same", "other"])
def test_partial_denial_and_later_grant_keep_summary_only_for_same_account(
    client, tasks_google, account, reconnect
):
    connect(client)
    assert enable(client)[1]
    tasks_google["duplicate"] = True
    imported = client.post(BASE + "/import", headers=HEADERS).json()
    assert imported["last_success_at"] is not None
    assert (imported["new_count"], imported["existing_count"]) == (2, 2)
    if not reconnect:
        client.delete(BASE + "/connection", headers=HEADERS)
    tasks_google["account"] = account
    tasks_google["grant"] = False
    tasks_google["calls"].clear()
    endpoint = "/api/time/calendar/connect" if reconnect else BASE + "/connect"
    started = client.post(endpoint, headers=HEADERS).json()
    query = parse_qs(urlsplit(started["authorization_url"]).query)
    assert client.app.state.google_oauth.complete(query["state"][0], "fake-code")
    expected = {
        **imported,
        "enabled": False,
        **(
            {}
            if account == "synthetic-a"
            else {"last_success_at": None, "new_count": 0, "existing_count": 0}
        ),
    }
    assert client.get(BASE + "/status").json() == expected
    assert client.get("/api/time/calendar/status").json()["connected"]
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 409
    assert not any(r.url.host == "tasks.googleapis.com" for r in tasks_google["calls"])
    tasks_google["grant"] = True
    assert enable(client)[1]
    assert client.get(BASE + "/status").json() == {**expected, "enabled": True}
    assert client.get("/api/time/tasks").json()["total"] == 2


@pytest.mark.parametrize("failure", ["identity_forbidden", "no_primary"], ids=["403", "primary"])
def test_partial_denial_without_confirmed_identity_accepts_calendar_without_summary(
    client, tasks_google, failure
):
    connect(client)
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 2
    tasks_google["grant"] = False
    if failure == "no_primary":
        tasks_google["primary"] = False
    else:
        tasks_google["failure"] = failure
    assert enable(client)[1]
    assert client.get(BASE + "/status").json() == {
        "connected": True,
        "enabled": False,
        "last_success_at": None,
        "last_error_code": None,
        "new_count": 0,
        "existing_count": 0,
    }
    assert client.get("/api/time/calendar/status").json()["connected"]
    assert client.get("/api/time/tasks").json()["total"] == 2


def test_identity_change_without_consent_refuses_import(client, tasks_google):
    connect(client)
    assert enable(client)[1]
    tasks_google["account"] = "synthetic-b"
    failed = client.post(BASE + "/import", headers=HEADERS)
    assert failed.status_code == 503
    assert failed.json()["code"] == "google_tasks_identity"
    assert client.get("/api/time/tasks").json()["total"] == 0


def test_first_failed_import_does_not_publish_partial_page(client, tasks_google):
    connect(client)
    assert enable(client)[1]
    tasks_google["failure"] = "page"
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 503
    assert client.get("/api/time/tasks").json()["total"] == 0
    assert client.get(BASE + "/status").json()["last_success_at"] is None


def test_import_rollback_and_retry(client, db_path, tasks_google):
    connect(client)
    assert enable(client)[1]
    with closing(get_conn(db_path)) as conn:
        conn.execute(
            "CREATE TRIGGER fail_tasks BEFORE INSERT ON task "
            "WHEN NEW.external_list_id='list-b' BEGIN "
            "SELECT RAISE(ABORT,'synthetic failure'); END"
        )
        conn.commit()
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 500
    assert client.get("/api/time/tasks").json()["total"] == 0
    assert client.get(BASE + "/status").json()["last_success_at"] is None
    with closing(get_conn(db_path)) as conn:
        conn.execute("DROP TRIGGER fail_tasks")
        conn.commit()
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 2


@pytest.mark.parametrize("mode", ["vault", "db", "scope"], ids=["vault", "db", "scope"])
def test_failed_incremental_consent_preserves_previous_tasks_binding(
    client, db_path, tasks_google, monkeypatch, mode
):
    connect(client)
    assert enable(client)[1]
    client.post(BASE + "/import", headers=HEADERS)
    before = client.get(BASE + "/status").json()
    runtime = client.app.state.google
    original = runtime.vault.set
    old_refresh = runtime.vault.get("google.refresh_token")
    tasks_google["account"] = "synthetic-b"
    if mode == "scope":
        tasks_google["primary"] = False
    elif mode == "vault":

        def fail_new(name, value):
            if value == "fake-refresh-synthetic-b":
                raise RuntimeError("synthetic vault failure")
            original(name, value)

        monkeypatch.setattr(runtime.vault, "set", fail_new)
    else:
        with closing(get_conn(db_path)) as conn:
            conn.execute(
                "CREATE TRIGGER fail_binding BEFORE INSERT ON calendar_connection "
                "BEGIN SELECT RAISE(ABORT,'synthetic failure'); END"
            )
            conn.commit()
    assert not enable(client)[1]
    assert runtime.vault.get("google.refresh_token") == old_refresh
    assert client.get(BASE + "/status").json() == {
        **before,
        "last_error_code": "tasks_identity" if mode == "scope" else before["last_error_code"],
    }
    assert client.get("/api/time/tasks").json()["total"] == 2


def test_tasks_status_is_readonly_and_mutations_protected(client, tasks_google):
    before = len(tasks_google["calls"])
    result = client.get(BASE + "/status")
    assert result.status_code == 200
    assert result.headers["Cache-Control"] == "no-store"
    assert len(tasks_google["calls"]) == before
    for method, suffix in (("POST", "/connect"), ("POST", "/import"), ("DELETE", "/connection")):
        assert client.request(method, BASE + suffix).status_code == 403


def test_tasks_complete_export_has_provenance_without_credentials(client, db_path, tasks_google):
    from app.services.money.exports import export_data

    connect(client)
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 200
    with closing(get_conn(db_path)) as conn:
        archive = export_data(conn, "csv")
    with ZipFile(io.BytesIO(archive)) as z:
        manifest = json.loads(z.read("manifest.json"))
        assert "google_tasks_config" in manifest["tables"]
        tasks = z.read("task.csv").decode("utf-8-sig")
        assert "google_tasks" in tasks
        assert hashlib.sha256(b"synthetic-a").hexdigest() in tasks
        assert b"fake-access" not in b"".join(z.read(name) for name in z.namelist())


def test_tasks_upgrade_preserves_existing_task(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "google_tasks.sql")
    path = tmp_path / "upgrade.db"
    init_db(
        path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    )
    with closing(get_conn(path)) as conn:
        conn.execute(
            "INSERT INTO task(client_id,title,created_at,updated_at) "
            "VALUES('fake-local','Local','2026-10-29','2026-10-29')"
        )
        conn.commit()
    init_db(path)
    with closing(get_conn(path)) as conn:
        row = conn.execute("SELECT * FROM task").fetchone()
        assert row["source"] == "local" and row["external_account"] is None
        assert row["title"] == "Local"
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
