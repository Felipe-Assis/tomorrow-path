"""Rateio exato do par conta–ativo, conservando os centavos (X-13)."""

from decimal import Decimal
from typing import Annotated

from pydantic import BeforeValidator, Field

from core.goals.model import exact_number

Fraction = Annotated[
    Decimal,
    BeforeValidator(exact_number),
    Field(gt=0, le=1, max_digits=7, decimal_places=6),
]
SCALE = 1_000_000


def allocate_cents(value: int, shares: list[tuple[int, Decimal]]) -> dict[int, int]:
    units = [(goal_id, int(fraction * SCALE)) for goal_id, fraction in shares]
    if len({goal_id for goal_id, _ in units}) != len(units) or sum(n for _, n in units) != SCALE:
        raise ValueError("A soma precisa dar 100%.")
    if any(n <= 0 for _, n in units):
        raise ValueError("A fração precisa ser positiva.")
    parts = [(goal_id, *divmod(value * n, SCALE)) for goal_id, n in units]
    result = {goal_id: cents for goal_id, cents, _ in parts}
    remaining = value - sum(result.values())
    # O maior resto recebe primeiro; o ID torna o desempate estável entre leituras.
    for goal_id, _, _ in sorted(parts, key=lambda p: (-p[2], p[0]))[:remaining]:
        result[goal_id] += 1
    return result
