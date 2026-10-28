"""Períodos mais recentes disponíveis; nenhuma leitura de arquivo ou relógio (07 §3.4)."""

from collections.abc import Mapping, Sequence, Set
from dataclasses import dataclass
from datetime import datetime, time, timedelta
from typing import Literal

from core.time.capacity import FUSO


@dataclass(frozen=True)
class Attempt:
    failures: int
    last_at: datetime


@dataclass(frozen=True)
class ReviewPeriod:
    kind: Literal["semana", "mes", "fatura"]
    # Fatura: o período é o id da fatura importada.
    period: str

    @property
    def key(self) -> str:
        return f"{self.kind}:{self.period}"

    @property
    def filename(self) -> str:
        return f"revisao-{self.kind}-{self.period}.json"


def pending_reviews(
    now: datetime,
    *,
    existing: Set[str] = frozenset(),
    finished_weeks: Set[str] = frozenset(),
    attempts: Mapping[str, Attempt] | None = None,
    manual: bool = False,
    imported_invoices: Sequence[str] = (),
) -> list[ReviewPeriod]:
    if now.tzinfo is None:
        raise ValueError("O relógio precisa informar o fuso.")
    local = now.astimezone(FUSO)
    day = local.date()
    sunday = day - timedelta(days=(day.weekday() + 1) % 7)
    if datetime.combine(sunday, time(8), FUSO) > local:
        sunday -= timedelta(days=7)
    boundary = day.replace(day=1)
    if datetime.combine(boundary, time(8), FUSO) > local:
        boundary = (boundary - timedelta(days=1)).replace(day=1)
    latest = [
        ReviewPeriod("semana", (sunday - timedelta(days=6)).isoformat()),
        ReviewPeriod("mes", (boundary - timedelta(days=1)).strftime("%Y-%m")),
        *(ReviewPeriod("fatura", invoice) for invoice in imported_invoices),
    ]
    result = []
    for item in latest:
        if item.key in existing or (item.kind == "semana" and item.period in finished_weeks):
            continue
        attempt = (attempts or {}).get(item.key)
        if (
            not manual
            and attempt
            and (attempt.failures >= 3 or local - attempt.last_at < timedelta(hours=1))
        ):
            continue
        result.append(item)
    return result
