"""Fila do celular: banco descartável, sem rede ou dados do dono."""

import asyncio
import json
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import datetime
from threading import Barrier
from uuid import uuid4
from zoneinfo import ZoneInfo

import httpx
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.routers.time_habits import get_today
from tests.test_mobile_security import LOCAL, MOBILE, WRITE
from tests.test_mobile_security import local_client as local_client
from tests.test_mobile_security import mobile_client as mobile_client
from tests.test_routine_import_api import TODAY, commit, preview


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


def test_delayed_phone_mark_cannot_reach_replacement_habit(mobile_client, local_client):
    mobile_client.app.dependency_overrides[get_today] = lambda: TODAY
    local_client.headers.update(LOCAL)
    content = "Hábito*;Vezes;A cada (dias)\nCaminhar;1;1\n".encode()
    sha = preview(local_client, content, "habitos.csv")["preview_sha256"]
    imported = commit(local_client, content, sha, "habitos.csv")
    assert imported.status_code == 200, imported.text
    batch_id = imported.json()["batch_id"]
    today = mobile_client.get("/api/rituals/today", headers=MOBILE).json()
    [habit] = today["habits"]
    queued = {
        "kind": "habit",
        "client_id": str(uuid4()),
        "habit_id": habit["id"],
        "day": TODAY.isoformat(),
        "result": "feito",
    }

    undone = local_client.delete(f"/api/routine-import/batches/{batch_id}")
    assert undone.json() == {"removed": 1}
    created = local_client.post("/api/time/habits", json={"name": "Ler"})
    assert created.status_code == 201, created.text

    response = sync(mobile_client, [queued])
    assert response.status_code == 200, response.text
    with closing(get_conn(mobile_client.app.state.settings.app_db_path)) as con:
        assert con.execute("SELECT count(*) FROM habit_record").fetchone()[0] == 0
    [result] = response.json()["results"]
    assert (result["status"], result["code"]) == ("rejected", "habit_not_found")


def test_task_due_date_is_optional_and_checked(mobile_client, local_client):
    # Fila gravada antes do prazo existir: o corpo antigo continua valendo.
    old = {**task(), "title": "Sem prazo", "planned_on": "2026-10-30", "estimate_min": 15}
    new = {**task(), "title": "Com prazo", "planned_on": "2026-10-28", "due_on": "2026-10-30"}
    empty = {**task(), "title": "Prazo nulo", "due_on": None}
    response = sync(mobile_client, [old, new, empty])
    assert [r["status"] for r in response.json()["results"]] == ["applied"] * 3
    saved = {t["title"]: t for t in local_client.get("/api/time/tasks").json()["items"]}
    assert {title: (t["planned_on"], t["due_on"]) for title, t in saved.items()} == {
        "Sem prazo": ("2026-10-30", None),
        "Com prazo": ("2026-10-28", "2026-10-30"),
        "Prazo nulo": (None, None),
    }
    # O reenvio não troca o prazo que já entrou.
    again = sync(mobile_client, [{**new, "due_on": "2026-11-30"}])
    assert again.json()["results"][0]["status"] == "duplicate"
    saved = {t["title"]: t for t in local_client.get("/api/time/tasks").json()["items"]}
    assert saved["Com prazo"]["due_on"] == "2026-10-30"
    assert sync(mobile_client, [{**task(), "due_on": "30/10/2026"}]).status_code == 422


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


def test_phone_corrects_and_undoes_only_its_current_mark(mobile_client, local_client):
    first = mark(local_client)

    def send(item):
        response = sync(mobile_client, [item])
        assert response.status_code == 200, response.text
        return response.json()["results"][0]["status"]

    assert send(first) == "applied"
    other_habit = mark(local_client)
    assert send({**other_habit, "previous_client_id": first["client_id"]}) == "kept"
    change = {
        **first,
        "client_id": str(uuid4()),
        "previous_client_id": first["client_id"],
        "result": "minimo",
    }
    assert send({**change, "client_id": str(uuid4()), "previous_client_id": str(uuid4())}) == "kept"
    assert send(change) == "applied"
    assert send(change) == "duplicate"
    undo = {**change, "client_id": str(uuid4()), "result": None}
    assert send(undo) == "kept"  # O primeiro UUID perdeu a vez.
    assert (
        send({**undo, "client_id": str(uuid4()), "previous_client_id": change["client_id"]})
        == "applied"
    )
    assert send(first) == "duplicate"
    assert send({**first, "client_id": str(uuid4())}) == "applied"
    assert (
        sync(mobile_client, [{**first, "client_id": str(uuid4()), "result": None}]).status_code
        == 422
    )


@pytest.mark.parametrize("delete", [True, False])
def test_mobile_correction_cannot_replace_pc_edit_or_deletion(mobile_client, local_client, delete):
    first = mark(local_client)
    assert sync(mobile_client, [first]).json()["results"][0]["status"] == "applied"
    path = f"/api/time/habits/{first['habit_id']}/records/{day()}"
    if delete:
        assert local_client.delete(path, headers=LOCAL).status_code == 200
    else:
        assert local_client.put(path, headers=LOCAL, json={"result": "feito"}).status_code == 200
    correction = {
        **first,
        "client_id": str(uuid4()),
        "previous_client_id": first["client_id"],
        "result": "minimo",
    }
    assert sync(mobile_client, [correction]).json()["results"][0]["status"] == "kept"
    assert sync(mobile_client, [correction]).json()["results"][0]["status"] == "kept"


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


@pytest.mark.parametrize("mode", ["length", "chunked", "short_length"], ids=str)
@pytest.mark.parametrize("payload", ["spaces", "title"], ids=str)
def test_sync_limits_bytes_before_json(mobile_client, monkeypatch, caplog, mode, payload):
    from starlette.requests import Request

    body = (
        b" " * (2 * 1024 * 1024) + b'{"items":[]}'
        if payload == "spaces"
        else json.dumps(
            {"items": [{**task(), "title": "private-title" + " " * (2 * 1024 * 1024)}]}
        ).encode()
    )
    decoded = []
    original_json = Request.json

    async def track_json(request):
        decoded.append(True)
        return await original_json(request)

    monkeypatch.setattr(Request, "json", track_json)
    consumed = []

    async def chunks():
        for start in range(0, len(body), 65536):
            consumed.append(start)
            yield body[start : start + 65536]

    async def send():
        headers = {**WRITE, "Content-Type": "application/json"}
        if mode != "chunked":
            headers["Content-Length"] = str(len(body) if mode == "length" else 12)
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=mobile_client.app),
            base_url="http://127.0.0.1:8794",
        ) as client:
            return await client.post("/api/mobile/sync", headers=headers, content=chunks())

    response = asyncio.run(send())
    assert response.status_code == 413
    assert response.json() == {
        "code": "sync_too_large",
        "message": "O envio passa do tamanho permitido. Envie menos itens por vez.",
    }
    assert response.headers["cache-control"] == "no-store"
    assert not decoded
    assert len(consumed) < (len(body) + 65535) // 65536
    if mode == "length":
        assert not consumed
    assert "private-title" not in response.text + caplog.text


def test_sync_accepts_body_at_byte_limit(mobile_client):
    body = b'{"items":[]}'
    body += b" " * (1024 * 1024 - len(body))
    response = mobile_client.post(
        "/api/mobile/sync", headers={**WRITE, "Content-Type": "application/json"}, content=body
    )
    assert response.status_code == 200
    assert response.json() == {"results": []}


def test_sync_size_refusal_is_no_store_on_local_entry(local_client):
    response = local_client.post(
        "/api/mobile/sync", headers=LOCAL, content=b" " * (1024 * 1024 + 1)
    )
    assert response.status_code == 413
    assert response.headers.get("cache-control") == "no-store"


def test_sync_accepts_100_maximum_escaped_titles(mobile_client):
    items = [{**task(), "title": "\U0001f332" * 500} for _ in range(100)]
    response = mobile_client.post(
        "/api/mobile/sync",
        headers={**WRITE, "Content-Type": "application/json"},
        content=json.dumps({"items": items}, ensure_ascii=True).encode(),
    )
    assert response.status_code == 200
    assert [r["status"] for r in response.json()["results"]] == ["applied"] * 100


@pytest.mark.parametrize("kind", ["task", "habit"], ids=str)
def test_receipt_failure_rolls_back_effect(mobile_client, local_client, kind):
    item = task() if kind == "task" else mark(local_client)
    path = mobile_client.app.state.settings.app_db_path
    with closing(get_conn(path)) as con:
        con.executescript(
            "CREATE TRIGGER fail_receipt BEFORE INSERT ON mobile_receipt "
            "BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END;"
        )
    assert sync(mobile_client, [item]).status_code == 500
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT count(*) FROM task").fetchone()[0] == 0
        assert con.execute("SELECT count(*) FROM habit_record").fetchone()[0] == 0
        assert con.execute("SELECT count(*) FROM mobile_receipt").fetchone()[0] == 0
        con.execute("DROP TRIGGER fail_receipt")
    assert sync(mobile_client, [item]).json()["results"][0]["status"] == "applied"


@pytest.mark.parametrize("kind", ["task", "habit"], ids=str)
def test_concurrent_same_uuid_has_one_effect(mobile_client, local_client, kind):
    from fastapi.testclient import TestClient

    item = task() if kind == "task" else mark(local_client)
    barrier = Barrier(2)

    # Não iniciar outro lifespan: os dois clientes compartilham somente o app já iniciado.
    def send(_):
        client = TestClient(mobile_client.app, base_url="http://127.0.0.1:8794")
        try:
            barrier.wait(timeout=10)
            return sync(client, [item])
        finally:
            client.close()

    with ThreadPoolExecutor(max_workers=2) as pool:
        responses = list(pool.map(send, range(2)))
    assert [r.status_code for r in responses] == [200, 200]
    assert sorted(r.json()["results"][0]["status"] for r in responses) == ["applied", "duplicate"]
    with closing(get_conn(mobile_client.app.state.settings.app_db_path)) as con:
        assert con.execute("SELECT count(*) FROM mobile_receipt").fetchone()[0] == 1
        table = "task" if kind == "task" else "habit_record"
        assert con.execute(f"SELECT count(*) FROM {table}").fetchone()[0] == 1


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
