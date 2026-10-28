from datetime import date
from pathlib import Path

import httpx
import pytest

from core.integrations.sgs import Sgs, SgsError

FIXTURES = Path(__file__).parent / "fixtures/sgs"


@pytest.mark.parametrize("series", [12, 433], ids=["cdi", "ipca"])
def test_sgs_fixed_destination_decimal_and_date_params(series):
    def handler(request):
        assert request.url.host == "api.bcb.gov.br"
        assert request.url.scheme == "https"
        assert request.url.path == f"/dados/serie/bcdata.sgs.{series}/dados"
        assert request.url.params["dataInicial"] == "01/01/2026"
        assert request.url.params["dataFinal"] == "31/03/2026"
        return httpx.Response(200, text=(FIXTURES / f"{series}.json").read_text())

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        rates = Sgs(client).fetch(series, date(2026, 1, 1), date(2026, 3, 31))
    assert rates[0].on == date(2026, 1, 1)
    assert rates[0].pct == ("0.050788" if series == 12 else "0.5")


@pytest.mark.parametrize(
    "body",
    [
        "[]",
        "{}",
        '[{"data":"01/01/2026","valor":"NaN"}]',
        '[{"data":"01/01/2027","valor":"1"}]',
        '[{"data":"01/01/2026","valor":0.5}]',
        '[{"data":"01/01/2026","valor":"-100"}]',
    ],
    ids=["empty", "object", "nan", "future", "float", "minus100"],
)
def test_invalid_sgs_response_is_safe(body):
    with httpx.Client(
        transport=httpx.MockTransport(lambda r: httpx.Response(200, text=body))
    ) as client:
        with pytest.raises(SgsError, match="Série indisponível"):
            Sgs(client).fetch(12, date(2026, 1, 1), date(2026, 3, 31))


def test_sgs_splits_long_history_without_duplicates():
    calls = []

    def handler(request):
        calls.append(request)
        start = request.url.params["dataInicial"]
        return httpx.Response(200, json=[{"data": start, "valor": "0.01"}])

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        rows = Sgs(client).fetch(12, date(2000, 1, 1), date(2026, 1, 1))
    assert len(calls) == len(rows) == 3


def test_empty_final_window_does_not_discard_long_history():
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(
            200, json=[{"data": "01/01/2000", "valor": "0.01"}] if len(calls) == 1 else []
        )

    with httpx.Client(transport=httpx.MockTransport(handler)) as client:
        rows = Sgs(client).fetch(12, date(2000, 1, 1), date(2010, 1, 1))
    assert len(rows) == 1
