"""Pareamento no PC e envio de capturas pela entrada móvel do hub."""

import asyncio
from collections.abc import AsyncGenerator, AsyncIterator, Callable, Coroutine
from typing import Annotated, Any, Literal

import httpx
from fastapi import APIRouter, Depends, HTTPException, Request, Response
from fastapi.routing import APIRoute
from pydantic import Field

from app.errors import ApiError, api_error
from core.integrations.room_capture import (
    MAX_CAPTURE_BYTES,
    CaptureDestination,
    CaptureLink,
    CaptureModel,
    CaptureResult,
    CaptureRoom,
    CaptureRoomError,
    CaptureSelection,
    CaptureUnavailable,
    Hex64,
    SaveOperation,
    UUID4Text,
    check_capture,
    claim_capture,
    decode_capture_json,
    save_capture,
)
from core.integrations.rooms import TIMEOUT


class CapturePair(CaptureSelection):
    code: Hex64 = Field(repr=False)


class CaptureRoomRef(CaptureModel):
    room: CaptureRoom


class CaptureForget(CaptureRoomRef):
    expected_version: UUID4Text


class CaptureStatusRequest(CaptureModel):
    pass


CaptureLinkState = Literal["linked", "offline"]


class CaptureStatusItem(CaptureSelection):
    version: UUID4Text
    state: CaptureLinkState


class CaptureStatus(CaptureModel):
    items: list[CaptureStatusItem] = Field(max_length=2)


class CaptureList(CaptureModel):
    kind: Literal["destinations"]


class CaptureDestinations(CaptureModel):
    owner_id: Hex64
    items: list[CaptureDestination] = Field(max_length=2)
    offline: list[CaptureRoom] = Field(default_factory=list, min_length=1, max_length=2)


def _invalid_data() -> HTTPException:
    return api_error(422, "validation_error", "Dados inválidos na requisição.")


def _too_large() -> HTTPException:
    return api_error(413, "capture_too_large", "A captura passa do tamanho permitido.")


class CaptureRequest(Request):
    async def stream(self) -> AsyncGenerator[bytes, None]:
        size = 0
        async for chunk in super().stream():
            size += len(chunk)
            if size > MAX_CAPTURE_BYTES:
                raise _too_large()
            yield chunk

    async def json(self) -> object:
        try:
            return decode_capture_json(await self.body())
        except (ValueError, RecursionError):
            raise _invalid_data() from None


class CaptureRoute(APIRoute):
    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handler = super().get_route_handler()

        async def limited(request: Request) -> Response:
            declared = request.headers.getlist("content-length")
            if declared:
                value = declared[0]
                if len(declared) != 1 or not value.isascii() or not value.isdigit():
                    raise _invalid_data()
                size = value.lstrip("0") or "0"
                if len(size) > len(str(MAX_CAPTURE_BYTES)) or int(size) > MAX_CAPTURE_BYTES:
                    raise _too_large()
            media = request.headers.getlist("content-type")
            if len(media) != 1 or media[0].partition(";")[0].strip().lower() != "application/json":
                raise _invalid_data()
            return await handler(CaptureRequest(request.scope, request.receive))

        return limited


router = APIRouter(
    tags=["captura de salas"], route_class=CaptureRoute, responses={413: {"model": ApiError}}
)


class CaptureLinks:
    def __init__(self, owner_id: str) -> None:
        self.owner_id = owner_id
        self.links: dict[CaptureRoom, CaptureLink] = {}
        self.locks: dict[CaptureRoom, asyncio.Lock] = {
            "content": asyncio.Lock(),
            "social": asyncio.Lock(),
        }

    async def confirmed(self, client: httpx.AsyncClient, room: CaptureRoom) -> CaptureLink | None:
        link = self.links.get(room)
        if link is not None:
            try:
                await check_capture(client, link)
            except CaptureRoomError as exc:
                if exc.status in {403, 409}:
                    self.links.pop(room)
                raise
        return link

    async def observed(
        self, client: httpx.AsyncClient, room: CaptureRoom
    ) -> tuple[CaptureLink, CaptureLinkState] | None:
        async with self.locks[room]:
            link = self.links.get(room)
            if link is None:
                return None
            try:
                await self.confirmed(client, room)
            except CaptureRoomError as exc:
                return (link, "offline") if exc.status in {422, 503} else None
            return link, "linked"

    async def observed_links(
        self, client: httpx.AsyncClient
    ) -> list[tuple[CaptureLink, CaptureLinkState]]:
        checked = await asyncio.gather(*(self.observed(client, room) for room in self.locks))
        return [item for item in checked if item is not None]


async def get_capture_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(
        trust_env=False, follow_redirects=False, timeout=TIMEOUT
    ) as client:
        yield client


CaptureClient = Annotated[httpx.AsyncClient, Depends(get_capture_client)]


def _link_store(request: Request) -> CaptureLinks:
    return request.app.state.capture_links


def _room_error(status: int) -> HTTPException:
    if status == 403:
        return api_error(403, "capture_forbidden", "Autorize a captura na sala no PC.")
    if status == 409:
        return api_error(409, "capture_conflict", "A sessão ou a chave de envio mudou.")
    if status == 422:
        return _invalid_data()
    return api_error(
        503, "capture_offline", "Confira se a sala está aberta no PC e tente novamente."
    )


@router.post("/api/room-capture/pair")
async def pair_room_capture(
    body: CapturePair, request: Request, client: CaptureClient
) -> CaptureDestination:
    store = _link_store(request)
    async with store.locks[body.room]:
        try:
            existing = await store.confirmed(client, body.room)
        except CaptureRoomError as exc:
            if exc.status not in {403, 409}:
                raise _room_error(exc.status) from None
            existing = None
        if existing is not None:
            raise api_error(409, "capture_already_linked", "Encerre o vínculo atual no PC.")
        try:
            selection = CaptureSelection(room=body.room, scope=body.scope)
            link = await claim_capture(client, selection, body.code, store.owner_id)
        except CaptureRoomError as exc:
            raise _room_error(exc.status) from None
        store.links[body.room] = link
        return link.destination


@router.post("/api/room-capture/status")
async def room_capture_status(
    body: CaptureStatusRequest, request: Request, client: CaptureClient
) -> CaptureStatus:
    checked = await _link_store(request).observed_links(client)
    return CaptureStatus(
        items=[
            CaptureStatusItem(
                room=link.destination.room,
                scope=link.destination.scope,
                version=link.version,
                state=state,
            )
            for link, state in checked
        ]
    )


@router.post("/api/room-capture/forget")
async def forget_room_capture(body: CaptureForget, request: Request) -> CaptureRoomRef:
    store = _link_store(request)
    async with store.locks[body.room]:
        link = store.links.get(body.room)
        if link is None or link.version != body.expected_version:
            raise api_error(
                409, "capture_link_changed", "O vínculo mudou. Confira as salas novamente."
            )
        del store.links[body.room]
    return CaptureRoomRef(room=body.room)


@router.post("/api/mobile/room-capture", response_model_exclude_unset=True)
async def mobile_room_capture(
    body: CaptureList | SaveOperation, request: Request, client: CaptureClient
) -> CaptureDestinations | CaptureResult:
    store = _link_store(request)
    if isinstance(body, CaptureList):
        checked = await store.observed_links(client)
        items = [link.destination for link, state in checked if state == "linked"]
        offline = [link.destination.room for link, state in checked if state == "offline"]
        if offline:
            return CaptureDestinations(owner_id=store.owner_id, items=items, offline=offline)
        return CaptureDestinations(owner_id=store.owner_id, items=items)

    if body.owner_id != store.owner_id:
        raise api_error(403, "not_owner", "A captura pertence a outra conta do TomorrowPath.")

    async with store.locks[body.room]:
        link = store.links.get(body.room)
        if link is None:
            raise _room_error(403)
        destination = link.destination
        if (body.scope, body.installation_id, body.owner_id) != (
            destination.scope,
            destination.installation_id,
            destination.owner_id,
        ):
            return CaptureUnavailable(
                status="unavailable", draft_id=body.draft_id, request_id=body.request_id
            )
        try:
            await store.confirmed(client, body.room)
            return await save_capture(client, link, body)
        except CaptureRoomError as exc:
            if exc.status == 403:
                store.links.pop(body.room, None)
            raise _room_error(exc.status) from None
