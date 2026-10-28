"""Reserva opcional; o endereço com apikey nunca deve chegar ao log do httpx."""

import logging
import re
from datetime import date

import httpx

from core.integrations.tiingo import PriceQuote, QuoteError, payload, positive


class _HideKey(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        if record.name == "httpx" and isinstance(record.args, tuple):
            record.args = tuple(
                re.sub(r"([?&]apikey=)[^&\s]+", r"\1[oculto]", str(arg))
                if isinstance(arg, (str, httpx.URL))
                else arg
                for arg in record.args
            )
        return True


logging.getLogger("httpx").addFilter(_HideKey())


class AlphaVantage:
    def __init__(self, client: httpx.Client, key: str) -> None:
        self.client = client
        self.key = key

    def latest(self, symbol: str, on: date) -> PriceQuote:
        if not re.fullmatch(r"[A-Za-z0-9.-]{1,32}", symbol):
            raise QuoteError()
        try:
            response = self.client.get(
                "https://www.alphavantage.co/query",
                params={"function": "GLOBAL_QUOTE", "symbol": symbol, "apikey": self.key},
                timeout=10,
                follow_redirects=False,
            )
            row = payload(response)["Global Quote"]
            day = date.fromisoformat(row["07. latest trading day"])
            if day > on:
                raise QuoteError()
            return PriceQuote(positive(row["05. price"]), "alpha-vantage", day)
        except (httpx.HTTPError, ValueError, TypeError, KeyError, ArithmeticError):
            raise QuoteError() from None
