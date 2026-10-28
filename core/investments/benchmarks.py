"""Comparação do mesmo dinheiro nas mesmas datas; arredondamento só na soma final."""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from decimal import ROUND_HALF_EVEN, Decimal, localcontext

from core.investments.decimals import ensure_decimal_text, exact_cents


@dataclass(frozen=True)
class CashFlow:
    on: date
    cents: int | None

    def __post_init__(self) -> None:
        if self.cents is not None:
            exact_cents(self.cents)


@dataclass(frozen=True)
class Rate:
    on: date
    pct: str

    def __post_init__(self) -> None:
        ensure_decimal_text(self.pct)
        if Decimal(self.pct) <= -100:
            raise ValueError("Taxa inválida.")


@dataclass(frozen=True)
class ReturnPeriod:
    opening_cents: int | None
    closing_cents: int | None


def simulate(
    flows: Sequence[CashFlow], rates: Sequence[Rate], end: date, *, monthly: bool = False
) -> int | None:
    eligible = [flow for flow in flows if flow.on <= end]
    if not eligible or any(flow.cents is None for flow in eligible):
        return None
    with localcontext() as context:
        context.prec = 120
        total = Decimal(0)
        for flow in eligible:
            value = Decimal(flow.cents or 0)
            for rate in rates:
                after = (
                    (rate.on.year, rate.on.month) > (flow.on.year, flow.on.month)
                    if monthly
                    else rate.on > flow.on
                )
                if after and rate.on <= end:
                    value *= 1 + Decimal(rate.pct) / 100
            total += value
        return exact_cents(int(total.quantize(Decimal(1), rounding=ROUND_HALF_EVEN)))


def time_weighted(periods: Sequence[ReturnPeriod]) -> str | None:
    if not periods:
        return None
    with localcontext() as context:
        context.prec = 120
        factor = Decimal(1)
        for period in periods:
            if period.opening_cents is None or period.closing_cents is None:
                return None
            if period.opening_cents <= 0 or period.closing_cents < 0:
                return None
            factor *= Decimal(period.closing_cents) / Decimal(period.opening_cents)
        return format((factor - 1) * 100, "f")
