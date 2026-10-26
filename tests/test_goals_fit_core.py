"""Custos sintéticos de 03 §5.4; regressões de cobertura e dupla contagem."""

from datetime import date

import pytest


def test_reading_and_rpg_need_two_more_hours():
    from core.goals.fit import GoalEffort, week_fit

    result = week_fit(
        date(2026, 10, 26), date(2026, 11, 1), [GoalEffort(1, 240), GoalEffort(2, 360)], [], [480]
    )
    assert result.status == "nao_cabe"
    assert (result.demand_minutes, result.available_minutes, result.missing_minutes) == (
        600,
        480,
        120,
    )


def test_linked_task_does_not_repeat_goal_effort():
    from core.goals.fit import GoalEffort, TaskEffort, week_fit

    result = week_fit(
        date(2026, 10, 26),
        date(2026, 11, 1),
        [GoalEffort(1, 240)],
        [TaskEffort(1, 60, 1), TaskEffort(2, 30)],
        [300],
    )
    assert result.demand_minutes == 270
    assert result.status == "cabe"


@pytest.mark.parametrize(
    "goal,task,capacity",
    [(None, 0, 600), (0, None, 600), (60, 0, None)],
    ids=["cost", "task", "agenda"],
)
def test_missing_estimate_or_agenda_never_means_fits(goal, task, capacity):
    from core.goals.fit import GoalEffort, TaskEffort, week_fit

    result = week_fit(
        date(2026, 10, 26),
        date(2026, 11, 1),
        [GoalEffort(1, goal)],
        [TaskEffort(1, task)],
        [capacity],
    )
    assert result.status == "dados_insuficientes"


def test_explicit_zero_cost_needs_no_capacity():
    from core.goals.fit import GoalEffort, week_fit

    assert (
        week_fit(date(2026, 10, 26), date(2026, 11, 1), [GoalEffort(1, 0)], [], [None]).status
        == "cabe"
    )


def test_budget_uses_category_max_once_and_reserves_other_goals():
    from core.goals.fit import CategoryCost, month_fit

    result = month_fit(
        "2026-11", 140000, 1240000, 0, [CategoryCost(1, 987035, 900000, 87035)], [40000]
    )
    assert result.expenses_cents == 987035
    assert result.available_cents == 212965
    assert result.remaining_cents == 72965
    assert result.status == "cabe"


def test_covered_contribution_does_not_repeat_category_cost():
    from core.goals.fit import CategoryCost, month_fit

    result = month_fit(
        "2026-11",
        140000,
        1000000,
        0,
        [CategoryCost(None, 900000, 0, 0)],
        [],
        covered_by_category=True,
    )
    assert result.status == "cabe"
    assert result.remaining_cents == 100000
    assert result.covered_by_category


@pytest.mark.parametrize(
    "forecast,income,cost,others,coverage",
    [
        (None, 1000, 100, [], True),
        (0, None, 100, [], True),
        (0, 1000, None, [], True),
        (0, 1000, 100, [None], True),
        (0, 1000, 100, [], False),
    ],
    ids=["category", "income", "cost", "other", "coverage"],
)
def test_month_requires_all_coverage(forecast, income, cost, others, coverage):
    from core.goals.fit import CategoryCost, month_fit

    assert (
        month_fit(
            "2026-11",
            cost,
            income,
            0,
            [CategoryCost(None, forecast, 0, 0)],
            others,
            coverage_complete=coverage,
        ).status
        == "dados_insuficientes"
    )


def test_later_surplus_cannot_cover_earlier_shortfall():
    from core.goals.fit import fit_status, month_fit

    first = month_fit("2026-11", 140000, 100000, 0, [], [])
    later = month_fit("2026-12", 140000, 200000, 0, [], [])
    assert first.missing_cents == 40000
    assert later.remaining_cents == 60000
    assert fit_status([first.status, later.status]) == "nao_cabe"


def test_week_exposes_linked_task_floor():
    from core.goals.fit import GoalEffort, TaskEffort, week_fit

    result = week_fit(
        date(2026, 11, 2),
        date(2026, 11, 8),
        [GoalEffort(1, 600), GoalEffort(2, 100), GoalEffort(3, 60)],
        [TaskEffort(1, 400, 1), TaskEffort(2, 200, 1), TaskEffort(3, None, 2)],
        [588],
    )
    assert result.model_dump()["goal_task_minutes"] == {1: 600, 2: None, 3: 0}
