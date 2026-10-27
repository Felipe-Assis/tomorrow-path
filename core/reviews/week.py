"""Ficha da semana (F-24; 07 §5.1 e §7): função pura, sem I/O.

A Semana e, na V1, o servidor MCP (`ficha_da_semana`) leem os mesmos números daqui. A semana vai
de segunda a domingo em fuso local (03 §4.2). Regras:

- Planejado do dia = estimativas das tarefas planejadas para o dia (abertas ou feitas; largada
  não conta) + minutos da agenda, quando ela está conectada.
- Feitos = tarefas feitas na semana até hoje, pela data local de conclusão.
- Saídas = despesas menos estornos até hoje (03 §5.6). Transferência e entrada nunca contam; o
  que ainda está "a revisar" fica separado, como no Mês.
- "Logo ali" vai de hoje ao fim da semana seguinte: no sábado 24/10, até domingo 01/11
  (dados-do-dia, D7).
- "Domingo sem agenda" só com a agenda conectada; sem ela o app não sabe (decisão do
  coordenador na 2.7).
"""

from __future__ import annotations

from collections import defaultdict
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from datetime import date, timedelta
from typing import Literal

from pydantic import BaseModel

DayState = Literal["passado", "hoje", "futuro"]
DueKind = Literal["fatura_fecha", "fatura_vence", "conta"]


@dataclass(frozen=True)
class TaskFact:
    planned_on: date | None
    estimate_min: int | None
    state: str
    done_on: date | None
    area: str | None
    actual_min: int | None = None


@dataclass(frozen=True)
class MoneyFact:
    posted_on: date
    kind: str
    amount_cents: int
    reviewed: bool


@dataclass(frozen=True)
class LimitFact:
    category: str
    limit_cents: int
    spent_cents: int


@dataclass(frozen=True)
class HabitFact:
    name: str
    strength: float | None
    paused: bool


@dataclass(frozen=True)
class GoalFact:
    title: str
    status: str
    difference: str | None
    next_week_minutes: int | None = None


@dataclass(frozen=True)
class DueFact:
    on: date
    kind: DueKind
    name: str
    amount_cents: int | None
    # Mês do calendário que mostra a marca (a fatura de outubro vence em 01/11).
    month: str


class AreaMinutes(BaseModel):
    name: str | None
    minutes: int


class AreaSheet(AreaMinutes):
    days: int


class DaySheet(BaseModel):
    date: date
    state: DayState
    planned_min: int
    planned_count: int
    unestimated_count: int
    actual_min: int
    reported_count: int
    agenda_min: int | None
    window_min: int | None
    areas: list[AreaMinutes]
    done_count: int
    spent_cents: int
    pending_cents: int


class NextDay(BaseModel):
    date: date
    planned_min: int
    planned_count: int
    unestimated_count: int
    window_min: int | None
    dues: tuple[DueKind, ...]


class OverLimit(BaseModel):
    category: str
    limit_cents: int
    spent_cents: int
    exceeded_cents: int


class WeekSheet(BaseModel):
    start: date
    end: date
    today: date
    calendar_connected: bool
    sunday_without_agenda: bool
    planned_min: int
    planned_count: int
    unestimated_count: int
    actual_min: int
    reported_count: int
    done_count: int
    spent_cents: int
    pending_cents: int
    days: list[DaySheet]
    areas: list[AreaSheet]
    over_limit: list[OverLimit]
    habits: list[HabitFact]
    goals: list[GoalFact]
    upcoming: list[DueFact]
    next_days: list[NextDay]
    next_goal_minutes: int | None
    next_goal_missing_count: int


def _planned(
    tasks: Sequence[TaskFact], day: date, agenda: Mapping[date, int] | None
) -> tuple[int, dict[str | None, int]]:
    areas: dict[str | None, int] = defaultdict(int)
    for task in tasks:
        if task.planned_on == day and task.state != "largada" and task.estimate_min:
            areas[task.area] += task.estimate_min
    return sum(areas.values()) + ((agenda or {}).get(day, 0)), areas


def week_sheet(
    start: date,
    today: date,
    *,
    tasks: Sequence[TaskFact],
    windows: Mapping[date, int | None],
    agenda: Mapping[date, int] | None,
    money: Sequence[MoneyFact],
    limits: Sequence[LimitFact],
    habits: Sequence[HabitFact],
    goals: Sequence[GoalFact],
    dues: Sequence[DueFact],
) -> WeekSheet:
    if start.weekday() != 0:
        raise ValueError("A semana começa na segunda-feira.")
    end = start + timedelta(days=6)
    days: list[DaySheet] = []
    totals: dict[str | None, list[int]] = defaultdict(lambda: [0, 0])
    for offset in range(7):
        current = start + timedelta(days=offset)
        planned, areas = _planned(tasks, current, agenda)
        planned_tasks = [t for t in tasks if t.planned_on == current and t.state != "largada"]
        done_tasks = [
            t for t in tasks if t.state == "feita" and t.done_on == current and current <= today
        ]
        for name, minutes in areas.items():
            totals[name][0] += minutes
            totals[name][1] += 1
        spent = pending = 0
        if current <= today:
            for entry in money:
                if entry.posted_on != current or entry.kind not in ("despesa", "estorno"):
                    continue
                if entry.reviewed:
                    spent -= entry.amount_cents
                else:
                    pending -= entry.amount_cents
        days.append(
            DaySheet(
                date=current,
                state="hoje" if current == today else "passado" if current < today else "futuro",
                planned_min=planned,
                planned_count=len(planned_tasks),
                unestimated_count=sum(t.estimate_min is None for t in planned_tasks),
                actual_min=sum(t.actual_min or 0 for t in done_tasks),
                reported_count=sum(t.actual_min is not None for t in done_tasks),
                agenda_min=None if agenda is None else agenda.get(current, 0),
                window_min=windows.get(current),
                areas=[
                    AreaMinutes(name=name, minutes=minutes)
                    for name, minutes in sorted(areas.items(), key=lambda item: -item[1])
                ],
                done_count=len(done_tasks),
                spent_cents=spent,
                pending_cents=pending,
            )
        )
    following = []
    for offset in range(7, 14):
        current = start + timedelta(days=offset)
        planned, _ = _planned(tasks, current, agenda)
        planned_tasks = [t for t in tasks if t.planned_on == current and t.state != "largada"]
        following.append(
            NextDay(
                date=current,
                planned_min=planned,
                planned_count=len(planned_tasks),
                unestimated_count=sum(t.estimate_min is None for t in planned_tasks),
                window_min=windows.get(current),
                dues=tuple(due.kind for due in dues if due.on == current),
            )
        )
    horizon = end + timedelta(days=7)
    sunday = days[-1]
    return WeekSheet(
        start=start,
        end=end,
        today=today,
        calendar_connected=agenda is not None,
        sunday_without_agenda=agenda is not None
        and sunday.state != "passado"
        and not sunday.agenda_min,
        planned_min=sum(d.planned_min for d in days),
        planned_count=sum(d.planned_count for d in days),
        unestimated_count=sum(d.unestimated_count for d in days),
        actual_min=sum(d.actual_min for d in days),
        reported_count=sum(d.reported_count for d in days),
        done_count=sum(d.done_count for d in days),
        spent_cents=sum(d.spent_cents for d in days),
        pending_cents=sum(d.pending_cents for d in days),
        days=days,
        areas=[
            AreaSheet(name=name, minutes=value[0], days=value[1])
            for name, value in sorted(totals.items(), key=lambda item: -item[1][0])
        ],
        over_limit=sorted(
            (
                OverLimit(
                    category=item.category,
                    limit_cents=item.limit_cents,
                    spent_cents=item.spent_cents,
                    exceeded_cents=item.spent_cents - item.limit_cents,
                )
                for item in limits
                if item.spent_cents > item.limit_cents
            ),
            key=lambda item: -item.exceeded_cents,
        ),
        habits=list(habits),
        goals=list(goals),
        next_goal_minutes=None
        if any(g.next_week_minutes is None for g in goals)
        else sum(g.next_week_minutes or 0 for g in goals),
        next_goal_missing_count=sum(g.next_week_minutes is None for g in goals),
        upcoming=sorted(
            (due for due in dues if today <= due.on <= horizon),
            key=lambda due: due.on,
        ),
        next_days=following,
    )
