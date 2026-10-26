"""Capacidade da semana pelas janelas de Ajustes › Horários, sem a agenda do Google (2.3, 2.11)."""

import json
import subprocess
from contextlib import closing
from pathlib import Path

from app.db import get_conn
from tests.test_goals import client as goals_client
from tests.test_goals import goal, post
from tests.test_goals_fit_api import evaluate

client = goals_client
WEEK = {"start": "2026-11-02", "end": "2026-11-08"}


def windows(client, wake="08:00", bed="10:00"):
    settings = client.get("/api/settings").json()
    response = client.patch(
        "/api/settings",
        json={
            "expected_revision": settings["revision"],
            "day_window": {str(day): {"wake": wake, "bed": bed} for day in range(7)},
        },
    )
    assert response.status_code == 200, response.text


def weekly(client, minutes):
    return goal(
        client,
        remaining_minutes=None,
        effort_minutes=minutes,
        pace="1",
        period_days=7,
        remaining_cents=0,
    )


def test_windows_give_week_capacity_without_calendar(client):
    item = weekly(client, 240)
    weekly(client, 360)
    windows(client)
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        before = list(con.iterdump())
    result = evaluate(client, item, **WEEK)
    week = result["weeks"][0]
    # 2 h por dia menos 30% de margem: 84 min × 7 = 588 min contra 600 pedidos.
    assert week["available_minutes"] == 588
    assert week["demand_minutes"] == 600
    assert week["status"] == "nao_cabe"
    assert week["missing_minutes"] == 12
    assert result["calendar_coverage"] is False
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert list(con.iterdump()) == before


def test_wider_windows_fit(client):
    item = weekly(client, 240)
    windows(client, bed="18:00")
    week = evaluate(client, item, **WEEK)["weeks"][0]
    assert week["available_minutes"] == 420 * 7
    assert week["status"] == "cabe"


def test_without_windows_week_stays_unknown(client):
    item = weekly(client, 240)
    week = evaluate(client, item, **WEEK)["weeks"][0]
    assert week["status"] == "dados_insuficientes"
    assert week["available_minutes"] is None
    assert "calendar_capacity" in week["missing"]


def test_screen_adjustment_respects_real_task_floor(client):
    item = weekly(client, 600)
    windows(client)
    task = post(client, "/time/tasks", title="Leitura", planned_on="2026-11-02", estimate_min=600)
    post(client, f"/goals/{item['id']}/links", kind="tarefa", task_id=task["id"])

    def suggestion():
        week = evaluate(client, item, **WEEK)["weeks"][0]
        code = """
import { readFileSync } from 'node:fs';
import { adjustment } from './frontend/src/views/Metas/model.ts';
const {goal, week} = JSON.parse(readFileSync(0, 'utf8'));
const result = adjustment(
  [goal], week.missing_minutes, week.goal_task_minutes, week.goal_effort_minutes);
process.stdout.write(JSON.stringify(result));
"""
        result = subprocess.run(
            ["node", "--experimental-strip-types", "--input-type=module", "-e", code],
            input=json.dumps({"goal": item, "week": week}),
            capture_output=True,
            text=True,
            cwd=Path(__file__).resolve().parents[1],
            check=True,
        )
        return json.loads(result.stdout)

    assert suggestion() is None
    response = client.patch(
        f"/api/time/tasks/{task['id']}",
        json={"expected_revision": task["revision"], "estimate_min": 500},
    )
    assert response.status_code == 200
    proposed = suggestion()
    assert proposed["effortMinutes"] == 588
    response = client.patch(
        f"/api/goals/{item['id']}",
        json={"expected_revision": item["revision"], "effort_minutes": proposed["effortMinutes"]},
    )
    assert response.status_code == 200
    assert evaluate(client, item, **WEEK)["weeks"][0]["status"] == "cabe"
