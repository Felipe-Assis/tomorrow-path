"""Carga de rotina por planilha (R-1): modelo, prévia, confirmação atômica e lote que se desfaz."""

import logging
import sqlite3
from contextlib import closing
from datetime import date
from io import BytesIO

import pytest
from fastapi.testclient import TestClient
from openpyxl import Workbook

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.routers.time_habits import get_today
from app.settings import Settings

TODAY = date(2026, 11, 2)
RAW = {"Content-Type": "application/octet-stream"}


@pytest.fixture
def client(tmp_path):
    app = create_app(Settings(app_db_path=tmp_path / "rotina.db", import_max_bytes=2_000_000))
    app.dependency_overrides[get_today] = lambda: TODAY
    with TestClient(
        app,
        base_url="http://127.0.0.1:8792",
        headers={"X-TomorrowPath": "1", "Origin": "http://127.0.0.1:8792"},
    ) as c:
        yield c


def workbook(tarefas=(), habitos=(), metas=()) -> bytes:
    wb = Workbook()
    wb.remove(wb.active)
    heads = {
        "Tarefas": [
            "Marca",
            "Tarefa*",
            "Para quando",
            "Prazo",
            "Quanto tempo (min)",
            "Área da vida",
        ],
        "Hábitos": ["Marca", "Hábito*", "Gatilho", "Mínimo", "Vezes", "A cada (dias)", "Começa em"],
        "Metas": [
            "Marca",
            "Meta*",
            "Área da vida*",
            "Tipo*",
            "Alvo*",
            "Começa em",
            "Prazo",
            "Tempo que falta (min)*",
        ],
    }
    for name, rows in (("Tarefas", tarefas), ("Hábitos", habitos), ("Metas", metas)):
        ws = wb.create_sheet(name)
        ws.append(heads[name])
        for row in rows:
            ws.append([None, *row])
    out = BytesIO()
    wb.save(out)
    return out.getvalue()


# Tarefa 1 e 2 usam a mesma área nova; 3 já existe; hábito e meta válidos.
VALID = dict(
    tarefas=[
        ("Pagar a luz", "02/11/2026", None, 30, "Casa"),
        ("Lavar o carro", "2026-11-03", None, None, "casa"),
        ("Tarefa que já existe", "02/11/2026", None, None, None),
    ],
    habitos=[("Caminhar", "Depois do café", "5 minutos", 3, 7, None)],
    metas=[("Ler 12 livros", "Estudos", "livro", "12", None, "31/12/2026", 600)],
)


def preview(client, content, name="rotina.xlsx"):
    response = client.post(
        "/api/routine-import/preview", params={"filename": name}, content=content, headers=RAW
    )
    assert response.status_code == 200, response.text
    return response.json()


def commit(client, content, sha, name="rotina.xlsx"):
    return client.post(
        "/api/routine-import/commit",
        params={"filename": name, "preview_sha256": sha},
        content=content,
        headers=RAW,
    )


def seed_existing(client):
    created = client.post(
        "/api/time/tasks", json={"title": "Tarefa que já existe", "planned_on": "2026-11-02"}
    )
    assert created.status_code == 201


def counts(client):
    tasks = client.get("/api/time/tasks").json()["total"]
    habits = len(client.get("/api/time/habits").json()["habits"])
    goals = len(client.get("/api/goals").json())
    areas = len(client.get("/api/goals/areas").json())
    return tasks, habits, goals, areas


def test_template_downloads_and_goes_back_through_the_preview_clean(client):
    response = client.get("/api/routine-import/template.xlsx")
    assert response.status_code == 200
    assert "spreadsheetml" in response.headers["content-type"]
    data = preview(client, response.content, "modelo-rotina.xlsx")
    assert data["erros"] == 0
    for sheet in ("tarefas", "habitos", "metas"):
        assert data[sheet]["rows"] == []
    assert data["areas_novas"] == []


def test_preview_counts_rows_and_writes_nothing(client):
    seed_existing(client)
    before = counts(client)
    content = workbook(**VALID)
    data = preview(client, content)
    assert (data["tarefas"]["ok"], data["tarefas"]["ja_existe"], data["tarefas"]["erro"]) == (
        2,
        1,
        0,
    )
    assert data["habitos"]["ok"] == 1 and data["metas"]["ok"] == 1
    assert sorted(data["areas_novas"]) == ["Casa", "Estudos"]
    assert len(data["preview_sha256"]) == 64
    assert counts(client) == before


def test_error_row_blocks_commit_and_a_clean_file_creates_everything(client):
    seed_existing(client)
    bad = dict(VALID)
    bad["tarefas"] = [*VALID["tarefas"], ("Data torta", "31/02/2026", None, None, None)]
    content = workbook(**bad)
    data = preview(client, content)
    assert data["erros"] == 1
    row = [r for r in data["tarefas"]["rows"] if r["status"] == "erro"][0]
    assert row["error"]["field"] == "Para quando"
    before = counts(client)
    refused = commit(client, content, data["preview_sha256"])
    assert (refused.status_code, refused.json()["code"]) == (422, "planilha_com_erros")
    assert counts(client) == before

    good = workbook(**VALID)
    sha = preview(client, good)["preview_sha256"]
    done = commit(client, good, sha)
    assert done.status_code == 200, done.text
    assert done.json() | {"batch_id": None} == {
        "batch_id": None,
        "areas": 2,
        "tarefas": 2,
        "habitos": 1,
        "metas": 1,
        "ja_existiam": 1,
    }
    assert counts(client) == (before[0] + 2, 1, 1, 2)


def test_new_area_is_created_once_and_loaded_tasks_show_in_tasks_and_today(client):
    content = workbook(**VALID)
    assert commit(client, content, preview(client, content)["preview_sha256"]).status_code == 200
    areas = [a["name"] for a in client.get("/api/goals/areas").json()]
    assert sorted(areas) == ["Casa", "Estudos"]
    titles = {t["title"] for t in client.get("/api/time/tasks").json()["items"]}
    assert {"Pagar a luz", "Lavar o carro"} <= titles
    today = client.get("/api/rituals/today").json()
    assert "Pagar a luz" in {t["title"] for t in today["tasks"]}
    goal = client.get("/api/goals").json()[0]
    assert (goal["title"], goal["unit"], goal["target"], goal["remaining_minutes"]) == (
        "Ler 12 livros",
        "livro",
        "12",
        600,
    )


def test_changed_hash_and_same_file_twice(client):
    content = workbook(**VALID)
    sha = preview(client, content)["preview_sha256"]
    wrong = commit(client, content, "0" * 64)
    assert (wrong.status_code, wrong.json()["code"]) == (409, "previa_mudou")
    assert counts(client) == (0, 0, 0, 0)
    assert commit(client, content, sha).status_code == 200
    again = commit(client, content, preview(client, content)["preview_sha256"])
    assert (again.status_code, again.json()["code"]) == (409, "lote_ja_importado")


def test_data_change_between_preview_and_commit_asks_for_a_new_preview(client):
    content = workbook(**VALID)
    sha = preview(client, content)["preview_sha256"]
    client.post("/api/time/tasks", json={"title": "Pagar a luz", "planned_on": "2026-11-02"})
    stale = commit(client, content, sha)
    assert (stale.status_code, stale.json()["code"]) == (409, "previa_mudou")


def test_archived_area_is_refused_on_the_row(client):
    area = client.post("/api/goals/areas", json={"name": "Casa"}).json()
    client.patch(
        f"/api/goals/areas/{area['id']}",
        json={"expected_revision": area["revision"], "archived": True},
    )
    data = preview(client, workbook(tarefas=[("Algo", None, None, None, "casa")]))
    row = data["tarefas"]["rows"][0]
    assert row["status"] == "erro"
    assert row["error"] == {"field": "Área da vida", "message": "Essa área está arquivada."}
    assert data["areas_novas"] == []


def test_row_rules_of_habit_and_goal_are_the_creation_rules(client):
    data = preview(
        client,
        workbook(
            habitos=[
                ("No passado", None, None, None, None, "01/11/2026"),
                ("Vezes demais", None, None, 5, 3, None),
            ],
            metas=[("Prazo antes", "Estudos", "livro", 1, "10/11/2026", "01/11/2026", 0)],
        ),
    )
    messages = [r["error"]["message"] for s in ("habitos", "metas") for r in data[s]["rows"]]
    assert messages == [
        "Use hoje ou uma data futura.",
        "Vezes não pode passar de A cada (dias).",
        "Prazo anterior ao início.",
    ]


def test_undo_removes_the_whole_batch_and_the_file_can_come_back(client):
    content = workbook(
        **dict(
            VALID,
            habitos=[*VALID["habitos"], ("Alongar",)],
            metas=[*VALID["metas"], ("Ler 20 páginas", "Estudos", "pagina", 20, None, None, 0)],
        )
    )

    def ids_by_kind():
        return [
            {row["id"] for row in rows}
            for rows in (
                client.get("/api/time/tasks").json()["items"],
                client.get("/api/time/habits").json()["habits"],
                client.get("/api/goals").json(),
                client.get("/api/goals/areas").json(),
            )
        ]

    batch = commit(client, content, preview(client, content)["preview_sha256"]).json()["batch_id"]
    original_ids = ids_by_kind()
    listed = client.get("/api/routine-import/batches").json()
    assert [(b["id"], b["tarefas"], b["habitos"], b["metas"], b["areas"]) for b in listed] == [
        (batch, 3, 2, 2, 2)
    ]
    undone = client.delete(f"/api/routine-import/batches/{batch}")
    assert undone.status_code == 200
    assert undone.json() == {"removed": 9}
    assert counts(client) == (0, 0, 0, 0)
    assert client.get("/api/routine-import/batches").json()[0]["undone_at"] is not None
    again = client.delete(f"/api/routine-import/batches/{batch}")
    assert again.json()["code"] == "lote_ja_desfeito"
    assert commit(client, content, preview(client, content)["preview_sha256"]).status_code == 200
    for old_ids, new_ids in zip(original_ids, ids_by_kind(), strict=True):
        assert len(new_ids) == len(old_ids)
        assert new_ids.isdisjoint(old_ids)


@pytest.mark.parametrize(
    ("path", "list_key", "name_field"),
    [
        ("/api/time/tasks", "items", "title"),
        ("/api/goals", None, "title"),
        ("/api/goals/areas", None, "name"),
    ],
    ids=["task", "goal", "area"],
)
def test_edit_from_undone_batch_cannot_reach_manual_replacement(client, path, list_key, name_field):
    content = workbook(**VALID)
    batch = commit(client, content, preview(client, content)["preview_sha256"]).json()["batch_id"]
    listing = client.get(path).json()
    old = min(listing[list_key] if list_key else listing, key=lambda row: row["id"])
    assert client.delete(f"/api/routine-import/batches/{batch}").status_code == 200

    body = {name_field: "Novo"}
    if path == "/api/goals":
        area = client.post("/api/goals/areas", json={"name": "Projetos"})
        assert area.status_code == 201, area.text
        body.update(
            area_id=area.json()["id"],
            unit="livro",
            target=2,
            start_date=TODAY.isoformat(),
            remaining_minutes=0,
        )
    created = client.post(path, json=body)
    assert created.status_code == 201, created.text
    stale = client.patch(
        f"{path}/{old['id']}", json={"expected_revision": old["revision"], name_field: "Atrasado"}
    )
    assert stale.status_code == 404, stale.text


def test_reserve_creation_does_not_reuse_undone_goal_or_area_ids(client):
    content = workbook(metas=[("Ler 12 livros", "Dinheiro", "livro", 12, None, None, 0)])
    batch = commit(client, content, preview(client, content)["preview_sha256"]).json()["batch_id"]
    [old] = client.get("/api/goals").json()
    assert client.delete(f"/api/routine-import/batches/{batch}").status_code == 200

    revision = client.get("/api/settings").json()["revision"]
    saved = client.patch(
        "/api/settings", json={"expected_revision": revision, "reserve_target_cents": 600_000}
    )
    assert saved.status_code == 200, saved.text
    reserve = client.get(f"/api/goals/{saved.json()['reserve_goal_id']}").json()
    assert (reserve["unit"], reserve["target"]) == ("BRL", "600000")
    assert saved.json()["reserve_target_cents"] == 600_000
    assert reserve["id"] > old["id"]
    assert reserve["area_id"] > old["area_id"]


def test_undo_refuses_everything_when_an_item_changed(client):
    content = workbook(**VALID)
    batch = commit(client, content, preview(client, content)["preview_sha256"]).json()["batch_id"]
    task = next(
        t for t in client.get("/api/time/tasks").json()["items"] if t["title"] == "Pagar a luz"
    )
    edited = client.patch(
        f"/api/time/tasks/{task['id']}", json={"expected_revision": 1, "state": "feita"}
    )
    assert edited.status_code == 200
    before = counts(client)
    refused = client.delete(f"/api/routine-import/batches/{batch}")
    assert (refused.status_code, refused.json()["code"]) == (409, "lote_alterado")
    assert refused.json()["message"].startswith("1 item")
    assert counts(client) == before


def test_undo_refuses_when_a_habit_got_a_record(client):
    content = workbook(habitos=[("Caminhar", None, None, None, None, None)])
    batch = commit(client, content, preview(client, content)["preview_sha256"]).json()["batch_id"]
    habit = client.get("/api/time/habits").json()["habits"][0]
    client.put(f"/api/time/habits/{habit['id']}/records/2026-11-02", json={"result": "feito"})
    refused = client.delete(f"/api/routine-import/batches/{batch}")
    assert (refused.status_code, refused.json()["code"]) == (409, "lote_alterado")
    assert len(client.get("/api/time/habits").json()["habits"]) == 1


def test_csv_of_one_sheet_works(client):
    csv_bytes = "Hábito*;Vezes;A cada (dias)\nAlongar;3;7\n".encode("cp1252")
    data = preview(client, csv_bytes, "habitos.csv")
    assert data["habitos"]["ok"] == 1
    assert commit(client, csv_bytes, data["preview_sha256"], "habitos.csv").status_code == 200


def test_csv_field_over_the_reader_limit_is_a_safe_422_not_a_500(client):
    huge = ("Tarefa*;Para quando\n" + "x" * 140_000 + ";02/11/2026\n").encode("utf-8")
    for url, params in (
        ("/api/routine-import/preview", {"filename": "t.csv"}),
        ("/api/routine-import/commit", {"filename": "t.csv", "preview_sha256": "0" * 64}),
    ):
        refused = client.post(url, params=params, content=huge, headers=RAW)
        assert (refused.status_code, refused.json()["code"]) == (422, "campo_grande")
        assert "xxx" not in refused.text


def test_duplicate_rows_are_still_validated_before_being_marked_as_existing(client):
    seed_existing(client)
    area = client.post("/api/goals/areas", json={"name": "Casa"}).json()
    client.patch(
        f"/api/goals/areas/{area['id']}",
        json={"expected_revision": area["revision"], "archived": True},
    )
    client.post("/api/time/habits", json={"name": "Caminhar"})
    content = workbook(
        tarefas=[
            ("Tarefa que já existe", "02/11/2026", None, None, "Casa"),
            ("Tarefa nova", "03/11/2026", None, None, None),
        ],
        habitos=[("Caminhar", None, None, 5, 3, None)],
    )
    data = preview(client, content)
    assert data["tarefas"]["rows"][0]["status"] == "erro"
    assert data["tarefas"]["rows"][0]["error"]["message"] == "Essa área está arquivada."
    assert data["habitos"]["rows"][0]["status"] == "erro"
    assert data["erros"] == 2
    refused = commit(client, content, data["preview_sha256"])
    assert (refused.status_code, refused.json()["code"]) == (422, "planilha_com_erros")


def test_undo_counts_an_externally_used_area_apart_from_an_edited_item(client):
    content = workbook(
        tarefas=[
            ("Sem área", None, None, None, None),
            ("Na casa", None, None, None, "Casa"),
            ("No estudo", None, None, None, "Estudos"),
        ]
    )
    batch = commit(client, content, preview(client, content)["preview_sha256"]).json()["batch_id"]
    items = {t["title"]: t for t in client.get("/api/time/tasks").json()["items"]}
    edited = client.patch(
        f"/api/time/tasks/{items['Sem área']['id']}",
        json={"expected_revision": 1, "state": "feita"},
    )
    assert edited.status_code == 200
    casa = next(a for a in client.get("/api/goals/areas").json() if a["name"] == "Casa")
    # Uma tarefa de fora (não é do lote) passa a usar a área criada pela carga.
    outside = client.post("/api/time/tasks", json={"title": "De fora", "area_id": casa["id"]})
    assert outside.status_code == 201
    before = counts(client)
    refused = client.delete(f"/api/routine-import/batches/{batch}")
    assert (refused.status_code, refused.json()["code"]) == (409, "lote_alterado")
    assert refused.json()["message"].startswith("2 item")
    assert counts(client) == before


def test_bad_upload_and_bad_filename(client):
    refused = client.post(
        "/api/routine-import/preview", params={"filename": "x.xlsx"}, content=b"nada", headers=RAW
    )
    assert (refused.status_code, refused.json()["code"]) == (400, "planilha_desconhecida")
    named = client.post(
        "/api/routine-import/preview", params={"filename": "..\\x.xlsx"}, content=b"a", headers=RAW
    )
    assert named.status_code == 400


def test_logs_carry_no_titles_or_names(client, caplog):
    content = workbook(**VALID)
    with caplog.at_level(logging.DEBUG):
        data = preview(client, content)
        done = commit(client, content, data["preview_sha256"])
        client.delete(f"/api/routine-import/batches/{done.json()['batch_id']}")
        commit(client, b"lixo", "0" * 64)
    assert "routine_import commit" in caplog.text
    for secret in ("Pagar a luz", "Lavar", "Caminhar", "Ler 12", "Estudos", "Casa", "minutos"):
        assert secret not in caplog.text


def test_migration_upgrades_from_the_previous_version(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "routine_import.sql")
    path = tmp_path / "up.db"
    init_db(
        path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    )
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == version - 1
        assert (
            con.execute(
                "SELECT name FROM sqlite_master WHERE name='routine_import_batch'"
            ).fetchone()
            is None
        )
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] >= version
        con.execute(
            "INSERT INTO routine_import_batch(created_at,file_sha256,areas,tasks,habits,goals)"
            " VALUES ('x',?,0,0,0,0)",
            ("a" * 64,),
        )
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO routine_import_batch(created_at,file_sha256,areas,tasks,habits,goals)"
                " VALUES ('y',?,0,0,0,0)",
                ("a" * 64,),
            )
