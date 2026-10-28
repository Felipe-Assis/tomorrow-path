"""Last.fm, só leitura: o resumo de um ano de execuções (X-9).

Destino fixo e HTTPS, sem redirect. A API exige a chave na query string, então o log do httpx, que
imprime a URL, passa por um filtro que a apaga.
"""

import json
import logging
import re
from dataclasses import dataclass
from datetime import datetime
from typing import Any

import httpx

URL = "https://ws.audioscrobbler.com/2.0/"
TOP = 5


class _HideKey(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        # Só troca o argumento da URL; outros filtros do httpx leem `args` para decidir.
        if isinstance(record.args, tuple):
            record.args = tuple(
                re.sub(r"api_key=[^&\s\"]*", "api_key=***", str(arg))
                if "api_key=" in str(arg)
                else arg
                for arg in record.args
            )
        return True


logging.getLogger("httpx").addFilter(_HideKey())


class LastFmError(Exception):
    """`code` é um dos valores de `last_error_code` e nunca traz resposta nem chave."""

    def __init__(self, code: str) -> None:
        super().__init__("Last.fm indisponível.")
        self.code = code


@dataclass(frozen=True)
class TopArtist:
    name: str
    plays: int


@dataclass(frozen=True)
class TopTrack:
    name: str
    artist: str
    plays: int


@dataclass(frozen=True)
class YearSummary:
    scrobbles: int
    artists: tuple[TopArtist, ...]
    tracks: tuple[TopTrack, ...]


def _count(value: object) -> int:
    if isinstance(value, bool) or not isinstance(value, (str, int)):
        raise LastFmError("invalid_response")
    return int(value)


def _rows(value: object) -> list[Any]:
    # A API devolve um objeto, não uma lista, quando há uma só linha.
    if isinstance(value, dict):
        return [value]
    if not isinstance(value, list):
        raise LastFmError("invalid_response")
    return value


class LastFm:
    def __init__(self, client: httpx.Client, key: str) -> None:
        self.client = client
        self.key = key

    def _get(self, method: str, user: str, start: datetime, end: datetime, **extra: str) -> Any:
        if not re.fullmatch(r"[\x21-\x7e]+", self.key):
            raise LastFmError("unauthorized")
        if not re.fullmatch(r"[A-Za-z0-9_-]{2,15}", user):
            raise LastFmError("invalid_response")
        try:
            response = self.client.get(
                URL,
                params={
                    "method": method,
                    "user": user,
                    "api_key": self.key,
                    "format": "json",
                    "from": int(start.timestamp()),
                    "to": int(end.timestamp()),
                    **extra,
                },
                timeout=10,
                follow_redirects=False,
            )
        except httpx.HTTPError:
            raise LastFmError("unavailable") from None
        try:
            body = json.loads(response.text)
        except ValueError:
            body = None
        # Chave inválida chega com o `error` no corpo, e a API pode usar 200 ou 403.
        if isinstance(body, dict) and body.get("error") in (10, 26):
            raise LastFmError("unauthorized")
        if response.status_code != 200:
            raise LastFmError("unavailable")
        if not isinstance(body, dict):
            raise LastFmError("invalid_response")
        return body

    def year_summary(self, user: str, start: datetime, end: datetime) -> YearSummary:
        try:
            artists = self._get("user.getWeeklyArtistChart", user, start, end)["weeklyartistchart"]
            tracks = self._get("user.getWeeklyTrackChart", user, start, end)["weeklytrackchart"]
            recent = self._get("user.getRecentTracks", user, start, end, limit="1")["recenttracks"]
            return YearSummary(
                scrobbles=_count(recent["@attr"]["total"]),
                artists=tuple(
                    TopArtist(str(row["name"]), _count(row["playcount"]))
                    for row in _rows(artists["artist"])[:TOP]
                ),
                tracks=tuple(
                    TopTrack(
                        str(row["name"]), str(row["artist"]["#text"]), _count(row["playcount"])
                    )
                    for row in _rows(tracks["track"])[:TOP]
                ),
            )
        except (KeyError, TypeError, ValueError):
            raise LastFmError("invalid_response") from None
