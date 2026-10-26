"""API com banco descartável e valores sintéticos de 03 §5.3/5.4 e DD D6."""

from contextlib import closing
from decimal import Decimal
from uuid import uuid4

import pytest

from app.db import get_conn
from tests.test_goals import client as goals_client
from tests.test_goals import goal, post

client = goals_client


def forecast(client, months=("2026-11",), expenses=None, income=1240000, omit=()):
    settings = client.get("/api/settings").json()
    expenses = list(expenses or [])
    covered = {expense["category_id"] for expense in expenses}
    for category in client.get("/api/money/categories").json():
        if (
            category["type"] == "despesa"
            and category["archived_at"] is None
            and category["id"] not in covered
            and category["id"] not in omit
            and (category["parent_id"] is None or category["parent_id"] not in covered)
        ):
            expenses.append({"category_id": category["id"], "amount_cents": 0})
            covered.add(category["id"])
    response = client.patch(
        "/api/settings",
        json={
            "expected_revision": settings["revision"],
            "money_forecasts": [
                {
                    "month": month,
                    "income_cents": income,
                    "reserve_cents": 0,
                    "expenses": expenses,
                }
                for month in months
            ],
        },
    )
    assert response.status_code == 200, response.text


def evaluate(client, item, start="2026-11-01", end="2026-11-30", **params):
    response = client.get(
        f"/api/goals/{item['id']}/fit", params={"from": start, "to": end, **params}
    )
    assert response.status_code == 200, response.text
    assert response.headers["cache-control"] == "no-store"
    return response.json()


def test_fit_projects_reserve_without_promising_future_budgets(client):
    item = goal(
        client, unit="BRL", target=6000000, initial_value=3840000, contribution_cents=140000
    )
    forecast(client)
    result = evaluate(client, item)
    assert result["status"] == "cabe"
    assert result["projection"]["installments"] == 16
    assert result["projection"]["completion_month"] == "2028-02"
    assert result["months"][0]["remaining_cents"] == 1100000
    assert evaluate(client, item, end="2026-12-31")["status"] == "dados_insuficientes"


def test_projection_waits_for_goal_start(client):
    item = goal(
        client,
        unit="BRL",
        target=6000000,
        initial_value=3840000,
        contribution_cents=140000,
        start_date="2027-01-01",
    )
    forecast(client)
    result = evaluate(client, item)
    assert result["months"][0]["contribution_cents"] == 0
    assert result["projection"]["installments"] == 16
    assert result["projection"]["completion_month"] == "2028-04"
    assert result["projection"]["last_contribution_cents"] == 60000


@pytest.mark.parametrize("other", [False, True], ids=["self", "other"])
def test_reached_goal_needs_no_contribution(client, other):
    reached = goal(
        client, unit="BRL", target=6000000, initial_value=3840000, contribution_cents=140000
    )
    post(
        client,
        f"/goals/{reached['id']}/progress",
        value="6000000",
        unit="BRL",
        source_key="synthetic",
        observed_at="2026-10-24T12:00:00Z",
    )
    item = goal(client, remaining_cents=0) if other else reached
    forecast(client, income=0)
    result = evaluate(client, item)
    if not other:
        assert result["projection"]["installments"] == 0
    assert result["goal_state"] == "ativa"
    assert result["months"][0]["contribution_cents"] == 0
    assert result["months"][0]["remaining_cents"] == 0
    assert result["status"] == "cabe"


@pytest.mark.parametrize(
    "fields,observation",
    [
        ({"remaining_cents": 2160000}, {}),
        ({}, {"observed_at": "2026-12-01T12:00:00Z"}),
    ],
    ids=["explicit", "future"],
)
def test_reached_observation_does_not_override_cost_or_selected_history(
    client, fields, observation
):
    item = goal(
        client,
        unit="BRL",
        target=6000000,
        initial_value=3840000,
        contribution_cents=140000,
        **fields,
    )
    post(
        client,
        f"/goals/{item['id']}/progress",
        **{
            "value": "6000000",
            "unit": "BRL",
            "source_key": "synthetic",
            "observed_at": "2026-10-24T12:00:00Z",
            **observation,
        },
    )
    forecast(client, income=0)
    result = evaluate(client, item)
    assert result["projection"]["installments"] == 16
    assert result["months"][0]["contribution_cents"] == 140000
    assert result["status"] == "nao_cabe"


@pytest.mark.parametrize(
    "source,value,quality",
    [("manual", None, "unknown"), ("sala", "6000000", "measured")],
    ids=["unknown", "source"],
)
def test_unknown_progress_and_cost_remain_unknown(client, source, value, quality):
    item = goal(client, unit="BRL", target=6000000, initial_value=3840000, progress_source=source)
    post(
        client,
        f"/goals/{item['id']}/progress",
        value=value,
        quality=quality,
        unit="BRL",
        source_key="synthetic",
        observed_at="2026-10-24T12:00:00Z",
    )
    forecast(client, income=0)
    result = evaluate(client, item)
    assert result["projection"] is None
    assert result["months"][0]["contribution_cents"] is None
    assert result["status"] == "dados_insuficientes"


def test_pace_payload_reading_fixture_and_no_write(client):
    item = goal(client, due_date="2026-12-31", tolerance="1", remaining_cents=0)
    post(
        client,
        f"/goals/{item['id']}/progress",
        value="19",
        unit="livro",
        source_key="synthetic",
        observed_at="2026-10-24T12:00:00Z",
    )
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        before = list(con.iterdump())
    result = evaluate(client, item, "2026-10-24", "2026-10-31")
    assert result["pace"]["status"] == "no_ritmo"
    assert Decimal(result["pace"]["expected"]).quantize(Decimal(".0001")) == Decimal("19.5288")
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert list(con.iterdump()) == before


def test_missing_agenda_and_costs_remain_unknown(client):
    item = goal(
        client,
        remaining_minutes=None,
        effort_minutes=240,
        pace="1",
        period_days=7,
        remaining_cents=0,
    )
    forecast(client)
    result = evaluate(client, item)
    assert result["status"] == "dados_insuficientes"
    assert "calendar_capacity" in result["weeks"][0]["missing"]
    assert result["weeks"][0]["demand_minutes"] is not None


def test_missing_category_forecast_and_parent_coverage(client):
    parent = post(client, "/money/categories", name="Casa", type="despesa")
    child = post(
        client, "/money/categories", name="Aluguel", type="despesa", parent_id=parent["id"]
    )
    item = goal(client, contribution_cents=140000)
    forecast(client, omit=(parent["id"], child["id"]))
    result = evaluate(client, item)
    assert result["status"] == "dados_insuficientes"
    assert set(result["missing_categories"]["2026-11"]) == {parent["id"], child["id"]}
    forecast(client, expenses=[{"category_id": parent["id"], "amount_cents": 987035}])
    result = evaluate(client, item)
    assert result["status"] == "cabe"
    assert result["months"][0]["remaining_cents"] == 112965


def test_other_goal_contribution_is_reserved_and_covered_target_is_explicit(client):
    item = goal(client, contribution_cents=140000)
    goal(client, contribution_cents=40000)
    forecast(client, expenses=[{"category_id": None, "amount_cents": 987035}])
    result = evaluate(client, item)
    assert result["months"][0]["remaining_cents"] == 72965
    result = evaluate(client, item, covered_by_category="true")
    assert result["months"][0]["remaining_cents"] == 212965
    assert result["months"][0]["covered_by_category"] is True


@pytest.mark.parametrize(
    "params,status",
    [
        ({"from": "2026-12-01", "to": "2026-11-01"}, 422),
        ({"from": "bad", "to": "2026-11-01"}, 422),
        ({}, 422),
    ],
    ids=["reverse", "date", "missing"],
)
def test_safe_invalid_horizon(client, params, status, caplog):
    item = goal(client)
    response = client.get(f"/api/goals/{item['id']}/fit", params=params)
    assert response.status_code == status
    assert set(response.json()) == {"code", "message"}
    assert "bad" not in response.text
    assert "Ler livros" not in caplog.text


def test_missing_goal(client):
    assert client.get("/api/goals/999/fit?from=2026-11-01&to=2026-11-30").status_code == 404


def test_installment_forecast_is_replaced_by_reviewed_transaction(client):
    item = goal(client, contribution_cents=140000)
    category = post(client, "/money/categories", name="Compras sintéticas", type="despesa")
    forecast(client, expenses=[{"category_id": category["id"], "amount_cents": 98000}])
    with closing(get_conn(client.app.state.settings.app_db_path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date,opening_balance_cents) "
            "VALUES('Cartão sintético','cartao','2026-01-01',0)"
        )
        con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality) "
            "VALUES(1,'Compra sintética',2,'informado')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
            "quality,state) VALUES(1,1,'2026-10',98000,'informado','lancada')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
            "quality,state) VALUES(1,2,'2026-11',98000,'informado','prevista')"
        )
        con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,"
            "kind,description_original,description_normalized,category_id,review_state,"
            "source,content_key,installment_id) VALUES(1,'2026-10-10','2026-10',-98000,"
            "'despesa','Sintética','SINTETICA',?,'revisado','manual','synthetic-a',1)",
            (category["id"],),
        )
    before = evaluate(client, item)
    assert before["months"][0]["expenses_cents"] == 98000
    with closing(get_conn(client.app.state.settings.app_db_path)) as con, con:
        con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,"
            "kind,description_original,description_normalized,category_id,review_state,"
            "source,content_key,installment_id) VALUES(1,'2026-11-10','2026-11',-98000,"
            "'despesa','Sintética','SINTETICA',?,'revisado','manual','synthetic-b',2)",
            (category["id"],),
        )
    after = evaluate(client, item)
    assert after["months"] == before["months"]


def test_observed_expense_above_forecast_refund_and_transfer(client):
    item = goal(client, contribution_cents=140000)
    forecast(client, expenses=[{"category_id": None, "amount_cents": 10000}])
    with closing(get_conn(client.app.state.settings.app_db_path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date,opening_balance_cents) "
            "VALUES('Conta sintética','corrente','2026-01-01',0)"
        )
        for amount, kind, state, voided in [
            (-25000, "despesa", "revisado", None),
            (5000, "estorno", "revisado", None),
            (-431280, "transferencia", "revisado", None),
            (-1000, "despesa", "pendente", None),
            (-9000, "despesa", "revisado", "2026-11-01"),
        ]:
            con.execute(
                "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,"
                "kind,description_original,description_normalized,review_state,source,"
                "content_key,voided_at) VALUES(1,'2026-11-10','2026-11',?,?,'Sintética',"
                "'SINTETICA',?,'manual','synthetic',?)",
                (amount, kind, state, voided),
            )
    result = evaluate(client, item)
    assert result["months"][0]["expenses_cents"] == 20000
    assert result["months"][0]["remaining_cents"] == 1080000
    forecast(client)
    assert evaluate(client, item)["missing_categories"]["2026-11"] == [None]


def test_pace_uses_local_day_and_ignores_future_observations(client):
    item = goal(client, remaining_cents=0, due_date="2026-12-31", tolerance="1")
    for key, value, stamp in [
        ("early", "19", "2026-10-25T02:59:00Z"),
        ("future", "24", "2026-10-25T03:00:00Z"),
    ]:
        post(
            client,
            f"/goals/{item['id']}/progress",
            value=value,
            unit="livro",
            source_key=key,
            observed_at=stamp,
        )
    result = evaluate(client, item, "2026-10-24", "2026-10-31")
    assert result["pace"]["current"] == "19"
    assert result["pace"]["status"] == "no_ritmo"


def test_pause_history_freezes_pace_without_changing_plan(client, monkeypatch):
    from app.services.goals import store

    item = goal(client, target="10", due_date="2026-01-10", remaining_cents=0)
    for stamp, state, revision in [
        ("2026-01-03T12:00:00+00:00", "pausada", 1),
        ("2026-01-05T12:00:00+00:00", "ativa", 2),
    ]:
        monkeypatch.setattr(store, "now", lambda stamp=stamp: stamp)
        response = client.patch(
            f"/api/goals/{item['id']}",
            json={"state": state, "expected_revision": revision, "operation_id": str(uuid4())},
        )
        assert response.status_code == 200
    result = evaluate(client, item, "2026-01-05", "2026-01-10")
    assert result["pace"]["expected"] == "3"
    assert result["pace"]["recalculation_required"]
    assert client.get(f"/api/goals/{item['id']}").json()["pace"] is None


def test_total_cost_without_schedule_is_insufficient(client):
    item = goal(client, remaining_minutes=3600, remaining_cents=2160000)
    forecast(client)
    result = evaluate(client, item)
    assert result["status"] == "dados_insuficientes"
    assert "goal_time_cost" in result["weeks"][0]["missing"]
    assert "goal_money_cost" in result["months"][0]["missing"]


def test_closed_goal_does_not_consume_other_goals_budget(client):
    item = goal(client, contribution_cents=140000)
    goal(client, state="desisti", contribution_cents=999999)
    forecast(client)
    result = evaluate(client, item)
    assert result["months"][0]["remaining_cents"] == 1100000


def test_fit_error_does_not_echo_values_or_title(client, caplog):
    item = goal(client, title="Título privado sintético", contribution_cents=1)
    maximum = 9007199254740991
    forecast(client, expenses=[{"category_id": None, "amount_cents": maximum}], income=0)
    response = client.get(f"/api/goals/{item['id']}/fit?from=2026-11-01&to=2026-11-30")
    assert response.status_code == 422
    assert response.json()["code"] == "out_of_range"
    assert str(maximum) not in response.text + caplog.text
    assert "Título privado" not in response.text + caplog.text


def test_time_aggregation_stays_in_exact_javascript_integer_range(client):
    item = goal(
        client,
        remaining_minutes=None,
        effort_minutes=9007199254740991,
        pace="1",
        period_days=1,
        remaining_cents=0,
    )
    response = client.get(f"/api/goals/{item['id']}/fit?from=2026-11-02&to=2026-11-08")
    assert response.status_code == 422
    assert response.json()["code"] == "out_of_range"
