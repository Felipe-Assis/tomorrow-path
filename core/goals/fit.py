"""Compara semanas e meses isoladamente, sem I/O ou transporte de saldo (03 §5.4)."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from typing import Literal

from pydantic import BaseModel

from core.goals.model import MAX_INTEGER
from core.money.cents import ensure_cents

FitStatus = Literal["cabe", "nao_cabe", "dados_insuficientes"]


def fit_status(statuses: Sequence[FitStatus]) -> FitStatus:
    if not statuses or "dados_insuficientes" in statuses:
        return "dados_insuficientes"
    return "nao_cabe" if "nao_cabe" in statuses else "cabe"


@dataclass(frozen=True)
class GoalEffort:
    goal_id: int
    minutes: int | None


@dataclass(frozen=True)
class TaskEffort:
    task_id: int
    minutes: int | None
    goal_id: int | None = None


class WeekFit(BaseModel):
    start: date
    end: date
    status: FitStatus
    demand_minutes: int | None
    available_minutes: int | None
    missing_minutes: int | None
    remaining_minutes: int | None
    missing: list[str]
    goal_task_minutes: dict[int, int | None]
    goal_effort_minutes: dict[int, int | None]


def week_fit(
    start: date,
    end: date,
    goals: Sequence[GoalEffort],
    tasks: Sequence[TaskEffort],
    capacities: Sequence[int | None],
) -> WeekFit:
    missing: list[str] = []
    if any(item.minutes is None for item in goals):
        missing.append("goal_time_cost")
    if any(item.minutes is None for item in tasks):
        missing.append("task_estimate")
    goal_ids = {item.goal_id for item in goals}
    demand = sum(
        max(item.minutes or 0, sum(t.minutes or 0 for t in tasks if t.goal_id == item.goal_id))
        for item in goals
    ) + sum(t.minutes or 0 for t in tasks if t.goal_id not in goal_ids)
    available = (
        sum(c for c in capacities if c is not None)
        if capacities and all(c is not None for c in capacities)
        else None
    )
    if demand > MAX_INTEGER or (available is not None and abs(available) > MAX_INTEGER):
        raise ValueError("Total fora da faixa suportada.")
    if available is None and demand > 0:
        missing.append("calendar_capacity")
    balance = None if missing else (available or 0) - demand
    return WeekFit(
        start=start,
        end=end,
        status="dados_insuficientes" if balance is None else "nao_cabe" if balance < 0 else "cabe",
        demand_minutes=None
        if "goal_time_cost" in missing or "task_estimate" in missing
        else demand,
        available_minutes=available,
        remaining_minutes=balance,
        missing_minutes=None if balance is None else max(0, -balance),
        missing=missing,
        goal_effort_minutes={item.goal_id: item.minutes for item in goals},
        goal_task_minutes={
            item.goal_id: (
                None
                if any(t.minutes is None for t in tasks if t.goal_id == item.goal_id)
                else sum(t.minutes or 0 for t in tasks if t.goal_id == item.goal_id)
            )
            for item in goals
        },
    )


@dataclass(frozen=True)
class CategoryCost:
    category_id: int | None
    forecast_cents: int | None
    reviewed_cents: int
    installments_cents: int


class MonthFit(BaseModel):
    month: str
    status: FitStatus
    contribution_cents: int | None
    expenses_cents: int | None
    available_cents: int | None
    remaining_cents: int | None
    missing_cents: int | None
    covered_by_category: bool
    missing: list[str]


def month_fit(
    month: str,
    contribution_cents: int | None,
    income_cents: int | None,
    reserve_cents: int | None,
    categories: Sequence[CategoryCost],
    other_contributions: Sequence[int | None],
    *,
    covered_by_category: bool = False,
    coverage_complete: bool = True,
) -> MonthFit:
    missing = []
    if contribution_cents is None:
        missing.append("goal_money_cost")
    if income_cents is None or reserve_cents is None:
        missing.append("month_forecast")
    if not coverage_complete or any(c.forecast_cents is None for c in categories):
        missing.append("category_forecast")
    if any(c is None for c in other_contributions):
        missing.append("other_goal_money_cost")
    expenses = ensure_cents(
        sum(max(c.forecast_cents or 0, c.reviewed_cents + c.installments_cents) for c in categories)
    )
    available = (
        None
        if missing
        else ensure_cents(
            (income_cents or 0)
            - expenses
            - (reserve_cents or 0)
            - sum(c for c in other_contributions if c is not None)
        )
    )
    remaining = (
        None
        if available is None
        else ensure_cents(available - (0 if covered_by_category else contribution_cents or 0))
    )
    return MonthFit(
        month=month,
        status=(
            "dados_insuficientes" if remaining is None else "nao_cabe" if remaining < 0 else "cabe"
        ),
        contribution_cents=contribution_cents,
        expenses_cents=None if "category_forecast" in missing else expenses,
        available_cents=available,
        remaining_cents=remaining,
        missing_cents=None if remaining is None else max(0, -remaining),
        covered_by_category=covered_by_category,
        missing=missing,
    )
