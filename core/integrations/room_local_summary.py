"""Leitura voluntária e temporária do contrato v2 das salas."""

import asyncio
import json
import re
from typing import Annotated, Literal, Self
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

import httpx
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from core.integrations.rooms import MAX_RESPONSE_BYTES, TIMEOUT, UtcText, valid_utc
from core.integrations.rooms_probe import ROOMS

RoomLocal = Literal["watch", "social", "content"]
CODE_PATTERN = re.compile(r"^(watch|social|content):(20[0-9]{2}|2100):[A-Za-z0-9_-]{1,64}$")
RoomLocalCode = Annotated[str, Field(max_length=84, pattern=CODE_PATTERN.pattern)]
Count = Annotated[int, Field(ge=0, le=2**53 - 1)]
Year = Annotated[int, Field(ge=2000, le=2100)]
Profile = Annotated[str, Field(pattern=r"^[A-Za-z0-9_-]{1,64}$")]
Timezone = Annotated[str, Field(max_length=64, pattern=r"^[A-Za-z0-9_+/-]+$")]

METRICS: dict[RoomLocal, tuple[str, ...]] = {
    "watch": ("films", "episodes", "measured_minutes", "estimated_minutes"),
    "social": ("open_returns", "completed_returns"),
    "content": ("published_pieces",),
}
SOURCES: dict[RoomLocal, str] = {
    "watch": "diary",
    "social": "local_returns",
    "content": "recorded_publications",
}
ROOM_URLS: dict[str, str] = {room: url for room, url in ROOMS if room in METRICS}


class StrictSummaryModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class LocalSummaryMeasure(StrictSummaryModel):
    key: str
    value: Count | None
    unit: Literal["count", "minutes"]
    quality: Literal["measured", "estimated", "unknown"]
    source: str


class LocalSummaryYear(StrictSummaryModel):
    year: Year
    measures: Annotated[list[LocalSummaryMeasure], Field(max_length=16)]


class LocalSummary(StrictSummaryModel):
    room: RoomLocal
    generated_at: UtcText
    timezone: Timezone
    now_total: Count
    year: LocalSummaryYear

    @field_validator("generated_at")
    @classmethod
    def valid_generated(cls, value: str) -> str:
        return valid_utc(value)

    @field_validator("timezone")
    @classmethod
    def valid_timezone(cls, value: str) -> str:
        try:
            ZoneInfo(value)
        except (ValueError, ZoneInfoNotFoundError) as error:
            raise ValueError("Fuso inválido.") from error
        return value


class CurrentItem(StrictSummaryModel):
    id: Annotated[str, Field(pattern=r"^[a-f0-9]{24}$")]
    state: Literal["in_progress"]


class RoomSummaryEnvelope(LocalSummary):
    schema_version: Literal[2]
    profile: Profile
    app_version: Annotated[str, Field(pattern=r"^[0-9]{1,4}\.[0-9]{1,4}\.[0-9]{1,4}$")]
    now: Annotated[list[CurrentItem], Field(max_length=8)]

    @field_validator("schema_version", mode="before")
    @classmethod
    def valid_version_type(cls, value: object) -> object:
        if type(value) is not int:
            raise ValueError("Versão inválida.")
        return value

    @model_validator(mode="after")
    def validate_contents(self) -> Self:
        if (
            len(self.now) != min(self.now_total, 8)
            or len({item.id for item in self.now}) != len(self.now)
            or (self.room != "watch" and self.now_total)
        ):
            raise ValueError("Atividade incompatível com a sala.")
        if tuple(measure.key for measure in self.year.measures) != METRICS[self.room]:
            raise ValueError("Medidas incompatíveis com a sala.")
        for measure in self.year.measures:
            unit = "minutes" if measure.key.endswith("_minutes") else "count"
            quality = "estimated" if measure.key == "estimated_minutes" else "measured"
            if measure.value is None:
                quality = "unknown"
            if (measure.unit, measure.quality, measure.source) != (
                unit,
                quality,
                SOURCES[self.room],
            ):
                raise ValueError("Metadados incompatíveis com a medida.")
        return self


class LocalSummaryResult(BaseModel):
    status: Literal["ok", "closed", "incompatible", "revoked", "mismatch"]
    summary: LocalSummary | None = None


def _unique_object(pairs: list[tuple[str, object]]) -> dict[str, object]:
    result = dict(pairs)
    if len(result) != len(pairs):
        raise ValueError("Chave repetida.")
    return result


async def fetch_local_summary(client: httpx.AsyncClient, code: str) -> LocalSummaryResult:
    if CODE_PATTERN.fullmatch(code) is None:
        raise ValueError("Código de resumo inválido.")
    room, year, profile = code.split(":")
    request = httpx.Request(
        "GET",
        ROOM_URLS[room] + "api/hub/summary",
        params={"year": year, "profile": profile},
        headers={"Accept": "application/json", "Accept-Encoding": "identity"},
        extensions={"timeout": TIMEOUT.as_dict()},
    )
    try:
        async with asyncio.timeout(2.0):
            response = await client.send(request, stream=True, auth=None, follow_redirects=False)
            try:
                if response.status_code == 403:
                    return LocalSummaryResult(status="revoked")
                if response.status_code == 409 or response.status_code >= 500:
                    return LocalSummaryResult(status="closed")
                content_type = response.headers.get("content-type", "").partition(";")[0]
                encoding = response.headers.get("content-encoding", "identity").strip().lower()
                if (
                    response.status_code != 200
                    or content_type.strip().lower() != "application/json"
                    or encoding != "identity"
                ):
                    return LocalSummaryResult(status="incompatible")
                body = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(body) + len(chunk) > MAX_RESPONSE_BYTES:
                        return LocalSummaryResult(status="incompatible")
                    body.extend(chunk)
            finally:
                await response.aclose()
    except (httpx.HTTPError, TimeoutError):
        return LocalSummaryResult(status="closed")

    try:
        raw = json.loads(body.decode("utf-8"), object_pairs_hook=_unique_object)
        if isinstance(raw, dict):
            raw_year = raw.get("year")
            supplied_year = raw_year.get("year") if isinstance(raw_year, dict) else None
            supplied_room, supplied_profile = raw.get("room"), raw.get("profile")
            if (
                isinstance(supplied_room, str)
                and supplied_room != room
                or isinstance(supplied_profile, str)
                and supplied_profile != profile
                or type(supplied_year) is int
                and supplied_year != int(year)
            ):
                return LocalSummaryResult(status="mismatch")
        payload = RoomSummaryEnvelope.model_validate(raw)
    except (ValueError, RecursionError):
        return LocalSummaryResult(status="incompatible")

    return LocalSummaryResult(
        status="ok",
        summary=LocalSummary(
            room=payload.room,
            generated_at=payload.generated_at,
            timezone=payload.timezone,
            now_total=payload.now_total,
            year=payload.year,
        ),
    )
