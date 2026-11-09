"""Centavos inteiros e câmbio explícito (ADR-03).

Dinheiro nunca passa por float. A faixa é a dos inteiros exatos do JavaScript, porque a API
entrega os centavos ao cliente como número.
"""

import calendar
import re
from datetime import date
from decimal import ROUND_HALF_EVEN, Decimal

JS_SAFE_MAX = 2**53 - 1
RATE_PLACES = Decimal("0.000000001")
_PLAIN_DECIMAL = re.compile(r"[0-9]+(\.[0-9]+)?")


def ensure_cents(value: object) -> int:
    """Aceita só `int` (nem bool, nem float, nem texto) dentro da faixa exata do JavaScript."""
    if isinstance(value, bool) or not isinstance(value, int):
        raise TypeError("Dinheiro só em centavos inteiros.")
    if not -JS_SAFE_MAX <= value <= JS_SAFE_MAX:
        raise ValueError("Valor fora da faixa inteira exata.")
    return value


def exchange_rate_text(value: str) -> str:
    """Cotação como texto decimal simples e positivo: dígitos e um ponto, sem expoente ou `_`.

    `Decimal()` sozinho aceitaria `NaN`, `Infinity`, negativo, `5e0` e `5_46`.
    """
    if not _PLAIN_DECIMAL.fullmatch(value) or Decimal(value) <= 0:
        raise ValueError("Cotação precisa ser texto decimal positivo com ponto.")
    return value


def infer_exchange_rate(
    *, amount_cents: int, original_minor_units: int, original_scale: int
) -> Decimal:
    """Cotação efetiva inferida por divisão: BRL do documento sobre o valor na moeda original.

    STEAMGAMES: 109,15 / 19,99 ≈ 5,460230115 (03 §4.1 "Moeda e IOF"). Quem chama marca a
    cotação como `inferida`; a informada no documento, quando existe, é preferida.
    """
    if original_minor_units == 0:
        raise ValueError("Valor original zero não tem cotação.")
    brl = Decimal(abs(ensure_cents(amount_cents))) / Decimal(100)
    original = Decimal(abs(original_minor_units)) / (Decimal(10) ** original_scale)
    return (brl / original).quantize(RATE_PLACES, rounding=ROUND_HALF_EVEN)


def competence_month(posted_on: date) -> str:
    """Mês civil `YYYY-MM` do lançamento (conta e carteira; o cartão usa o mês da fatura)."""
    return f"{posted_on.year:04d}-{posted_on.month:02d}"


def card_competence_month(posted_on: date, closing_day: int | None) -> str:
    """Mês da fatura do cartão (03 §5.6): a fatura de `M` fecha no `closing_day` de `M`.

    A compra do próprio dia do fechamento ainda entra na fatura que fecha nele; depois dele, na
    seguinte. Dia de fechamento além do fim do mês vale no último dia, como em `month_date`.
    Sem dia de fechamento cadastrado não há como saber o ciclo: fica o mês civil.
    """
    if closing_day is None:
        return competence_month(posted_on)
    last_day = calendar.monthrange(posted_on.year, posted_on.month)[1]
    if posted_on.day <= min(closing_day, last_day):
        return competence_month(posted_on)
    year, month = divmod(posted_on.year * 12 + posted_on.month, 12)
    return f"{year:04d}-{month + 1:02d}"
