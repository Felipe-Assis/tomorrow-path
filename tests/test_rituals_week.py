"""F-24: Semana (`/api/rituals/weeks`) com os dados sintéticos de dados-do-dia (24/10/2026)."""

import json
from contextlib import closing
from datetime import date

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.routers.rituals_week import WeekAgenda, get_week_agenda
from app.routers.time_habits import get_today
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
DAY = date(2026, 10, 24)
WEEK = "/api/rituals/weeks/2026-10-19"
WINDOW = {str(i): {"wake": "08:00", "bed": "18:00"} for i in range(7)}


@pytest.fixture(autouse=True)
def saturday(client):
    client.app.dependency_overrides[get_today] = lambda: DAY
    current = client.get("/api/settings").json()
    response = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={"expected_revision": current["revision"], "day_window": WINDOW},
    )
    assert response.status_code == 200, response.text


def area(con, name):
    return con.execute("INSERT INTO life_area(name) VALUES(?)", (name,)).lastrowid


def task(con, title, planned_on, estimate=None, area_id=None, done_at=None):
    state = "feita" if done_at else "aberta"
    con.execute(
        "INSERT INTO task(client_id,title,planned_on,state,estimate_min,done_at,created_at,"
        "updated_at,area_id) VALUES(?,?,?,?,?,?,'2026-10-19T10:00:00Z','2026-10-19T10:00:00Z',?)",
        (f"c-{title}", title, planned_on, state, estimate, done_at, area_id),
    )


def entry(con, posted_on, amount, kind="despesa", category=None, state="revisado"):
    con.execute(
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, category_id, review_state, source,"
        " content_key) VALUES(1, ?, ?, ?, ?, 'Sintético', 'SINTÉTICO', ?, ?, 'manual', ?)",
        (posted_on, posted_on[:7], amount, kind, category, state, f"k{posted_on}{amount}{kind}"),
    )


def appendix(db_path, client):
    """Semana de 19 a 25/10 às 08:40 de sábado (dados-do-dia, "Fatos" e D7)."""
    account = client.post(
        "/api/money/accounts",
        headers=HEADERS,
        json={
            "name": "Nubank",
            "kind": "cartao",
            "opening_date": "2026-01-01",
            "closing_day": 24,
            "due_day": 1,
        },
    ).json()
    response = client.post(
        "/api/money/invoices",
        headers=HEADERS,
        json={
            "account_id": account["id"],
            "competence_month": "2026-10",
            "closes_on": "2026-10-24",
            "due_on": "2026-11-01",
        },
    )
    assert response.status_code == 201, response.text
    with closing(get_conn(db_path)) as con, con:
        restaurantes = con.execute("SELECT id FROM category WHERE name='Restaurantes'").fetchone()[
            0
        ]
        work, home = area(con, "Trabalho"), area(con, "Casa")
        task(con, "Relatório", "2026-10-21", 375, work)
        task(con, "Orçamento do eletricista", "2026-10-25", 25, home)
        task(con, "Planejar viagem", "2026-10-27", 60, home)
        # Feitas: 2 na quarta e 1 na sexta à noite (01:30 UTC de sábado = 22:30 de sexta).
        task(con, "Feita 1", "2026-10-21", None, work, "2026-10-21T15:00:00Z")
        task(con, "Feita 2", "2026-10-21", None, work, "2026-10-21T16:00:00Z")
        task(con, "Feita 3", "2026-10-23", None, work, "2026-10-24T01:30:00Z")
        for posted_on, value in [
            ("2026-10-19", 24023),
            ("2026-10-20", 5999),
            ("2026-10-21", 18030),
            ("2026-10-22", 11111),
            ("2026-10-23", 25060),
        ]:
            entry(con, posted_on, -value)
        entry(con, "2026-10-20", 200000, "receita")
        entry(con, "2026-10-21", -431280, "transferencia")
        entry(con, "2026-10-21", -81240 + 72377, category=restaurantes)
        entry(con, "2026-10-10", -72377, category=restaurantes)
    response = client.put(
        f"/api/money/limits/2026-10/{restaurantes}",
        headers=HEADERS,
        json={"limit_cents": 60000, "expected_revision": 0},
    )
    assert response.status_code == 200, response.text


def test_week_view_with_appendix_numbers(client, db_path):
    appendix(db_path, client)
    body = client.get(WEEK).json()
    sheet = body["sheet"]
    assert sheet["start"] == "2026-10-19"
    assert sheet["done_count"] == 3
    # 842,23 + 88,63 de restaurantes na quarta; transferência e freela não contam.
    assert sheet["spent_cents"] == 84223 + 8863
    assert [(a["name"], a["minutes"]) for a in sheet["areas"]] == [("Trabalho", 375), ("Casa", 25)]
    assert [d["window_min"] for d in sheet["days"]] == [600] * 7
    [over] = sheet["over_limit"]
    assert (over["category"], over["exceeded_cents"]) == ("Restaurantes", 21240)
    assert [(u["kind"], u["on"], u["month"]) for u in sheet["upcoming"]] == [
        ("fatura_fecha", "2026-10-24", "2026-10"),
        ("fatura_vence", "2026-11-01", "2026-10"),
    ]
    assert sheet["next_days"][1]["planned_min"] == 60
    assert sheet["next_days"][6]["dues"] == ["fatura_vence"]
    assert sheet["calendar_connected"] is False
    assert body["review"] is None
    assert body["week_start"] == "2026-10-19"
    assert body["current_week"] == "2026-10-19"


def test_simulated_agenda_marks_sunday_without_agenda(client):
    client.app.dependency_overrides[get_week_agenda] = lambda: (
        lambda con, start, end: WeekAgenda(connected=True, minutes={date(2026, 10, 19): 60})
    )
    sheet = client.get(WEEK).json()["sheet"]
    assert sheet["calendar_connected"] is True
    assert sheet["sunday_without_agenda"] is True
    assert sheet["planned_min"] == 60


def test_week_start_must_be_a_monday(client):
    response = client.get("/api/rituals/weeks/2026-10-20")
    assert response.status_code == 422
    assert response.json()["code"] == "week_start"


def save(client, body, status=200):
    response = client.put(WEEK, headers=HEADERS, json=body)
    assert response.status_code == status, response.text
    return response.json()


def test_draft_is_saved_and_resumed_then_finished(client, db_path):
    first = save(
        client,
        {"expected_revision": 0, "mode": "completa", "step": "rever", "answers": {"limpar": ""}},
    )
    assert (first["step"], first["revision"], first["finished_at"]) == ("rever", 1, None)
    resumed = client.get(WEEK).json()["review"]
    assert (resumed["mode"], resumed["step"]) == ("completa", "rever")
    done = save(
        client,
        {
            "expected_revision": 1,
            "mode": "completa",
            "step": "planejar",
            "answers": {"planejar": "Menos restaurante"},
            "finish": True,
        },
    )
    assert done["finished_at"] is not None
    assert done["answers"] == {"limpar": "", "planejar": "Menos restaurante"}
    with closing(get_conn(db_path)) as con:
        snapshot = json.loads(con.execute("SELECT snapshot_json FROM weekly_review").fetchone()[0])
    # O snapshot guarda cobertura e minutos estimados, não atividade inventada (03 §4.2).
    assert snapshot["calendar_connected"] is False
    assert snapshot["planned_min"] == 0


def test_short_version_counts_as_a_review(client):
    done = save(
        client,
        {"expected_revision": 0, "mode": "curta", "step": "rever", "answers": {}, "finish": True},
    )
    assert (done["mode"], done["finished_at"] is not None) == ("curta", True)
    assert client.get(WEEK).json()["review"]["mode"] == "curta"


def test_snapshot_keeps_reported_minutes_and_coverage(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        task(con, "Com relato", "2026-10-20", 20, done_at="2026-10-20T15:00:00Z")
        task(con, "Sem estimativa", "2026-10-20", done_at="2026-10-20T16:00:00Z")
        task(con, "Sem relato", "2026-10-20", 10, done_at="2026-10-20T17:00:00Z")
        con.execute("UPDATE task SET actual_min=45 WHERE title='Com relato'")
        con.execute("UPDATE task SET actual_min=0 WHERE title='Sem estimativa'")
    sheet = client.get(WEEK).json()["sheet"]
    assert sheet["actual_min"] == 45
    assert sheet["reported_count"] == 2
    assert sheet["done_count"] == 3
    assert sheet["planned_min"] == 30
    assert sheet["days"][1]["actual_min"] == 45
    save(client, {"expected_revision": 0, "mode": "curta", "step": "rever", "finish": True})
    with closing(get_conn(db_path)) as con:
        snapshot = json.loads(con.execute("SELECT snapshot_json FROM weekly_review").fetchone()[0])
    assert snapshot["actual_min"] == 45
    assert snapshot["reported_count"] == 2
    assert snapshot["unestimated_count"] == 1


def test_next_week_sums_active_goal_effort(client):
    area_id = client.post("/api/goals/areas", headers=HEADERS, json={"name": "Pessoal"}).json()[
        "id"
    ]
    for title, minutes in [("Leitura", 300), ("Estudo", 420)]:
        response = client.post(
            "/api/goals",
            headers=HEADERS,
            json={
                "area_id": area_id,
                "title": title,
                "unit": "item",
                "target": "24",
                "start_date": "2026-10-01",
                "pace": "1",
                "period_days": 7,
                "effort_minutes": minutes,
            },
        )
        assert response.status_code == 201
    sheet = client.get(WEEK).json()["sheet"]
    assert sheet["next_goal_minutes"] == 720
    assert sheet["next_goal_missing_count"] == 0
    assert sheet["next_fit"] == "cabe"


def settings(client, **changes):
    current = client.get("/api/settings").json()
    response = client.patch(
        "/api/settings", headers=HEADERS, json={"expected_revision": current["revision"], **changes}
    )
    assert response.status_code == 200, response.text


def test_next_week_free_time_uses_the_day_capacity_with_margin(client, db_path):
    settings(client, margin_pct=20)
    with closing(get_conn(db_path)) as con:
        task(con, "Relatório", "2026-10-26", 120)
        task(con, "Feita", "2026-10-27", 60, done_at="2026-10-23T12:00:00Z")
        con.commit()
    sheet = client.get(WEEK).json()["sheet"]
    # 08:00 às 18:00 com 20% de margem = 480 por dia; a tarefa aberta sai da segunda.
    assert sheet["next_free_min"] == 480 * 7 - 120
    assert sheet["next_window_missing_count"] == 0
    # Sem agenda conectada a cobertura não é completa, como no Hoje.
    assert sheet["next_coverage_complete"] is False


@pytest.mark.parametrize(
    ("effort_minutes", "linked_goal", "remaining", "fit"),
    [(90, 0, 0, "cabe"), (120, 0, 30, "apertado"), (90, 1, 90, "nao_cabe")],
    ids=["mesma-meta", "cobertura-parcial", "outra-meta"],
)
def test_next_week_counts_linked_task_once(
    client, db_path, effort_minutes, linked_goal, remaining, fit
):
    settings(
        client,
        margin_pct=20,
        day_window={str(i): {"wake": "08:00", "bed": "08:22"} for i in range(7)},
    )
    with closing(get_conn(db_path)) as con, con:
        area_id = area(con, "Pessoal")
    goal_ids = []
    for title, effort in [("Leitura", effort_minutes), ("Outra meta", 0)]:
        response = client.post(
            "/api/goals",
            headers=HEADERS,
            json={
                "area_id": area_id,
                "title": title,
                "unit": "item",
                "target": "24",
                "start_date": "2026-10-01",
                "pace": "1",
                "period_days": 7,
                "effort_minutes": effort,
            },
        )
        assert response.status_code == 201, response.text
        goal_ids.append(response.json()["id"])
    with closing(get_conn(db_path)) as con, con:
        task(con, "Tarefa vinculada", "2026-10-26", 90)
        task(con, "Tarefa avulsa", "2026-10-27", 10)
        con.execute(
            "INSERT INTO goal_link(goal_id,kind,task_id,role)"
            " SELECT ?,'tarefa',id,'apoio' FROM task WHERE title='Tarefa vinculada'",
            (goal_ids[linked_goal],),
        )

    sheet = client.get(WEEK).json()["sheet"]
    assert sheet["next_free_min"] == 7 * 17 - 90 - 10
    assert sheet["next_fit"] == fit
    assert sheet["next_goal_minutes"] == remaining
    assert {goal["title"]: goal["next_week_minutes"] for goal in sheet["goals"]} == {
        "Leitura": effort_minutes,
        "Outra meta": 0,
    }


def test_next_week_day_without_window_is_missing(client, db_path):
    # A tela de Ajustes exige os sete dias; um banco antigo pode não ter todos.
    with closing(get_conn(db_path)) as con:
        con.execute(
            "UPDATE settings SET day_window=? WHERE id=1",
            (json.dumps({str(i): WINDOW[str(i)] for i in range(5)}),),
        )
        con.commit()
    sheet = client.get(WEEK).json()["sheet"]
    assert sheet["next_free_min"] is None
    assert sheet["next_window_missing_count"] == 2
    assert sheet["next_fit"] is None


def test_stale_revision_is_a_conflict_and_changes_nothing(client):
    save(client, {"expected_revision": 0, "mode": "completa", "step": "limpar", "answers": {}})
    response = client.put(
        WEEK,
        headers=HEADERS,
        json={"expected_revision": 0, "mode": "completa", "step": "rever", "answers": {}},
    )
    assert response.status_code == 409
    assert response.json()["code"] == "revision_conflict"
    assert client.get(WEEK).json()["review"]["step"] == "limpar"


def test_future_week_cannot_be_reviewed(client):
    response = client.put(
        "/api/rituals/weeks/2026-10-26",
        headers=HEADERS,
        json={"expected_revision": 0, "mode": "completa", "step": "limpar", "answers": {}},
    )
    assert response.status_code == 422
    assert response.json()["code"] == "week_future"


@pytest.mark.parametrize(
    "body",
    [
        {"expected_revision": 0, "mode": "longa", "step": "limpar", "answers": {}},
        {"expected_revision": 0, "mode": "curta", "step": "fim", "answers": {}},
        {"expected_revision": 0, "mode": "curta", "step": "rever", "answers": {"outra": "x"}},
        {"expected_revision": 0, "mode": "curta", "step": "rever", "answers": {"rever": "x" * 501}},
    ],
    ids=["modo", "etapa", "chave", "longo"],
)
def test_invalid_body_is_422_without_echo(client, body):
    response = client.put(WEEK, headers=HEADERS, json=body)
    assert response.status_code == 422
    assert "xxxx" not in response.text


def test_put_requires_the_mutation_header(client):
    response = client.put(
        WEEK, json={"expected_revision": 0, "mode": "curta", "step": "rever", "answers": {}}
    )
    assert response.status_code == 403


def test_get_never_writes(client, db_path):
    appendix(db_path, client)
    with closing(get_conn(db_path)) as con:
        before = con.total_changes, con.execute("SELECT count(*) FROM weekly_review").fetchone()
    client.get(WEEK)
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM weekly_review").fetchone() == before[1]


def test_responses_and_logs_never_carry_answers(client, caplog):
    secret = "Diário íntimo da semana"
    save(
        client,
        {"expected_revision": 0, "mode": "completa", "step": "rever", "answers": {"rever": secret}},
    )
    stale = client.put(
        WEEK,
        headers=HEADERS,
        json={"expected_revision": 0, "mode": "completa", "step": "rever", "answers": {}},
    )
    assert secret not in stale.text
    assert secret not in caplog.text


def test_weekly_review_migration_upgrades_from_previous_version(tmp_path):
    names = [file.name for _, file in _MIGRATIONS]
    index = names.index("weekly_review.sql")
    path = tmp_path / "week.db"
    init_db(path, migrations=[(v, f.read_text(encoding="utf-8")) for v, f in _MIGRATIONS[:index]])
    with closing(get_conn(path)) as con, con:
        con.execute("INSERT INTO day_close(local_date,state) VALUES('2026-10-23','rascunho')")
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT count(*) FROM day_close").fetchone()[0] == 1
        assert con.execute("SELECT count(*) FROM weekly_review").fetchone()[0] == 0
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


def test_left_open_lists_tasks_from_earlier_days_of_the_week(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        task(con, "Marcar dentista", "2026-10-20", 10)
        task(con, "Revisar a proposta", "2026-10-22", 60)
        task(con, "Da semana passada", "2026-10-16", 15)
        task(con, "De hoje", "2026-10-24", 20)
        task(con, "Feita", "2026-10-21", None, None, "2026-10-21T15:00:00Z")
    body = client.get(WEEK).json()
    assert [t["title"] for t in body["left_open"]] == ["Marcar dentista", "Revisar a proposta"]
    assert body["left_open"][0]["revision"] == 1
