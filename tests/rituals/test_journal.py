"""Diário: lista os dias que têm algo, sem gravar nada e sem contar ausência (dados sintéticos)."""

from contextlib import closing
from datetime import date, timedelta

import pytest

from app.db import get_conn
from app.routers.time_habits import get_today
from app.security import mobile_route
from tests.test_money_api import CORRENTE, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
URL = "/api/rituals/journal"
TODAY = date(2026, 11, 9)


@pytest.fixture(autouse=True)
def clock(client):
    client.app.dependency_overrides[get_today] = lambda: TODAY


def close_day(con, day, *, diary=None, mood=None, state="encerrado"):
    closed_at = "2026-01-01T00:00:00+00:00" if state == "encerrado" else None
    con.execute(
        "INSERT INTO day_close(local_date,state,diary,mood,closed_at) VALUES(?,?,?,?,?)",
        (day, state, diary, mood, closed_at),
    )


def done_task(con, done_at, number=1):
    con.execute(
        "INSERT INTO task(client_id,title,state,done_at,created_at,updated_at)"
        " VALUES(?,'Sintética','feita',?,'x','x')",
        (f"t-{done_at}-{number}", done_at),
    )


def spend(con, on, amount, *, kind="despesa", text="SINTETICO", cat=None, state="revisado"):
    con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,category_id,review_state,source,content_key)"
        " VALUES(1,?,?,?,?,?,'SINTETICO',?,?,'manual','sintetico')",
        (on, on[:7], amount, kind, text, cat, state),
    )


def get(client, query=""):
    response = client.get(f"{URL}{query}")
    assert response.status_code == 200, response.text
    return response.json()


def test_empty_answers_no_days_and_writes_nothing(client, db_path):
    with closing(get_conn(db_path)) as con:
        before = "\n".join(con.iterdump())
    response = client.get(URL)
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {
        "today": "2026-11-09",
        "days": [],
        "months": [],
        "next_before": None,
        "total_stones": 0,
    }
    with closing(get_conn(db_path)) as con:
        assert "\n".join(con.iterdump()) == before


def test_day_gathers_close_line_mood_tasks_habits_spend_goals_and_month(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        close_day(con, "2026-11-08", diary="Linha sintética.", mood="leve")
        # 01:30 UTC do dia 9 ainda é dia 8 em São Paulo.
        done_task(con, "2026-11-09T01:30:00+00:00")
        done_task(con, "2026-11-08T15:00:00+00:00", 2)
        con.execute(
            "INSERT INTO habit(name,frequency_n,frequency_days,period_anchor,frequency_segments,"
            "start_date,created_at,updated_at) VALUES('H',1,1,'2026-01-01','[]','2026-01-01',"
            "'x','x'),('I',1,1,'2026-01-01','[]','2026-01-01','x','x')"
        )
        for habit, day, result in (
            (1, "2026-11-08", "feito"),
            (2, "2026-11-08", "minimo"),
            (1, "2026-11-07", "falta"),
        ):
            con.execute(
                "INSERT INTO habit_record(habit_id,local_date,result,recorded_at)"
                " VALUES(?,?,?,'x')",
                (habit, day, result),
            )
        mercado = con.execute(
            "INSERT INTO category(name,type) VALUES('Mercado sintético','despesa')"
        ).lastrowid
        spend(con, "2026-11-08", -5000, text="MENOR")
        spend(con, "2026-11-08", -8450, text="MAIOR", cat=mercado)
        spend(con, "2026-11-08", -90000, kind="transferencia", text="TRANSFER")
        spend(con, "2026-11-08", 70000, kind="estorno", text="ESTORNO")
        spend(con, "2026-11-08", -99999, text="PENDENTE", state="pendente")
        con.execute("INSERT INTO life_area(name) VALUES('Área')")
        con.execute(
            "INSERT INTO goal(area_id,title,unit,start_date,target,initial_value,tolerance,"
            "state,contribution_cents) VALUES(1,'Meta sintética','BRL','2025-01-01',1000,0,0,"
            "'concluida',0)"
        )
        con.execute(
            "INSERT INTO goal_state_event(goal_id,from_state,to_state,happened_at,operation_id)"
            " VALUES(1,'ativa','concluida','2026-11-08T13:00:00+00:00','op')"
        )
        con.execute(
            "INSERT INTO month_close(month,state,closed_at)"
            " VALUES('2026-10','fechado','2026-11-08T13:00:00+00:00')"
        )
    data = get(client)
    assert data["days"] == [
        {
            "date": "2026-11-08",
            "closed": True,
            "line": "Linha sintética.",
            "mood": "leve",
            "tasks_done": 2,
            "habits_done": 2,
            "largest_spend": {
                "description": "MAIOR",
                "amount_cents": 8450,
                "category": "Mercado sintético",
            },
            "goals_done": ["Meta sintética"],
            "months_closed": ["2026-10"],
        }
    ]
    assert data["months"] == [
        {"month": "2026-11", "name": "novembro", "closed": False, "stones": 1}
    ]
    assert (data["next_before"], data["total_stones"]) == (None, 1)


def test_only_days_with_something_newest_first_and_draft_is_not_a_stone(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        close_day(con, "2026-11-01")
        close_day(con, "2026-11-05", diary="Rascunho com linha.", state="rascunho")
        close_day(con, "2026-11-06", state="rascunho")
    days = get(client)["days"]
    assert [(day["date"], day["closed"]) for day in days] == [
        ("2026-11-05", False),
        ("2026-11-01", True),
    ]


def test_pagination_walks_back_and_jumps_over_empty_stretches(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        close_day(con, "2026-11-09")
        close_day(con, "2026-11-01")
        close_day(con, "2026-07-15")
        close_day(con, "2026-07-14")
    first = get(client, "?limit=5")
    assert [day["date"] for day in first["days"]] == ["2026-11-09"]
    assert first["next_before"] == "2026-11-02"
    second = get(client, f"?limit=5&before={first['next_before']}")
    assert [day["date"] for day in second["days"]] == ["2026-11-01"]
    assert second["next_before"] == "2026-07-16"
    third = get(client, f"?limit=5&before={second['next_before']}")
    assert [day["date"] for day in third["days"]] == ["2026-07-15", "2026-07-14"]
    assert third["next_before"] is None


def test_empty_window_with_older_days_returns_them(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        close_day(con, "2026-07-15")
    data = get(client)
    assert [day["date"] for day in data["days"]] == ["2026-07-15"]
    assert data["next_before"] is None


def test_default_window_is_thirty_calendar_days(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        inside = TODAY - timedelta(days=29)
        outside = TODAY - timedelta(days=30)
        close_day(con, inside.isoformat())
        close_day(con, outside.isoformat())
    data = get(client)
    assert [day["date"] for day in data["days"]] == [inside.isoformat()]
    assert data["next_before"] == (outside + timedelta(days=1)).isoformat()


def test_month_markers_use_month_close_and_count_all_stones_of_the_month(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        close_day(con, "2026-11-09")
        close_day(con, "2026-10-31")
        close_day(con, "2026-10-20")
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")
    data = get(client, "?limit=15")
    assert data["months"] == [
        {"month": "2026-11", "name": "novembro", "closed": False, "stones": 1},
        {"month": "2026-10", "name": "outubro", "closed": True, "stones": 2},
    ]
    assert data["total_stones"] == 3


@pytest.mark.parametrize(
    ("query", "status"),
    [
        ("?limit=0", 422),
        ("?limit=93", 422),
        ("?limit=92", 200),
        ("?before=ontem", 422),
        ("?before=1999-12-31", 422),
        ("?before=2030-01-01", 200),
    ],
)
def test_params_are_validated(client, query, status):
    assert client.get(f"{URL}{query}").status_code == status


def test_future_before_is_capped_at_today(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        close_day(con, "2026-11-09")
    assert [day["date"] for day in get(client, "?before=2030-01-01")["days"]] == ["2026-11-09"]


def test_journal_is_not_on_the_phone_list():
    assert not mobile_route("GET", URL)
