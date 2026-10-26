import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from decimal import Decimal
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.goals.store import snapshot_link
from app.settings import Settings
from core.goals.model import Link


@pytest.fixture
def client(tmp_path):
    with TestClient(
        create_app(Settings(app_db_path=tmp_path / "goals.db")),
        base_url="http://127.0.0.1:8792",
        headers={"X-TomorrowPath": "1", "Origin": "http://127.0.0.1:8792"},
    ) as value:
        yield value


def post(client, route, **body):
    response = client.post("/api" + route, json=body)
    assert response.status_code == 201, response.text
    return response.json()


def goal(client, **fields):
    area = post(client, "/goals/areas", name="Lazer")
    return post(
        client,
        "/goals",
        **{
            "area_id": area["id"],
            "title": "Ler livros",
            "unit": "livro",
            "target": "24",
            "start_date": "2026-01-01",
            "remaining_minutes": 0,
            **fields,
        },
    )


def test_area_goal_etapa_and_task_habit_links(client):
    item = goal(client)
    step = post(client, f"/goals/{item['id']}/milestones", title="Seis livros", target="6")
    task = post(client, "/time/tasks", title="Escolher livro", area_id=item["area_id"])
    habit = post(client, "/time/habits", name="Ler", frequency_n=1, frequency_days=1)
    for kind, target in (("tarefa", task), ("habito", habit)):
        link = post(
            client,
            f"/goals/{item['id']}/links",
            kind=kind,
            **{f"{'task' if kind == 'tarefa' else 'habit'}_id": target["id"]},
            milestone_id=step["id"],
            role="apoio",
        )
        assert link["milestone_id"] == step["id"]
    detail = client.get(f"/api/goals/{item['id']}").json()
    assert len(detail["milestones"]) == 1
    assert len(detail["links"]) == 2
    assert detail["current_progress"] is None
    assert "marco" not in client.get("/api/openapi.json").text.lower()


def test_link_rejects_wrong_goal_multiple_targets_and_second_primary(client):
    first, second = goal(client), goal(client)
    step = post(client, f"/goals/{first['id']}/milestones", title="Etapa")
    task = post(client, "/time/tasks", title="Ler")
    route = f"/goals/{second['id']}/links"
    bad = client.post(
        "/api" + route, json={"kind": "tarefa", "task_id": task["id"], "milestone_id": step["id"]}
    )
    assert bad.status_code == 422
    post(client, route, kind="tarefa", task_id=task["id"])
    assert (
        client.post(
            f"/api/goals/{first['id']}/links", json={"kind": "tarefa", "task_id": task["id"]}
        ).status_code
        == 409
    )
    assert (
        client.post(
            "/api" + route, json={"kind": "tarefa", "task_id": task["id"], "habit_id": 1}
        ).status_code
        == 422
    )
    assert client.post("/api" + route, json={"kind": "tarefa", "task_id": 999}).status_code == 404


def test_state_events_atomic_immutable_and_idempotent(client):
    item = goal(client)
    route = f"/api/goals/{item['id']}"
    for revision, state in enumerate(("pausada", "ativa", "desisti"), 1):
        body = {"expected_revision": revision, "state": state, "operation_id": str(uuid4())}
        response = client.patch(route, json=body)
        assert response.status_code == 200
        assert response.json()["state"] == state
        assert client.patch(route, json=body).status_code == 200
    history = client.get(route + "/history").json()
    assert [event["to_state"] for event in history["events"]] == ["pausada", "ativa", "desisti"]
    assert client.patch(route, json={"expected_revision": 1, "title": "Antigo"}).status_code == 409
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("DELETE FROM goal_state_event")
        con.rollback()
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE goal_state_event SET to_state='ativa'")


def test_progress_absolute_deduplicated_correction_and_unknown(client):
    item = goal(client)
    route = f"/goals/{item['id']}"
    first = post(
        client,
        route + "/progress",
        value="19",
        unit="livro",
        source_key="manual:1",
        observed_at="2026-10-24T12:00:00Z",
    )
    assert (
        client.post(
            "/api" + route + "/progress",
            json={
                "value": "19",
                "unit": "livro",
                "source_key": "manual:1",
                "observed_at": "2026-10-24T12:00:00Z",
            },
        ).status_code
        == 200
    )
    post(
        client,
        route + "/progress",
        value="20",
        unit="livro",
        source_key="manual:2",
        observed_at="2026-10-25T12:00:00Z",
        supersedes_id=first["id"],
    )
    detail = client.get("/api" + route).json()
    assert Decimal(detail["current_progress"]["value"]) == 20
    assert len(client.get("/api" + route + "/history").json()["observations"]) == 2
    for fields in ({"unit": "jogo"}, {"supersedes_id": 999}, {"quality": "unknown"}):
        assert (
            client.post(
                "/api" + route + "/progress",
                json={
                    "value": "5",
                    "unit": "livro",
                    "source_key": str(uuid4()),
                    "observed_at": "2026-10-26T12:00:00Z",
                    **fields,
                },
            ).status_code
            == 422
        )
    post(
        client,
        route + "/progress",
        value=None,
        unit="livro",
        source_key="manual:3",
        quality="unknown",
        observed_at="2026-10-26T12:00:00Z",
    )
    assert client.get("/api" + route).json()["current_progress"]["value"] is None
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE goal_progress SET value='100'")
        con.rollback()
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("DELETE FROM goal_progress")


@pytest.mark.parametrize(
    "fields",
    [
        {"unit": "personalizada"},
        {"remaining_minutes": None},
        {"target": "NaN"},
        {"target": "0"},
        {"remaining_cents": 1.5},
        {"remaining_minutes": -1},
        {"title": " "},
        {"area_id": 999},
        {"due_date": "2025-01-01"},
    ],
)
def test_invalid_goal_safe(client, fields, caplog):
    area = post(client, "/goals/areas", name="Lazer")
    response = client.post(
        "/api/goals",
        json={
            "area_id": area["id"],
            "title": "private-synthetic",
            "unit": "livro",
            "target": "24",
            "start_date": "2026-01-01",
            "remaining_minutes": 0,
            **fields,
        },
    )
    assert response.status_code in (404, 422)
    assert set(response.json()) == {"code", "message"}
    assert "private-synthetic" not in response.text + caplog.text


def test_kurosawa_four_of_ten_removal_warning_and_abandoned_denominator(client):
    listing = post(client, "/lists", title="Clássicos do Kurosawa", domain="filme")
    route = f"/lists/{listing['id']}"
    items = [
        post(
            client,
            route + "/items",
            title=f"Filme {i}",
            state="concluido" if i < 4 else "desisti" if i == 4 else "quero",
        )
        for i in range(10)
    ]
    detail = client.get("/api" + route).json()
    assert detail["progress"] == {"completed": 4, "total": 10, "abandoned": 1, "percent": "40"}
    delete = f"/api{route}/items/{items[-1]['id']}"
    response = client.delete(delete)
    assert response.status_code == 409
    assert response.json()["code"] == "denominator_changes"
    assert "denominador" in response.json()["message"]
    assert client.get("/api" + route).json()["progress"]["total"] == 10
    assert client.delete(delete + "?confirm_scope_change=true").status_code == 204
    assert client.get("/api" + route).json()["progress"]["total"] == 9


def test_gets_never_write_and_archive_edit_routes(client):
    item = goal(client)
    listing = post(client, "/lists", title="Cursos", domain="curso")
    row = post(client, f"/lists/{listing['id']}/items", title="Curso", total="10", unit="aula")
    result = client.patch(
        f"/api/lists/{listing['id']}/items/{row['id']}",
        json={"expected_revision": 1, "state": "concluido", "progress": "10"},
    )
    assert result.status_code == 200
    assert result.json()["completed_at"] is not None
    for route, expected in ((f"/goals/areas/{item['area_id']}", 1), (f"/lists/{listing['id']}", 3)):
        assert (
            client.patch(
                "/api" + route, json={"expected_revision": expected, "archived": True}
            ).status_code
            == 200
        )
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        before = list(con.iterdump())
    for route in (
        "/goals",
        "/goals/areas",
        f"/goals/{item['id']}",
        f"/goals/{item['id']}/history",
        "/lists",
        f"/lists/{listing['id']}",
    ):
        assert client.get("/api" + route).status_code == 200
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert list(con.iterdump()) == before


def test_upgrade_goals_preserves_tasks_and_habits(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, file in _MIGRATIONS if file.name == "goals.sql")
    previous = [(n, file.read_text(encoding="utf-8")) for n, file in _MIGRATIONS if n < version]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO task(client_id,title,created_at,updated_at) VALUES (?,?,?,?)",
            (str(uuid4()), "Ler", "2026-10-26", "2026-10-26"),
        )
        con.execute(
            "INSERT INTO habit(name,frequency_n,frequency_days,period_anchor,frequency_segments,"
            "start_date,created_at,updated_at) VALUES ('Ler',1,1,'2026-10-26','[]',"
            "'2026-10-26','2026-10-26','2026-10-26')"
        )
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        assert con.execute("SELECT title,area_id FROM task").fetchone()["area_id"] is None
        assert con.execute("SELECT COUNT(*) FROM life_area").fetchone()[0] == 0
        assert con.execute("SELECT name FROM habit").fetchone()[0] == "Ler"
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE task SET area_id=999")


def test_task_area_is_optional_validated_clearable_and_preserves_replay(client):
    area = post(client, "/goals/areas", name="Casa")
    task = post(client, "/time/tasks", title="Organizar", area_id=area["id"])
    route = f"/api/time/tasks/{task['id']}"
    assert task["area_id"] == area["id"]
    assert client.patch(route, json={"expected_revision": 1, "area_id": 999}).status_code == 404
    cleared = client.patch(route, json={"expected_revision": 1, "area_id": None}).json()
    assert cleared["area_id"] is None
    replay = client.post(
        "/api/time/tasks",
        json={"client_id": task["client_id"], "title": "Organizar", "area_id": area["id"]},
    )
    assert replay.json() == cleared
    assert post(client, "/time/tasks", title="Sem área")["area_id"] is None
    for area_id in (-1, 0, True, "1", 1.5):
        assert (
            client.post(
                "/api/time/tasks", json={"title": "Organizar", "area_id": area_id}
            ).status_code
            == 422
        )


def test_linked_list_snapshots_are_absolute_and_support_never_counts(client):
    item = goal(client, unit="filme", target="10", progress_source="lista")
    listing = post(client, "/lists", title="Clássicos", domain="filme")
    other = post(client, "/lists", title="Apoio", domain="filme")
    post(
        client, f"/goals/{item['id']}/links", kind="lista", list_id=listing["id"], role="progresso"
    )
    post(client, f"/goals/{item['id']}/links", kind="lista", list_id=other["id"], role="apoio")
    for i in range(4):
        post(client, f"/lists/{listing['id']}/items", title=f"Filme {i}", state="concluido")
    post(client, f"/lists/{other['id']}/items", title="Outro filme", state="concluido")
    detail = client.get(f"/api/goals/{item['id']}").json()
    assert Decimal(detail["current_progress"]["value"]) == 4
    assert len(client.get(f"/api/goals/{item['id']}/history").json()["observations"]) == 5
    step = post(client, f"/goals/{item['id']}/milestones", title="Quatro filmes")
    assert (
        client.patch(
            f"/api/goals/{item['id']}/milestones/{step['id']}",
            json={"expected_revision": 1, "done_at": "2026-10-26T12:00:00Z"},
        ).status_code
        == 200
    )
    assert Decimal(client.get(f"/api/goals/{item['id']}").json()["current_progress"]["value"]) == 4
    assert (
        client.post(
            f"/api/goals/{item['id']}/links",
            json={"kind": "lista", "list_id": listing["id"], "role": "progresso"},
        ).status_code
        == 409
    )


def test_progress_same_key_changed_value_conflicts_and_concurrent_replay_is_once(client):
    item = goal(client)
    route = f"/api/goals/{item['id']}/progress"
    body = {
        "value": "19",
        "unit": "livro",
        "source_key": "manual:concurrent",
        "observed_at": "2026-10-24T12:00:00Z",
    }
    with ThreadPoolExecutor(max_workers=2) as pool:
        statuses = list(pool.map(lambda _: client.post(route, json=body).status_code, range(2)))
    assert sorted(statuses) == [200, 201]
    assert client.post(route, json={**body, "value": "20"}).status_code == 409
    assert len(client.get(f"/api/goals/{item['id']}/history").json()["observations"]) == 1


def test_state_failure_rolls_back_event_and_active_cost_is_required(client):
    item = goal(client)
    route = f"/api/goals/{item['id']}"
    body = {
        "expected_revision": 1,
        "state": "pausada",
        "area_id": 999,
        "operation_id": str(uuid4()),
    }
    assert client.patch(route, json=body).status_code == 404
    assert client.get(route + "/history").json()["events"] == []
    assert client.get(route).json()["state"] == "ativa"
    assert (
        client.patch(route, json={"expected_revision": 1, "remaining_minutes": None}).status_code
        == 422
    )
    assert client.patch(route, json={"expected_revision": 1, "state": "pausada"}).status_code == 422
    assert client.patch(route, json={"expected_revision": 1, "state": None}).status_code == 422


def test_empty_list_unknown_percent_and_list_item_counts_validation(client):
    listing = post(client, "/lists", title="Cursos", domain="curso")
    route = f"/api/lists/{listing['id']}"
    assert client.get(route).json()["progress"]["percent"] is None
    assert (
        client.post(
            route + "/items",
            json={"title": "Curso", "progress": "11", "total": "10", "unit": "aula"},
        ).status_code
        == 422
    )
    assert (
        client.post(route + "/items", json={"title": "Curso", "progress": "1"}).status_code == 422
    )


def test_money_measure_rejects_float_and_keeps_integer_cents(client):
    area = post(client, "/goals/areas", name="Casa")
    body = {
        "area_id": area["id"],
        "title": "Reserva",
        "unit": "BRL",
        "target": 100.0,
        "start_date": "2026-01-01",
        "remaining_cents": 0,
    }
    assert client.post("/api/goals", json=body).status_code == 422
    body["target"] = "10000"
    response = client.post("/api/goals", json=body)
    assert response.status_code == 201
    assert response.json()["target"] == "10000"
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert (
            con.execute(
                "SELECT typeof(target) FROM goal WHERE id=?", (response.json()["id"],)
            ).fetchone()[0]
            == "integer"
        )
    assert client.post("/api/goals", json={**body, "target": "9007199254740992"}).status_code == 422


def test_unit_change_preserves_existing_etapa_measure(client):
    item = goal(client, unit="minuto", target="100")
    post(client, f"/goals/{item['id']}/milestones", title="Primeira etapa", target="1.5")
    response = client.patch(
        f"/api/goals/{item['id']}", json={"expected_revision": 1, "unit": "BRL"}
    )
    assert response.status_code == 409
    assert client.get(f"/api/goals/{item['id']}").json()["unit"] == "minuto"


def test_recreated_item_gets_new_source_and_preserves_past_observations(client):
    item = goal(client, unit="filme", target="10", progress_source="lista")
    listing = post(client, "/lists", title="Clássicos", domain="filme")
    route = f"/lists/{listing['id']}/items"
    first = post(client, route, title="Primeiro filme", state="concluido")
    link = post(
        client,
        f"/goals/{item['id']}/links",
        kind="item_lista",
        list_item_id=first["id"],
        role="progresso",
    )
    assert client.delete(f"/api{route}/{first['id']}?confirm_scope_change=true").status_code == 409
    assert client.delete(f"/api/goals/{item['id']}/links/{link['id']}").status_code == 204
    assert client.get(f"/api/lists/{listing['id']}").json()["progress"]["completed"] == 1
    assert client.delete(f"/api{route}/{first['id']}?confirm_scope_change=true").status_code == 204
    second = post(client, route, title="Segundo filme")
    post(
        client,
        f"/goals/{item['id']}/links",
        kind="item_lista",
        list_item_id=second["id"],
        role="progresso",
    )
    detail = client.get(f"/api/goals/{item['id']}").json()
    assert Decimal(detail["current_progress"]["value"]) == 0
    history = client.get(f"/api/goals/{item['id']}/history").json()["observations"]
    assert [Decimal(observation["value"]) for observation in history] == [1, 0]
    assert first["id"] != second["id"]


@pytest.mark.parametrize("kind", ["lista", "item_lista"])
def test_manual_source_key_cannot_hide_list_snapshot(client, kind):
    item = goal(client, unit="filme", target="10", progress_source="lista")
    listing = post(client, "/lists", title="Clássicos", domain="filme")
    if kind == "lista":
        destination = {"list_id": listing["id"]}
        prefix = f"list:{listing['id']}"
    else:
        entry = post(client, f"/lists/{listing['id']}/items", title="Filme")
        destination = {"list_item_id": entry["id"]}
        prefix = f"item:{entry['id']}"
    link = post(client, f"/goals/{item['id']}/links", kind=kind, role="progresso", **destination)
    response = client.post(
        f"/api/goals/{item['id']}/progress",
        json={
            "value": "9",
            "unit": "filme",
            "source_key": f"{prefix}:revision:2:link:{link['id']}",
            "observed_at": "2026-10-26T12:00:00Z",
        },
    )
    if kind == "lista":
        post(client, f"/lists/{listing['id']}/items", title="Filme", state="concluido")
    else:
        assert (
            client.patch(
                f"/api/lists/{listing['id']}/items/{entry['id']}",
                json={"expected_revision": 1, "state": "concluido"},
            ).status_code
            == 200
        )
    current = client.get(f"/api/goals/{item['id']}").json()["current_progress"]
    assert current["value"] == "1"
    assert response.status_code == 422
    assert len(client.get(f"/api/goals/{item['id']}/history").json()["observations"]) == 2


@pytest.mark.parametrize("source,value", [("manual", "9"), ("lista", "9")])
def test_snapshot_conflict_rolls_back_list_change(client, source, value):
    item = goal(client, unit="filme", target="10", progress_source="lista")
    listing = post(client, "/lists", title="Clássicos", domain="filme")
    link = post(
        client, f"/goals/{item['id']}/links", kind="lista", list_id=listing["id"], role="progresso"
    )
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        con.execute(
            "INSERT INTO goal_progress(goal_id,observed_at,value,unit,source,quality,source_key) "
            "VALUES (?, '2026-10-26T12:00:00+00:00', ?, 'filme', ?, 'measured', ?)",
            (item["id"], value, source, f"list:{listing['id']}:revision:2:link:{link['id']}"),
        )
        con.commit()
    response = client.post(
        f"/api/lists/{listing['id']}/items", json={"title": "Filme", "state": "concluido"}
    )
    assert response.status_code == 409
    assert response.json()["code"] == "source_conflict"
    detail = client.get(f"/api/lists/{listing['id']}").json()
    assert detail["items"] == []
    assert detail["revision"] == 1


def test_repeated_list_snapshot_preserves_original_observation(client):
    item = goal(client, unit="filme", target="10", progress_source="lista")
    listing = post(client, "/lists", title="Clássicos", domain="filme")
    link = post(
        client, f"/goals/{item['id']}/links", kind="lista", list_id=listing["id"], role="progresso"
    )
    route = f"/api/goals/{item['id']}/history"
    before = client.get(route).json()
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        snapshot_link(con, Link.model_validate(link))
        con.commit()
    assert client.get(route).json() == before


def test_corrections_with_earlier_dates_replace_current_observation(client):
    item = goal(client)
    route = f"/goals/{item['id']}"
    previous = None
    observations = []
    for key, value, day in (
        ("old", "19", 25),
        ("corrected", "18", 24),
        ("corrected-again", "17", 23),
    ):
        current = post(
            client,
            route + "/progress",
            value=value,
            unit="livro",
            source_key=key,
            observed_at=f"2026-10-{day}T12:00:00Z",
            supersedes_id=previous,
        )
        observations.append(current)
        assert client.get("/api" + route).json()["current_progress"] == current
        previous = current["id"]
    assert client.get("/api" + route + "/history").json()["observations"] == observations


@pytest.mark.parametrize("observed_at", ["0001-01-01T00:00:00+01:00", "9999-12-31T23:59:59-01:00"])
def test_unrepresentable_utc_observation_returns_validation_error(client, observed_at, caplog):
    item = goal(client)
    response = client.post(
        f"/api/goals/{item['id']}/progress",
        json={"value": "1", "unit": "livro", "source_key": "edge", "observed_at": observed_at},
    )
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}
    assert observed_at not in response.text + caplog.text
    assert client.get(f"/api/goals/{item['id']}/history").json()["observations"] == []


@pytest.mark.parametrize("unit,invalid", [("BRL", 0.5), ("BRL", "100"), ("livro", 100)])
@pytest.mark.parametrize("operation", ["insert", "update"])
def test_milestone_measure_storage_matches_goal_unit(client, unit, invalid, operation):
    item = goal(client, unit=unit, target="10000")
    step = post(client, f"/goals/{item['id']}/milestones", title="Etapa", target="100")
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert con.execute(
            "SELECT typeof(target) FROM milestone WHERE id=?", (step["id"],)
        ).fetchone()[0] == ("integer" if unit == "BRL" else "text")
        with pytest.raises(sqlite3.IntegrityError):
            if operation == "insert":
                con.execute(
                    "INSERT INTO milestone(goal_id,title,target) VALUES (?, 'Etapa', ?)",
                    (item["id"], invalid),
                )
            else:
                con.execute("UPDATE milestone SET target=? WHERE id=?", (invalid, step["id"]))


@pytest.mark.parametrize("operation", ["change_goal", "change_unit"])
def test_milestone_storage_guard_survives_parent_changes(client, operation):
    item = goal(client, unit="livro", target="10000")
    other = goal(client, unit="BRL", target="10000")
    step = post(client, f"/goals/{item['id']}/milestones", title="Etapa", target="100")
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        with pytest.raises(sqlite3.IntegrityError):
            if operation == "change_goal":
                con.execute("UPDATE milestone SET goal_id=? WHERE id=?", (other["id"], step["id"]))
            else:
                con.execute(
                    "UPDATE goal SET unit='BRL',target=10000,initial_value=0,tolerance=0 "
                    "WHERE id=?",
                    (item["id"],),
                )
        con.rollback()
        con.execute("UPDATE milestone SET target=NULL WHERE id=?", (step["id"],))
        con.execute("UPDATE milestone SET goal_id=? WHERE id=?", (other["id"], step["id"]))
