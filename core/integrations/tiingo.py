"""Fechamento diário; HTTP e chave chegam por parâmetro (R12 §8.3)."""

import json
import re
from dataclasses import dataclass
from datetime import date
from decimal import Decimal
from typing import Any

import httpx

from core.investments.decimals import ensure_decimal_text


class QuoteError(ValueError):
    def __init__(self) -> None:
        super().__init__("Cotação indisponível.")


@dataclass(frozen=True)
class PriceQuote:
    value: str
    source: str
    date: date


def payload(response: httpx.Response) -> Any:
    if response.status_code != 200:
        raise QuoteError()
    return json.loads(response.text, parse_float=Decimal)


def positive(value: object) -> str:
    if isinstance(value, bool) or not isinstance(value, (str, Decimal, int)):
        raise QuoteError()
    text = format(Decimal(value), "f")
    ensure_decimal_text(text)
    if Decimal(text) <= 0:
        raise QuoteError()
    return text


class Tiingo:
    def __init__(self, client: httpx.Client, key: str) -> None:
        self.client = client
        self.key = key

    def latest(self, symbol: str, on: date) -> PriceQuote:
        if not re.fullmatch(r"[A-Za-z0-9.-]{1,32}", symbol):
            raise QuoteError()
        try:
            response = self.client.get(
                f"https://api.tiingo.com/tiingo/daily/{symbol.replace('.', '-')}/prices",
                headers={"Authorization": f"Token {self.key}"},
                timeout=10,
                follow_redirects=False,
            )
            rows = payload(response)
            quotes = [
                PriceQuote(positive(row["close"]), "tiingo", date.fromisoformat(row["date"][:10]))
                for row in rows
            ]
            valid = [quote for quote in quotes if quote.date <= on]
            if not valid:
                raise QuoteError()
            return max(valid, key=lambda quote: quote.date)
        except (httpx.HTTPError, ValueError, TypeError, KeyError, ArithmeticError):
            raise QuoteError() from None
