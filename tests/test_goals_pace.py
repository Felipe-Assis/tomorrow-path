"""Exemplos sintéticos de 03 §5.3 e dados-do-dia (D6), em memória."""

from datetime import date
from decimal import Decimal

import pytest

from core.goals.model import GoalCreate


def plan(**changes):
    return GoalCreate.model_validate(
        {
            "area_id": 1,
            "title": "Leitura",
            "unit": "livro",
            "target": "24",
            "start_date": "2026-01-01",
            "due_date": "2026-12-31",
            "tolerance": "1",
            "remaining_minutes": 0,
            **changes,
        }
    )


def test_reading_end_of_october_24_uses_inclusive_days():
    from core.goals.pace import goal_pace

    result = goal_pace(plan(), date(2026, 10, 24), Decimal(19))
    assert result.expected.quantize(Decimal(".0001")) == Decimal("19.5288")
    assert result.lower.quantize(Decimal(".0001")) == Decimal("18.5288")
    assert result.upper.quantize(Decimal(".0001")) == Decimal("20.5288")
    assert result.status == "no_ritmo"


@pytest.mark.parametrize(
    "value,status",
    [(18, "atras_do_ritmo"), (21, "a_frente"), (None, "dados_insuficientes")],
    ids=["behind", "ahead", "unknown"],
)
def test_pace_status_and_unknown_progress(value, status):
    from core.goals.pace import goal_pace

    assert (
        goal_pace(plan(), date(2026, 10, 24), None if value is None else Decimal(value)).status
        == status
    )


def test_no_deadline_or_rate_only_reports_progress():
    from core.goals.pace import goal_pace

    result = goal_pace(plan(due_date=None), date(2026, 10, 24), Decimal(0))
    assert result.status == "sem_ritmo"
    assert result.expected is None


def test_pause_freezes_expectation_and_exposes_deadline_recalculation():
    from core.goals.pace import Pause, goal_pace

    item = plan(target="10", due_date="2026-01-10", tolerance="0")
    pauses = [Pause(date(2026, 1, 3), date(2026, 1, 5))]
    result = goal_pace(item, date(2026, 1, 4), Decimal(2), pauses)
    assert result.expected == 2
    assert result.recalculation_required
    assert result.required_daily_pace > 1
    assert goal_pace(item, date(2026, 1, 5), Decimal(3), pauses).expected == 3


@pytest.mark.parametrize(
    "day,expected", [(date(2025, 12, 31), "0"), (date(2027, 1, 3), "24")], ids=["before", "after"]
)
def test_expected_is_bounded(day, expected):
    from core.goals.pace import goal_pace

    assert goal_pace(plan(), day, Decimal(0)).expected == Decimal(expected)


@pytest.mark.parametrize("state", ["pausada", "concluida", "desisti"], ids=str)
def test_inactive_goal_is_not_behind(state):
    from core.goals.pace import goal_pace

    assert goal_pace(plan(state=state), date(2026, 10, 24), Decimal(0)).status == state


def test_emergency_reserve_sixteen_calendar_contributions():
    from core.goals.pace import contribution_projection

    result = contribution_projection(2160000, 140000, date(2026, 11, 1))
    assert result.installments == 16
    assert result.completion_month == "2028-02"
    assert result.last_contribution_cents == 60000
    assert contribution_projection(2160000, 0, date(2026, 11, 1)) is None


@pytest.mark.parametrize("current", ["4", "6"], ids=["lower", "upper"])
def test_tolerance_endpoints_belong_to_the_band(current):
    from core.goals.pace import goal_pace

    result = goal_pace(plan(target="10", due_date="2026-01-10"), date(2026, 1, 5), Decimal(current))
    assert result.status == "no_ritmo"


def test_explicit_pace_and_overlapping_pauses_use_active_days_once():
    from core.goals.pace import Pause, goal_pace

    result = goal_pace(
        plan(pace="7", period_days=7, due_date=None),
        date(2026, 1, 10),
        Decimal(6),
        [Pause(date(2026, 1, 2), date(2026, 1, 5)), Pause(date(2026, 1, 4), date(2026, 1, 6))],
    )
    assert result.expected == 6
    assert result.recalculation_required is False


def test_leap_year_uses_366_days():
    from core.goals.pace import goal_pace

    result = goal_pace(
        plan(start_date="2024-01-01", due_date="2024-12-31", target="366"),
        date(2024, 2, 29),
        Decimal(60),
    )
    assert result.expected == 60


def test_zero_day_pause_does_not_request_new_rate():
    from core.goals.pace import Pause, goal_pace

    result = goal_pace(
        plan(), date(2026, 10, 24), Decimal(19), [Pause(date(2026, 10, 1), date(2026, 10, 1))]
    )
    assert result.recalculation_required is False


def test_deadline_does_not_classify_target_as_ahead_due_to_decimal_rounding():
    from core.goals.pace import goal_pace

    result = goal_pace(
        plan(target="1", tolerance="0", due_date="2026-01-03"), date(2026, 1, 3), Decimal(1)
    )
    assert result.expected == 1
    assert result.status == "no_ritmo"
