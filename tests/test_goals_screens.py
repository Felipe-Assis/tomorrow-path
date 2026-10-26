"""Os corpos que as telas da 3.7 mandam são aceitos pela API (a folha "Nova meta" e o "Ajustar")."""

from tests.test_goals import client as goals_client
from tests.test_goals import post

client = goals_client


def test_new_goal_sheet_payload_is_accepted(client):
    area = post(client, "/goals/areas", name="Hobbies", position=0)
    goal = post(
        client,
        "/goals",
        area_id=area["id"],
        title="Ler 12 livros",
        unit="livro",
        target="12",
        initial_value="0",
        tolerance="0",
        due_date="2026-12-31",
        effort_minutes=180,
        contribution_cents=None,
        pace="1.217391",
        period_days=7,
        start_date="2026-10-24",
        progress_source="manual",
    )
    assert goal["effort_minutes"] == 180 and goal["period_days"] == 7
    adjusted = client.patch(
        f"/api/goals/{goal['id']}",
        json={"expected_revision": goal["revision"], "effort_minutes": 120},
    )
    assert adjusted.status_code == 200, adjusted.text
    assert adjusted.json()["effort_minutes"] == 120


def test_money_goal_sheet_payload_uses_cents(client):
    area = post(client, "/goals/areas", name="Dinheiro", position=0)
    goal = post(
        client,
        "/goals",
        area_id=area["id"],
        title="Reserva",
        unit="BRL",
        target="6000000",
        initial_value="0",
        tolerance="0",
        due_date=None,
        effort_minutes=None,
        contribution_cents=140000,
        pace="140000",
        period_days=7,
        start_date="2026-10-24",
        progress_source="manual",
    )
    assert goal["contribution_cents"] == 140000
