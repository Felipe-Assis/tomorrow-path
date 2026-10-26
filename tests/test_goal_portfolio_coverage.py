"""Fronteiras mensais da reserva com posições sintéticas."""

import pytest

from tests.test_goal_portfolio import detail, investment, link, position, reserve
from tests.test_goals import client as goals_client

client = goals_client


@pytest.mark.parametrize(
    ("first", "second", "on"),
    [
        ("2026-08-31", "2026-10-23", "2026-10-24"),
        ("2026-08-31", "2026-09-23", "2026-10-24"),
    ],
    ids=["missing_prior_month", "missing_current_month"],
)
def test_month_without_both_months_is_unknown(client, first, second, on):
    plan = reserve(client)
    pair = investment(client)
    position(client, pair, 3840000, 3918000, first)
    position(client, pair, 3980000, 3800000, second)
    link(client, plan, pair)
    data = client.get(f"/api/goals/{plan['id']}/portfolio?as_of={on}").json()
    assert data["month_saved_cents"] is None
    assert data["month_status"] == "sem_dado"
    assert detail(client, plan)["current_progress"]["value"] == "3980000"


def test_crypto_without_position_still_explains_price_variation(client):
    plan = reserve(client)
    pair = investment(client, "Cripto sintética", "cripto")
    link(client, plan, pair)
    data = client.get(f"/api/goals/{plan['id']}/portfolio").json()
    assert data["has_crypto"] is True


def test_aggregate_overflow_rejects_link_without_partial_write(client):
    plan = reserve(client)
    first, second = investment(client), investment(client, "CDB sintético", "renda_fixa")
    position(client, first, 5000000000000000, 100)
    position(client, second, 5000000000000000, 100)
    link(client, plan, first)
    response = client.post(
        f"/api/goals/{plan['id']}/links",
        json={
            **second,
            "kind": "investimento",
            "role": "progresso",
        },
    )
    assert response.status_code == 422
    assert len(detail(client, plan)["links"]) == 1
