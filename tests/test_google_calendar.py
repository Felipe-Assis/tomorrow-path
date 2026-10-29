import json
from contextlib import closing
from datetime import UTC, date, datetime

import httpx
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from tests.test_money_api import db_path as money_db_path

db_path = money_db_path

NOW = datetime(2026, 10, 29, 12, tzinfo=UTC)


def event(id="one", title="Reunião sintética", **extra):
    return {
        "id": id,
        "summary": title,
        "start": {"dateTime": "2026-10-29T09:00:00-03:00"},
        "end": {"dateTime": "2026-10-29T10:00:00-03:00"},
        **extra,
    }


def source(handler):
    from core.integrations.google_calendar import GoogleCalendar

    def handle(request):
        if request.url.path == "/token":
            return httpx.Response(200, json={"access_token": "fake-access", "expires_in": 3600})
        return handler(request)

    return GoogleCalendar(
        httpx.Client(transport=httpx.MockTransport(handle)),
        client_id="fake-client",
        client_secret="fake-secret",
        refresh_token="fake-refresh",
        clock=lambda: NOW,
        sleep=lambda _: None,
    )


def seed(conn):
    conn.execute("INSERT INTO calendar_connection(id,scopes) VALUES(1,'[]')")
    for cid in ("first", "second"):
        conn.execute(
            "INSERT INTO calendar_sync(connection_id,calendar_id,name,timezone,selected)"
            " VALUES(1,?,?,'America/Sao_Paulo',1)",
            (cid, cid),
        )
    conn.commit()


def test_upgrade_preserves_existing_data(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "calendar.sql")
    path = tmp_path / "up.db"
    init_db(
        path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    )
    with closing(get_conn(path)) as conn:
        before = conn.execute("SELECT count(*) FROM settings").fetchone()[0]
    init_db(path)
    with closing(get_conn(path)) as conn:
        assert conn.execute("SELECT count(*) FROM settings").fetchone()[0] == before
        assert conn.execute("SELECT count(*) FROM external_event").fetchone()[0] == 0
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []


def test_last_page_failure_keeps_cursor_and_events(db_path):
    from app.services.time.calendar import sync_calendar, view
    from core.integrations.google_calendar import GoogleError

    with closing(get_conn(db_path)) as conn:
        seed(conn)
        initial = source(
            lambda _: httpx.Response(200, json={"items": [event()], "nextSyncToken": "cursor-one"})
        )
        sync_calendar(conn, initial, "first", now=NOW)

        def fail(request):
            if request.url.params.get("pageToken"):
                raise httpx.ConnectError("fake-private", request=request)
            return httpx.Response(
                200, json={"items": [event(title="Título novo")], "nextPageToken": "last"}
            )

        with pytest.raises(GoogleError):
            sync_calendar(conn, source(fail), "first", now=NOW)
        row = conn.execute("SELECT * FROM calendar_sync WHERE calendar_id='first'").fetchone()
        assert row["sync_token"] == "cursor-one"
        assert row["last_success_at"] == NOW.isoformat()
        assert row["status"] == "atrasada"
        assert (
            view(conn, date(2026, 10, 29), date(2026, 10, 30)).events[0].title
            == "Reunião sintética"
        )


def test_410_failed_rebuild_then_atomic_publish(db_path):
    from app.services.time.calendar import sync_calendar, view
    from core.integrations.google_calendar import GoogleError

    with closing(get_conn(db_path)) as conn:
        seed(conn)
        initial = source(
            lambda _: httpx.Response(200, json={"items": [event()], "nextSyncToken": "old"})
        )
        for cid in ("first", "second"):
            sync_calendar(conn, initial, cid, now=NOW)

        def fail(request):
            if request.url.params.get("syncToken"):
                return httpx.Response(410)
            return httpx.Response(500)

        with pytest.raises(GoogleError):
            sync_calendar(conn, source(fail), "first", now=NOW)
        first = dict(
            conn.execute("SELECT * FROM calendar_sync WHERE calendar_id='first'").fetchone()
        )
        second = dict(
            conn.execute("SELECT * FROM calendar_sync WHERE calendar_id='second'").fetchone()
        )
        assert first["sync_token"] is None and first["status"] == "atrasada"
        assert second["sync_token"] == "old" and second["status"] == "ok"
        assert len(view(conn, date(2026, 10, 29), date(2026, 10, 30)).events) == 2
        rebuilt = source(
            lambda _: httpx.Response(200, json={"items": [event("new")], "nextSyncToken": "new"})
        )
        sync_calendar(conn, rebuilt, "first", now=NOW)
        final = conn.execute("SELECT * FROM calendar_sync WHERE calendar_id='first'").fetchone()
        assert final["generation"] > first["generation"]
        assert final["status"] == "ok" and final["sync_token"] == "new"
        ids = [e.external_id for e in view(conn, date(2026, 10, 29), date(2026, 10, 30)).events]
        assert sorted(ids) == ["new", "one"]


def test_recurrence_dst_moved_and_cancelled():
    from core.integrations.google_calendar import expand_events, normalize_event

    raw = event(
        "series",
        start={"dateTime": "2026-10-30T09:00:00-04:00", "timeZone": "America/New_York"},
        end={"dateTime": "2026-10-30T10:00:00-04:00", "timeZone": "America/New_York"},
        recurrence=["RRULE:FREQ=DAILY;COUNT=5"],
    )
    moved = event(
        "moved",
        recurringEventId="series",
        originalStartTime={"dateTime": "2026-10-31T09:00:00-04:00"},
        start={"dateTime": "2026-10-31T15:00:00-04:00"},
        end={"dateTime": "2026-10-31T16:00:00-04:00"},
    )
    cancelled = {
        "id": "cancelled",
        "status": "cancelled",
        "recurringEventId": "series",
        "originalStartTime": {"dateTime": "2026-11-01T09:00:00-05:00"},
    }
    items = [normalize_event(e, "America/New_York") for e in (raw, moved, cancelled)]
    found = expand_events(items, date(2026, 10, 30), date(2026, 11, 4))
    assert [e.start.isoformat() for e in found] == [
        "2026-10-30T10:00:00-03:00",
        "2026-10-31T16:00:00-03:00",
        "2026-11-02T11:00:00-03:00",
        "2026-11-03T11:00:00-03:00",
    ]


def test_cancelled_series_removes_its_moved_exceptions(db_path):
    from app.services.time.calendar import sync_calendar, view

    with closing(get_conn(db_path)) as conn:
        seed(conn)
        rows = [
            event("series", recurrence=["RRULE:FREQ=DAILY;COUNT=2"]),
            event(
                "moved",
                recurringEventId="series",
                originalStartTime={"dateTime": "2026-10-29T09:00:00-03:00"},
            ),
        ]
        sync_calendar(
            conn,
            source(lambda _: httpx.Response(200, json={"items": rows, "nextSyncToken": "old"})),
            "first",
            now=NOW,
        )
        sync_calendar(
            conn,
            source(
                lambda _: httpx.Response(
                    200,
                    json={
                        "items": [{"id": "series", "status": "cancelled"}],
                        "nextSyncToken": "new",
                    },
                )
            ),
            "first",
            now=NOW,
        )
        assert view(conn, date(2026, 10, 29), date(2026, 10, 31)).events == []


@pytest.mark.parametrize("zone", ["America/Los_Angeles", "Asia/Tokyo"])
@pytest.mark.parametrize("recurrence", [[], ["RRULE:FREQ=DAILY;COUNT=2"]])
def test_all_day_uses_civil_dates_in_any_calendar_zone(zone, recurrence):
    from core.integrations.google_calendar import expand_events, normalize_event

    raw = event(
        start={"date": "2026-10-29"},
        end={"date": "2026-10-30"},
        recurrence=recurrence,
    )
    normalized = normalize_event(raw, zone)
    found = expand_events([normalized], date(2026, 10, 30), date(2026, 10, 31))
    assert [item.start_date for item in found] == ([date(2026, 10, 30)] if recurrence else [])


def test_minimal_cache_and_interpretation():
    from core.integrations.google_calendar import expand_events, normalize_event

    raw = event(
        description="fake-private-description",
        attachments=[{"fileUrl": "fake-private-url"}],
        attendees=[{"email": "synthetic@example.com", "self": True, "responseStatus": "declined"}],
    )
    normalized = normalize_event(raw, "America/Sao_Paulo")
    assert "fake-private" not in json.dumps(normalized)
    assert "synthetic@example.com" not in json.dumps(normalized)
    found = expand_events([normalized], date(2026, 10, 29), date(2026, 10, 30))
    assert found[0].response == "declined" and not found[0].busy
    for kind, busy in [("default", False), ("outOfOffice", True)]:
        full = event(kind, start={"date": "2026-10-29"}, end={"date": "2026-10-30"}, eventType=kind)
        found = expand_events(
            [normalize_event(full, "America/Sao_Paulo")], date(2026, 10, 29), date(2026, 10, 30)
        )
        assert found[0].start_date == date(2026, 10, 29) and found[0].busy is busy
        assert (
            expand_events(
                [normalize_event(full, "America/Sao_Paulo")], date(2026, 10, 30), date(2026, 10, 31)
            )
            == []
        )
