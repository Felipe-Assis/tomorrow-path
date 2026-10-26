"""Ritmo com dias civis inclusivos e pausas exclusivas no fim (03 §5.3)."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel

from core.goals.model import GoalCreate


@dataclass(frozen=True)
class Pause:
    start: date
    end: date | None = None


class PaceResult(BaseModel):
    status: Literal[
        "no_ritmo",
        "atras_do_ritmo",
        "a_frente",
        "sem_ritmo",
        "dados_insuficientes",
        "pausada",
        "concluida",
        "desisti",
    ]
    current: Decimal | None
    expected: Decimal | None = None
    lower: Decimal | None = None
    upper: Decimal | None = None
    difference: Decimal | None = None
    recalculation_required: bool = False
    required_daily_pace: Decimal | None = None


def active_days(start: date, end: date, pauses: Sequence[Pause]) -> int:
    """Conta a união de pausas, sem iterar por dia nem duplicar sobreposições."""
    left, right = start.toordinal(), end.toordinal() + 1
    cursor = left
    paused = 0
    for pause in sorted(pauses, key=lambda item: item.start):
        stop = right if pause.end is None else min(right, pause.end.toordinal())
        begin = max(left, cursor, pause.start.toordinal())
        if stop > begin:
            paused += stop - begin
            cursor = stop
    return max(0, right - left - paused)


def goal_pace(
    goal: GoalCreate, as_of: date, current: Decimal | None, pauses: Sequence[Pause] = ()
) -> PaceResult:
    if goal.state != "ativa":
        return PaceResult(status=goal.state, current=current)
    if goal.pace is None and goal.due_date is None:
        return PaceResult(status="sem_ritmo", current=current)
    if goal.pace is not None and goal.period_days is not None:
        increase, period = goal.pace, goal.period_days
    else:
        assert goal.due_date is not None
        # A pausa não troca o plano já escolhido; a taxa para manter o prazo sai separada.
        increase = goal.target - goal.initial_value
        period = (goal.due_date - goal.start_date).days + 1
    elapsed = active_days(goal.start_date, as_of, pauses)
    # Dividir por último evita que 1/3 arredondado faça o alvo parecer adiantado no terceiro dia.
    expected = min(goal.target, goal.initial_value + increase * elapsed / period)
    lower = max(Decimal(0), expected - goal.tolerance)
    upper = min(goal.target, expected + goal.tolerance)
    result = PaceResult(
        status=(
            "dados_insuficientes"
            if current is None
            else "atras_do_ritmo"
            if current < lower
            else "a_frente"
            if current > upper
            else "no_ritmo"
        ),
        current=current,
        expected=expected,
        lower=lower,
        upper=upper,
        difference=None if current is None else current - expected,
    )
    if goal.due_date is not None and (
        active_days(goal.start_date, min(as_of, goal.due_date), ())
        > active_days(goal.start_date, min(as_of, goal.due_date), pauses)
    ):
        result.recalculation_required = True
        remaining_days = active_days(goal.start_date, goal.due_date, pauses) - elapsed
        if current is not None and remaining_days > 0:
            result.required_daily_pace = max(Decimal(0), goal.target - current) / remaining_days
    return result


class ContributionProjection(BaseModel):
    installments: int
    completion_month: str | None
    last_contribution_cents: int


def contribution_projection(
    remaining_cents: int, contribution_cents: int, first_month: date
) -> ContributionProjection | None:
    """Cenário sem rendimento, a partir do primeiro aporte informado (DD, D6)."""
    if remaining_cents <= 0:
        return ContributionProjection(
            installments=0, completion_month=None, last_contribution_cents=0
        )
    if contribution_cents <= 0:
        return None
    count = (remaining_cents + contribution_cents - 1) // contribution_cents
    year, month = divmod(first_month.year * 12 + first_month.month - 1 + count - 1, 12)
    return ContributionProjection(
        installments=count,
        completion_month=f"{year:04d}-{month + 1:02d}" if year <= 9999 else None,
        last_contribution_cents=remaining_cents - (count - 1) * contribution_cents,
    )
