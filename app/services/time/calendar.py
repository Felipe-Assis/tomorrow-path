"""Cache de agenda: nenhuma página ou geração parcial fica publicada."""

import json
import sqlite3
from collections.abc import Callable
from datetime import date, datetime, time, timedelta

from pydantic import BaseModel

from app.db import write_tx
from core.integrations.google_calendar import (
    LIST_SCOPE,
    CalendarEvent,
    GoogleCalendar,
    GoogleError,
    RecurrenceCache,
    expand_events,
    normalize_event,
)
from core.time.capacity import FUSO


class CalendarIssue(BaseModel):
    calendar_id: str
    name: str
    code: str
    last_success_at: str | None


class CalendarView(BaseModel):
    connected: bool
    status: str
    last_success_at: str | None
    events: list[CalendarEvent]
    last_error_code: str | None = None
    calendar_errors: list[CalendarIssue] = []


CalendarReader = Callable[[date, date], CalendarView]


class CalendarChoice(BaseModel):
    calendar_id: str
    name: str
    timezone: str
    selected: bool
    status: str
    last_success_at: str | None


class GoogleStatus(BaseModel):
    configured: bool
    connected: bool
    status: str
    last_success_at: str | None
    list_allowed: bool
    calendars: list[CalendarChoice]
    last_error_code: str | None = None
    calendar_errors: list[CalendarIssue] = []


def calendar_errors(conn: sqlite3.Connection) -> list[CalendarIssue]:
    return [
        CalendarIssue.model_validate(dict(row))
        for row in conn.execute(
            "SELECT calendar_id,name,last_error_code AS code,last_success_at FROM calendar_sync"
            " WHERE selected=1 AND last_error_code IS NOT NULL ORDER BY calendar_id"
        )
    ]


def status(conn: sqlite3.Connection, *, configured: bool) -> GoogleStatus:
    connection = conn.execute("SELECT * FROM calendar_connection WHERE id=1").fetchone()
    state = conn.execute("SELECT * FROM integration_state WHERE name='google'").fetchone()
    return GoogleStatus(
        configured=configured,
        connected=connection is not None,
        status="precisa_entrar"
        if connection and connection["status"] == "precisa_entrar"
        else state["status"],
        last_success_at=state["last_success_at"],
        last_error_code=connection["last_error_code"] if connection else None,
        calendar_errors=calendar_errors(conn),
        list_allowed=bool(connection and LIST_SCOPE in json.loads(connection["scopes"])),
        calendars=[
            CalendarChoice.model_validate(dict(row))
            for row in conn.execute("SELECT * FROM calendar_sync ORDER BY rowid")
        ],
    )


def record_failure(conn: sqlite3.Connection, code: str) -> None:
    state = "precisa_entrar" if code == "unauthorized" else "atrasada"
    with write_tx(conn):
        conn.execute("UPDATE calendar_connection SET status=?,last_error_code=?", (state, code))
        conn.execute("UPDATE calendar_sync SET status=? WHERE selected=1", (state,))
        conn.execute(
            "UPDATE integration_state SET status=?,last_error_code=? WHERE name='google'",
            (state, "unauthorized" if code == "unauthorized" else "unavailable"),
        )


def sync(conn: sqlite3.Connection, client: GoogleCalendar, *, now: datetime) -> None:
    connection = conn.execute("SELECT * FROM calendar_connection WHERE id=1").fetchone()
    if connection is None:
        return
    try:
        calendars = (
            client.calendars()
            if LIST_SCOPE in json.loads(connection["scopes"])
            else [{"id": "primary", "summary": "Agenda principal", "primary": True}]
        )
        with write_tx(conn):
            for item in calendars:
                cid = item.get("id")
                if not isinstance(cid, str) or not cid:
                    raise GoogleError("invalid_response")
                if item.get("deleted"):
                    conn.execute("DELETE FROM calendar_sync WHERE calendar_id=?", (cid,))
                    continue
                conn.execute(
                    "INSERT INTO calendar_sync(connection_id,calendar_id,name,timezone,selected)"
                    " VALUES(1,?,?,?,?) ON CONFLICT(connection_id,calendar_id) DO UPDATE SET"
                    " name=excluded.name,timezone=excluded.timezone",
                    (
                        cid,
                        item.get("summaryOverride") or item.get("summary") or "Agenda",
                        item.get("timeZone", "America/Sao_Paulo"),
                        bool(item.get("primary") or item.get("selected")),
                    ),
                )
        error_code = None
        for row in conn.execute(
            "SELECT calendar_id FROM calendar_sync WHERE selected=1"
        ).fetchall():
            try:
                sync_calendar(conn, client, row[0], now=now)
            except GoogleError as error:
                error_code = error.code
        if error_code:
            raise GoogleError(error_code)
        with write_tx(conn):
            conn.execute("UPDATE calendar_connection SET status='ok',last_error_code=NULL")
            conn.execute(
                "UPDATE integration_state SET status='ok',last_success_at=?,"
                "last_error_code=NULL,detail=NULL WHERE name='google'",
                (now.isoformat(),),
            )
    except GoogleError as error:
        record_failure(conn, error.code)
        raise


def sync_calendar(
    conn: sqlite3.Connection,
    client: GoogleCalendar,
    calendar_id: str,
    *,
    now: datetime,
) -> None:
    row = conn.execute(
        "SELECT * FROM calendar_sync WHERE calendar_id=? AND selected=1", (calendar_id,)
    ).fetchone()
    if row is None:
        return
    cursor = row["sync_token"]
    try:
        try:
            items, next_cursor = client.events(calendar_id, cursor)
        except GoogleError as error:
            if error.code != "expired_cursor":
                raise
            # A geração antiga ainda pode ser lida, mas nunca anunciada como atual.
            with write_tx(conn):
                conn.execute(
                    "UPDATE calendar_sync SET sync_token=NULL,status='atrasada'"
                    " WHERE calendar_id=?",
                    (calendar_id,),
                )
            cursor = None
            items, next_cursor = client.events(calendar_id, None)
        normalized = [normalize_event(item, row["timezone"]) for item in items]
        generation = row["generation"] + (1 if cursor is None else 0)
        with write_tx(conn):
            for item in normalized:
                if item["status"] == "cancelled" and not item.get("series"):
                    conn.execute(
                        "DELETE FROM external_event WHERE calendar_id=?"
                        " AND (external_id=? OR json_extract(event_json,'$.series')=?)"
                        " AND generation=?",
                        (calendar_id, item["id"], item["id"], generation),
                    )
                    continue
                conn.execute(
                    "INSERT OR REPLACE INTO external_event VALUES(1,?,?,?,?,?)",
                    (calendar_id, item["id"], generation, json.dumps(item), now.isoformat()),
                )
            conn.execute(
                "UPDATE calendar_sync SET sync_token=?,generation=?,last_success_at=?,"
                "status='ok',last_error_code=NULL WHERE calendar_id=?",
                (next_cursor, generation, now.isoformat(), calendar_id),
            )
            conn.execute(
                "DELETE FROM external_event WHERE calendar_id=? AND generation<>?",
                (calendar_id, generation),
            )
    except GoogleError as error:
        with write_tx(conn):
            conn.execute(
                "UPDATE calendar_sync SET status=?,last_error_code=? WHERE calendar_id=?",
                (
                    "precisa_entrar" if error.code == "unauthorized" else "atrasada",
                    error.code,
                    calendar_id,
                ),
            )
        raise


def view(conn: sqlite3.Connection, begin: date, end: date) -> CalendarView:
    return _reader(conn, reuse=False)(begin, end)


def view_for_days(conn: sqlite3.Connection) -> CalendarReader:
    """Reutiliza os dados da agenda dentro da transação da Semana ou do Encaixe."""
    return _reader(conn, reuse=True)


def _reader(conn: sqlite3.Connection, *, reuse: bool) -> CalendarReader:
    connection = conn.execute("SELECT * FROM calendar_connection WHERE id=1").fetchone()
    calendars = conn.execute("SELECT * FROM calendar_sync WHERE selected=1").fetchall()

    def load(calendar: sqlite3.Row) -> list[dict]:
        rows = conn.execute(
            "SELECT event_json FROM external_event WHERE calendar_id=? AND generation=?",
            (calendar["calendar_id"], calendar["generation"]),
        )
        return [json.loads(row[0]) for row in rows]

    sources = [
        (calendar, load(calendar) if reuse else None, RecurrenceCache() if reuse else None)
        for calendar in calendars
    ]
    dates = [row["last_success_at"] for row in calendars]
    state = (
        "desligada"
        if connection is None
        else ("ok" if calendars and all(row["status"] == "ok" for row in calendars) else "atrasada")
    )
    if connection and connection["status"] == "precisa_entrar":
        state = "precisa_entrar"
    base = CalendarView(
        connected=connection is not None,
        status=state,
        last_success_at=min(dates) if dates and all(dates) else None,
        last_error_code=connection["last_error_code"] if connection else None,
        calendar_errors=calendar_errors(conn),
        events=[],
    )

    def read(begin: date, end: date) -> CalendarView:
        events = []
        for calendar, items, cache in sources:
            expanded = expand_events(
                items if items is not None else load(calendar), begin, end, cache=cache
            )
            for item in expanded:
                events.append(
                    item.model_copy(
                        update={
                            "calendar_id": calendar["calendar_id"],
                            "calendar_name": calendar["name"],
                        }
                    )
                )
        events.sort(
            key=lambda e: (
                e.start or datetime.combine(e.start_date or begin, time.min, FUSO),
                e.start is not None,
                e.calendar_id,
                e.external_id,
            ),
        )
        return base.model_copy(update={"events": events})

    return read


def busy_minutes(events: list[CalendarEvent], begin: date, end: date) -> dict[date, int]:
    result = {}
    day = begin
    while day <= end:
        lower = datetime.combine(day, time.min, FUSO)
        upper = lower + timedelta(days=1)
        intervals = []
        for event in events:
            if not event.busy:
                continue
            if event.start_date and event.end_date and event.start_date <= day < event.end_date:
                intervals.append((lower, upper))
            elif event.start and event.end and event.end > lower and event.start < upper:
                intervals.append((max(lower, event.start), min(upper, event.end)))
        merged: list[tuple[datetime, datetime]] = []
        for start, stop in sorted(intervals):
            if merged and start <= merged[-1][1]:
                merged[-1] = (merged[-1][0], max(merged[-1][1], stop))
            else:
                merged.append((start, stop))
        result[day] = sum(int((stop - start).total_seconds() // 60) for start, stop in merged)
        day += timedelta(days=1)
    return result
