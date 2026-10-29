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


@pytest.mark.parametrize(
    "mode",
    [
        "vault",
        "vault_after",
        "missing",
        "scope",
        "mark",
        "db",
        "db_restore",
        "db_chain",
        "commit",
        "success",
    ],
)
def test_reconnect_keeps_one_consistent_account(client, db_path, google, monkeypatch, mode):
    from core.integrations.google_calendar import EVENTS_SCOPE, LIST_SCOPE

    replacement = False
    requests = []

    def handler(request):
        requests.append(request)
        if request.url.path == "/token":
            account = "b" if replacement else "a"
            payload = {
                "access_token": "fake-access-" + account,
                "expires_in": 3600,
                "scope": LIST_SCOPE
                if replacement and mode == "scope"
                else EVENTS_SCOPE + " " + LIST_SCOPE,
            }
            if not replacement or mode != "missing":
                payload["refresh_token"] = "fake-refresh-" + account
            return httpx.Response(200, json=payload)
        account = "b" if request.headers["Authorization"] == "Bearer fake-access-b" else "a"
        if request.url.path.endswith("calendarList"):
            return httpx.Response(
                200,
                json={
                    "items": [{"id": account, "summary": "Sintética " + account, "primary": True}],
                    "nextSyncToken": "list-" + account,
                },
            )
        return httpx.Response(
            200,
            json={"items": [event(id="account-" + account)], "nextSyncToken": "events-" + account},
        )

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler)
    )
    connect(client)
    runtime = client.app.state.google
    original_set = runtime.vault.set
    writes = []

    def save(name, value):
        writes.append(value)
        if mode in ("db_restore", "db_chain") and value == "fake-refresh-a":
            if mode == "db_chain":
                with closing(get_conn(db_path)) as conn:
                    conn.execute(
                        "CREATE TRIGGER fail_mark BEFORE UPDATE ON calendar_connection"
                        " BEGIN SELECT RAISE(ABORT, 'synthetic invalidation failure'); END"
                    )
                    conn.commit()
            raise RuntimeError("synthetic vault recovery failure")
        if mode == "vault" and value == "fake-refresh-b":
            raise RuntimeError("synthetic vault failure")
        original_set(name, value)
        if mode == "vault_after" and value == "fake-refresh-b":
            raise RuntimeError("synthetic vault failure after write")

    monkeypatch.setattr(runtime.vault, "set", save)
    if mode == "commit":
        from contextlib import contextmanager
        from sqlite3 import OperationalError

        from app.jobs import google_calendar

        transaction = google_calendar.write_tx
        attempts = 0

        @contextmanager
        def failed_commit(conn):
            nonlocal attempts
            attempts += 1
            with transaction(conn):
                yield
                if attempts == 2:
                    raise OperationalError("synthetic commit failure")

        monkeypatch.setattr(google_calendar, "write_tx", failed_commit)
    with closing(get_conn(db_path)) as conn:
        before = "\n".join(conn.iterdump())
        if mode in ("db", "db_restore", "db_chain"):
            conn.execute(
                "CREATE TRIGGER fail_connection BEFORE INSERT ON calendar_connection"
                " BEGIN SELECT RAISE(ABORT, 'synthetic database failure'); END"
            )
            conn.commit()
        if mode == "mark":
            conn.execute(
                "CREATE TRIGGER fail_connection BEFORE UPDATE ON calendar_connection"
                " BEGIN SELECT RAISE(ABORT, 'synthetic invalidation failure'); END"
            )
            conn.commit()
    replacement = True
    requests.clear()
    started = client.post("/api/time/calendar/connect", headers=HEADERS)
    state = parse_qs(urlsplit(started.json()["authorization_url"]).query)["state"][0]
    assert runtime.app.state.google_oauth.complete(state, "synthetic-code") is (mode == "success")
    if mode in ("db_restore", "db_chain"):
        from app.jobs.google_calendar import GoogleRuntime

        assert runtime.access_token is None
        assert not runtime.app.state.google_oauth.complete(state, "synthetic-code")
        assert client.get("/api/time/calendar/status").json()["status"] == "precisa_entrar"
        # O banco volta a aceitar escritas antes do reinício, sem reparar o vínculo salvo.
        with closing(get_conn(db_path)) as conn:
            conn.execute("DROP TRIGGER fail_connection")
            if mode == "db_chain":
                conn.execute("DROP TRIGGER fail_mark")
            conn.commit()
        requests.clear()
        for active in (GoogleRuntime(client.app), runtime):
            with monkeypatch.context() as replacement:
                replacement.setattr(client.app.state, "google", active)
                assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 503
        assert requests == []
        assert client.get("/api/time/calendar/status").json()["status"] == "precisa_entrar"
        found = client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").json()
        assert {e["calendar_id"] for e in found["events"]} == {"a"}
        return
    account = "b" if mode == "success" else "a"
    assert runtime.access_token == "fake-access-" + account
    assert runtime.vault.get("google.refresh_token") == "fake-refresh-" + account
    with closing(get_conn(db_path)) as conn:
        if mode in ("db", "mark"):
            assert ("fake-refresh-b" in writes) is (mode == "db")
            conn.execute("DROP TRIGGER fail_connection")
            conn.commit()
        if mode != "success":
            assert "\n".join(conn.iterdump()) == before
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200
    found = client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").json()
    assert {e["calendar_id"] for e in found["events"]} == {account}
    assert all(
        r.headers["Authorization"] == "Bearer fake-access-" + account
        for r in requests
        if r.method == "GET"
    )


def test_failed_client_context_never_publishes_token(client, google):
    from core.integrations.google_calendar import GoogleError

    connect(client)
    runtime = client.app.state.google
    before = runtime.access_token, runtime.expires_at
    with pytest.raises(GoogleError):
        with runtime.client() as candidate:
            candidate.access_token = "fake-rejected-token"
            raise GoogleError("unavailable")
    assert (runtime.access_token, runtime.expires_at) == before


@pytest.mark.parametrize("zone", ["America/Los_Angeles", "Asia/Tokyo"], ids=["la", "tokyo"])
@pytest.mark.parametrize(
    "recurrence,days",
    [
        (["RRULE:FREQ=DAILY;UNTIL=20261031"], [29, 30, 31]),
        (["RRULE:FREQ=DAILY;COUNT=3", "EXDATE;VALUE=DATE:20261030"], [29, 31]),
        (["RRULE:FREQ=DAILY;COUNT=1", "RDATE;VALUE=DATE:20261030,20261031"], [29, 30, 31]),
    ],
    ids=["until", "exdate", "rdate"],
)
def test_civil_recurrence_does_not_hide_other_events(client, db_path, zone, recurrence, days):
    from app.services.time.calendar import sync_calendar
    from tests.test_google_calendar import seed, source

    with closing(get_conn(db_path)) as conn:
        seed(conn)
        conn.execute("UPDATE calendar_sync SET timezone=?", (zone,))
        conn.commit()
        rows = [
            event(),
            event(
                "civil",
                start={"date": "2026-10-29"},
                end={"date": "2026-10-30"},
                recurrence=recurrence,
            ),
        ]
        sync_calendar(
            conn,
            source(lambda _: httpx.Response(200, json={"items": rows, "nextSyncToken": "civil"})),
            "first",
            now=NOW,
        )
    response = client.get("/api/time/calendar?from=2026-10-29&to=2026-11-01")
    assert response.status_code == 200
    found = response.json()["events"]
    assert {e["external_id"] for e in found} == {"one", "civil"}
    assert [e["start_date"] for e in found if e["external_id"] == "civil"] == [
        f"2026-10-{day}" for day in days
    ]
    assert client.get("/api/time/calendar?from=2026-11-02&to=2026-11-03").status_code == 200


def test_week_retains_cached_minutes_after_sync_failure(client, db_path, google):
    connect(client)
    url = "/api/rituals/weeks/2026-10-26"
    before = client.get(url).json()
    assert before["sheet"]["days"][3]["agenda_min"] == 60

    def offline(request):
        raise httpx.ConnectError("synthetic offline", request=request)

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(offline)
    )
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 503
    after = client.get(url).json()
    assert after["sheet"]["days"] == before["sheet"]["days"]
    assert after["sheet"]["planned_min"] == before["sheet"]["planned_min"]
    assert after["calendar_status"] == "atrasada"
    assert after["calendar_last_success_at"] == before["calendar_last_success_at"]
    assert after["sheet"]["sunday_without_agenda"] is False
    from app.routers.rituals_week import _agenda, get_week_agenda
    from app.services.rituals.week import build_sheet

    with closing(get_conn(db_path)) as conn:
        minutes = _agenda(get_week_agenda(), conn, date(2026, 10, 26))
        # A revisão salva a mesma ficha que a leitura usa.
        sheet = build_sheet(conn, date(2026, 10, 26), date(2026, 10, 29), minutes)
        assert sheet.days[3].agenda_min == 60
        assert sheet.sunday_without_agenda is False


def test_week_without_selected_calendars_does_not_claim_sunday_is_free(client, db_path, google):
    import json

    from app.routers.time_habits import get_today

    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 29)
    connect(client)
    assert (
        client.put(
            "/api/time/calendar/calendars", headers=HEADERS, json={"calendar_ids": []}
        ).status_code
        == 200
    )
    week_url = "/api/rituals/weeks/2026-10-26"
    found = client.get(week_url).json()
    assert found["calendar_status"] == "atrasada"
    assert found["sheet"]["calendar_connected"] is True
    assert found["sheet"]["sunday_without_agenda"] is False
    saved = client.put(
        week_url,
        headers=HEADERS,
        json={
            "mode": "curta",
            "step": "planejar",
            "answers": {},
            "finish": True,
            "expected_revision": 0,
        },
    )
    assert saved.status_code == 200, saved.text
    with closing(get_conn(db_path)) as conn:
        snapshot = json.loads(conn.execute("SELECT snapshot_json FROM weekly_review").fetchone()[0])
    assert snapshot["sunday_without_agenda"] is False


def test_today_includes_next_midnight_but_not_tomorrows_day_events(client, db_path):
    import json

    from app.routers.time_habits import get_today
    from app.services.time.calendar import sync_calendar
    from tests.test_google_calendar import seed, source

    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 29)
    rows = [
        event(),
        event(
            "midnight",
            start={"dateTime": "2026-10-30T00:15:00-03:00"},
            end={"dateTime": "2026-10-30T00:45:00-03:00"},
        ),
        event(
            "later",
            start={"dateTime": "2026-10-30T09:00:00-03:00"},
            end={"dateTime": "2026-10-30T10:00:00-03:00"},
        ),
        event("all-day-today", start={"date": "2026-10-29"}, end={"date": "2026-10-30"}),
        event("all-day-tomorrow", start={"date": "2026-10-30"}, end={"date": "2026-10-31"}),
    ]
    with closing(get_conn(db_path)) as conn:
        seed(conn)
        conn.execute(
            "UPDATE settings SET margin_pct=20,day_window=?",
            (json.dumps({"3": {"wake": "07:30", "bed": "01:00"}}),),
        )
        conn.commit()
        sync_calendar(
            conn,
            source(
                lambda _: httpx.Response(200, json={"items": rows, "nextSyncToken": "midnight"})
            ),
            "first",
            now=NOW,
        )
    today = client.get("/api/rituals/today").json()
    assert len(today["events"]) == 3
    assert today["capacity"]["livre_min"] == 960
    assert today["capacity"]["capacidade_min"] == 768
    assert [e["start"] for e in today["events"] if e["all_day"]] == ["2026-10-29T00:00:00-03:00"]


def test_today_preserves_invitation_response(client, db_path):
    from app.routers.time_habits import get_today
    from app.services.time.calendar import sync_calendar
    from tests.test_google_calendar import seed, source

    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 29)
    rows = [
        event(response, attendees=[{"self": True, "responseStatus": response}])
        for response in ("tentative", "needsAction", "declined")
    ]
    with closing(get_conn(db_path)) as conn:
        seed(conn)
        sync_calendar(
            conn,
            source(
                lambda _: httpx.Response(200, json={"items": rows, "nextSyncToken": "responses"})
            ),
            "first",
            now=NOW,
        )
    found = client.get("/api/rituals/today").json()["events"]
    assert {e["response"] for e in found} == {"tentative", "needsAction"}


def test_agenda_orders_events_from_all_calendars(client, db_path):
    from app.services.time.calendar import sync_calendar
    from tests.test_google_calendar import seed, source

    with closing(get_conn(db_path)) as conn:
        seed(conn)
        for cid, rows in [
            (
                "first",
                [
                    event(
                        "late",
                        start={"dateTime": "2026-10-29T17:00:00-03:00"},
                        end={"dateTime": "2026-10-29T18:00:00-03:00"},
                    )
                ],
            ),
            (
                "second",
                [
                    event("early"),
                    event("civil", start={"date": "2026-10-29"}, end={"date": "2026-10-30"}),
                ],
            ),
        ]:
            sync_calendar(
                conn,
                source(
                    lambda _, rows=rows, cid=cid: httpx.Response(
                        200, json={"items": rows, "nextSyncToken": cid}
                    )
                ),
                cid,
                now=NOW,
            )
    found = client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").json()["events"]
    assert [e["external_id"] for e in found] == ["civil", "early", "late"]


@pytest.mark.parametrize(
    "failure,code",
    [
        ("offline", "unavailable"),
        (429, "quota"),
        (403, "quota"),
        (404, "not_found"),
        (400, "invalid_request"),
    ],
    ids=["offline", "429", "403quota", "removed", "bad"],
)
def test_sync_failure_cause_reaches_all_calendar_consumers(client, google, failure, code):
    from app.routers.time_habits import get_today

    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 29)
    connect(client)
    calls = []

    def handler(request):
        if request.url.path.endswith("calendarList"):
            return httpx.Response(200, json={"items": [], "nextSyncToken": "list"})
        calls.append(request)
        if failure == "offline":
            raise httpx.ConnectError("synthetic private network detail", request=request)
        return httpx.Response(
            failure, json={"error": {"errors": [{"reason": "rateLimitExceeded"}]}}
        )

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler)
    )
    failed = client.post("/api/time/calendar/sync", headers=HEADERS)
    assert failed.status_code == 503
    assert failed.json()["code"] == "google_" + code
    for path, prefix in [
        ("/api/time/calendar/status", ""),
        ("/api/time/calendar?from=2026-10-29&to=2026-10-30", ""),
        ("/api/rituals/today", "calendar_"),
        ("/api/rituals/weeks/2026-10-26", "calendar_"),
    ]:
        response = client.get(path)
        assert response.status_code == 200
        data = response.json()
        assert data[prefix + "last_error_code"] == code
        assert data["calendar_errors"] == [
            {
                "calendar_id": "primary",
                "name": "Principal",
                "code": code,
                "last_success_at": NOW.isoformat(),
            }
        ]
        assert "synthetic private" not in response.text
    assert len(calls) == (1 if failure in (400, 404) else 5)
