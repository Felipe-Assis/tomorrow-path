import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import UTC, datetime
from pathlib import Path
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.db import get_conn, init_db
from app.main import create_app
from app.settings import Settings
from core import clock


@pytest.fixture
def task_client(tmp_path):
    app = create_app(Settings(app_db_path=tmp_path / "tasks.db"))
    with TestClient(
        app,
        base_url="http://127.0.0.1:8792",
        headers={
            "X-TomorrowPath": "1",
            "Origin": "http://127.0.0.1:8792",
        },
    ) as client:
        yield client


def create(client, **fields):
    response = client.post("/api/time/tasks", json={"title": "Separar livros", **fields})
    assert response.status_code == 201
    return response.json()


def test_title_is_enough_and_dates_are_independent(task_client):
    task = create(task_client)
    assert task["state"] == "aberta"
    assert task["revision"] == 1
    for field in ("planned_on", "due_on", "estimate_min", "actual_min", "done_at"):
        assert task[field] is None
    dated = create(task_client, planned_on="2026-10-26", due_on="2026-10-30", estimate_min=25)
    assert dated["planned_on"] == "2026-10-26"
    assert dated["due_on"] == "2026-10-30"


def test_client_id_replay_does_not_duplicate_or_overwrite(task_client):
    client_id = str(uuid4())
    task = create(task_client, client_id=client_id)
    edited = task_client.patch(
        f"/api/time/tasks/{task['id']}",
        json={
            "expected_revision": 1,
            "title": "Separar livros para doar",
            "state": "feita",
        },
    ).json()
    replay = task_client.post(
        "/api/time/tasks",
        json={
            "client_id": client_id,
            "title": "Separar livros",
        },
    )
    assert replay.status_code == 200
    assert replay.json() == edited
    assert task_client.get("/api/time/tasks").json()["total"] == 1


def test_states_revision_and_clear_optional_fields(task_client):
    task = create(task_client, planned_on="2026-10-26", estimate_min=30)
    route = f"/api/time/tasks/{task['id']}"
    done = task_client.patch(
        route, json={"expected_revision": 1, "state": "feita", "actual_min": 0}
    )
    assert done.status_code == 200
    assert done.json()["done_at"].endswith("Z")
    assert done.json()["actual_min"] == 0
    conflict = task_client.patch(route, json={"expected_revision": 1, "title": "Título perdido"})
    assert conflict.status_code == 409
    for revision, state in ((2, "largada"), (3, "aberta")):
        response = task_client.patch(
            route,
            json={
                "expected_revision": revision,
                "state": state,
                "planned_on": None,
                "estimate_min": None,
                "actual_min": None,
            },
        )
        assert response.status_code == 200
        assert response.json()["state"] == state
        assert response.json()["done_at"] is None
        assert response.json()["planned_on"] is None
    assert (
        task_client.patch("/api/time/tasks/999", json={"expected_revision": 1}).status_code == 404
    )


@pytest.mark.parametrize("state", ["aberta", "largada"])
def test_undo_preserves_original_completion(task_client, monkeypatch, state):
    now = datetime(2026, 11, 23, 2, 50, 0, 456789, tzinfo=UTC)
    monkeypatch.setattr(clock, "now", lambda tz: now.astimezone(tz))
    task = create(task_client)
    route = f"/api/time/tasks/{task['id']}"
    done = task_client.patch(route, json={"expected_revision": 1, "state": "feita"}).json()
    assert done["done_at"] == "2026-11-23T02:50:00.456789Z"

    now = datetime(2026, 11, 26, 14, tzinfo=UTC)
    changed = task_client.patch(route, json={"expected_revision": 2, "state": state}).json()
    assert changed["done_at"] is None
    undo = {"state": "feita", "restore_done_at": "2026-11-22T23:50:00.456789-03:00"}
    conflict = task_client.patch(route, json={"expected_revision": 2, **undo})
    assert conflict.status_code == 409
    restored = task_client.patch(route, json={"expected_revision": changed["revision"], **undo})
    assert restored.status_code == 200
    assert restored.json()["done_at"] == done["done_at"]
    assert restored.json()["revision"] == changed["revision"] + 1


def test_restore_requires_an_in_range_timestamp_and_a_transition_to_done(task_client, monkeypatch):
    now = datetime(2026, 11, 23, 9, tzinfo=UTC)
    monkeypatch.setattr(clock, "now", lambda tz: now.astimezone(tz))
    task = create(task_client)
    route = f"/api/time/tasks/{task['id']}"
    now = datetime(2026, 11, 24, 9, tzinfo=UTC)
    for state, timestamp in [
        ("feita", "2026-11-22T09:00:00Z"),
        ("feita", "2026-11-24T08:00:00Z"),
        ("feita", "2026-11-23T09:00:00"),
        ("largada", task["created_at"]),
    ]:
        response = task_client.patch(
            route, json={"expected_revision": 1, "state": state, "restore_done_at": timestamp}
        )
        assert response.status_code == 422
    done = task_client.patch(route, json={"expected_revision": 1, "state": "feita"}).json()
    assert done["done_at"] == "2026-11-24T09:00:00Z"
    rewrite = task_client.patch(
        route,
        json={"expected_revision": 2, "state": "feita", "restore_done_at": task["created_at"]},
    )
    assert rewrite.status_code == 422


def test_list_filters_pagination_and_get_never_writes(task_client):
    first = create(task_client, planned_on="2026-10-26", due_on="2026-10-30")
    create(task_client, planned_on="2026-10-27")
    create(task_client)
    path = task_client.app.state.settings.app_db_path
    with closing(get_conn(path)) as con:
        before = list(con.iterdump())
    page = task_client.get(
        "/api/time/tasks", params={"planned_on": "2026-10-26", "state": "aberta"}
    ).json()
    assert page["items"] == [first]
    assert page["total"] == 1
    assert task_client.get("/api/time/tasks?due_on=2026-10-30").json()["items"] == [first]
    assert task_client.get("/api/time/tasks?unscheduled=true").json()["total"] == 1
    page = task_client.get("/api/time/tasks?limit=1&offset=1").json()
    assert len(page["items"]) == 1
    assert page["total"] == 3
    with closing(get_conn(path)) as con:
        assert list(con.iterdump()) == before


@pytest.mark.parametrize(
    "fields",
    [
        {"title": "   "},
        {"title": "x" * 501},
        {"title": None},
        {"title": 7},
        {"planned_on": "2026-02-30"},
        {"due_on": "2026-10-26T00:00:00Z"},
        {"estimate_min": -1},
        {"estimate_min": 0},
        {"estimate_min": True},
        {"estimate_min": 1.5},
        {"actual_min": -1},
        {"estimate_min": 9007199254740992},
        {"client_id": "not-a-uuid"},
        {"state": "invalid"},
        {"unexpected": "private-synthetic"},
    ],
)
def test_invalid_input_is_safe(task_client, fields, caplog):
    response = task_client.post("/api/time/tasks", json={"title": "private-synthetic", **fields})
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}
    assert "private-synthetic" not in response.text + caplog.text


@pytest.mark.parametrize("fields", [{"state": None}, {"title": None}, {"expected_revision": 0}])
def test_patch_rejects_null_required_fields(task_client, fields):
    task = create(task_client)
    response = task_client.patch(
        f"/api/time/tasks/{task['id']}", json={"expected_revision": 1, **fields}
    )
    assert response.status_code == 422


def test_upgrade_preserves_foundation_and_constraints(tmp_path):
    path = tmp_path / "upgrade.db"
    foundation = Path("app/migrations/pending/foundation.sql").read_text(encoding="utf-8")
    init_db(path, migrations=[(1, foundation)])
    with closing(get_conn(path)) as con:
        con.execute("INSERT INTO job (kind,dedup_key,status) VALUES ('test','synthetic','queued')")
        con.commit()
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM job").fetchone()[0] == 1
        assert con.execute("SELECT COUNT(*) FROM task").fetchone()[0] == 0
        assert con.execute("PRAGMA foreign_keys").fetchone()[0] == 1
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO task (title,client_id,state,created_at,updated_at) "
                "VALUES ('x','x','bad','x','x')"
            )


def test_concurrent_replay_creates_only_one_task(tmp_path):
    from app.services.time.tasks import TaskCreate, create_task

    path = tmp_path / "concurrent.db"
    init_db(path)
    payload = TaskCreate(title="Conferir documentos sintéticos", client_id=uuid4())
    with ThreadPoolExecutor(max_workers=2) as executor:
        results = list(executor.map(lambda _: create_task(path, payload), range(2)))
    assert sum(created for _, created in results) == 1
    assert results[0][0] == results[1][0]


def test_logs_do_not_include_task_payload(task_client, caplog):
    import logging

    with caplog.at_level(logging.DEBUG):
        task = create(task_client, title="título-sintético-reservado")
        route = f"/api/time/tasks/{task['id']}"
        assert (
            task_client.patch(
                route,
                json={
                    "expected_revision": 1,
                    "title": "outro-título-reservado",
                },
            ).status_code
            == 200
        )
        conflict = task_client.patch(
            route,
            json={
                "expected_revision": 1,
                "title": "conteúdo-do-conflito",
            },
        )
        assert conflict.status_code == 409
    for value in ("título-sintético-reservado", "outro-título-reservado", "conteúdo-do-conflito"):
        assert value not in caplog.text + conflict.text


@pytest.mark.parametrize("column,value", [("estimate_min", 1.5), ("actual_min", 0.5)])
def test_database_rejects_fractional_minutes(task_client, column, value):
    task = create(task_client)
    with closing(get_conn(task_client.app.state.settings.app_db_path)) as con:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(f"UPDATE task SET {column}=? WHERE id=?", (value, task["id"]))
