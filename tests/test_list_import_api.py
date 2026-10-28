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
    settings = Settings(app_db_path=tmp_path / "lists.db", import_max_bytes=200_000)
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8792", headers=HEADERS) as c:
        yield c


def make_list(client, domain="filme"):
    response = client.post("/api/lists", json={"title": "Para ver", "domain": domain})
    assert response.status_code == 201, response.text
    return response.json()["id"]


def summary(response):
    """Contagens do resultado, sem o lote (que muda a cada envio)."""
    return {k: v for k, v in response.json().items() if k != "batch"}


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
    assert summary(first) == {"source": "letterboxd", "created": 3, "existing": 0, "ignored": 0}
    again = send(client, list_id, "letterboxd", "watchlist.sintetico.csv")
    assert summary(again) == {"source": "letterboxd", "created": 0, "existing": 3, "ignored": 0}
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
    result = summary(send(client, series, "imdb", "avaliacoes.sintetico.csv"))
    assert result == {"source": "imdb", "created": 1, "existing": 0, "ignored": 3}
    movies = make_list(client)
    result = summary(send(client, movies, "imdb", "avaliacoes.sintetico.csv"))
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
    big = client.post(f"/api/lists/{list_id}/import", content=b"x" * 200_001)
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


def post_raw(client, list_id, content, path="import", **params):
    return client.post(
        f"/api/lists/{list_id}/{path}",
        content=content,
        params=params,
        headers={"Content-Type": "application/octet-stream"},
    )


def test_trakt_movie_and_show_with_the_same_id_enter_their_own_lists(client):
    data = (
        b"type,title,year,trakt_id,rated_at\n"
        b"movie,Filme Exemplo,2000,1,\nshow,Serie Exemplo,2010,1,2026-01-01\n"
    )
    series, movies = make_list(client, "serie"), make_list(client)
    assert post_raw(client, series, data).json()["created"] == 1
    assert post_raw(client, movies, data).json()["created"] == 1
    assert [(r["title"], r["state"]) for r in items(client, series)] == [
        ("Serie Exemplo (2010)", "concluido")
    ]
    assert [(r["title"], r["state"]) for r in items(client, movies)] == [
        ("Filme Exemplo (2000)", "quero")
    ]
    assert post_raw(client, series, data).json()["created"] == 0


def test_huge_header_is_a_400_with_a_code_and_writes_nothing(client):
    list_id = make_list(client)
    response = post_raw(client, list_id, b"x" * 131073 + b"\n")
    assert response.status_code == 400
    assert response.json()["code"] == "list_csv_invalid"
    assert items(client, list_id) == []


def test_preview_counts_without_writing(client):
    list_id = make_list(client)
    assert send(client, list_id, "letterboxd", "diary.sintetico.csv").status_code == 200
    data = (FIXTURES / "letterboxd" / "watchlist.sintetico.csv").read_bytes()
    preview = post_raw(client, list_id, data, path="import/preview")
    assert preview.status_code == 200, preview.text
    assert preview.json() == {"source": "letterboxd", "new": 1, "existing": 2, "ignored": 0}
    assert len(items(client, list_id)) == 2
    assert post_raw(client, list_id, data).json()["created"] == 1
    assert post_raw(client, list_id, data, path="import/preview").json()["new"] == 0


def test_preview_refuses_like_the_import(client):
    course = make_list(client, "curso")
    data = (FIXTURES / "letterboxd" / "watchlist.sintetico.csv").read_bytes()
    assert post_raw(client, course, data, path="import/preview").status_code == 422
    list_id = make_list(client)
    bad = post_raw(client, list_id, b"Nome,Ano\nA,1\n", path="import/preview")
    assert bad.status_code == 400 and bad.json()["code"] == "list_layout_unknown"


def test_undo_removes_only_the_items_of_that_upload(client):
    list_id = make_list(client)
    manual = client.post(f"/api/lists/{list_id}/items", json={"title": "Feito à mão"})
    assert manual.status_code == 201, manual.text
    first = send(client, list_id, "letterboxd", "watchlist.sintetico.csv").json()
    second = send(client, list_id, "imdb", "watchlist.sintetico.csv").json()
    assert first["batch"] and second["batch"] and first["batch"] != second["batch"]
    assert send(client, list_id, "imdb", "watchlist.sintetico.csv").json()["batch"] is None
    undone = client.delete(f"/api/lists/{list_id}/import/{second['batch']}")
    assert undone.status_code == 200, undone.text
    assert undone.json() == {"removed": second["created"]}
    origins = [r["origin"] for r in items(client, list_id)]
    assert origins.count("imdb") == 0 and origins.count("letterboxd") == 3 and None in origins
    assert client.delete(f"/api/lists/{list_id}/import/{second['batch']}").json() == {"removed": 0}
    # Depois de desfeito, o mesmo arquivo entra de novo.
    assert send(client, list_id, "imdb", "watchlist.sintetico.csv").json()["created"] > 0


def test_undo_is_scoped_to_its_list_and_requires_the_header(client):
    one, other = make_list(client), make_list(client)
    batch = send(client, one, "trakt", "watchlist.sintetico.csv").json()["batch"]
    assert client.delete(f"/api/lists/{other}/import/{batch}").json() == {"removed": 0}
    assert len(items(client, one)) == 1
    assert (
        client.delete(
            f"/api/lists/{one}/import/{batch}", headers={"X-TomorrowPath": ""}
        ).status_code
        == 403
    )
    assert client.delete(f"/api/lists/999/import/{batch}").status_code == 404


def test_undo_snapshots_a_goal_linked_to_the_list(client):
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
    client.post(
        f"/api/goals/{goal['id']}/links",
        json={"kind": "lista", "list_id": list_id, "role": "progresso"},
    )
    batch = send(client, list_id, "letterboxd", "diary.sintetico.csv").json()["batch"]
    client.delete(f"/api/lists/{list_id}/import/{batch}")
    seen = client.get(f"/api/goals/{goal['id']}/history").json()["observations"]
    assert [o["value"] for o in seen] == ["0", "2", "0"]
