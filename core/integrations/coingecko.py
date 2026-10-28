"""CoinGecko Demo, sem chave, só para moeda sem par na OKX (R12 §2).

Destino fixo e HTTPS, sem redirect. Quem usa o número mostra "Powered by CoinGecko".
"""

import re
from datetime import UTC, date, datetime
from zoneinfo import ZoneInfo

import httpx

from core.integrations.tiingo import PriceQuote, QuoteError, payload, positive

TZ = ZoneInfo("America/Sao_Paulo")


class AmbiguousSymbol(QuoteError):
    """Mais de uma moeda usa o símbolo; ninguém escolhe por ranking."""


class CoinGecko:
    def __init__(self, client: httpx.Client) -> None:
        self.client = client

    def price_brl(self, symbol: str, on: date) -> PriceQuote:
        """Preço em BRL datado pelo timestamp da fonte (dia de São Paulo), nunca por `on`.

        `on` só limita: timestamp depois de hoje não é aceito.
        """
        if not re.fullmatch(r"[A-Za-z0-9]{1,20}", symbol):
            raise QuoteError()
        try:
            response = self.client.get(
                "https://api.coingecko.com/api/v3/simple/price",
                # Sem include_tokens=all a API devolve só a moeda mais bem ranqueada do símbolo.
                params={
                    "symbols": symbol.lower(),
                    "include_tokens": "all",
                    "vs_currencies": "brl",
                    "include_last_updated_at": "true",
                },
                timeout=10,
                follow_redirects=False,
            )
            coins = payload(response)
            if not isinstance(coins, dict) or not coins:
                raise QuoteError()
            if len(coins) != 1:
                raise AmbiguousSymbol()
            (coin,) = coins.values()
            stamp = coin["last_updated_at"]
            if isinstance(stamp, bool) or not isinstance(stamp, int):
                raise QuoteError()
            day = datetime.fromtimestamp(stamp, UTC).astimezone(TZ).date()
            if day > on:
                raise QuoteError()
            return PriceQuote(positive(coin["brl"]), "coingecko", day)
        except AmbiguousSymbol:
            raise
        except (httpx.HTTPError, ValueError, TypeError, KeyError, ArithmeticError, OverflowError):
            raise QuoteError() from None
