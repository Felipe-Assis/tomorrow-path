"""X-10: humor de um toque no Encerramento, sem nota nem média, e o bloco dele no Ano."""

import json
from contextlib import closing
from datetime import date

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.routers.time_habits import get_today
from app.services.rituals import day_close
from app.services.rituals import year as year_service
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
DAY = date(2026, 10, 24)
URL = "/api/rituals/days/2026-10-24/close"


@pytest.fixture(autouse=True)
def saturday(client, monkeypatch):
    client.app.dependency_overrides[get_today] = lambda: DAY
    monkeypatch.setattr(day_close, "_today", lambda: DAY)


def put(client, revision, **extra):
    body = {"expected_revision": revision, "decisions": [], "close": False, **extra}
    return client.put(URL, headers=HEADERS, json=body)


def test_one_tap_saves_mood_and_get_returns_it(client):
    assert client.get(URL).json()["mood"] is None
    response = put(client, 0, mood="leve")
    assert response.status_code == 200, response.text
    assert response.json()["mood"] == "leve"
    assert client.get(URL).json()["mood"] == "leve"


def test_mood_changes_after_close_and_can_be_cleared(client):
    closed = put(client, 0, close=True).json()
    assert closed["state"] == "encerrado"
    tapped = put(client, closed["revision"], mood="pesado").json()
    assert (tapped["state"], tapped["mood"]) == ("encerrado", "pesado")
    cleared = put(client, tapped["revision"], mood=None).json()
    assert cleared["mood"] is None


def test_body_without_mood_keeps_the_stored_one(client):
    saved = put(client, 0, mood="normal").json()
    again = put(client, saved["revision"], diary="Linha sintética.").json()
    assert again["mood"] == "normal"


def test_reopen_keeps_mood(client):
    closed = put(client, 0, close=True, mood="leve").json()
    response = client.post(
        "/api/rituals/days/2026-10-24/reopen",
        headers=HEADERS,
        json={"expected_revision": closed["revision"]},
    )
    assert response.json()["close"]["mood"] == "leve"


@pytest.mark.parametrize("mood", ["otimo", 3, ""], ids=["texto", "numero", "vazio"])
def test_unknown_mood_is_rejected(client, mood):
    assert put(client, 0, mood=mood).status_code == 422


def test_day_mood_upgrade_keeps_closed_days(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "day_mood.sql")
    prior = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=prior)
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO day_close(local_date,state,diary,closed_at)"
            " VALUES ('2026-10-20','encerrado','Linha sintética.','2026-10-20T23:00:00+00:00')"
        )
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT diary,mood FROM day_close").fetchone()
        assert (row["diary"], row["mood"]) == ("Linha sintética.", None)
        with pytest.raises(Exception, match="CHECK"):
            con.execute("UPDATE day_close SET mood='nota_5'")


def mark(con, on, mood):
    con.execute(
        "INSERT INTO day_close(local_date,state,mood) VALUES (?,'rascunho',?)",
        (on, mood),
    )


def test_year_block_counts_each_mood_and_days_without_record(db_path):
    with closing(get_conn(db_path)) as con:
        for on, mood in (
            ("2026-01-01", "leve"),
            ("2026-03-10", "leve"),
            ("2026-10-24", "pesado"),
            ("2026-06-01", "normal"),
            ("2026-06-02", None),
            ("2025-12-31", "leve"),
        ):
            mark(con, on, mood)
        con.commit()
        block = day_close.mood_year_block(con, 2026)
    assert block is not None
    # 297 dias de 1/1 a 24/10/2026; 4 com humor.
    assert (block.key, block.data) == (
        "humor",
        {"leve": 2, "normal": 1, "pesado": 1, "sem_registro": 293},
    )


def test_year_block_is_absent_without_any_mood(db_path):
    with closing(get_conn(db_path)) as con:
        mark(con, "2026-05-05", None)
        con.commit()
        assert day_close.mood_year_block(con, 2026) is None


def test_past_year_counts_until_december(db_path):
    with closing(get_conn(db_path)) as con:
        mark(con, "2025-02-01", "normal")
        con.commit()
        block = day_close.mood_year_block(con, 2025)
    # De 1/2 (primeiro registro) a 31/12/2025: 334 dias, 1 com humor.
    assert block is not None and block.data["sem_registro"] == 333


def test_days_before_the_first_mood_do_not_count_as_missing(db_path):
    # Decisão do orquestrador: "sem registro" conta a partir do primeiro humor do ano, não de 1/1.
    with closing(get_conn(db_path)) as con:
        mark(con, "2026-10-01", None)
        mark(con, "2026-10-20", "leve")
        mark(con, "2026-10-24", "normal")
        con.commit()
        block = day_close.mood_year_block(con, 2026)
    assert block is not None and block.data["sem_registro"] == 3


def test_year_view_carries_the_mood_block(client):
    assert year_service._providers.get("humor") is day_close.mood_year_block
    put(client, 0, mood="leve")
    blocks = client.get("/api/rituals/years/2026").json()["blocks"]
    assert {"key": "humor", "data": {"leve": 1, "normal": 0, "pesado": 0, "sem_registro": 0}} in (
        blocks
    )


def test_mcp_sheets_do_not_carry_mood(db_path):
    from core.reviews.sheets import month_sheet, week_sheet

    with closing(get_conn(db_path)) as con:
        mark(con, "2026-10-20", "pesado")
        con.commit()
        text = json.dumps(week_sheet(con, date(2026, 10, 19), today=DAY)) + json.dumps(
            month_sheet(con, "2026-10", today=DAY)
        )
    for forbidden in ("mood", "humor", "pesado"):
        assert forbidden not in text
