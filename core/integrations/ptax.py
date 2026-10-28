"""PTAX de venda do último dia publicado; sem chave (R12 §8.3)."""

from datetime import date, timedelta

import httpx

from core.integrations.tiingo import QuoteError, payload, positive
from core.investments.types import FxSource
from core.investments.valuation import FxQuote


class Ptax:
    def __init__(self, client: httpx.Client) -> None:
        self.client = client

    def latest(self, on: date) -> FxQuote:
        try:
            response = self.client.get(
                "https://olinda.bcb.gov.br/olinda/servico/PTAX/versao/v1/odata/"
                "CotacaoDolarPeriodo(dataInicial=@dataInicial,dataFinalCotacao=@dataFinalCotacao)",
                params={
                    "@dataInicial": f"'{on - timedelta(days=31):%m-%d-%Y}'",
                    "@dataFinalCotacao": f"'{on:%m-%d-%Y}'",
                    "$format": "json",
                    "$orderby": "dataHoraCotacao desc",
                    "$top": "1",
                },
                timeout=10,
                follow_redirects=False,
            )
            rows = payload(response)["value"]
            quotes = [
                FxQuote(
                    positive(row["cotacaoVenda"]),
                    FxSource.ptax,
                    date.fromisoformat(row["dataHoraCotacao"][:10]),
                )
                for row in rows
            ]
            valid = [quote for quote in quotes if quote.date <= on]
            if not valid:
                raise QuoteError()
            return max(valid, key=lambda quote: quote.date)
        except (httpx.HTTPError, ValueError, TypeError, KeyError, ArithmeticError):
            raise QuoteError() from None
