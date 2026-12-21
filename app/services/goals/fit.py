"""F-31/F-32: compõe fontes existentes sem gravar ou completar cobertura ausente."""

import sqlite3
from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal

from pydantic import BaseModel

from app.errors import api_error
from app.services.goals import room_progress, store
from app.services.money.installments import list_installments
from app.services.rituals.today import agenda_snapshot, cached_agenda
from app.services.settings import get_settings
from app.services.time.calendar import CalendarReader, view_for_days
from core.goals.fit import (
    CategoryCost,
    FitStatus,
    GoalEffort,
    MonthFit,
    TaskEffort,
    WeekFit,
    fit_status,
    month_fit,
    week_fit,
)
from core.goals.model import Goal, GoalState
from core.goals.pace import (
    ContributionProjection,
    PaceResult,
    Pause,
    active_days,
    contribution_projection,
    goal_pace,
)
from core.time.capacity import FUSO


class GoalFit(BaseModel):
    goal_id: int
    goal_state: GoalState
    start: date
    end: date
    status: FitStatus
    pace: PaceResult
    projection: ContributionProjection | None
    weeks: list[WeekFit]
    months: list[MonthFit]
    missing_categories: dict[str, list[int | None]]
    missing: list[str]
    calendar_coverage: bool = False


def day_capacity_minutes(
    con: sqlite3.Connection, day: date, *, read: CalendarReader | None = None
) -> int | None:
    """Livre do dia já com a margem, como no Hoje; None quando não há janela configurada."""
    capacity = agenda_snapshot(con, day, cached_agenda(con, day, read=read)).capacity
    return None if capacity is None else capacity.capacidade_min


def progress_at(con: sqlite3.Connection, goal: Goal, as_of: date) -> Decimal | None:
    observations = [
        dict(row)
        for row in con.execute(
            "SELECT * FROM goal_progress WHERE goal_id=? AND source=? "
            "AND (? != 'sala' OR source_key GLOB ?)",
            (
                goal.id,
                goal.progress_source,
                goal.progress_source,
                room_progress.source_pattern(con, goal.id),
            ),
        )
        if datetime.fromisoformat(row["observed_at"]).astimezone(FUSO).date() <= as_of
    ]
    superseded = {row["supersedes_id"] for row in observations}
    effective = [row for row in observations if row["id"] not in superseded]
    if not effective:
        return goal.initial_value if goal.progress_source == "manual" else None
    latest = max(effective, key=lambda row: (datetime.fromisoformat(row["observed_at"]), row["id"]))
    return None if latest["value"] is None else Decimal(latest["value"])


def pauses_for(con: sqlite3.Connection, goal_id: int) -> list[Pause]:
    result = []
    start = None
    for row in con.execute(
        "SELECT * FROM goal_state_event WHERE goal_id=? ORDER BY happened_at,id",
        (goal_id,),
    ):
        day = datetime.fromisoformat(row["happened_at"]).astimezone(FUSO).date()
        if row["to_state"] == "pausada":
            start = day
        elif start is not None:
            result.append(Pause(start, day))
            start = None
    if start is not None:
        result.append(Pause(start))
    return result


def month_keys(start: date, end: date) -> list[str]:
    keys = []
    for ordinal in range(start.year * 12 + start.month - 1, end.year * 12 + end.month):
        year, month = divmod(ordinal, 12)
        keys.append(f"{year:04d}-{month + 1:02d}")
    return keys


def effort(goal: Goal, start: date, end: date, pauses: list[Pause]) -> int | None:
    days = active_days(max(start, goal.start_date), end, pauses)
    if days == 0 or goal.remaining_minutes == 0:
        return 0
    if goal.effort_minutes == 0:
        return 0
    if goal.effort_minutes is None or goal.period_days is None:
        return None
    return (goal.effort_minutes * days + goal.period_days - 1) // goal.period_days


def remaining_money(goal: Goal, current: Decimal | None) -> int | None:
    if goal.remaining_cents is not None:
        return goal.remaining_cents
    if goal.unit == "BRL" and current is not None:
        return int(max(Decimal(0), goal.target - current))
    return None


def contribution(goal: Goal, month: str, remaining: int | None) -> int | None:
    if month < goal.start_date.strftime("%Y-%m") or remaining == 0:
        return 0
    return goal.contribution_cents


def category_costs(
    con: sqlite3.Connection,
    month: str,
) -> tuple[list[CategoryCost], list[int | None], int | None, int | None]:
    forecast = next((f for f in get_settings(con).money_forecasts if f.month == month), None)
    planned = {} if forecast is None else {e.category_id: e.amount_cents for e in forecast.expenses}
    categories = {r["id"]: dict(r) for r in con.execute("SELECT * FROM category")}

    def bucket(identifier: int | None) -> int | None:
        parent = categories.get(identifier, {}).get("parent_id")
        return parent if parent is not None and parent in planned else identifier

    required = {
        bucket(i)
        for i, c in categories.items()
        if c["type"] == "despesa" and c["archived_at"] is None
    }
    reviewed: dict[int | None, int] = defaultdict(int)
    for row in con.execute(
        "SELECT t.category_id,t.amount_cents,t.review_state,a.currency FROM [transaction] t"
        " JOIN account a ON a.id=t.account_id WHERE t.competence_month=?"
        " AND t.voided_at IS NULL AND t.kind IN ('despesa','estorno')",
        (month,),
    ):
        key = bucket(row["category_id"])
        required.add(key)
        if row["review_state"] == "revisado" and row["currency"] == "BRL":
            reviewed[key] -= row["amount_cents"]
    foreign_purchases = {
        row[0]
        for row in con.execute(
            "SELECT DISTINCT p.id FROM installment i JOIN installment_purchase p"
            " ON p.id=i.purchase_id JOIN account a ON a.id=p.account_id"
            " WHERE i.expected_month=? AND a.currency<>'BRL'",
            (month,),
        )
    }
    future: dict[int | None, int] = defaultdict(int)
    for installment in list_installments(con, month, month):
        if installment.committed_cents == 0:
            continue
        observed_categories = {
            row[0]
            for row in con.execute(
                "SELECT DISTINCT t.category_id FROM [transaction] t JOIN installment i "
                "ON t.installment_id=i.id WHERE i.purchase_id=? AND t.voided_at IS NULL "
                "AND t.kind='despesa' AND t.review_state='revisado'",
                (installment.purchase_id,),
            )
        }
        key = bucket(next(iter(observed_categories)) if len(observed_categories) == 1 else None)
        required.add(key)
        if installment.purchase_id not in foreign_purchases:
            future[key] += installment.committed_cents
    missing = sorted(required - planned.keys(), key=lambda key: -1 if key is None else key)
    costs = [
        CategoryCost(key, planned.get(key), reviewed[key], future[key])
        for key in sorted(required | planned.keys(), key=lambda key: -1 if key is None else key)
    ]
    return (
        costs,
        missing,
        None if forecast is None else forecast.income_cents,
        None if forecast is None else forecast.reserve_cents,
    )


def evaluate(
    con: sqlite3.Connection,
    goal_id: int,
    start: date,
    end: date,
    covered_by_category: bool,
) -> GoalFit:
    if end < start:
        raise api_error(422, "date_range", "O fim precisa vir depois do início.")
    goal = Goal.model_validate(store.row(con, "goal", goal_id))
    current = progress_at(con, goal, start)
    pace = goal_pace(goal, start, current, pauses_for(con, goal_id))
    projection = None
    remaining = remaining_money(goal, current)
    if remaining is not None and goal.contribution_cents is not None:
        projection = contribution_projection(
            remaining, goal.contribution_cents, max(start, goal.start_date)
        )
    result = GoalFit(
        goal_id=goal_id,
        goal_state=goal.state,
        start=start,
        end=end,
        status="dados_insuficientes",
        pace=pace,
        projection=projection,
        weeks=[],
        months=[],
        missing_categories={},
        missing=[],
    )
    first = start
    last = date.fromordinal(min(first.toordinal() + 6 - first.weekday(), end.toordinal()))
    read = view_for_days(con) if goal.state == "ativa" else None
    agenda = cached_agenda(con, start, read=read)
    result.calendar_coverage = agenda.connected and agenda.status == "ok"
    if not result.calendar_coverage:
        result.missing.append(f"calendar_{agenda.status}")
    if goal.state != "ativa":
        result.missing.append("goal_inactive")
        return result
    goals = store.list_goals(con, None, "ativa")
    remaining_by_goal = {
        item.id: remaining_money(item, progress_at(con, item, start)) for item in goals
    }
    pauses = {item.id: pauses_for(con, item.id) for item in goals}
    while True:
        tasks = [
            TaskEffort(row["id"], row["estimate_min"], row["goal_id"])
            for row in con.execute(
                "SELECT t.id,t.estimate_min,l.goal_id FROM task t LEFT JOIN goal_link l "
                "ON l.task_id=t.id WHERE t.state='aberta' AND t.planned_on BETWEEN ? AND ?",
                (first.isoformat(), last.isoformat()),
            )
        ]
        result.weeks.append(
            week_fit(
                first,
                last,
                [GoalEffort(item.id, effort(item, first, last, pauses[item.id])) for item in goals],
                tasks,
                [
                    day_capacity_minutes(con, date.fromordinal(day), read=read)
                    for day in range(first.toordinal(), last.toordinal() + 1)
                ],
            )
        )
        if last == end:
            break
        first = last + timedelta(days=1)
        last = first + timedelta(days=min(6, (end - first).days))
        read = view_for_days(con)
    for month in month_keys(start, end):
        costs, missing, income, reserve = category_costs(con, month)
        result.missing_categories[month] = missing
        result.months.append(
            month_fit(
                month,
                contribution(goal, month, remaining),
                income,
                reserve,
                costs,
                [
                    contribution(item, month, remaining_by_goal[item.id])
                    for item in goals
                    if item.id != goal_id
                ],
                covered_by_category=covered_by_category,
                coverage_complete=not missing,
            )
        )
    result.status = fit_status([w.status for w in result.weeks] + [m.status for m in result.months])
    return result
