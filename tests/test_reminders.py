"""W-3: lembretes devidos em hora de São Paulo, preferências e hora sugerida."""

from contextlib import closing
from datetime import datetime

import pytest

from app.db import get_conn, init_db
from app.services import reminders
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
FUSO = reminders.FUSO


def at(day: str, hour: str) -> datetime:
    return datetime.fromisoformat(f"{day}T{hour}:00").replace(tzinfo=FUSO)


@pytest.fixture
def con(tmp_path):
    path = tmp_path / "lembretes.db"
    init_db(path)
    with closing(get_conn(path)) as connection:
        yield connection


def enable(con, **fields):
    names = ", ".join(f"{name}=?" for name in fields)
    con.execute(f"UPDATE settings SET {names} WHERE id=1", list(fields.values()))
    con.commit()


def keys(con, now):
    return [item.key for item in reminders.due_reminders(con, now).reminders]


def test_everything_is_off_by_default(con):
    assert keys(con, at("2026-11-08", "23:30")) == []
    row = con.execute("SELECT * FROM settings").fetchone()
    assert (row["reminder_day_enabled"], row["reminder_week_enabled"]) == (0, 0)
    assert row["reminder_month_enabled"] == 0


def test_day_is_due_after_the_hour_until_it_is_closed(con):
    enable(con, reminder_day_enabled=1, reminder_day_time="22:00")
    assert keys(con, at("2026-11-05", "21:59")) == []
    assert keys(con, at("2026-11-05", "22:00")) == ["dia"]
    con.execute(
        "INSERT INTO day_close(local_date,state,closed_at) VALUES"
        " ('2026-11-05','encerrado','2026-11-06T01:10:00+00:00')"
    )
    assert keys(con, at("2026-11-05", "23:00")) == []
    assert keys(con, at("2026-11-06", "23:00")) == ["dia"]


def test_a_draft_does_not_count_as_closed(con):
    enable(con, reminder_day_enabled=1)
    con.execute("INSERT INTO day_close(local_date,state) VALUES ('2026-11-05','rascunho')")
    assert keys(con, at("2026-11-05", "22:30")) == ["dia"]


def test_week_is_due_only_on_sunday_until_reviewed(con):
    enable(con, reminder_week_enabled=1, reminder_week_time="18:00")
    assert keys(con, at("2026-11-07", "20:00")) == []  # sábado
    assert keys(con, at("2026-11-08", "17:59")) == []
    assert keys(con, at("2026-11-08", "18:00")) == ["semana"]
    con.execute(
        "INSERT INTO weekly_review(week_start,mode,step,snapshot_json,finished_at,updated_at)"
        " VALUES ('2026-11-02','completa','planejar','{}','2026-11-08T20:00:00Z','2026-11-08')"
    )
    assert keys(con, at("2026-11-08", "20:00")) == []


def test_unfinished_week_review_is_still_due(con):
    enable(con, reminder_week_enabled=1)
    con.execute(
        "INSERT INTO weekly_review(week_start,mode,step,updated_at)"
        " VALUES ('2026-11-02','completa','rever','2026-11-08')"
    )
    assert keys(con, at("2026-11-08", "19:00")) == ["semana"]


def add_transaction(con, month):
    con.execute(
        "INSERT INTO account(name,kind,opening_date) VALUES ('Conta','corrente','2025-01-01')"
    )
    con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,review_state,source,content_key)"
        " VALUES (1,?,?,-1000,'despesa','x','x','pendente','manual','k')",
        (f"{month}-10", month),
    )
    con.commit()


def test_month_waits_for_entries_and_for_the_closing(con):
    enable(con, reminder_month_enabled=1, reminder_month_time="09:00")
    assert keys(con, at("2026-11-01", "10:00")) == []  # outubro sem lançamentos
    add_transaction(con, "2026-10")
    assert keys(con, at("2026-11-01", "08:59")) == []
    assert keys(con, at("2026-11-01", "09:00")) == ["mes"]
    assert keys(con, at("2026-11-03", "07:00")) == []
    assert keys(con, at("2026-11-03", "09:30")) == ["mes"]
    assert keys(con, at("2026-11-04", "23:00")) == []
    con.execute("INSERT INTO month_close(month,state,closed_at) VALUES ('2026-10','fechado','x')")
    assert keys(con, at("2026-11-15", "10:00")) == []


def test_month_looks_at_the_previous_year_in_january(con):
    enable(con, reminder_month_enabled=1)
    add_transaction(con, "2025-12")
    due = reminders.due_reminders(con, at("2026-01-01", "12:00")).reminders
    assert [item.route for item in due] == ["/mes/2025-12/fechamento"]


def test_uses_sao_paulo_time_not_utc(con):
    enable(con, reminder_day_enabled=1, reminder_day_time="22:00")
    # 00:30 UTC de 06/11 ainda é 21:30 de 05/11 em São Paulo.
    assert keys(con, datetime.fromisoformat("2026-11-06T00:30:00+00:00")) == []
    assert keys(con, datetime.fromisoformat("2026-11-06T01:30:00+00:00")) == ["dia"]


def test_texts_do_not_scold(con):
    enable(con, reminder_day_enabled=1)
    item = reminders.due_reminders(con, at("2026-11-05", "23:00")).reminders[0]
    assert (item.title, item.text, item.route) == (
        "Encerrar o dia",
        "Quando quiser, a pedra de hoje espera.",
        "/hoje/encerrar",
    )


def close_at(con, day, iso):
    con.execute(
        "INSERT INTO day_close(local_date,state,closed_at) VALUES (?, 'encerrado', ?)", (day, iso)
    )


def test_suggestion_needs_five_closings(con):
    for number in range(4):
        close_at(con, f"2026-10-{10 + number}", f"2026-10-{11 + number}T01:00:00+00:00")
    assert reminders.suggested_day_time(con) == reminders.SuggestedTime(time=None, closings=4)


def test_suggestion_is_the_median_local_time(con):
    # 22:00, 22:30, 22:30, 23:00, 21:00 em São Paulo (UTC-3): mediana 22:30.
    for number, utc in enumerate(["01:00", "01:30", "01:30", "02:00", "00:00"]):
        close_at(con, f"2026-10-{10 + number}", f"2026-10-{11 + number}T{utc}:00+00:00")
    assert reminders.suggested_day_time(con) == reminders.SuggestedTime(time="22:30", closings=5)


def test_suggestion_handles_closings_after_midnight(con):
    # 23:50, 23:55, 00:10, 00:20, 23:40: a mediana é 23:55, não 00:10.
    for number, utc in enumerate(["02:50", "02:55", "03:10", "03:20", "02:40"]):
        close_at(con, f"2026-10-{10 + number}", f"2026-10-{11 + number}T{utc}:00+00:00")
    assert reminders.suggested_day_time(con).time == "23:55"


def test_suggestion_uses_only_the_last_fourteen(con):
    for number in range(10):  # antigos, 08:00
        close_at(con, f"2026-09-{10 + number}", f"2026-09-{10 + number}T11:00:00+00:00")
    for number in range(14):  # recentes, 22:00
        close_at(con, f"2026-10-{10 + number}", f"2026-10-{11 + number}T01:00:00+00:00")
    assert reminders.suggested_day_time(con) == reminders.SuggestedTime(time="22:00", closings=14)


def test_api_reads_and_saves_preferences_with_revision(client):
    settings = client.get("/api/settings").json()
    assert settings["reminder_day_enabled"] is False
    assert settings["reminder_week_time"] == "18:00"
    response = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": settings["revision"],
            "reminder_day_enabled": True,
            "reminder_day_time": "22:30",
        },
    )
    assert response.status_code == 200, response.text
    saved = response.json()
    assert (saved["reminder_day_enabled"], saved["reminder_day_time"]) == (True, "22:30")
    stale = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={"expected_revision": settings["revision"], "reminder_day_enabled": False},
    )
    assert stale.status_code == 409


@pytest.mark.parametrize("value", ["24:00", "9:30", "22:60", "", None])
def test_api_rejects_bad_times(client, value):
    revision = client.get("/api/settings").json()["revision"]
    response = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={"expected_revision": revision, "reminder_month_time": value},
    )
    assert response.status_code == 422


def test_api_due_and_suggestion_endpoints(client):
    due = client.get("/api/reminders/due")
    assert due.status_code == 200
    assert due.json() == {"reminders": []}
    assert due.headers["cache-control"] == "no-store"
    assert client.get("/api/reminders/suggestion").json() == {"time": None, "closings": 0}
