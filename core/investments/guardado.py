"""Guardado: o real que saiu de verdade (ADR-11 itens 4 e 5; R15 §6.2 e §6.3).

Com base em fluxo (OKX, EUA), só `entrada de dinheiro` e `retirada` contam: depósito menos
saque em reais, ou o real debitado na remessa. Com base em negociação (B3), contam compras
menos vendas e resgates pelo valor do arquivo. Aplicação interna, evento, câmbio, rendimento,
airdrop, imposto e taxa nunca mudam o guardado. Valor em reais desconhecido é contado à parte, nunca
somado como zero.
"""

from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date

from core.investments.decimals import exact_cents
from core.investments.types import GuardadoBasis, MovementKind
from core.money.cents import ensure_cents

_KINDS = {
    GuardadoBasis.fluxo: frozenset({MovementKind.entrada_de_dinheiro, MovementKind.retirada}),
    GuardadoBasis.negociacao: frozenset(
        {MovementKind.compra, MovementKind.venda, MovementKind.vencimento}
    ),
}


@dataclass(frozen=True, slots=True)
class MovementEntry:
    kind: MovementKind
    amount_cents: int | None
    posted_on: date

    def __post_init__(self) -> None:
        if self.amount_cents is not None:
            ensure_cents(self.amount_cents)


@dataclass(frozen=True, slots=True)
class Guardado:
    cents: int | None
    unknown_count: int


def guardado_basis(custodian: str | None) -> GuardadoBasis:
    if custodian is not None and custodian.strip().upper() == "B3":
        return GuardadoBasis.negociacao
    return GuardadoBasis.fluxo


def guardado_cents(
    entries: Iterable[MovementEntry],
    basis: GuardadoBasis,
    *,
    since: date | None = None,
    until: date | None = None,
) -> Guardado:
    kinds = _KINDS[basis]
    total = unknown = 0
    for entry in entries:
        if entry.kind not in kinds:
            continue
        if since is not None and entry.posted_on < since:
            continue
        if until is not None and entry.posted_on > until:
            continue
        if entry.amount_cents is None:
            unknown += 1
        else:
            total += entry.amount_cents
    return Guardado(cents=None if unknown else exact_cents(total), unknown_count=unknown)
