"""CoinGecko Demo, sem chave, só para moeda sem par na OKX (R12 §2).

Destino fixo e HTTPS, sem redirect. Quem usa o número mostra "Powered by CoinGecko".
"""

import re
from datetime import date

import httpx

from core.integrations.tiingo import PriceQuote, QuoteError, payload, positive


class CoinGecko:
    def __init__(self, client: httpx.Client) -> None:
        self.client = client

    def price_brl(self, symbol: str, on: date) -> PriceQuote:
        if not re.fullmatch(r"[A-Za-z0-9]{1,20}", symbol):
            raise QuoteError()
        try:
            response = self.client.get(
                "https://api.coingecko.com/api/v3/simple/price",
                params={"symbols": symbol.lower(), "vs_currencies": "brl"},
                timeout=10,
                follow_redirects=False,
            )
            coins = payload(response)
            # Um símbolo pode servir a mais de uma moeda: sem escolha silenciosa.
            if not isinstance(coins, dict) or len(coins) != 1:
                raise QuoteError()
            (coin,) = coins.values()
            return PriceQuote(positive(coin["brl"]), "coingecko", on)
        except (httpx.HTTPError, ValueError, TypeError, KeyError, ArithmeticError):
            raise QuoteError() from None
