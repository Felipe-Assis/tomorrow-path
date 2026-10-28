"""Séries 12 (% ao dia) e 433 (% ao mês), com HTTP injetado e destino fixo."""

from datetime import date, datetime, timedelta

import httpx

from core.integrations.tiingo import payload
from core.investments.benchmarks import Rate


class SgsError(ValueError):
    def __init__(self) -> None:
        super().__init__("Série indisponível.")


class Sgs:
    def __init__(self, client: httpx.Client) -> None:
        self.client = client

    def fetch(self, series: int, start: date, end: date) -> list[Rate]:
        if series not in {12, 433} or start > end:
            raise SgsError()
        rates: dict[date, Rate] = {}
        cursor = start
        try:
            while cursor <= end:
                # Janelas menores que dez anos também funcionam no dia 29/02.
                stop = min(end, cursor + timedelta(days=3650))
                response = self.client.get(
                    f"https://api.bcb.gov.br/dados/serie/bcdata.sgs.{series}/dados",
                    params={
                        "formato": "json",
                        "dataInicial": cursor.strftime("%d/%m/%Y"),
                        "dataFinal": stop.strftime("%d/%m/%Y"),
                    },
                    timeout=10,
                    follow_redirects=False,
                )
                rows = payload(response)
                if not isinstance(rows, list):
                    raise SgsError()
                for row in rows:
                    on = datetime.strptime(row["data"], "%d/%m/%Y").date()
                    rate = Rate(on, row["valor"])
                    if not cursor <= on <= stop or (series == 433 and on.day != 1):
                        raise SgsError()
                    if on in rates:
                        raise SgsError()
                    rates[on] = rate
                cursor = stop + timedelta(days=1)
        except (httpx.HTTPError, ValueError, TypeError, KeyError, ArithmeticError):
            raise SgsError() from None
        if not rates:
            raise SgsError()
        return sorted(rates.values(), key=lambda rate: rate.on)
