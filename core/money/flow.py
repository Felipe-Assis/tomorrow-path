"""Consumo de um limite: categoria escolhida e seus filhos, uma vez (03 §4.1)."""

from collections.abc import Iterable

from core.money.consolidation import FlowEntry, MonthTotals, month_totals


def category_consumption(
    entries: Iterable[tuple[int | None, FlowEntry]], category_ids: set[int]
) -> MonthTotals:
    return month_totals(entry for category, entry in entries if category in category_ids)
