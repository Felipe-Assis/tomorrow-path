"""G-2: agenda sintética no cache, sem rede, cofre real ou dados do dono."""

import asyncio
import json
import sqlite3
from contextlib import closing
from datetime import date, datetime, timedelta

import pytest
from mcp import Client

from app.db import get_conn
from app.routers.goals_fit import goal_fit
from app.routers.rituals_day import get_agenda
from app.routers.time_habits import get_today
from app.services.reviews import inbox
from app.services.rituals.today import agenda_snapshot, cached_agenda, today_view
from app.services.time import calendar
from core.integrations import google_calendar
from core.integrations.google_calendar import GoogleCalendar, GoogleError, normalize_event
from core.reviews.pending import ReviewPeriod
from core.time.capacity import FUSO
from mcp_server.queries import query
from mcp_server.server import create_server, open_database
from tests.reviews.test_inbox import draft
from tests.test_goals import client as goals_client
from tests.test_goals_fit_api import evaluate
from tests.test_goals_fit_capacity import weekly, windows

client = goals_client
DAY = date(2026, 11, 2)
NOW = datetime(2026, 11, 2, 12, tzinfo=FUSO)
PRIVATE_TITLE = (
    'Consulta com Marina Exemplo marina@example.com "marina exemplo"@example.com '
    "+55 21 99999-9999 https://example.com/sala-privada"
)


@pytest.fixture(autouse=True)
def cache_only(monkeypatch):
    def forbidden(*args, **kwargs):
        raise AssertionError("A consulta só pode ler o cache.")

    monkeypatch.setattr(GoogleCalendar, "_request", forbidden)


def cached(conn, *, status="ok", raw=None):
    conn.execute("INSERT INTO calendar_connection(id,scopes,status) VALUES(1,'[]',?)", (status,))
    conn.execute(
        "INSERT INTO calendar_sync(connection_id,calendar_id,name,timezone,selected,status,"
        "generation,last_success_at) VALUES(1,'fake-calendar','Agenda sintética',"
        "'America/Sao_Paulo',1,?,1,?)",
        (status, NOW.isoformat()),
    )
    raw = (
        raw
        if raw is not None
        else [
            {
                "id": "fake-google-id",
                "summary": "Consulta teste@example.com +55 21 99999-9999",
                "start": {"dateTime": "2026-11-02T09:00:00-03:00"},
                "end": {"dateTime": "2026-11-02T12:00:00-03:00"},
            }
        ]
    )
    for index, item in enumerate(raw):
        payload = normalize_event(item, "America/Sao_Paulo")
        # Sentinelas no próprio cache comprovam que a saída tem projeção explícita.
        payload.update(
            {
                "attendees": ["fake-participant"],
                "location": "fake-location",
                "description": "fake-description",
                "htmlLink": "https://example.com/fake",
            }
        )
        conn.execute(
            "INSERT INTO external_event VALUES(1,'fake-calendar',?,1,?,?)",
            (str(index), json.dumps(payload), NOW.isoformat()),
        )
    conn.execute("UPDATE settings SET mcp_enabled=1")
    conn.commit()


def screen_snapshot(conn):
    agenda = get_agenda()(conn, DAY)
    return today_view(
        conn,
        DAY,
        events=agenda.events,
        calendar_connected=agenda.connected,
        calendar_status=agenda.status,
    )


def test_fit_uses_cached_events_and_today_margin(client):
    item = weekly(client, 60)
    windows(client, bed="18:00")
    before = evaluate(client, item, start=str(DAY), end=str(DAY))["weeks"][0]
    path = client.app.state.settings.app_db_path
    with closing(get_conn(path)) as conn:
        cached(conn)
        expected = screen_snapshot(conn).capacity
        dump = list(conn.iterdump())
    result = evaluate(client, item, start=str(DAY), end=str(DAY))
    # Três horas saem do livre antes da margem de 30%, como no Hoje.
    assert result["weeks"][0]["available_minutes"] == expected.capacidade_min == 294
    assert before["available_minutes"] - expected.capacidade_min == 126
    assert result["calendar_coverage"] is True
    with closing(get_conn(path)) as conn:
        assert list(conn.iterdump()) == dump


@pytest.mark.parametrize(
    "status,reason",
    [
        (None, "calendar_desligada"),
        ("atrasada", "calendar_atrasada"),
        ("precisa_entrar", "calendar_precisa_entrar"),
    ],
    ids=["off", "stale", "login"],
)
def test_fit_reports_incomplete_calendar(client, status, reason):
    item = weekly(client, 60)
    windows(client, bed="18:00")
    if status:
        with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
            cached(conn, status=status)
    result = evaluate(client, item, start=str(DAY), end=str(DAY))
    assert result["calendar_coverage"] is False
    assert reason in result["missing"]


@pytest.mark.parametrize(
    "kind,transparent,expected",
    [
        ("default", False, 420),
        ("outOfOffice", False, 0),
        ("outOfOffice", True, 420),
    ],
    ids=["reminder", "away", "free"],
)
def test_all_day_uses_today_rule(client, kind, transparent, expected):
    item = weekly(client, 60)
    windows(client, bed="18:00")
    with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
        cached(
            conn,
            raw=[
                {
                    "id": "fake-day",
                    "summary": "Dia sintético",
                    "start": {"date": str(DAY)},
                    "end": {"date": "2026-11-03"},
                    "eventType": kind,
                    "transparency": "transparent" if transparent else "opaque",
                }
            ],
        )
        assert screen_snapshot(conn).capacity.capacidade_min == expected
    result = evaluate(client, item, start=str(DAY), end=str(DAY))
    assert result["weeks"][0]["available_minutes"] == expected


def test_midnight_window_and_overlap_match_today(client):
    item = weekly(client, 60)
    windows(client, wake="22:00", bed="02:00")
    with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
        cached(
            conn,
            raw=[
                {
                    "id": f"fake-night-{i}",
                    "summary": "Noite sintética",
                    "start": {"dateTime": f"2026-11-03T00:{minute}:00-03:00"},
                    "end": {"dateTime": "2026-11-03T01:30:00-03:00"},
                }
                for i, minute in enumerate(("00", "30"))
            ],
        )
        expected = screen_snapshot(conn).capacity.capacidade_min
    result = evaluate(client, item, start=str(DAY), end=str(DAY))
    assert result["weeks"][0]["available_minutes"] == expected == 105


def test_week_and_long_fit_reuse_calendar_views(client, monkeypatch):
    item = weekly(client, 60)
    windows(client, wake="22:00", bed="01:00")
    client.app.dependency_overrides[get_today] = lambda: DAY
    days = [DAY + timedelta(days=i) for i in range(30)]
    with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
        conn.execute(
            "UPDATE settings SET day_window=json_set(day_window, '$.0.bed', '00:00') WHERE id=1"
        )
        cached(
            conn,
            raw=[
                {
                    "id": "overnight",
                    "start": {"dateTime": "2026-11-02T23:30:00-03:00"},
                    "end": {"dateTime": "2026-11-03T00:30:00-03:00"},
                    "recurrence": ["RRULE:FREQ=DAILY;COUNT=31"],
                },
                {
                    "id": "two-days",
                    "start": {"date": "2026-11-12"},
                    "end": {"date": "2026-11-14"},
                    "eventType": "outOfOffice",
                },
                {
                    "id": "transparent",
                    "start": {"dateTime": "2026-11-02T22:30:00-03:00"},
                    "end": {"dateTime": "2026-11-02T23:30:00-03:00"},
                    "transparency": "transparent",
                    "recurrence": ["RRULE:FREQ=DAILY;COUNT=30"],
                },
            ],
        )
        daily = [
            agenda_snapshot(conn, day, cached_agenda(conn, day)).capacity.capacidade_min
            for day in days
        ]

    series = []
    parse = google_calendar.rrulestr

    def record(rule, **kwargs):
        series.append(rule)
        return parse(rule, **kwargs)

    monkeypatch.setattr(google_calendar, "rrulestr", record)
    week = client.get(f"/api/rituals/weeks/{DAY}")
    assert week.status_code == 200, week.text
    assert week.json()["sheet"]["next_free_min"] == sum(daily[7:14])
    # Duas séries, uma leitura da fonte e uma dentro da transação.
    assert len(series) == 4
    series.clear()

    fit = evaluate(client, item, start=str(DAY), end=str(days[-1]))
    assert [w["available_minutes"] for w in fit["weeks"]] == [
        sum(daily[i : i + 7]) for i in range(0, 30, 7)
    ]
    assert len(series) == 2 * len(fit["weeks"])


def test_week_applies_the_occurrence_limit_per_requested_window(client):
    client.app.dependency_overrides[get_today] = lambda: DAY
    windows(client, wake="22:00", bed="01:00")
    with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
        cached(
            conn,
            raw=[
                {
                    "id": "dense",
                    "start": {"dateTime": "2026-11-02T00:00:00-03:00"},
                    "end": {"dateTime": "2026-11-02T00:01:00-03:00"},
                    "recurrence": ["RRULE:FREQ=SECONDLY;INTERVAL=125;COUNT=30000"],
                }
            ],
        )
        days = [DAY + timedelta(days=i) for i in range(7, 14)]
        daily = [
            agenda_snapshot(conn, day, cached_agenda(conn, day)).capacity.capacidade_min
            for day in days
        ]

        with pytest.raises(GoogleError, match="invalid_recurrence"):
            calendar.view(conn, DAY, DAY + timedelta(days=15))
    week = client.get(f"/api/rituals/weeks/{DAY}")
    assert week.status_code == 200, week.text
    assert week.json()["sheet"]["next_free_min"] == sum(daily)


def test_fit_still_reports_invalid_recurrence_in_the_original_range(client):
    item = weekly(client, 60)
    with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
        cached(
            conn,
            raw=[
                {
                    "id": "invalid",
                    "start": {"dateTime": "2026-11-02T09:00:00-03:00"},
                    "end": {"dateTime": "2026-11-02T10:00:00-03:00"},
                    "recurrence": ["RRULE:FREQ=INVALID"],
                }
            ],
        )
        with pytest.raises(GoogleError, match="invalid_recurrence"):
            goal_fit(item["id"], conn, DAY, DAY + timedelta(days=6))


@pytest.mark.parametrize(
    "first,last,wake,bed,event,expected",
    [
        (
            date(2018, 11, 5),
            date(2018, 11, 6),
            "00:00",
            "01:00",
            {
                "id": "dst-cutoff",
                "start": {"dateTime": "2018-11-01T10:00:00-03:00"},
                "end": {"dateTime": "2018-11-03T10:00:00-03:00"},
                "recurrence": ["RDATE:20181104T023000Z"],
            },
            48,
        ),
        (
            date(2011, 12, 26),
            date(2011, 12, 30),
            "09:00",
            "18:00",
            {
                "id": "skipped-date",
                "start": {"dateTime": "2011-12-29T00:00:00-10:00", "timeZone": "Pacific/Apia"},
                "end": {"dateTime": "2011-12-29T00:15:00-10:00"},
                "recurrence": ["RRULE:FREQ=HOURLY;COUNT=96"],
            },
            432,
        ),
    ],
)
def test_fit_preserves_daily_cutoffs_across_clock_changes(
    client, first, last, wake, bed, event, expected
):
    item = weekly(client, 60)
    windows(client, wake=wake, bed=bed)
    days = [first + timedelta(days=i) for i in range((last - first).days + 1)]
    with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
        conn.execute("UPDATE settings SET margin_pct=20 WHERE id=1")
        cached(conn, raw=[event])
        daily = [
            agenda_snapshot(conn, day, cached_agenda(conn, day)).capacity.capacidade_min
            for day in days
        ]
    assert daily[-1] == expected
    result = evaluate(client, item, start=str(first), end=str(last))
    assert result["weeks"][0]["available_minutes"] == sum(daily)


@pytest.mark.parametrize(
    "changes,expected,count,complete",
    [
        ({"transparency": "transparent"}, 420, 1, True),
        ({"status": "cancelled"}, 420, 0, True),
        ({"attendees": [{"self": True, "responseStatus": "declined"}]}, 420, 0, True),
        ({"end": None}, 420, 1, False),
        ({"recurrence": ["RRULE:FREQ=DAILY;COUNT=2"]}, 294, 1, True),
    ],
    ids=["free", "cancelled", "declined", "no-end", "recurring"],
)
def test_event_rules_match_today_and_mcp(client, changes, expected, count, complete):
    item = weekly(client, 60)
    windows(client, bed="18:00")
    with closing(get_conn(client.app.state.settings.app_db_path)) as conn:
        cached(
            conn,
            raw=[
                {
                    "id": "fake-event",
                    "summary": "Evento sintético",
                    "start": {"dateTime": "2026-11-02T09:00:00-03:00"},
                    "end": {"dateTime": "2026-11-02T12:00:00-03:00"},
                    **changes,
                }
            ],
        )
        day = query(conn, "agenda_do_dia", {"data": str(DAY)}, NOW)
        assert len(day["eventos"]) == count
        assert day["capacidade"] == screen_snapshot(conn).capacity.model_dump()
        assert day["capacidade"]["cobertura_completa"] is complete
        if changes.get("recurrence"):
            week = query(conn, "agenda_da_semana", {"inicio": str(DAY)}, NOW)
            assert len(week["dias"][1]["eventos"]) == 1
    result = evaluate(client, item, start=str(DAY), end=str(DAY))
    assert result["weeks"][0]["available_minutes"] == expected


@pytest.mark.parametrize(
    "status", ["ok", "atrasada", "precisa_entrar"], ids=["ok", "stale", "login"]
)
def test_mcp_minimal_events_and_scheduled_path(client, tmp_path, caplog, status):
    windows(client, bed="18:00")
    path = client.app.state.settings.app_db_path
    with closing(get_conn(path)) as conn:
        cached(conn, status=status)
        before = list(conn.iterdump())
    with closing(open_database(path)) as conn:
        assert conn.execute("PRAGMA query_only").fetchone()[0] == 1
        with pytest.raises(sqlite3.OperationalError):
            conn.execute("DELETE FROM external_event")
        day = query(conn, "agenda_do_dia", {"data": str(DAY)}, NOW)
        assert len(day["eventos"]) == 1
        event = day["eventos"][0]
        assert set(event) == {"inicio", "fim", "dia_inteiro", "ocupado"}
        assert event["inicio"] == "2026-11-02T09:00:00-03:00"
        assert event["fim"] == "2026-11-02T12:00:00-03:00"
        assert event["dia_inteiro"] is False and event["ocupado"] is True
        assert day["cobertura_agenda"] is (status == "ok")
        assert bool(day["motivo"]) is (status != "ok")
        assert day["capacidade"]["livre_min"] == 420
        assert day["capacidade"]["cobertura_completa"] is (status == "ok")

    async def run():
        server = create_server(path, tmp_path / "audit", now=lambda: NOW, origin="agendada")
        async with Client(server) as mcp:
            result = await mcp.call_tool("agenda_da_semana", {"inicio": str(DAY)})
            assert not result.is_error
            assert result.structured_content["dias"][0] == day
            assert len(result.structured_content["dias"]) == 7
            return json.dumps(result.structured_content)

    output = asyncio.run(run())
    audit = "".join(p.read_text(encoding="utf-8") for p in (tmp_path / "audit").glob("*.jsonl"))
    for value in (
        "attendees",
        "location",
        "description",
        "htmlLink",
        "external_id",
        "calendar_id",
        "fake-",
        "teste@example.com",
        "99999",
    ):
        assert value not in output
        assert value not in audit
        assert value not in caplog.text
    assert "CONSULTA" not in audit and "CONSULTA" not in caplog.text
    with closing(get_conn(path)) as conn:
        assert list(conn.iterdump()) == before


@pytest.fixture
def private_agenda(client):
    path = client.app.state.settings.app_db_path
    with closing(get_conn(path)) as conn:
        cached(
            conn,
            raw=[
                {
                    "id": "fake-single",
                    "summary": PRIVATE_TITLE,
                    "start": {"dateTime": "2026-11-02T07:00:00-03:00"},
                    "end": {"dateTime": "2026-11-02T08:00:00-03:00"},
                },
                {
                    "id": "fake-series",
                    "summary": PRIVATE_TITLE,
                    "start": {"dateTime": "2026-11-02T09:00:00-03:00"},
                    "end": {"dateTime": "2026-11-02T12:00:00-03:00"},
                    "recurrence": ["RRULE:FREQ=DAILY;COUNT=3"],
                },
                {
                    "id": "fake-exception",
                    "summary": PRIVATE_TITLE,
                    "recurringEventId": "fake-series",
                    "originalStartTime": {"dateTime": "2026-11-03T09:00:00-03:00"},
                    "start": {"dateTime": "2026-11-03T13:00:00-03:00"},
                    "end": {"dateTime": "2026-11-03T14:00:00-03:00"},
                    "transparency": "transparent",
                },
                {
                    "id": "fake-all-day",
                    "summary": PRIVATE_TITLE,
                    "start": {"date": "2026-11-02"},
                    "end": {"date": "2026-11-03"},
                },
                {
                    "id": "fake-no-end",
                    "summary": PRIVATE_TITLE,
                    "start": {"dateTime": "2026-11-02T16:00:00-03:00"},
                },
            ],
        )
    return path


def test_mcp_omits_private_titles_in_every_agenda_path(private_agenda, tmp_path, caplog):
    with closing(open_database(private_agenda)) as conn:
        before = list(conn.iterdump())
        week = query(conn, "agenda_da_semana", {"inicio": str(DAY)}, NOW)
        days = [query(conn, "agenda_do_dia", {"data": day["data"]}, NOW) for day in week["dias"]]
    assert week["dias"] == days
    assert [len(day["eventos"]) for day in days] == [4, 1, 1, 0, 0, 0, 0]
    assert days[1]["eventos"][0]["inicio"] == "2026-11-03T13:00:00-03:00"
    assert days[1]["eventos"][0]["ocupado"] is False
    assert days[2]["eventos"][0]["inicio"] == "2026-11-04T09:00:00-03:00"
    assert any(event["dia_inteiro"] for event in days[0]["eventos"])
    assert any(event["fim"] is None for event in days[0]["eventos"])

    async def run():
        responses = []
        for origin in ("sob_demanda", "agendada"):
            server = create_server(
                private_agenda, tmp_path / origin, now=lambda: NOW, origin=origin
            )
            async with Client(server) as mcp:
                result = await mcp.call_tool("agenda_da_semana", {"inicio": str(DAY)})
                assert not result.is_error
                assert result.structured_content["dias"] == days
                responses.append(result.model_dump(mode="json"))
                for day in days:
                    result = await mcp.call_tool("agenda_do_dia", {"data": day["data"]})
                    assert not result.is_error
                    assert result.structured_content == day
                    responses.append(result.model_dump(mode="json"))
        return responses

    responses = asyncio.run(run())
    output = json.dumps([week, days, responses], ensure_ascii=False).casefold()
    audit = "".join(p.read_text(encoding="utf-8") for p in tmp_path.glob("*/*.jsonl")).casefold()
    for value in (
        "marina",
        "exemplo",
        "example.com",
        "99999",
        "sala-privada",
        "titulo",
        '"title"',
        "fake-",
        "attendees",
        "location",
        "description",
        "htmllink",
    ):
        assert value not in output
        assert value not in audit
        assert value not in caplog.text.casefold()
    for day in days:
        for event in day["eventos"]:
            assert set(event) == {"inicio", "fim", "dia_inteiro", "ocupado"}
    with closing(open_database(private_agenda)) as conn:
        assert list(conn.iterdump()) == before


@pytest.mark.parametrize("day_index", [1, 2], ids=["exception", "series"])
def test_scheduled_draft_cannot_render_event_title(private_agenda, caplog, day_index):
    period = ReviewPeriod("semana", "2026-10-26")
    data = draft(period)
    data["numeros"] = [
        {
            "ferramenta": "agenda_da_semana",
            "caminho": f"dias.{day_index}.eventos.0.titulo",
            "valor": (
                'CONSULTA COM MARINA EXEMPLO [EMAIL] "MARINA EXEMPLO"@EXAMPLE.COM '
                "[ID] HTTPS://EXAMPLE.COM/SALA-PRIVADA"
            ),
        }
    ]
    with closing(open_database(private_agenda)) as conn:
        with pytest.raises(inbox.DraftError) as caught:
            inbox.validate_draft(data, period, conn, today=date(2026, 11, 1))
        assert caught.value.code == "invalido"
        data["numeros"][0].update(
            caminho=f"dias.{day_index}.eventos.0.inicio",
            valor=("2026-11-03T13:00:00-03:00" if day_index == 1 else "2026-11-04T09:00:00-03:00"),
        )
        assert inbox.validate_draft(data, period, conn, today=date(2026, 11, 1)).status == "pronto"
    assert "marina" not in (str(caught.value) + caplog.text).casefold()
    assert "example.com" not in (str(caught.value) + caplog.text).casefold()


def test_mcp_without_calendar_is_honest(client):
    with closing(open_database(client.app.state.settings.app_db_path)) as conn:
        result = query(conn, "agenda_do_dia", {"data": str(DAY)}, NOW)
    assert result["eventos"] == []
    assert result["cobertura_agenda"] is False
    assert result["motivo"] == "agenda ainda não conectada"
