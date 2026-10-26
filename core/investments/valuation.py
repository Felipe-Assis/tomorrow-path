"""Valor de hoje em reais (ADR-11 item 6; R12 §8.5 "Regras de conversão").

Valor na moeda do ativo = quantidade × cotação, em `Decimal`. Em reais: PTAX de venda para
USD e USDT-BRL da OKX para cripto em USDT (USDT não é dólar). Todo valor convertido guarda
`fx_rate`, `fx_source` e a data. Sem câmbio do dia, usa o último anterior e marca "estimada".
Sem dado, o valor é nulo com motivo, nunca zero. "Rendeu" = vale hoje − guardado.
"""

from collections.abc import Sequence
from dataclasses import dataclass
from datetime import date
from decimal import Decimal

from core.investments.decimals import ensure_decimal_text, format_decimal, to_cents
from core.investments.types import FxSource, PositionQuality, QuoteCurrency

FX_FOR_CURRENCY = {
    QuoteCurrency.USD: FxSource.ptax,
    QuoteCurrency.USDT: FxSource.usdt_brl,
}


@dataclass(frozen=True, slots=True)
class FxQuote:
    rate: str
    source: FxSource
    date: date

    def __post_init__(self) -> None:
        ensure_decimal_text(self.rate, "Câmbio")


@dataclass(frozen=True, slots=True)
class Valuation:
    value_cents: int | None
    quality: PositionQuality
    fx_rate: str | None = None
    fx_source: FxSource | None = None
    fx_date: date | None = None
    missing_reason: str | None = None


def native_value(quantity: str | None, price: str | None) -> str | None:
    if quantity is None or price is None:
        return None
    product = Decimal(ensure_decimal_text(quantity, "Quantidade")) * Decimal(
        ensure_decimal_text(price, "Cotação")
    )
    return format_decimal(product)


def pick_fx(quotes: Sequence[FxQuote], *, on: date) -> tuple[FxQuote, bool] | None:
    """O câmbio do dia; na falta dele, o último anterior, marcado como estimado."""
    usable = [quote for quote in quotes if quote.date <= on]
    if not usable:
        return None
    latest = max(usable, key=lambda quote: quote.date)
    return latest, latest.date != on


def value_in_brl(
    *,
    value_native: str | None,
    currency: QuoteCurrency,
    fx: FxQuote | None,
    estimated: bool = False,
) -> Valuation:
    if value_native is None:
        return Valuation(None, PositionQuality.desconhecida, missing_reason="sem_valor")
    amount = Decimal(ensure_decimal_text(value_native, "Valor na moeda do ativo"))
    if currency is QuoteCurrency.BRL:
        quality = PositionQuality.estimada if estimated else PositionQuality.medida
        return Valuation(to_cents(amount), quality)
    if fx is None:
        return Valuation(None, PositionQuality.desconhecida, missing_reason="sem_cambio")
    if fx.source is not FX_FOR_CURRENCY[currency]:
        raise ValueError(f"Câmbio {fx.source} não serve para {currency}.")
    quality = PositionQuality.estimada if estimated else PositionQuality.medida
    return Valuation(
        value_cents=to_cents(amount * Decimal(fx.rate)),
        quality=quality,
        fx_rate=fx.rate,
        fx_source=fx.source,
        fx_date=fx.date,
    )


def rendeu_cents(*, vale_hoje_cents: int | None, guardado_cents: int) -> int | None:
    if vale_hoje_cents is None:
        return None
    return vale_hoje_cents - guardado_cents
