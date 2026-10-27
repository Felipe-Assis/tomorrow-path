"""Cliente do contrato v1 de docs/contracts/hub-summary-v1.schema.json."""

import asyncio
import json
import logging
import re
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Annotated, Literal, Self

import httpx
from pydantic import BaseModel, ConfigDict, Field, ValidationError, field_validator, model_validator

from core.integrations.rooms_probe import ROOMS, Room

MAX_RESPONSE_BYTES = 64 * 1024
TIMEOUT = httpx.Timeout(1.5, connect=0.5)
RoomState = Literal["open", "closed", "incompatible", "error", "reader_not_found", "unknown"]
logger = logging.getLogger(__name__)
UtcText = Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d{1,6})?Z$")]


class ContractModel(BaseModel):
    model_config = ConfigDict(extra="ignore", strict=True, allow_inf_nan=False)


class Measure(ContractModel):
    key: Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,39}$")]
    value: Annotated[int | float | None, Field(ge=0)]
    unit: Literal["fraction", "minutes", "count", "pages"]
    quality: Literal["measured", "estimated", "unknown"]
    source: Annotated[str, Field(pattern=r"^[a-z][a-z0-9_]{0,29}$")] = ""
    note: Annotated[str, Field(max_length=200)] = ""

    @model_validator(mode="after")
    def valid_measure(self) -> Self:
        units = {
            "progress": "fraction",
            "playtime": "minutes",
            "achievements": "fraction",
            "books_finished": "count",
            "books_finished_undated": "count",
            "pages_read": "pages",
            "reading_minutes": "minutes",
            "play_minutes": "minutes",
            "sessions": "count",
            "games_played": "count",
            "games_finished": "count",
            "achievements_unlocked": "count",
        }
        if self.key in units and self.unit != units[self.key]:
            raise ValueError("Unidade incompatível com a medida.")
        if (self.quality == "unknown") != (self.value is None):
            raise ValueError("Qualidade e valor incompatíveis.")
        if self.value is not None:
            if self.unit == "fraction" and self.value > 1:
                raise ValueError("Fração inválida.")
            if self.unit != "fraction" and self.value != int(self.value):
                raise ValueError("A unidade exige um inteiro.")
        return self


class Reader(ContractModel):
    id: Annotated[int, Field(ge=1)]
    name: Annotated[str, Field(min_length=1, max_length=80)]


def valid_utc(value: str) -> str:
    datetime.fromisoformat(value)
    return value


class NowItem(ContractModel):
    id: Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")]
    kind: Literal["book", "game"]
    title: Annotated[str, Field(min_length=1, max_length=300)]
    path: Annotated[str, Field(pattern=re.compile(r"^/(?!/)[A-Za-z0-9/_.~%-]*$"), max_length=200)]
    state: Literal["in_progress", "session_open"]
    last_activity_at: UtcText | None
    platform: Annotated[str, Field(max_length=60)] = ""
    measures: Annotated[list[Measure], Field(max_length=6)]

    @field_validator("last_activity_at")
    @classmethod
    def valid_activity(cls, value: str | None) -> str | None:
        return valid_utc(value) if value is not None else None


class SummaryYear(ContractModel):
    year: Annotated[int, Field(ge=2000, le=2100)]
    measures: Annotated[list[Measure], Field(max_length=16)]


class RoomSummary(ContractModel):
    schema_version: Literal[1]
    room: Room
    app_version: Annotated[str, Field(min_length=1, max_length=40)]
    generated_at: UtcText
    timezone: Annotated[str, Field(pattern=r"^[A-Za-z_]+(/[A-Za-z0-9_+-]+)*$", max_length=64)]
    reader: Reader | None
    now: Annotated[list[NowItem], Field(max_length=8)]
    now_total: Annotated[int, Field(ge=0)]
    year: SummaryYear

    @field_validator("generated_at")
    @classmethod
    def valid_generated(cls, value: str) -> str:
        return valid_utc(value)

    @model_validator(mode="after")
    def valid_reader_and_known_measures(self) -> Self:
        if (self.room == "reading") != (self.reader is not None):
            raise ValueError("Leitor incompatível com a sala.")
        item_keys = {"progress"} if self.room == "reading" else {"playtime", "achievements"}
        year_keys = (
            {"books_finished", "books_finished_undated", "pages_read", "reading_minutes"}
            if self.room == "reading"
            else {
                "play_minutes",
                "sessions",
                "games_played",
                "games_finished",
                "achievements_unlocked",
            }
        )
        for item in self.now:
            item.measures = [measure for measure in item.measures if measure.key in item_keys]
        self.year.measures = [measure for measure in self.year.measures if measure.key in year_keys]
        return self


@dataclass(frozen=True)
class FetchResult:
    state: RoomState
    payload: RoomSummary | None = None
    error_code: str | None = None


async def error_code(response: httpx.Response) -> str | None:
    """Lê só o `code` de um erro pequeno do Reading Room (04 §3.1, `reader_not_found`)."""
    body = bytearray()
    async for chunk in response.aiter_bytes():
        body.extend(chunk)
        if len(body) > 1024:
            return None
    try:
        raw = json.loads(body.decode("utf-8"))
    except ValueError:
        return None
    code = raw.get("code") if isinstance(raw, dict) else None
    return code if isinstance(code, str) else None


async def fetch_summary(
    client: httpx.AsyncClient,
    room: Room,
    *,
    year: int,
    reader_id: int,
    now: Callable[[], datetime],
) -> FetchResult:
    if room not in dict(ROOMS) or not 2000 <= year <= 2100 or reader_id < 1:
        raise ValueError("Parâmetros de resumo inválidos.")
    params = {"year": year}
    if room == "reading":
        params["reader_id"] = reader_id
    # Request direto não herda cookies, autenticação nem cabeçalhos do cliente.
    request = httpx.Request(
        "GET",
        dict(ROOMS)[room] + "api/hub/summary",
        params=params,
        headers={"Accept": "application/json"},
        extensions={"timeout": TIMEOUT.as_dict()},
    )
    try:
        async with asyncio.timeout(2.0):
            response = await client.send(request, stream=True, auth=None, follow_redirects=False)
            try:
                if response.status_code >= 500:
                    return FetchResult("error", error_code="room_error")
                if (
                    response.status_code == 404
                    and room == "reading"
                    and await error_code(response) == "reader_not_found"
                ):
                    return FetchResult("reader_not_found", error_code="reader_not_found")
                if response.status_code != 200:
                    return FetchResult("incompatible", error_code="invalid_status")
                content_type = (
                    response.headers.get("content-type", "").split(";")[0].strip().lower()
                )
                if content_type != "application/json":
                    return FetchResult("incompatible", error_code="invalid_content_type")
                body = bytearray()
                async for chunk in response.aiter_bytes():
                    size = len(body) + len(chunk)
                    if size > MAX_RESPONSE_BYTES:
                        logger.warning("room_response_too_large room=%s bytes=%s", room, size)
                        return FetchResult("incompatible", error_code="response_too_large")
                    body.extend(chunk)
            finally:
                await response.aclose()
    except (httpx.HTTPError, TimeoutError):
        return FetchResult("closed", error_code="room_unavailable")
    except Exception:
        # Falha fora do httpx também registra a tentativa como sala fechada, sem a mensagem.
        logger.warning("room_fetch_failed room=%s", room)
        return FetchResult("closed", error_code="room_unavailable")
    try:
        raw = json.loads(body.decode("utf-8"))
        if (
            not isinstance(raw, dict)
            or type(raw.get("schema_version")) is not int
            or raw["schema_version"] != 1
        ):
            return FetchResult("incompatible", error_code="unsupported_version")
        payload = RoomSummary.model_validate(raw)
        if (
            payload.room != room
            or payload.year.year != year
            or (payload.reader is not None and payload.reader.id != reader_id)
        ):
            return FetchResult("incompatible", error_code="identity_mismatch")
    except (ValueError, ValidationError, RecursionError):
        return FetchResult("incompatible", error_code="invalid_summary")
    if datetime.fromisoformat(payload.generated_at) > now() + timedelta(minutes=5):
        logger.warning("room_clock_ahead room=%s", room)
    return FetchResult("open", payload)
