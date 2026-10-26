"""Fluxo do mês (03-arquitetura §5.6; ADR-04).

`entradas` soma os créditos revisados de receita. `saídas` é o oposto da soma dos valores
revisados de despesa e estorno, por competência: o estorno (crédito) reduz as saídas e nunca
vira receita. Anulados ficam de fora; as duas pontas de uma transferência também, mesmo que só
uma tenha sido observada. Lançamentos pendentes vão para totais provisórios separados.
"""

from collections.abc import Iterable
from dataclasses import dataclass

from core.money.cents import ensure_cents
from core.money.types import ReviewState, TransactionKind


@dataclass(frozen=True)
class FlowEntry:
    kind: TransactionKind
    amount_cents: int
    review_state: ReviewState
    voided: bool = False


@dataclass(frozen=True)
class MonthTotals:
    entradas_cents: int
    saidas_cents: int
    fluxo_cents: int
    entradas_pendentes_cents: int
    saidas_pendentes_cents: int


def month_totals(entries: Iterable[FlowEntry]) -> MonthTotals:
    entradas = saidas = entradas_pendentes = saidas_pendentes = 0
    for entry in entries:
        if entry.voided or entry.kind is TransactionKind.transferencia:
            continue
        confirmed = entry.review_state is ReviewState.revisado
        if entry.kind is TransactionKind.receita:
            if confirmed:
                entradas += entry.amount_cents
            else:
                entradas_pendentes += entry.amount_cents
        elif confirmed:
            saidas -= entry.amount_cents
        else:
            saidas_pendentes -= entry.amount_cents
    return MonthTotals(
        entradas_cents=ensure_cents(entradas),
        saidas_cents=ensure_cents(saidas),
        fluxo_cents=ensure_cents(entradas - saidas),
        entradas_pendentes_cents=ensure_cents(entradas_pendentes),
        saidas_pendentes_cents=ensure_cents(saidas_pendentes),
    )
