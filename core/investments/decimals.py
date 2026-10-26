"""Quantidade, cotação e câmbio como texto decimal, calculados com `Decimal` (ADR-11 item 12)."""

import re
from decimal import ROUND_HALF_EVEN, Decimal, InvalidOperation, localcontext

from core.money.cents import ensure_cents

CENTS = Decimal("0.01")
_DECIMAL_TEXT = re.compile(r"-?[0-9]{1,16}(?:\.[0-9]{1,18})?")


class NumericRangeError(ValueError):
    """O resultado não cabe na representação exata usada pelo cliente."""


def exact_cents(value: int) -> int:
    try:
        return ensure_cents(value)
    except ValueError:
        raise NumericRangeError("Valor fora da faixa inteira exata.") from None


def ensure_decimal_text(value: object, what: str = "Valor") -> str:
    """Aceita só texto que o `Decimal` lê com ponto decimal; float e vírgula são recusados."""
    if not isinstance(value, str):
        raise TypeError(f"{what} precisa ser texto decimal, nunca número de ponto flutuante.")
    if not _DECIMAL_TEXT.fullmatch(value):
        raise NumericRangeError("Decimal exige até 16 dígitos inteiros e 18 casas, sem expoente.")
    try:
        parsed = Decimal(value)
    except InvalidOperation:
        raise ValueError(f"{what} precisa ser texto decimal com ponto.") from None
    if not parsed.is_finite():
        raise ValueError(f"{what} precisa ser um número finito.")
    return value


def optional_decimal_text(value: object, what: str = "Valor") -> str | None:
    return None if value is None else ensure_decimal_text(value, what)


def to_cents(value: Decimal) -> int:
    """Reais em `Decimal` para centavos inteiros, meio par (como `core.money.cents`)."""
    try:
        with localcontext() as context:
            context.prec = 120
            return exact_cents(int(value.quantize(CENTS, rounding=ROUND_HALF_EVEN) * 100))
    except InvalidOperation:
        raise NumericRangeError("Valor fora da faixa inteira exata.") from None


def decimal_sum(parts: list[str | None]) -> str | None:
    """Soma de textos decimais; qualquer parte desconhecida torna o total desconhecido."""
    if not parts or any(part is None for part in parts):
        return None
    with localcontext() as context:
        context.prec = 120
        total = sum((Decimal(part) for part in parts if part is not None), Decimal(0))
    return format_decimal(total)


def format_decimal(value: Decimal) -> str:
    text = format(value, "f")
    return text


def cents_sum(parts: list[int | None]) -> int | None:
    if not parts or any(part is None for part in parts):
        return None
    return exact_cents(sum(part for part in parts if part is not None))
