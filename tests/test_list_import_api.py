"""Importação de CSV do Letterboxd, IMDb e Trakt para uma lista finita (X-8)."""

import logging
from contextlib import closing
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.settings import Settings

FIXTURES = Path(__file__).parent / "fixtures/listas"
HEADERS = {"X-TomorrowPath": "1", "Origin": "http://127.0.0.1:8792"}


@pytest.fixture
def client(tmp_path):
    settings = Settings(app_db_path=tmp_path / "lists.db", import_max_bytes=4096)
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8792", headers=HEADERS) as c:
        yield c


def make_list(client, domain="filme"):
    response = client.post("/api/lists", json={"title": "Para ver", "domain": domain})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def send(client, list_id, site, name, **params):
    data = (FIXTURES / site / name).read_bytes()
    return client.post(
        f"/api/lists/{list_id}/import",
        content=data,
        params=params,
        headers={"Content-Type": "application/octet-stream"},
    )


def items(client, list_id):
    return client.get(f"/api/lists/{list_id}").json()["items"]


def test_import_creates_items_with_origin_and_repeat_does_not_duplicate(client):
    list_id = make_list(client)
    first = send(client, list_id, "letterboxd", "watchlist.sintetico.csv")
    assert first.status_code == 200, first.text
    assert first.json() == {"source": "letterboxd", "created": 3, "existing": 0, "ignored": 0}
    again = send(client, list_id, "letterboxd", "watchlist.sintetico.csv")
    assert again.json() == {"source": "letterboxd", "created": 0, "existing": 3, "ignored": 0}
    rows = items(client, list_id)
    assert [(r["title"], r["state"], r["origin"], r["position"]) for r in rows] == [
        ("Filme Exemplo Um (1950)", "quero", "letterboxd", 0),
        ("Filme, com Vírgula (1961)", "quero", "letterboxd", 1),
        ("Filme Exemplo Três (1975)", "quero", "letterboxd", 2),
    ]


def test_state_param_applies_only_to_rows_without_a_watched_signal(client):
    list_id = make_list(client)
    send(client, list_id, "letterboxd", "watchlist.sintetico.csv", state="concluido")
    assert {r["state"] for r in items(client, list_id)} == {"concluido"}
    other = make_list(client)
    send(client, other, "imdb", "watchlist.sintetico.csv", state="concluido")
    send(client, other, "letterboxd", "diary.sintetico.csv", state="quero")
    states = {r["title"]: r["state"] for r in items(client, other)}
    assert states["Filme Exemplo Cinco (1970)"] == "concluido"
    assert states["Filme Exemplo Um (1950)"] == "concluido"
    assert client.get(f"/api/lists/{other}").json()["progress"]["completed"] == 3


def test_reimport_keeps_what_the_user_changed(client):
    list_id = make_list(client)
    send(client, list_id, "trakt", "watchlist.sintetico.csv")
    item = items(client, list_id)[0]
    changed = client.patch(
        f"/api/lists/{list_id}/items/{item['id']}",
        json={"expected_revision": item["revision"], "state": "concluido"},
    )
    assert changed.status_code == 200
    send(client, list_id, "trakt", "watchlist.sintetico.csv")
    assert items(client, list_id)[0]["state"] == "concluido"
    assert len(items(client, list_id)) == 1


def test_domain_decides_what_enters_and_the_rest_is_ignored(client):
    series = make_list(client, "serie")
    result = send(client, series, "imdb", "avaliacoes.sintetico.csv").json()
    assert result == {"source": "imdb", "created": 1, "existing": 0, "ignored": 3}
    movies = make_list(client)
    result = send(client, movies, "imdb", "avaliacoes.sintetico.csv").json()
    assert result == {"source": "imdb", "created": 2, "existing": 0, "ignored": 2}
    assert {r["state"] for r in items(client, movies)} == {"concluido"}


def test_same_title_from_two_sites_is_two_items_because_the_keys_differ(client):
    list_id = make_list(client)
    send(client, list_id, "letterboxd", "diary.sintetico.csv")
    send(client, list_id, "imdb", "avaliacoes.sintetico.csv")
    assert {r["origin"] for r in items(client, list_id)} == {"letterboxd", "imdb"}


def test_course_list_is_refused(client):
    list_id = make_list(client, "curso")
    response = send(client, list_id, "letterboxd", "watchlist.sintetico.csv")
    assert response.status_code == 422
    assert response.json()["code"] == "list_domain_unsupported"


def test_unknown_layout_is_refused_and_writes_nothing(client, caplog):
    list_id = make_list(client)
    with caplog.at_level(logging.DEBUG):
        response = client.post(
            f"/api/lists/{list_id}/import",
            content=b"Nome,Ano\nSegredo Titulo,2000\n",
            headers={"Content-Type": "application/octet-stream"},
        )
    assert response.status_code == 400
    assert response.json()["code"] == "list_layout_unknown"
    assert items(client, list_id) == []
    assert "Segredo" not in caplog.text and "Segredo" not in response.text


def test_missing_list_empty_body_and_oversize(client):
    assert send(client, 999, "trakt", "watchlist.sintetico.csv").status_code == 404
    list_id = make_list(client)
    empty = client.post(f"/api/lists/{list_id}/import", content=b"")
    assert empty.status_code == 400 and empty.json()["code"] == "upload_empty"
    big = client.post(f"/api/lists/{list_id}/import", content=b"x" * 5000)
    assert big.status_code == 413


def test_mutation_requires_the_app_header(client):
    list_id = make_list(client)
    response = client.post(
        f"/api/lists/{list_id}/import", content=b"x", headers={"X-TomorrowPath": ""}
    )
    assert response.status_code == 403


def test_import_snapshots_a_goal_linked_to_the_list(client):
    list_id = make_list(client)
    area = client.post("/api/goals/areas", json={"name": "Lazer"}).json()
    goal = client.post(
        "/api/goals",
        json={
            "area_id": area["id"],
            "title": "Ver filmes",
            "unit": "filme",
            "target": "10",
            "start_date": "2026-01-01",
            "remaining_minutes": 0,
            "progress_source": "lista",
        },
    ).json()
    link = client.post(
        f"/api/goals/{goal['id']}/links",
        json={"kind": "lista", "list_id": list_id, "role": "progresso"},
    )
    assert link.status_code == 201, link.text
    send(client, list_id, "letterboxd", "diary.sintetico.csv")
    seen = client.get(f"/api/goals/{goal['id']}/history").json()["observations"]
    # A primeira observação (0) nasce com o vínculo; a importação acrescenta a de 2 filmes vistos.
    assert [o["value"] for o in seen] == ["0", "2"]


def test_upgrade_keeps_items_and_adds_origin(tmp_path):
    path = tmp_path / "upgrade.db"
    last = _MIGRATIONS[-1][0]
    init_db(path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS[:-1]])
    with closing(get_conn(path)) as con:
        con.execute("INSERT INTO finite_list(title,domain) VALUES ('Antiga','filme')")
        con.execute("INSERT INTO list_item(list_id,title) VALUES (1,'Velho')")
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == last
        assert tuple(con.execute("SELECT title,origin,external_key FROM list_item").fetchone()) == (
            "Velho",
            None,
            None,
        )
        con.execute(
            "INSERT INTO list_item(list_id,title,origin,external_key) VALUES (1,'A','imdb','tt1')"
        )
        with pytest.raises(Exception, match="UNIQUE"):
            con.execute(
                "INSERT INTO list_item(list_id,title,origin,external_key)"
                " VALUES (1,'B','imdb','tt1')"
            )
        with pytest.raises(Exception, match="CHECK"):
            con.execute("INSERT INTO list_item(list_id,title,origin) VALUES (1,'C','outro')")
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
