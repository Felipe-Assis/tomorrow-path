"""Quantidade, cotação e câmbio como texto decimal, calculados com `Decimal` (ADR-11 item 12)."""

from decimal import ROUND_HALF_EVEN, Decimal, InvalidOperation

CENTS = Decimal("0.01")


def ensure_decimal_text(value: object, what: str = "Valor") -> str:
    """Aceita só texto que o `Decimal` lê com ponto decimal; float e vírgula são recusados."""
    if not isinstance(value, str):
        raise TypeError(f"{what} precisa ser texto decimal, nunca número de ponto flutuante.")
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
    return int(value.quantize(CENTS, rounding=ROUND_HALF_EVEN) * 100)


def decimal_sum(parts: list[str | None]) -> str | None:
    """Soma de textos decimais; qualquer parte desconhecida torna o total desconhecido."""
    if not parts or any(part is None for part in parts):
        return None
    total = sum((Decimal(part) for part in parts if part is not None), Decimal(0))
    return format_decimal(total)


def format_decimal(value: Decimal) -> str:
    text = format(value, "f")
    return text


def cents_sum(parts: list[int | None]) -> int | None:
    if not parts or any(part is None for part in parts):
        return None
    return sum(part for part in parts if part is not None)
