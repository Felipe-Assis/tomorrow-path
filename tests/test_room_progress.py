"""WP 3.6: metas que contam pelo resumo das salas (03 §4.3; 04 §3.3, §3.4). Salas simuladas."""

import importlib
import json
import sqlite3
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.settings import Settings

ROOT = Path(__file__).resolve().parents[1]
NOW = datetime(2026, 10, 24, 12, 0, tzinfo=UTC)


def example(room):
    return json.loads((ROOT / f"docs/contracts/examples/{room}.json").read_text(encoding="utf-8"))


@pytest.fixture
def api(tmp_path):
    router = importlib.import_module("app.routers.rooms_summary")
    clock = [NOW]
    payloads = {"reading": example("reading"), "gaming": example("gaming")}
    failing = [False]

    def handler(request):
        if failing[0]:
            raise httpx.ConnectError("recusada")
        room = "gaming" if request.url.port == 8790 else "reading"
        return httpx.Response(200, json=payloads[room])

    async def fake_client():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            yield client

    path = tmp_path / "rooms.db"
    app = create_app(Settings(app_db_path=path, frontend_dist_path=tmp_path / "dist"))
    app.dependency_overrides[router.get_summary_client] = fake_client
    app.dependency_overrides[router.get_clock] = lambda: lambda: clock[0]
    with TestClient(
        app,
        base_url="http://127.0.0.1:8792",
        headers={"X-TomorrowPath": "1", "Origin": "http://127.0.0.1:8792"},
    ) as client:
        yield client, path, clock, payloads, failing


def refresh(client, room="reading", force=True):
    response = client.post(f"/api/rooms/{room}/refresh", params={"year": 2026, "force": force})
    assert response.status_code == 200, response.text
    return response.json()


def make_goal(client, unit="livro", target="24", **fields):
    area = client.post("/api/goals/areas", json={"name": "Lazer"}).json()
    response = client.post(
        "/api/goals",
        json={
            "area_id": area["id"],
            "title": "Ler 24 livros",
            "unit": unit,
            "target": target,
            "start_date": "2026-01-01",
            "due_date": "2026-12-31",
            "effort_minutes": 240,
            **fields,
        },
    )
    assert response.status_code == 201, response.text
    return response.json()


def link(client, plan, room="reading", measure="books_finished", **extra):
    return client.post(
        f"/api/goals/{plan['id']}/links",
        json={
            "kind": "resumo_sala",
            "room": room,
            "measure": measure,
            "role": "progresso",
            **extra,
        },
    )


def detail(client, plan):
    return client.get(f"/api/goals/{plan['id']}").json()


def bump(payload, key, value, generated_at):
    payload["generated_at"] = generated_at
    for measure in payload["year"]["measures"]:
        if measure["key"] == key:
            measure["value"] = value


def test_link_takes_absolute_observation_from_cache_and_selects_room(api):
    client, *_ = api
    refresh(client)
    plan = make_goal(client)
    created = link(client, plan)
    assert created.status_code == 201, created.text
    body = created.json()
    assert (body["room"], body["room_reader"], body["room_year"], body["measure"]) == (
        "reading",
        "1",
        2026,
        "books_finished",
    )
    current = detail(client, plan)
    assert current["progress_source"] == "sala"
    progress = current["current_progress"]
    assert (progress["value"], progress["source"], progress["quality"]) == (
        "19",
        "sala",
        "measured",
    )
    assert progress["observed_at"].startswith("2026-10-24T11:58:03")


def test_new_summary_replaces_value_without_summing_snapshots(api):
    client, _, clock, payloads, _ = api
    refresh(client)
    plan = make_goal(client)
    link(client, plan)
    refresh(client)  # mesmo resumo: nenhuma observação nova
    clock[0] = NOW + timedelta(days=2)
    bump(payloads["reading"], "books_finished", 20, "2026-10-26T11:40:00Z")
    refresh(client)
    assert detail(client, plan)["current_progress"]["value"] == "20"
    observations = client.get(f"/api/goals/{plan['id']}/history").json()["observations"]
    assert [item["value"] for item in observations] == ["19", "20"]


def test_link_without_cache_has_no_observation_until_refresh(api):
    client, *_ = api
    plan = make_goal(client)
    assert link(client, plan).status_code == 201
    assert detail(client, plan)["current_progress"] is None
    refresh(client)
    assert detail(client, plan)["current_progress"]["value"] == "19"


def test_estimated_pages_keep_quality_and_games_use_gaming_room(api):
    client, *_ = api
    refresh(client)
    refresh(client, "gaming")
    pages = make_goal(client, unit="pagina", target="8000", title="Ler 8.000 páginas")
    link(client, pages, measure="pages_read")
    assert detail(client, pages)["current_progress"]["quality"] == "estimated"
    games = make_goal(client, unit="jogo", target="5", title="Zerar 5 jogos")
    link(client, games, room="gaming", measure="games_finished")
    assert detail(client, games)["current_progress"]["value"] == "2"
    minutes = make_goal(client, unit="minuto", target="20000", title="Jogar")
    link(client, minutes, room="gaming", measure="play_minutes")
    assert detail(client, minutes)["current_progress"]["value"] == "14220"


@pytest.mark.parametrize(
    "unit,room,measure",
    [
        ("livro", "gaming", "books_finished"),
        ("livro", "reading", "pages_read"),
        ("minuto", "reading", "reading_minutes"),
        ("jogo", "reading", "books_finished"),
    ],
    ids=["sala-errada", "unidade-errada", "leitura-sem-tempo", "jogo-livro"],
)
def test_measure_must_match_room_and_unit(api, unit, room, measure):
    client, *_ = api
    plan = make_goal(client, unit=unit)
    response = link(client, plan, room=room, measure=measure)
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}


def test_year_must_cover_the_goal_period(api):
    client, *_ = api
    plan = make_goal(client, due_date="2027-06-30")
    assert link(client, plan).json()["code"] == "room_year"
    open_ended = make_goal(client, due_date=None, start_date="2025-03-01")
    assert link(client, open_ended, room_year=2026).json()["code"] == "room_year"


def test_only_one_progress_source_and_support_is_rejected(api):
    client, *_ = api
    plan = make_goal(client)
    assert link(client, plan).status_code == 201
    assert link(client, plan).status_code == 409
    other = make_goal(client)
    assert link(client, other, role="apoio").status_code == 422


def test_failed_or_unknown_refresh_keeps_previous_value(api):
    client, _, clock, payloads, failing = api
    refresh(client)
    plan = make_goal(client)
    link(client, plan)
    failing[0] = True
    clock[0] = NOW + timedelta(hours=1)
    assert refresh(client)["state"] == "closed"
    assert detail(client, plan)["current_progress"]["value"] == "19"
    failing[0] = False
    payloads["reading"]["generated_at"] = "2026-10-24T13:00:00Z"
    payloads["reading"]["year"]["measures"] = [
        item for item in payloads["reading"]["year"]["measures"] if item["key"] != "books_finished"
    ]
    refresh(client)
    # Medida ausente no resumo: a meta fica sem atualização, sem virar zero.
    assert detail(client, plan)["current_progress"]["value"] == "19"


def test_other_reader_or_year_does_not_feed_goal(api):
    client, _, clock, payloads, _ = api
    plan = make_goal(client)
    link(client, plan)
    assert client.put("/api/rooms/reading/reader", json={"reader_id": 2}).status_code == 200
    payloads["reading"]["reader"] = {"id": 2, "name": "Outro leitor"}
    refresh(client)
    assert detail(client, plan)["current_progress"] is None


def test_get_routes_never_write(api):
    client, path, *_ = api
    refresh(client)
    plan = make_goal(client)
    link(client, plan)
    with closing(get_conn(path)) as con:
        before = list(con.iterdump())
    client.get(f"/api/goals/{plan['id']}")
    client.get("/api/rooms/reading/summary?year=2026")
    client.get("/api/goals")
    with closing(get_conn(path)) as con:
        assert list(con.iterdump()) == before


def test_unlink_returns_to_manual_and_keeps_last_value(api):
    client, *_ = api
    refresh(client)
    plan = make_goal(client)
    created = link(client, plan).json()
    assert client.delete(f"/api/goals/{plan['id']}/links/{created['id']}").status_code == 204
    current = detail(client, plan)
    assert current["progress_source"] == "manual"
    assert current["current_progress"]["value"] == "19"
    reserved = client.post(
        f"/api/goals/{plan['id']}/progress",
        json={
            "observed_at": "2026-10-24T12:00:00Z",
            "value": "21",
            "unit": "livro",
            "source_key": "room:reading:1:2026:books_finished:x",
        },
    )
    assert reserved.status_code == 422


def test_upgrade_keeps_links_and_accepts_room_summary(tmp_path):
    prior = []
    for n, path in _MIGRATIONS:
        if path.name == "room_goals.sql":
            break
        prior.append((n, path.read_text(encoding="utf-8")))
    assert prior and prior[-1][0] < max(n for n, _ in _MIGRATIONS)
    db = tmp_path / "history.db"
    init_db(db, migrations=prior)
    with closing(get_conn(db)) as con:
        con.executescript("""
            INSERT INTO life_area(id,name) VALUES (1,'Lazer');
            INSERT INTO goal(id,area_id,title,unit,target,initial_value,start_date,
                tolerance,remaining_minutes)
            VALUES (1,1,'Meta sintética','livro','24','0','2026-01-01','0',0);
            INSERT INTO finite_list(id,title,domain) VALUES (1,'Filmes','filme');
            INSERT INTO goal_link(id,goal_id,kind,list_id,role) VALUES (7,1,'lista',1,'apoio');
        """)
    init_db(db)
    assert db.with_suffix(f".bak-v{prior[-1][0]}").exists()
    with closing(get_conn(db)) as con:
        assert con.execute("SELECT id,kind FROM goal_link").fetchall()[0][:] == (7, "lista")
        con.execute(
            "INSERT INTO goal_link(goal_id,kind,room,room_reader,room_year,measure,role) "
            "VALUES (1,'resumo_sala','reading','1',2026,'books_finished','progresso')"
        )
        assert con.execute("SELECT max(id) FROM goal_link").fetchone()[0] == 8
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO goal_link(goal_id,kind,room,room_reader,room_year,measure,role) "
                "VALUES (1,'resumo_sala','gaming','1',2026,'games_finished','apoio')"
            )
        with pytest.raises(sqlite3.IntegrityError, match="mixed_progress_sources"):
            con.execute(
                "INSERT INTO goal_link(goal_id,kind,list_id,role) VALUES (1,'lista',1,'progresso')"
            )
