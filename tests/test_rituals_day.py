"""F-22: Hoje, encerramento e volta com os dados sintéticos de dados-do-dia (24/10/2026)."""

from contextlib import closing
from datetime import date, datetime

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.routers.rituals_day import Agenda, AgendaEvent, get_agenda
from app.routers.time_habits import get_today
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.test_money_links_followups import tx

client = money_client
db_path = money_db_path
DAY = date(2026, 10, 24)
WINDOW = {str(i): {"wake": "08:00", "bed": "18:00"} for i in range(7)}


def at(hour: str) -> datetime:
    return datetime.fromisoformat(f"2026-10-24T{hour}:00-03:00")


# Agenda simulada do apêndice (03 §5.1; dados-do-dia "Fatos"): o jogo fica fora da janela.
APPENDIX = [
    AgendaEvent(title="Caminhada", start=at("09:00"), end=at("09:45")),
    AgendaEvent(title="Almoço com a família", start=at("11:00"), end=at("12:00")),
    AgendaEvent(title="Conserto do carro", start=at("15:00"), end=at("16:30")),
    AgendaEvent(title="Jogo do campeonato (TV)", start=at("20:00"), end=at("22:00")),
]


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


def task(client, title, planned_on="2026-10-24", estimate=None, **extra):
    body = {"title": title, "planned_on": planned_on, "estimate_min": estimate, **extra}
    response = client.post("/api/time/tasks", headers=HEADERS, json=body)
    assert response.status_code == 201, response.text
    return response.json()


def appendix_tasks(client):
    return [
        task(client, "Pagar a conta de luz", estimate=20, due_on="2026-10-30"),
        task(client, "Responder orçamento do eletricista", estimate=25),
        task(client, "Separar livros para doar", estimate=40),
    ]


def nubank_invoice(client):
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


def test_appendix_agenda_gives_sobra_and_invoice(client):
    appendix_tasks(client)
    nubank_invoice(client)
    client.app.dependency_overrides[get_agenda] = lambda: (
        lambda con, day: Agenda(connected=True, events=APPENDIX)
    )
    today = client.get("/api/rituals/today").json()
    assert today["capacity"]["capacidade_min"] == 283  # Livre 4 h 43
    assert today["capacity"]["planejado_min"] == 85  # Planejado 1 h 25
    assert today["capacity"]["saldo_min"] == 198  # Sobra 3 h 18
    assert today["calendar_connected"] is True
    assert [e["title"] for e in today["events"]][:1] == ["Caminhada"]
    assert [t["title"] for t in today["tasks"]] == [
        "Pagar a conta de luz",
        "Responder orçamento do eletricista",
        "Separar livros para doar",
    ]
    [invoice] = today["invoices"]
    assert (invoice["account_name"], invoice["closes_on"], invoice["due_on"]) == (
        "Nubank",
        "2026-10-24",
        "2026-11-01",
    )


def test_without_agenda_today_works_with_tasks_only(client):
    appendix_tasks(client)
    today = client.get("/api/rituals/today").json()
    assert today["calendar_connected"] is False
    assert today["events"] == []
    # 600 min de janela, 30% de margem: 420 livres, 85 planejados.
    assert today["capacity"]["saldo_min"] == 335
    assert today["capacity"]["cobertura_completa"] is False
    assert len(today["tasks"]) == 3
    assert today["invoices"] == []


def test_invoice_outside_its_days_is_not_shown(client):
    nubank_invoice(client)
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 20)
    assert client.get("/api/rituals/today").json()["invoices"] == []
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 28)
    [invoice] = client.get("/api/rituals/today").json()["invoices"]
    assert invoice["due_on"] == "2026-11-01"
    client.app.dependency_overrides[get_today] = lambda: date(2026, 11, 2)
    assert client.get("/api/rituals/today").json()["invoices"] == []


def test_today_shows_item_total_on_due_day_until_invoice_is_paid(client):
    checking = post(client, "/api/money/accounts", CORRENTE)
    card = post(client, "/api/money/accounts", CARTAO)
    invoice = post(
        client,
        "/api/money/invoices",
        {
            "account_id": card["id"],
            "competence_month": "2026-10",
            "informed_total_cents": 1500,
        },
    )
    tx(client, -1000, account_id=card["id"], invoice_id=invoice["id"])
    client.app.dependency_overrides[get_today] = lambda: date(2026, 11, 1)

    assert client.get("/api/rituals/today").json()["invoices"] == [
        {
            "id": invoice["id"],
            "account_name": card["name"],
            "currency": "BRL",
            "closes_on": "2026-10-24",
            "due_on": "2026-11-01",
            "total_cents": 1000,
            "payment_status": "em_aberto",
        }
    ]

    payment = tx(client, -1500, account_id=checking["id"])
    post(
        client,
        "/api/money/transfers",
        {
            "from_account_id": checking["id"],
            "to_account_id": card["id"],
            "amount_cents": 1500,
            "kind": "pagamento_fatura",
            "invoice_id": invoice["id"],
            "out_transaction_id": payment["id"],
            "leg_revisions": {str(payment["id"]): payment["revision"]},
        },
    )

    assert client.get("/api/rituals/today").json()["invoices"] == []


def test_done_and_aside_tasks_and_carried(client):
    luz, orcamento, livros = appendix_tasks(client)
    old = task(client, "Marcar dentista", planned_on="2026-10-19", estimate=15)
    task(client, "Sem data", planned_on=None)
    client.patch(
        f"/api/time/tasks/{luz['id']}",
        headers=HEADERS,
        json={"expected_revision": 1, "state": "feita"},
    )
    client.patch(
        f"/api/time/tasks/{livros['id']}",
        headers=HEADERS,
        json={"expected_revision": 1, "state": "largada"},
    )
    today = client.get("/api/rituals/today").json()
    assert [(t["title"], t["state"]) for t in today["tasks"]] == [
        ("Pagar a conta de luz", "feita"),
        ("Responder orçamento do eletricista", "aberta"),
    ]
    assert today["capacity"]["planejado_min"] == 25
    assert [t["id"] for t in today["carried"]] == [old["id"]]
    assert today["carried"][0]["planned_on"] == "2026-10-19"
    assert orcamento["id"] in [t["id"] for t in today["tasks"]]


def test_area_name_comes_with_the_task(client):
    area = client.post("/api/goals/areas", headers=HEADERS, json={"name": "Casa"}).json()
    task(client, "Comprar lâmpada da varanda", estimate=30, area_id=area["id"])
    [item] = client.get("/api/rituals/today").json()["tasks"]
    assert (item["area_id"], item["area_name"]) == (area["id"], "Casa")


def test_visit_records_previous_opening_and_get_does_not_write(client, db_path):
    assert client.get("/api/rituals/today").json()["previous_open_on"] is None
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT COUNT(*) FROM day_visit").fetchone()[0] == 0
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 18)
    assert client.post("/api/rituals/today/visit", headers=HEADERS).json() == {
        "previous_open_on": None
    }
    client.app.dependency_overrides[get_today] = lambda: DAY
    assert client.get("/api/rituals/today").json()["previous_open_on"] == "2026-10-18"
    first = client.post("/api/rituals/today/visit", headers=HEADERS).json()
    again = client.post("/api/rituals/today/visit", headers=HEADERS).json()
    assert first == again == {"previous_open_on": "2026-10-18"}
    assert client.get("/api/rituals/today").json()["previous_open_on"] == "2026-10-18"
    assert client.post("/api/rituals/today/visit").status_code == 403


def test_carry_applies_all_or_nothing(client):
    one = task(client, "Marcar dentista", planned_on="2026-10-19")
    two = task(client, "Revisar a proposta", planned_on="2026-10-21")
    stale = client.post(
        "/api/rituals/today/tasks",
        headers=HEADERS,
        json={
            "changes": [
                {"task_id": one["id"], "expected_revision": 1, "state": "largada"},
                {"task_id": two["id"], "expected_revision": 7, "state": "largada"},
            ]
        },
    )
    assert stale.status_code == 409
    assert {t["id"] for t in client.get("/api/rituals/today").json()["carried"]} == {
        one["id"],
        two["id"],
    }
    applied = client.post(
        "/api/rituals/today/tasks",
        headers=HEADERS,
        json={
            "changes": [
                {"task_id": one["id"], "expected_revision": 1, "state": "largada"},
                {"task_id": two["id"], "expected_revision": 1, "planned_on": "2026-10-24"},
            ]
        },
    )
    assert applied.status_code == 200, applied.text
    by_id = {t["id"]: t for t in applied.json()}
    # "Com a data": deixar de lado conserva o dia planejado.
    assert (by_id[one["id"]]["state"], by_id[one["id"]]["planned_on"]) == (
        "largada",
        "2026-10-19",
    )
    today = client.get("/api/rituals/today").json()
    assert today["carried"] == []
    assert [t["title"] for t in today["tasks"]] == ["Revisar a proposta"]
    undo = client.post(
        "/api/rituals/today/tasks",
        headers=HEADERS,
        json={"changes": [{"task_id": one["id"], "expected_revision": 2, "state": "aberta"}]},
    )
    assert undo.json()[0]["state"] == "aberta"


def test_carry_rejects_unknown_task_and_empty_list(client):
    response = client.post(
        "/api/rituals/today/tasks",
        headers=HEADERS,
        json={"changes": [{"task_id": 999, "expected_revision": 1, "state": "largada"}]},
    )
    assert response.status_code == 404
    assert (
        client.post("/api/rituals/today/tasks", headers=HEADERS, json={"changes": []}).status_code
        == 422
    )


def close_body(decisions, revision=0, close=True, diary=None):
    return {"expected_revision": revision, "decisions": decisions, "close": close, "diary": diary}


def test_close_rejects_new_pending_task(client):
    one = task(client, "Tarefa A")
    url = "/api/rituals/days/2026-10-24/close"
    before = client.get(url).json()
    two = task(client, "Tarefa B")
    response = client.put(
        url,
        headers=HEADERS,
        json=close_body(
            [{"task_id": one["id"], "expected_revision": 1, "action": "amanha"}],
            revision=before["revision"],
            diary="Rascunho local",
        ),
    )
    assert response.status_code == 409
    after = client.get(url).json()
    assert after["state"] == "aberto"
    assert after["revision"] == before["revision"]
    assert after["diary"] is None
    assert {t["id"] for t in after["open_tasks"]} == {one["id"], two["id"]}
    assert all(t["revision"] == 1 for t in after["open_tasks"])


@pytest.mark.parametrize("endpoint", ["close", "carry"], ids=["close", "carry"])
def test_duplicate_task_changes_are_rejected(client, endpoint):
    one = task(client, "Tarefa A")
    change = {"task_id": one["id"], "expected_revision": 1}
    if endpoint == "close":
        response = client.put(
            "/api/rituals/days/2026-10-24/close",
            headers=HEADERS,
            json=close_body([{**change, "action": "amanha"}, {**change, "action": "largar"}]),
        )
    else:
        response = client.post(
            "/api/rituals/today/tasks",
            headers=HEADERS,
            json={"changes": [{**change, "state": "largada"}, {**change, "state": "aberta"}]},
        )
    assert response.status_code == 422
    after = client.get("/api/rituals/days/2026-10-24/close").json()
    assert after["revision"] == 0
    assert after["open_tasks"][0]["revision"] == 1


def test_close_applies_tomorrow_other_day_and_aside_at_once(client):
    luz, orcamento, livros = appendix_tasks(client)
    client.patch(
        f"/api/time/tasks/{luz['id']}",
        headers=HEADERS,
        json={"expected_revision": 1, "state": "feita"},
    )
    draft = client.get("/api/rituals/days/2026-10-24/close").json()
    assert draft["state"] == "aberto"
    assert [t["title"] for t in draft["open_tasks"]] == [
        "Responder orçamento do eletricista",
        "Separar livros para doar",
    ]
    assert [t["title"] for t in draft["done_tasks"]] == ["Pagar a conta de luz"]
    decisions = [
        {"task_id": orcamento["id"], "expected_revision": 1, "action": "amanha"},
        {
            "task_id": livros["id"],
            "expected_revision": 1,
            "action": "outro",
            "planned_on": "2026-10-31",
        },
    ]
    response = client.put(
        "/api/rituals/days/2026-10-24/close", headers=HEADERS, json=close_body(decisions)
    )
    assert response.status_code == 200, response.text
    closed = response.json()
    assert closed["state"] == "encerrado"
    assert closed["closed_at"] is not None
    assert [(m["title"], m["planned_on"]) for m in closed["moved"]] == [
        ("Responder orçamento do eletricista", "2026-10-25"),
        ("Separar livros para doar", "2026-10-31"),
    ]
    assert closed["open_tasks"] == []
    tasks = {t["id"]: t for t in client.get("/api/time/tasks").json()["items"]}
    assert tasks[orcamento["id"]]["planned_on"] == "2026-10-25"
    assert tasks[livros["id"]]["planned_on"] == "2026-10-31"
    assert client.get("/api/rituals/today").json()["close_state"] == "encerrado"
    again = client.put(
        "/api/rituals/days/2026-10-24/close",
        headers=HEADERS,
        json=close_body([], revision=closed["revision"]),
    )
    assert again.status_code == 409


def test_close_aside_keeps_date(client):
    one = task(client, "Separar livros para doar", estimate=40)
    response = client.put(
        "/api/rituals/days/2026-10-24/close",
        headers=HEADERS,
        json=close_body([{"task_id": one["id"], "expected_revision": 1, "action": "largar"}]),
    )
    assert response.status_code == 200
    item = client.get("/api/time/tasks").json()["items"][0]
    assert (item["state"], item["planned_on"]) == ("largada", "2026-10-24")


def test_close_conflict_applies_nothing(client):
    luz, orcamento, livros = appendix_tasks(client)
    response = client.put(
        "/api/rituals/days/2026-10-24/close",
        headers=HEADERS,
        json=close_body(
            [
                {"task_id": luz["id"], "expected_revision": 1, "action": "amanha"},
                {"task_id": orcamento["id"], "expected_revision": 1, "action": "amanha"},
                {"task_id": livros["id"], "expected_revision": 3, "action": "largar"},
            ]
        ),
    )
    assert response.status_code == 409
    tasks = {t["id"]: t for t in client.get("/api/time/tasks").json()["items"]}
    assert tasks[orcamento["id"]]["planned_on"] == "2026-10-24"
    assert tasks[livros["id"]]["state"] == "aberta"
    assert client.get("/api/rituals/days/2026-10-24/close").json()["state"] == "aberto"


@pytest.mark.parametrize(
    "decision",
    [
        {"action": "outro", "planned_on": "2026-10-24"},
        {"action": "outro"},
        {"action": "amanha", "planned_on": "2026-10-30"},
    ],
    ids=["same-day", "no-date", "date-with-tomorrow"],
)
def test_close_validates_other_day(client, decision):
    one = task(client, "Separar livros para doar")
    response = client.put(
        "/api/rituals/days/2026-10-24/close",
        headers=HEADERS,
        json=close_body([{"task_id": one["id"], "expected_revision": 1, **decision}]),
    )
    assert response.status_code == 422


def test_draft_and_diary_are_saved_without_touching_tasks(client):
    one = task(client, "Separar livros para doar")
    draft = client.put(
        "/api/rituals/days/2026-10-24/close",
        headers=HEADERS,
        json=close_body(
            [{"task_id": one["id"], "expected_revision": 1, "action": "largar"}],
            close=False,
            diary="Carro no conserto até terça.",
        ),
    ).json()
    assert draft["state"] == "rascunho"
    assert draft["diary"] == "Carro no conserto até terça."
    assert draft["decisions"][0]["action"] == "largar"
    assert client.get("/api/time/tasks").json()["items"][0]["state"] == "aberta"
    stale = client.put(
        "/api/rituals/days/2026-10-24/close", headers=HEADERS, json=close_body([], revision=0)
    )
    assert stale.status_code == 409


def test_future_day_cannot_be_closed(client):
    response = client.put(
        "/api/rituals/days/2026-10-25/close", headers=HEADERS, json=close_body([])
    )
    assert response.status_code == 422


def test_reopen_restores_untouched_tasks_and_reports_changed_ones(client):
    orcamento = task(client, "Responder orçamento do eletricista", estimate=25)
    livros = task(client, "Separar livros para doar", estimate=40)
    closed = client.put(
        "/api/rituals/days/2026-10-24/close",
        headers=HEADERS,
        json=close_body(
            [
                {"task_id": orcamento["id"], "expected_revision": 1, "action": "amanha"},
                {"task_id": livros["id"], "expected_revision": 1, "action": "largar"},
            ]
        ),
    ).json()
    # Mudança feita depois do encerramento, em outra tela: o reabrir não a desfaz.
    client.patch(
        f"/api/time/tasks/{orcamento['id']}",
        headers=HEADERS,
        json={"expected_revision": 2, "planned_on": "2026-10-27"},
    )
    response = client.post(
        "/api/rituals/days/2026-10-24/reopen",
        headers=HEADERS,
        json={"expected_revision": closed["revision"]},
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["restored"] == ["Separar livros para doar"]
    assert body["kept"] == ["Responder orçamento do eletricista"]
    assert body["close"]["state"] == "rascunho"
    tasks = {t["id"]: t for t in client.get("/api/time/tasks").json()["items"]}
    assert (tasks[livros["id"]]["state"], tasks[livros["id"]]["planned_on"]) == (
        "aberta",
        "2026-10-24",
    )
    assert tasks[orcamento["id"]]["planned_on"] == "2026-10-27"
    stale = client.post(
        "/api/rituals/days/2026-10-24/reopen",
        headers=HEADERS,
        json={"expected_revision": closed["revision"]},
    )
    assert stale.status_code == 409


def test_day_close_upgrade_from_previous_version(tmp_path):
    prior = []
    for version, path in _MIGRATIONS:
        if path.name == "day_close.sql":
            break
        prior.append((version, path.read_text(encoding="utf-8")))
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=prior)
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO task(client_id,title,planned_on,created_at,updated_at)"
            " VALUES ('a','Marcar dentista','2026-10-19','2026-10-19','2026-10-19')"
        )
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT title FROM task").fetchone()[0] == "Marcar dentista"
        assert con.execute("SELECT COUNT(*) FROM day_close").fetchone()[0] == 0
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []


def test_day_tables_in_full_export(client):
    from app.services.money.exports import EXPORT_TABLES

    assert {"day_close", "day_visit"} <= set(EXPORT_TABLES)


def test_logs_do_not_carry_task_titles(client, caplog):
    one = task(client, "Título secreto da tarefa")
    with caplog.at_level("DEBUG"):
        client.put(
            "/api/rituals/days/2026-10-24/close",
            headers=HEADERS,
            json=close_body([{"task_id": one["id"], "expected_revision": 9, "action": "largar"}]),
        )
        client.get("/api/rituals/today")
    assert "secreto" not in caplog.text
