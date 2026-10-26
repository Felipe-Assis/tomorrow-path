"""Preferências e upgrade com dados sintéticos, WP 1.17."""

import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from tests.test_b3_service import con as b3_connection
from tests.test_b3_service import preview
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.test_okx_csv import sample
from tests.test_okx_imports import con as okx_connection
from tests.test_okx_imports import import_file

client = money_client
db_path = money_db_path
b3_con = b3_connection
okx_con = okx_connection


def test_b3_records_last_read_atomically(b3_con):
    from app.services.imports.b3 import commit_import

    commit_import(b3_con, account_id=1, document=preview())
    state = dict(b3_con.execute("SELECT * FROM integration_state WHERE name='b3'").fetchone())
    assert state["status"] == "ok"
    assert state["last_success_at"] is not None
    assert state["detail"] == "arquivo"
    b3_con.execute(
        "CREATE TRIGGER fail_state BEFORE UPDATE ON integration_state"
        " BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END"
    )
    b3_con.commit()
    before = list(b3_con.iterdump())
    with pytest.raises(sqlite3.IntegrityError, match="synthetic failure"):
        commit_import(b3_con, account_id=1, document=preview(confirmed_month="2026-10"))
    assert list(b3_con.iterdump()) == before


def test_okx_csv_records_last_read(okx_con):
    import_file(okx_con, sample("funding"))
    state = dict(okx_con.execute("SELECT * FROM integration_state WHERE name='okx'").fetchone())
    assert state["status"] == "ok"
    assert state["last_success_at"] is not None
    assert state["detail"] == "arquivo"


def test_manual_us_position_records_last_read(client, db_path):
    from tests.test_investments_api import EUA, XAAA, post, put

    account = post(client, "/api/money/accounts", EUA)
    asset = post(client, "/api/investments/assets", XAAA)
    put(
        client,
        "/api/investments/positions/manual",
        {
            "account_id": account["id"],
            "asset_id": asset["id"],
            "as_of": "2026-09-09",
            "quantity": "1",
            "value_native": "2480",
            "value_cents": 1249350,
        },
    )
    with closing(get_conn(db_path)) as con:
        state = dict(con.execute("SELECT * FROM integration_state WHERE name='inter'").fetchone())
    assert state["status"] == "ok"
    assert state["last_success_at"] is not None
    assert state["detail"] == "manual"


def test_preferences_preserve_forecasts_and_check_revision(client):
    original = client.get("/api/settings").json()
    assert original["theme"] == "light"
    assert original["keyboard_shortcuts"] is True
    assert original["reserve_target_cents"] is None
    forecast = [
        {"month": "2026-10", "income_cents": 1240000, "reserve_cents": 140000, "expenses": []}
    ]
    first = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": original["revision"],
            "money_forecasts": forecast,
        },
    ).json()
    response = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": first["revision"],
            "theme": "dark",
            "keyboard_shortcuts": False,
            "sidebar_state": "hidden",
            "sidebar_side": "right",
            "reserve_target_cents": 6000000,
        },
    )
    assert response.status_code == 200
    saved = response.json()
    assert saved["money_forecasts"] == forecast
    assert saved["theme"] == "dark"
    assert saved["keyboard_shortcuts"] is False
    assert saved["sidebar_state"] == "hidden"
    assert saved["sidebar_side"] == "right"
    assert saved["reserve_target_cents"] == 6000000
    assert client.get("/api/settings").json() == saved
    conflict = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": first["revision"],
            "theme": "light",
        },
    )
    assert conflict.status_code == 409
    assert client.get("/api/settings").json() == saved


@pytest.mark.parametrize(
    "change",
    [
        {"theme": "auto"},
        {"theme": None},
        {"keyboard_shortcuts": "false"},
        {"sidebar_state": "left"},
        {"sidebar_side": "hidden"},
        {"reserve_target_cents": -1},
        {"reserve_target_cents": 1.5},
        {"reserve_target_cents": True},
        {"reserve_target_cents": 9007199254740992},
        {"money_forecasts": None},
        {"integrations": []},
    ],
    ids=[
        "auto",
        "null",
        "bool",
        "state",
        "side",
        "negative",
        "float",
        "true",
        "overflow",
        "forecasts",
        "readonly",
    ],
)
def test_invalid_preferences_do_not_mutate(client, change):
    original = client.get("/api/settings").json()
    response = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": original["revision"],
            **change,
        },
    )
    assert response.status_code == 422
    assert client.get("/api/settings").json() == original


def test_upgrade_keeps_existing_singleton(tmp_path):
    path = tmp_path / "upgrade.sqlite"
    previous = []
    for version, file in _MIGRATIONS:
        if file.name == "settings_preferences.sql":
            break
        previous.append((version, file.read_text(encoding="utf-8")))
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE settings SET reading_reader_id=7, revision=9")
    init_db(path)
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT * FROM settings").fetchone()
        assert row["reading_reader_id"] == 7
        assert row["revision"] == 9
        assert row["theme"] == "light"
        assert row["money_forecasts_json"] == "[]"
        assert con.execute("SELECT count(*) FROM settings").fetchone()[0] == 1


def test_integrations_are_read_only_and_get_does_not_write(client, db_path):
    data = client.get("/api/settings").json()
    assert {item["name"] for item in data["integrations"]} >= {
        "b3",
        "inter",
        "okx",
        "google",
        "quotes",
        "band",
        "mcp",
    }
    assert all(item["last_success_at"] is None for item in data["integrations"])
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE integration_state SET status='erro', last_success_at='2026-10-20T11:38:00Z', "
            "last_error_code='unavailable' WHERE name='b3'"
        )
    failed = client.get("/api/settings").json()
    b3 = next(item for item in failed["integrations"] if item["name"] == "b3")
    assert b3["status"] == "erro"
    assert b3["last_success_at"] == "2026-10-20T11:38:00Z"
    assert b3["last_error_code"] == "unavailable"
    assert failed["revision"] == data["revision"]
