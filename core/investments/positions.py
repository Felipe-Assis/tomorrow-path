"""Posição atual a partir das fotos datadas (ADR-11 item 3; R15 §2.1, §6.3; R14 §5.2).

A atual é a mais recente de cada par conta-ativo, somando `venue` (trading, funding, Earn) e
`situation` (livre, emprestada, em staking): a ação só emprestada entra na posição. Posição
informada (arquivo, à mão, API) vence a calculada na mesma data. Parte sem valor torna o total
desconhecido, nunca zero.
"""

from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date

from core.investments.decimals import cents_sum, decimal_sum, exact_cents, optional_decimal_text
from core.investments.types import (
    FxSource,
    PositionOrigin,
    PositionQuality,
    Situation,
    Venue,
)
from core.money.cents import ensure_cents

_INFORMED = (PositionOrigin.manual, PositionOrigin.arquivo, PositionOrigin.api)
_QUALITY_ORDER = (PositionQuality.medida, PositionQuality.estimada, PositionQuality.desconhecida)


@dataclass(frozen=True, slots=True)
class PositionSnapshot:
    account_id: int
    asset_id: int
    as_of: date
    venue: Venue
    situation: Situation
    quantity: str | None
    value_native: str | None
    value_cents: int | None
    origin: PositionOrigin
    quality: PositionQuality
    applied_cents: int | None = None
    fx_rate: str | None = None
    fx_source: FxSource | None = None
    fx_date: date | None = None

    def __post_init__(self) -> None:
        optional_decimal_text(self.quantity, "Quantidade")
        optional_decimal_text(self.value_native, "Valor na moeda do ativo")
        optional_decimal_text(self.fx_rate, "Câmbio")
        if self.value_cents is not None:
            ensure_cents(self.value_cents)
        if self.applied_cents is not None:
            ensure_cents(self.applied_cents)


@dataclass(frozen=True, slots=True)
class CurrentPosition:
    account_id: int
    asset_id: int
    as_of: date
    quantity: str | None
    value_native: str | None
    value_cents: int | None
    applied_cents: int | None
    origin: PositionOrigin
    quality: PositionQuality
    parts: tuple[PositionSnapshot, ...]


def _worst_quality(parts: Iterable[PositionSnapshot]) -> PositionQuality:
    return max((part.quality for part in parts), key=_QUALITY_ORDER.index)


def _origin(parts: Iterable[PositionSnapshot]) -> PositionOrigin:
    origins = {part.origin for part in parts}
    if len(origins) == 1:
        return origins.pop()
    return next(origin for origin in _INFORMED if origin in origins)


def current_positions(snapshots: Iterable[PositionSnapshot]) -> list[CurrentPosition]:
    """Uma posição atual por par conta-ativo, na ordem de conta e ativo."""
    latest: dict[tuple[int, int], list[PositionSnapshot]] = defaultdict(list)
    for snapshot in snapshots:
        key = (snapshot.account_id, snapshot.asset_id)
        group = latest[key]
        if group and snapshot.as_of > group[0].as_of:
            group.clear()
        if not group or snapshot.as_of == group[0].as_of:
            group.append(snapshot)
    result: list[CurrentPosition] = []
    for (account_id, asset_id), parts in sorted(latest.items()):
        informed = [part for part in parts if part.origin is not PositionOrigin.calculada]
        chosen = tuple(informed or parts)
        value_cents = cents_sum([part.value_cents for part in chosen])
        applied = [part.applied_cents for part in chosen if part.applied_cents is not None]
        result.append(
            CurrentPosition(
                account_id=account_id,
                asset_id=asset_id,
                as_of=chosen[0].as_of,
                quantity=decimal_sum([part.quantity for part in chosen]),
                value_native=decimal_sum([part.value_native for part in chosen]),
                value_cents=value_cents,
                applied_cents=exact_cents(sum(applied)) if applied else None,
                origin=_origin(chosen),
                quality=(
                    PositionQuality.desconhecida if value_cents is None else _worst_quality(chosen)
                ),
                parts=chosen,
            )
        )
    return result
