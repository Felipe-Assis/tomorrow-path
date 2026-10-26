import asyncio
import importlib
import json
from datetime import UTC, datetime
from pathlib import Path

import httpx
import pytest

NOW = datetime(2026, 10, 26, 11, 40, tzinfo=UTC)
FIXTURES = Path(__file__).parent / "fixtures" / "weather"


def weather():
    try:
        return importlib.import_module("core.integrations.weather")
    except ModuleNotFoundError:
        pytest.fail("O cliente de clima ainda não existe.")


def fixture(name="open_meteo"):
    return json.loads((FIXTURES / f"{name}.json").read_text(encoding="utf-8"))


def fetch(handler, contact=""):
    async def run():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(handler),
            follow_redirects=True,
            headers={"Authorization": "teste-privado"},
            cookies={"private": "teste"},
        ) as client:
            return await weather().fetch_weather(client, contact=contact)

    return asyncio.run(run())


@pytest.mark.parametrize(
    "code,expected",
    [
        (0, "limpo"),
        (1, "limpo"),
        (2, "nublado_leve"),
        (3, "nublado"),
        (45, "neblina"),
        (48, "neblina"),
        *[(c, "chuva") for c in (*range(51, 58), *range(61, 68), *range(80, 83), *range(95, 100))],
        *[(c, "nublado") for c in (*range(71, 78), 85, 86)],
    ],
    ids=lambda x: str(x),
)
def test_wmo_mapping(code, expected):
    assert weather().sky_state(code, 0, 10000) == expected


@pytest.mark.parametrize(
    "cloud,visibility,expected",
    [
        (29, 1000, "limpo"),
        (30, 1000, "nublado_leve"),
        (70, 1000, "nublado_leve"),
        (71, 1000, "nublado"),
        (10, 999, "neblina"),
    ],
    ids=["below", "lower", "upper", "over", "fog"],
)
def test_sky_thresholds(cloud, visibility, expected):
    assert weather().sky_state(0, cloud, visibility) == expected


def test_only_city_leaves_backend_and_hourly_reading_is_local():
    calls = []

    def handler(request):
        calls.append(request)
        assert request.url.scheme == "https"
        assert request.url.host == "api.open-meteo.com"
        assert request.url.path == "/v1/forecast"
        assert request.url.params["latitude"] == "-22.91"
        assert request.url.params["longitude"] == "-43.17"
        assert set(request.url.params) == {
            "latitude",
            "longitude",
            "current",
            "hourly",
            "forecast_days",
            "timezone",
        }
        assert request.url.params["forecast_days"] == "2"
        assert request.url.params["timezone"] == "America/Sao_Paulo"
        assert not {"authorization", "cookie", "x-tomorrowpath"} & request.headers.keys()
        assert all(t == 10 for t in request.extensions["timeout"].values())
        return httpx.Response(200, json=fixture())

    result = fetch(handler)
    assert result.provider == "open_meteo"
    points = weather().parse_weather(result.provider, result.payload)
    point = weather().at_hour(points, NOW)
    assert point.temperature_c == 24
    assert point.at.isoformat() == "2026-10-26T08:00:00-03:00"
    night = weather().at_hour(points, datetime(2026, 10, 27, 1, 10, tzinfo=UTC))
    assert night.temperature_c == 22 and night.is_day is False
    assert weather().at_hour(points, datetime(2026, 10, 28, tzinfo=UTC)) is None
    assert len(calls) == 1


@pytest.mark.parametrize(
    "failure", ["timeout", "redirect", "rate", "server", "json", "schema"], ids=str
)
def test_met_reserve_after_primary_failure(failure):
    calls = []

    def handler(request):
        calls.append(request)
        if request.url.host == "api.open-meteo.com":
            if failure == "timeout":
                raise httpx.ReadTimeout("teste", request=request)
            if failure == "json":
                return httpx.Response(200, content=b"invalid")
            return httpx.Response(
                {"redirect": 302, "rate": 429, "server": 503, "schema": 200}[failure],
                headers={"Location": "https://unexpected.invalid"},
                json={},
            )
        assert request.url.host == "api.met.no"
        assert request.url.path == "/weatherapi/locationforecast/2.0/compact"
        assert dict(request.url.params) == {"lat": "-22.91", "lon": "-43.17"}
        assert request.headers["user-agent"] == "TomorrowPath/0.1.0 (weather@example.org)"
        assert not {"authorization", "cookie", "x-tomorrowpath"} & request.headers.keys()
        return httpx.Response(200, json=fixture("met_norway"))

    result = fetch(handler, "weather@example.org")
    assert result.provider == "met_norway"
    assert (
        weather().at_hour(weather().parse_weather(result.provider, result.payload), NOW).sky
        == "limpo"
    )
    assert len(calls) == 2


def test_no_contact_disables_met_and_failure_is_sanitized(caplog):
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(500, text="conteudo-privado-teste")

    result = fetch(handler)
    assert result.payload is None
    assert result.error_code == "unavailable"
    assert len(calls) == 1
    assert "conteudo-privado-teste" not in caplog.text + str(result)


@pytest.mark.parametrize("case", ["length", "nan", "code", "date", "empty"], ids=str)
def test_malformed_weather_is_not_usable(case):
    payload = fixture()
    if case == "length":
        payload["hourly"]["temperature_2m"] = [24]
    if case == "nan":
        payload["hourly"]["temperature_2m"][0] = float("nan")
    if case == "code":
        payload["hourly"]["weather_code"][0] = 999
    if case == "date":
        payload["hourly"]["time"][0] = "invalid"
    if case == "empty":
        payload["hourly"] = {}
    with pytest.raises(ValueError):
        weather().parse_weather("open_meteo", payload)


def test_met_invalid_symbol_is_an_unavailable_response():
    payload = fixture("met_norway")
    payload["properties"]["timeseries"][0]["data"]["next_1_hours"]["summary"]["symbol_code"] = None

    def handler(request):
        if request.url.host == "api.open-meteo.com":
            return httpx.Response(503)
        return httpx.Response(200, json=payload)

    result = fetch(handler, "weather@example.org")
    assert result.payload is None
    assert result.error_code == "invalid_response"


def test_nonfinite_raw_metadata_cannot_reach_sqlite_json():
    payload = fixture()
    payload["elevation"] = float("nan")
    result = fetch(lambda request: httpx.Response(200, content=json.dumps(payload)))
    assert result.payload is None
    assert result.error_code == "invalid_response"
