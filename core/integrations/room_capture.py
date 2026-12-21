"""Contrato v1 e transporte local da captura móvel de Content e Social."""

import asyncio
import json
import re
from dataclasses import dataclass, field
from datetime import date
from hashlib import sha256
from typing import Annotated, Literal, Self
from uuid import uuid4

import httpx
from pydantic import AfterValidator, BaseModel, ConfigDict, Field, TypeAdapter, model_validator

from core.integrations.rooms import TIMEOUT
from core.integrations.rooms_probe import ROOMS

CaptureRoom = Literal["content", "social"]
CaptureScope = Literal["default", "personal", "work"]
CAPTURE_URLS = {room: url for room, url in ROOMS if room in ("content", "social")}
# Até 12 bytes por caractere em JSON escapado, inclusive pares UTF-16.
MAX_CAPTURE_BYTES = 64 * 1024
MAX_MOBILE_TEXT = 4000
UUID4Text = Annotated[
    str, Field(pattern=r"^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$")
]
Hex64 = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]
Revision = Annotated[int, Field(ge=1, le=9007199254740991)]


def _nonblank(value: str) -> str:
    if not value.strip():
        raise ValueError("Informe um texto.")
    return value


def _valid_day(value: str) -> str:
    date.fromisoformat(value)
    return value


Day = Annotated[str, Field(pattern=r"^\d{4}-\d{2}-\d{2}$"), AfterValidator(_valid_day)]


class CaptureModel(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class CaptureSelection(CaptureModel):
    room: CaptureRoom
    scope: CaptureScope

    @model_validator(mode="after")
    def room_scope(self) -> Self:
        if (self.room == "content") != (self.scope == "default"):
            raise ValueError("O escopo precisa pertencer à sala.")
        return self


class CaptureDestination(CaptureSelection):
    installation_id: UUID4Text
    owner_id: Hex64


class CaptureContentFields(CaptureModel):
    title: Annotated[str, Field(min_length=1, max_length=240), AfterValidator(_nonblank)]
    public_text: Annotated[str, Field(max_length=MAX_MOBILE_TEXT)]


class CaptureSocialFields(CaptureModel):
    person: Annotated[str, Field(min_length=1, max_length=160), AfterValidator(_nonblank)]
    commitment: Annotated[str, Field(min_length=1, max_length=500), AfterValidator(_nonblank)]
    due_date: Day
    draft: Annotated[str, Field(max_length=MAX_MOBILE_TEXT)]

    def fixed_values(self) -> tuple[str, str, str]:
        return self.person.strip(), self.commitment.strip(), self.due_date


class CaptureOperation(CaptureDestination):
    kind: Literal["save"]
    draft_id: UUID4Text
    request_id: UUID4Text
    base_revision: Revision | None


class CaptureContentOperation(CaptureOperation):
    room: Literal["content"]
    scope: Literal["default"]
    fields: CaptureContentFields


class CaptureSocialOperation(CaptureOperation):
    room: Literal["social"]
    scope: Literal["personal", "work"]
    fields: CaptureSocialFields


SaveOperation = CaptureContentOperation | CaptureSocialOperation


class CaptureReceipt(CaptureModel):
    draft_id: UUID4Text
    request_id: UUID4Text


class CaptureSaved(CaptureReceipt):
    status: Literal["saved"]
    revision: Revision


class CaptureConflict(CaptureReceipt):
    status: Literal["conflict"]
    revision: Revision
    fields: CaptureContentFields | CaptureSocialFields


class CaptureUnavailable(CaptureReceipt):
    status: Literal["unavailable"]


CaptureResult = Annotated[
    CaptureSaved | CaptureConflict | CaptureUnavailable, Field(discriminator="status")
]
RESULT = TypeAdapter(CaptureResult)


class _Claim(CaptureDestination):
    token: Hex64 = Field(repr=False)


@dataclass(frozen=True)
class CaptureLink:
    destination: CaptureDestination
    generation: str
    token: str = field(repr=False)
    version: str = field(default_factory=lambda: str(uuid4()))


class CaptureRoomError(Exception):
    def __init__(self, status: int) -> None:
        self.status = status


def capture_owner_id(owner: str) -> str:
    domain = b"tomorrow-path/room-capture/v1/owner/"
    identity = b"tailscale\0" + owner.encode("ascii") if owner else b"local"
    return sha256(domain + identity).hexdigest()


def decode_capture_json(body: bytes | bytearray) -> object:
    def unique_object(pairs: list[tuple[str, object]]) -> dict[str, object]:
        result = dict(pairs)
        if len(result) != len(pairs):
            raise ValueError("Chave repetida.")
        return result

    def reject_constant(_: str) -> None:
        raise ValueError("Constante inválida em JSON.")

    return json.loads(
        body.decode("utf-8"), object_pairs_hook=unique_object, parse_constant=reject_constant
    )


async def _request(
    client: httpx.AsyncClient,
    room: CaptureRoom,
    path: str,
    *,
    generation: str | None = None,
    token: str | None = None,
    body: dict[str, object] | None = None,
) -> tuple[object, httpx.Headers]:
    headers = {"Accept": "application/json", "Accept-Encoding": "identity"}
    if generation is not None:
        headers.update({"X-Room": room, "X-Room-Generation": generation})
    if token is not None:
        headers["X-Capture-Token"] = token
    request = httpx.Request(
        "GET" if body is None else "POST",
        CAPTURE_URLS[room] + path,
        headers=headers,
        json=body,
        extensions={"timeout": TIMEOUT.as_dict()},
    )
    try:
        async with asyncio.timeout(2.0):
            response = await client.send(request, stream=True, auth=None, follow_redirects=False)
            try:
                if body is not None and response.status_code in {403, 409, 422}:
                    raise CaptureRoomError(response.status_code)
                media = response.headers.get_list("content-type")
                encoding = response.headers.get("content-encoding", "identity").strip().lower()
                if (
                    response.status_code != 200
                    or len(media) != 1
                    or media[0].partition(";")[0].strip().lower() != "application/json"
                    or encoding != "identity"
                ):
                    raise CaptureRoomError(503)
                data = bytearray()
                async for chunk in response.aiter_bytes():
                    if len(data) + len(chunk) > MAX_CAPTURE_BYTES:
                        raise CaptureRoomError(503)
                    data.extend(chunk)
                return decode_capture_json(data), response.headers
            finally:
                await response.aclose()
    except (httpx.HTTPError, TimeoutError, ValueError, RecursionError):
        raise CaptureRoomError(503) from None


async def _generation(client: httpx.AsyncClient, room: CaptureRoom) -> str:
    health, headers = await _request(client, room, "api/health")
    generation = headers.get_list("x-room-generation")
    if (
        not isinstance(health, dict)
        or health.get("room") != room
        or health.get("status") != "ok"
        or len(generation) != 1
        or "," in generation[0]
        or re.fullmatch(r"[!-~]{1,128}", generation[0]) is None
    ):
        raise CaptureRoomError(503)
    return generation[0]


async def claim_capture(
    client: httpx.AsyncClient, selection: CaptureSelection, code: str, owner_id: str
) -> CaptureLink:
    generation = await _generation(client, selection.room)
    payload, _ = await _request(
        client,
        selection.room,
        "api/mobile-capture/claim",
        generation=generation,
        body={**selection.model_dump(), "code": code, "owner_id": owner_id},
    )
    try:
        claim = _Claim.model_validate(payload)
    except ValueError:
        raise CaptureRoomError(503) from None
    if (claim.room, claim.scope, claim.owner_id) != (selection.room, selection.scope, owner_id):
        raise CaptureRoomError(409)
    destination = CaptureDestination.model_validate(claim.model_dump(exclude={"token"}))
    return CaptureLink(destination, generation, claim.token)


async def check_capture(client: httpx.AsyncClient, link: CaptureLink) -> None:
    destination = link.destination
    generation = await _generation(client, destination.room)
    if link.generation != generation:
        raise CaptureRoomError(409)
    payload, _ = await _request(
        client,
        destination.room,
        "api/mobile-capture/check",
        generation=generation,
        token=link.token,
        body=destination.model_dump(),
    )
    try:
        checked = CaptureDestination.model_validate(payload)
    except ValueError:
        raise CaptureRoomError(503) from None
    if checked != destination:
        raise CaptureRoomError(409)


async def save_capture(
    client: httpx.AsyncClient, link: CaptureLink, operation: SaveOperation
) -> CaptureResult:
    if await _generation(client, link.destination.room) != link.generation:
        raise CaptureRoomError(409)
    payload, _ = await _request(
        client,
        link.destination.room,
        "api/mobile-capture/save",
        generation=link.generation,
        token=link.token,
        body=operation.model_dump(mode="json"),
    )
    return _checked_result(payload, operation)


def _checked_result(payload: object, operation: SaveOperation) -> CaptureResult:
    oversized = False
    if isinstance(payload, dict) and payload.get("status") == "conflict":
        fields = payload.get("fields")
        if isinstance(fields, dict):
            text_key = "draft" if isinstance(operation, CaptureSocialOperation) else "public_text"
            text = fields.get(text_key)
            if isinstance(text, str) and len(text) > MAX_MOBILE_TEXT:
                # Valida o envelope e os outros campos sem devolver o texto fora do limite.
                payload = {**payload, "fields": {**fields, text_key: ""}}
                oversized = True

    try:
        result = RESULT.validate_python(payload)
    except ValueError:
        raise CaptureRoomError(503) from None
    if (result.draft_id, result.request_id) != (operation.draft_id, operation.request_id):
        raise CaptureRoomError(503)
    if not isinstance(result, CaptureConflict):
        return result
    if type(result.fields) is not type(operation.fields):
        raise CaptureRoomError(503)
    if oversized or (
        isinstance(result.fields, CaptureSocialFields)
        and isinstance(operation.fields, CaptureSocialFields)
        and result.fields.fixed_values() != operation.fields.fixed_values()
    ):
        return CaptureUnavailable(
            status="unavailable", draft_id=result.draft_id, request_id=result.request_id
        )
    return result
