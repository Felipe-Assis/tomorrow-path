"""Fila do celular: banco descartável, sem rede ou dados do dono."""

from contextlib import closing
from datetime import datetime
from uuid import uuid4
from zoneinfo import ZoneInfo

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from tests.test_mobile_security import LOCAL, MOBILE, WRITE
from tests.test_mobile_security import local_client as local_client
from tests.test_mobile_security import mobile_client as mobile_client


def day():
    return datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()


def task():
    return {"kind": "task", "client_id": str(uuid4()), "title": "Captura sintética"}


def mark(local_client):
    habit = local_client.post(
        "/api/time/habits", headers=LOCAL, json={"name": "Ler", "start_date": day()}
    ).json()
    return {
        "kind": "habit",
        "client_id": str(uuid4()),
        "habit_id": habit["id"],
        "day": day(),
        "result": "feito",
    }


def sync(client, items):
    return client.post("/api/mobile/sync", headers=WRITE, json={"items": items})


def test_batch_replay_and_two_marks_same_day(mobile_client, local_client):
    capture, habit = task(), mark(local_client)
    first = sync(mobile_client, [capture, habit])
    assert first.status_code == 200
    assert [r["status"] for r in first.json()["results"]] == ["applied", "applied"]
    again = sync(mobile_client, [capture, habit])
    assert [r["status"] for r in again.json()["results"]] == ["duplicate", "duplicate"]
    other = {**habit, "client_id": str(uuid4())}
    assert sync(mobile_client, [other]).json()["results"][0]["status"] == "kept"
    with closing(get_conn(mobile_client.app.state.settings.app_db_path)) as con:
        assert con.execute("SELECT count(*) FROM task").fetchone()[0] == 1
        assert con.execute("SELECT count(*) FROM habit_record").fetchone()[0] == 1
        assert con.execute("SELECT origin FROM habit_record").fetchone()[0] == "celular"


@pytest.mark.parametrize("delete", [False, True], ids=["correct", "delete"])
def test_pc_correction_and_deletion_win(mobile_client, local_client, delete):
    habit = mark(local_client)
    path = f"/api/time/habits/{habit['habit_id']}/records/{day()}"
    local_client.put(path, headers=LOCAL, json={"result": "minimo"})
    if delete:
        assert local_client.delete(path, headers=LOCAL).status_code == 200
    result = sync(mobile_client, [habit])
    assert result.status_code == 200
    assert result.json()["results"][0]["status"] == "kept"
    with closing(get_conn(mobile_client.app.state.settings.app_db_path)) as con:
        row = con.execute("SELECT result FROM habit_record").fetchone()
        assert (row[0] if row else None) == (None if delete else "minimo")


def test_task_replay_preserves_pc_edit(mobile_client, local_client):
    capture = task()
    payload = {key: value for key, value in capture.items() if key != "kind"}
    saved = local_client.post("/api/time/tasks", headers=LOCAL, json=payload).json()
    local_client.patch(
        f"/api/time/tasks/{saved['id']}",
        headers=LOCAL,
        json={"expected_revision": saved["revision"], "title": "Corrigida no PC"},
    )
    assert sync(mobile_client, [capture]).status_code == 200
    tasks = local_client.get("/api/time/tasks").json()["items"]
    assert len(tasks) == 1
    assert tasks[0]["title"] == "Corrigida no PC"


def test_pc_deletion_of_absent_mark_blocks_delayed_phone(mobile_client, local_client):
    habit = mark(local_client)
    path = f"/api/time/habits/{habit['habit_id']}/records/{day()}"
    assert local_client.delete(path, headers=LOCAL).status_code == 200
    response = sync(mobile_client, [habit])
    assert response.json()["results"][0]["status"] == "kept"
    with closing(get_conn(mobile_client.app.state.settings.app_db_path)) as con:
        assert con.execute("SELECT count(*) FROM habit_record").fetchone()[0] == 0


def test_invalid_item_does_not_block_valid_capture(mobile_client):
    bad = {
        "kind": "habit",
        "client_id": str(uuid4()),
        "habit_id": 999,
        "day": day(),
        "result": "feito",
    }
    response = sync(mobile_client, [bad, task()])
    assert response.status_code == 200
    assert [r["status"] for r in response.json()["results"]] == ["rejected", "applied"]


def test_closed_payload_and_safe_logs(mobile_client, caplog):
    item = {**task(), "amount_cents": 123, "secret": "dummy-private-payload"}
    response = sync(mobile_client, [item])
    assert response.status_code == 422
    assert "dummy-private-payload" not in response.text + caplog.text
    assert sync(mobile_client, [{**task(), "client_id": "bad"}]).status_code == 422
    assert sync(mobile_client, [task()] * 101).status_code == 422


def test_remote_sync_auth_and_root_redirect(mobile_client):
    assert (
        mobile_client.post("/api/mobile/sync", headers=MOBILE, json={"items": []}).status_code
        == 403
    )
    response = mobile_client.get("/", headers=MOBILE, follow_redirects=False)
    assert response.status_code == 307
    assert response.headers["location"] == "/m/hoje"
    assert response.headers["cache-control"] == "no-store"
    assert mobile_client.get("/", headers={"Host": MOBILE["Host"]}).status_code == 403


def test_today_has_habits_and_only_upload_destination_metadata(mobile_client, local_client):
    habit = mark(local_client)
    local_client.post(
        "/api/money/accounts",
        headers=LOCAL,
        json={
            "name": "Destino sintético",
            "kind": "corrente",
            "currency": "BRL",
            "opening_date": day(),
        },
    )
    view = mobile_client.get("/api/rituals/today", headers=MOBILE).json()
    assert view["habits"][0]["id"] == habit["habit_id"]
    assert view["habits"][0]["result"] is None
    assert set(view["upload_destinations"][0]) == {"id", "name", "kind", "currency"}


def test_mobile_migration_upgrade(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "mobile.sql")
    path = tmp_path / "upgrade.db"
    init_db(
        path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    )
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert con.execute("PRAGMA foreign_key_check").fetchone() is None
        assert con.execute("SELECT count(*) FROM mobile_receipt").fetchone()[0] == 0
        assert con.execute("SELECT count(*) FROM mobile_habit_deleted").fetchone()[0] == 0
