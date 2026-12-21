import asyncio
import json
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

import httpx

Room = Literal["reading", "gaming"]
DoorRoom = Room | Literal["watch", "social", "content", "finance"]
DoorState = Literal["open", "closed"]
ROOMS: tuple[tuple[DoorRoom, str], ...] = (
    ("reading", "http://127.0.0.1:8788/"),
    ("gaming", "http://127.0.0.1:8790/"),
    ("watch", "http://127.0.0.1:8791/"),
    ("social", "http://127.0.0.1:8795/"),
    ("content", "http://127.0.0.1:8793/"),
    ("finance", "http://127.0.0.1:8796/"),
)


@dataclass(frozen=True)
class RoomDoor:
    room: DoorRoom
    url: str
    state: DoorState
    checked_at: datetime


async def _identifies_room(response: httpx.Response, room: DoorRoom) -> bool:
    if room in {"reading", "gaming"}:
        # As versões já instaladas do contrato v1 não enviam identidade no health.
        identities = response.headers.get_list("X-Room-Identity")
        return not identities or identities == [room]
    if response.headers.get("content-encoding", "identity").lower() != "identity":
        return False
    body = bytearray()
    async for chunk in response.aiter_bytes():
        if len(body) + len(chunk) > 1024:
            return False
        body.extend(chunk)
    health = json.loads(body)
    return isinstance(health, dict) and health.get("room") == room and health.get("status") == "ok"


async def probe_rooms(client: httpx.AsyncClient, *, now: Callable[[], datetime]) -> list[RoomDoor]:
    async def probe(room: DoorRoom, url: str) -> RoomDoor:
        state: DoorState = "closed"
        # Request direto não herda cookies, autenticação nem cabeçalhos do cliente.
        request = httpx.Request(
            "GET",
            url + "api/health",
            headers={"Accept-Encoding": "identity"},
            extensions={"timeout": httpx.Timeout(1.0).as_dict()},
        )
        try:
            async with asyncio.timeout(1.0):
                response = await client.send(
                    request, stream=True, auth=None, follow_redirects=False
                )
                try:
                    if response.status_code == 200 and await _identifies_room(response, room):
                        state = "open"
                finally:
                    await response.aclose()
                if state == "open" and room not in {"reading", "gaming"}:
                    # O servidor pode estar saudável sem ter o frontend montado.
                    page_request = httpx.Request(
                        "GET", url, extensions={"timeout": httpx.Timeout(1.0).as_dict()}
                    )
                    page = await client.send(
                        page_request, stream=True, auth=None, follow_redirects=False
                    )
                    try:
                        if page.status_code != 200 or not page.headers.get(
                            "content-type", ""
                        ).startswith("text/html"):
                            state = "closed"
                    finally:
                        await page.aclose()
        except (httpx.HTTPError, TimeoutError, ValueError, RecursionError):
            state = "closed"
        return RoomDoor(room, url, state, now())

    return list(await asyncio.gather(*(probe(room, url) for room, url in ROOMS)))
