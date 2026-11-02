"""Celular, proposta e Google Tasks criam a tarefa pela mesma inserção (C-1)."""

from contextlib import closing
from datetime import datetime
from uuid import uuid4
from zoneinfo import ZoneInfo

import pytest
from fastapi.testclient import TestClient

import app.routers.mobile as mobile_router
import app.services.reviews.inbox as inbox
import app.services.time.google_tasks as google_tasks
from app.db import get_conn
from app.main import create_app
from app.services.time import tasks
from app.settings import Settings
from tests.mcp.test_proposals import TASK, call, decide, enable, proposals
from tests.test_google_api import connect
from tests.test_google_tasks_api import BASE
from tests.test_google_tasks_api import client as client
from tests.test_google_tasks_api import db_path as db_path
from tests.test_google_tasks_api import enable as enable_google
from tests.test_google_tasks_api import google as google
from tests.test_google_tasks_api import tasks_google as tasks_google
from tests.test_mobile_security import LOCAL
from tests.test_mobile_security import local_client as local_client
from tests.test_mobile_security import mobile_client as mobile_client
from tests.test_mobile_sync import sync
from tests.test_money_api import HEADERS


def add_area(path, name, archived=0):
    with closing(get_conn(path)) as con, con:
        return con.execute(
            "INSERT INTO life_area(name,archived) VALUES(?,?)", (name, archived)
        ).lastrowid


@pytest.fixture
def spy(monkeypatch):
    calls = []
    real = tasks.insert_task

    def wrapped(con, body, **kwargs):
        calls.append(body.client_id)
        return real(con, body, **kwargs)

    for module in (mobile_router, inbox, google_tasks):
        monkeypatch.setattr(module, "insert_task", wrapped)
    return calls


def test_insert_refuses_archived_area(local_client):
    path = local_client.app.state.settings.app_db_path
    area = add_area(path, "Arquivada", archived=1)
    response = local_client.post(
        "/api/time/tasks", headers=LOCAL, json={"title": "Sintética", "area_id": area}
    )
    assert response.status_code == 422
    assert response.json() == {"code": "area_archived", "message": "Essa área está arquivada."}
    assert local_client.get("/api/time/tasks").json()["total"] == 0


def test_mobile_creates_through_insert_task_and_repeats_existing(mobile_client, local_client, spy):
    capture = {"kind": "task", "client_id": str(uuid4()), "title": "Do celular"}
    assert sync(mobile_client, [capture]).json()["results"][0]["status"] == "applied"
    assert [str(c) for c in spy] == [capture["client_id"]]
    saved = local_client.get("/api/time/tasks").json()["items"]
    assert [(t["title"], t["source"]) for t in saved] == [("Do celular", "local")]
    # O mesmo client_id vindo de outro caminho devolve a tarefa existente.
    other = {"kind": "task", "client_id": str(uuid4()), "title": "Original"}
    body = {k: v for k, v in other.items() if k != "kind"}
    assert local_client.post("/api/time/tasks", headers=LOCAL, json=body).status_code == 201
    assert sync(mobile_client, [{**other, "title": "Outra"}]).json()["results"][0]["status"] == (
        "duplicate"
    )
    titles = {t["title"] for t in local_client.get("/api/time/tasks").json()["items"]}
    assert titles == {"Do celular", "Original"}


def test_proposal_creates_through_insert_task_and_refuses_archived_area(tmp_path, spy):
    path = tmp_path / "app.db"
    with TestClient(
        create_app(Settings(app_db_path=path)), base_url="http://127.0.0.1:8792"
    ) as api:
        enable(path)
        area = add_area(path, "Casa")
        assert not call(path, "propor_tarefa", {**TASK, "area_id": "Casa"}).is_error
        item = proposals(api)[0]
        assert decide(api, item).status_code == 200
        assert len(spy) == 1
        saved = api.get("/api/time/tasks").json()["items"]
        assert [(t["title"], t["area_id"]) for t in saved] == [(TASK["titulo"], area)]
        # Área arquivada depois da proposta: nada é criado.
        assert not call(path, "propor_tarefa", {**TASK, "area_id": "Casa"}).is_error
        with closing(get_conn(path)) as con, con:
            con.execute("UPDATE life_area SET archived=1 WHERE id=?", (area,))
        again = proposals(api)[0]
        assert decide(api, again).status_code == 409
        assert api.get("/api/time/tasks").json()["total"] == 1


def test_google_due_becomes_planned_and_reimport_keeps_moved_date(
    client, db_path, tasks_google, spy
):
    connect(client)
    assert enable_google(client)[1]
    tasks_google["rows"] = [
        {
            "id": "with-due",
            "title": "Com prazo",
            "status": "needsAction",
            "due": "2026-10-30T00:00:00Z",
        },
        {"id": "no-due", "title": "Sem prazo", "status": "needsAction"},
    ]
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 200
    assert len(spy) == 4  # duas listas sintéticas, duas tarefas em cada
    rows = {t["title"]: t for t in client.get("/api/time/tasks").json()["items"]}
    assert rows["Com prazo"]["planned_on"] == "2026-10-30"
    assert rows["Com prazo"]["due_on"] == "2026-10-30"
    assert rows["Com prazo"]["source"] == "google_tasks"
    assert rows["Sem prazo"]["planned_on"] is None
    moved = client.patch(
        f"/api/time/tasks/{rows['Com prazo']['id']}",
        headers=HEADERS,
        json={"expected_revision": 1, "planned_on": "2026-11-05"},
    )
    assert moved.status_code == 200
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 0
    after = {t["id"]: t for t in client.get("/api/time/tasks").json()["items"]}
    assert after[rows["Com prazo"]["id"]]["planned_on"] == "2026-11-05"
    with closing(get_conn(db_path)) as con:
        assert (
            con.execute(
                "SELECT COUNT(*) FROM task WHERE source='google_tasks' AND external_id IS NOT NULL"
            ).fetchone()[0]
            == 4
        )


def test_google_task_due_today_shows_in_today(client, tasks_google):
    today = datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()
    connect(client)
    assert enable_google(client)[1]
    tasks_google["rows"] = [
        {"id": "today", "title": "Prazo hoje", "status": "needsAction", "due": f"{today}T00:00:00Z"}
    ]
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 200
    view = client.get("/api/rituals/today")
    assert view.status_code == 200, view.text
    assert "Prazo hoje" in [t["title"] for t in view.json()["tasks"]]
