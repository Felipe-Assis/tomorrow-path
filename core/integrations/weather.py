"""Clima do centro do Rio; HTTP e hora chegam por parâmetro."""

import json
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any, Literal
from zoneinfo import ZoneInfo

import httpx
from pydantic import BaseModel, Field, ValidationError

Provider = Literal["open_meteo", "met_norway"]
Sky = Literal["limpo", "nublado_leve", "nublado", "neblina", "chuva"]
ZONE = ZoneInfo("America/Sao_Paulo")
TIMEOUT = httpx.Timeout(10)
ATTRIBUTIONS = {
    "open_meteo": "Dados do tempo: Open-Meteo.com (CC BY 4.0)",
    "met_norway": "Dados do tempo: MET Norway (CC BY 4.0)",
}


class WeatherPoint(BaseModel):
    at: datetime
    temperature_c: float = Field(allow_inf_nan=False)
    cloud_cover: float = Field(ge=0, le=100, allow_inf_nan=False)
    precipitation_mm: float = Field(ge=0, allow_inf_nan=False)
    visibility_m: float | None = Field(default=None, ge=0, allow_inf_nan=False)
    is_day: bool | None = None
    weather_code: int | None = None
    symbol_code: str | None = None
    sky: Sky


@dataclass(frozen=True)
class FetchResult:
    provider: Provider | None = None
    payload: dict[str, Any] | None = None
    error_code: str | None = None


def sky_state(code: int, cloud_cover: float, visibility: float | None) -> Sky:
    # Fenômenos prevalecem sobre a cobertura; chuva não vira neblina por baixa visibilidade.
    if 51 <= code <= 57 or 61 <= code <= 67 or 80 <= code <= 82 or 95 <= code <= 99:
        return "chuva"
    if 71 <= code <= 77 or code in (85, 86):
        return "nublado"
    if code not in (0, 1, 2, 3, 45, 48):
        raise ValueError("Código de clima desconhecido.")
    if code in (45, 48) or (visibility is not None and visibility < 1000):
        return "neblina"
    if code == 3 or cloud_cover > 70:
        return "nublado"
    if code == 2 or cloud_cover >= 30:
        return "nublado_leve"
    return "limpo"


def _open_meteo(payload: dict[str, Any]) -> list[WeatherPoint]:
    hourly = payload["hourly"]
    names = (
        "time",
        "temperature_2m",
        "weather_code",
        "cloud_cover",
        "precipitation",
        "visibility",
        "is_day",
    )
    size = len(hourly["time"])
    if not size or any(not isinstance(hourly[n], list) or len(hourly[n]) != size for n in names):
        raise ValueError("Série de clima incompleta.")
    points = []
    for i in range(size):
        code = hourly["weather_code"][i]
        if type(code) is not int or hourly["is_day"][i] not in (0, 1):
            raise ValueError("Código de clima inválido.")
        at = datetime.fromisoformat(hourly["time"][i])
        if at.tzinfo is None:
            at = at.replace(tzinfo=ZONE)
        points.append(
            WeatherPoint(
                at=at,
                temperature_c=hourly["temperature_2m"][i],
                cloud_cover=hourly["cloud_cover"][i],
                precipitation_mm=hourly["precipitation"][i],
                visibility_m=hourly["visibility"][i],
                is_day=bool(hourly["is_day"][i]),
                weather_code=code,
                sky=sky_state(code, hourly["cloud_cover"][i], hourly["visibility"][i]),
            )
        )
    return points


def _met_norway(payload: dict[str, Any]) -> list[WeatherPoint]:
    points = []
    for item in payload["properties"]["timeseries"]:
        data = item["data"]
        # O fim da previsão da MET tem janelas de 6 h; não inventar condição horária.
        if "next_1_hours" not in data:
            continue
        details = data["instant"]["details"]
        forecast = data["next_1_hours"]
        symbol = forecast["summary"]["symbol_code"]
        if not isinstance(symbol, str):
            raise ValueError("Símbolo de clima inválido.")
        base = symbol.split("_")[0]
        sky: Sky
        if "snow" in base or "sleet" in base:
            sky = "nublado"
        elif "rain" in base:
            sky = "chuva"
        else:
            sky = {
                "clearsky": "limpo",
                "fair": "limpo",
                "partlycloudy": "nublado_leve",
                "cloudy": "nublado",
                "fog": "neblina",
            }[base]  # type: ignore[assignment]
        at = datetime.fromisoformat(item["time"])
        if at.tzinfo is None:
            raise ValueError("Hora do clima sem fuso.")
        points.append(
            WeatherPoint(
                at=at,
                temperature_c=details["air_temperature"],
                cloud_cover=details["cloud_area_fraction"],
                precipitation_mm=forecast["details"]["precipitation_amount"],
                symbol_code=symbol,
                sky=sky,
                is_day=True
                if symbol.endswith("_day")
                else False
                if symbol.endswith("_night")
                else None,
            )
        )
    return points


def parse_weather(provider: Provider, payload: dict[str, Any]) -> list[WeatherPoint]:
    try:
        points = _open_meteo(payload) if provider == "open_meteo" else _met_norway(payload)
        if not points or len({p.at for p in points}) != len(points):
            raise ValueError("Série de clima vazia ou repetida.")
        return sorted(points, key=lambda p: p.at)
    except (KeyError, TypeError, IndexError, ValueError, ValidationError):
        raise ValueError("Resposta de clima inválida.") from None


def at_hour(points: list[WeatherPoint], at: datetime) -> WeatherPoint | None:
    return next((p for p in reversed(points) if p.at <= at < p.at + timedelta(hours=1)), None)


async def fetch_weather(client: httpx.AsyncClient, *, contact: str = "") -> FetchResult:
    variables = "temperature_2m,weather_code,cloud_cover,precipitation,visibility,is_day"
    sources: list[tuple[Provider, str, dict[str, str]]] = [
        (
            "open_meteo",
            "https://api.open-meteo.com/v1/forecast",
            {
                "latitude": "-22.91",
                "longitude": "-43.17",
                "current": variables,
                "hourly": variables + ",cloud_cover_low,precipitation_probability",
                "forecast_days": "2",
                "timezone": "America/Sao_Paulo",
            },
        ),
    ]
    if contact:
        sources.append(
            (
                "met_norway",
                "https://api.met.no/weatherapi/locationforecast/2.0/compact",
                {
                    "lat": "-22.91",
                    "lon": "-43.17",
                },
            )
        )
    error = "unavailable"
    for provider, url, params in sources:
        headers = {"Accept": "application/json", "User-Agent": "TomorrowPath/0.1.0"}
        if provider == "met_norway":
            headers["User-Agent"] += f" ({contact})"
        # Request independente: cookies e credenciais do cliente não acompanham a cidade.
        request = httpx.Request(
            "GET", url, params=params, headers=headers, extensions={"timeout": TIMEOUT.as_dict()}
        )
        try:
            response = await client.send(request, follow_redirects=False, auth=None)
            response.raise_for_status()
            payload = response.json()
            # O decoder aceita NaN/Infinity; o JSON persistido no SQLite não aceita.
            json.dumps(payload, allow_nan=False)
            parse_weather(provider, payload)
            return FetchResult(provider=provider, payload=payload)
        except httpx.TimeoutException:
            error = "timeout"
        except httpx.HTTPError:
            error = "unavailable"
        except (ValueError, TypeError):
            error = "invalid_response"
    return FetchResult(error_code=error)
