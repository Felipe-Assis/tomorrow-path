import asyncio
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime
from typing import Literal

import httpx

Room = Literal["reading", "gaming"]
DoorState = Literal["open", "closed"]
ROOMS: tuple[tuple[Room, str], ...] = (
    ("reading", "http://127.0.0.1:8788/"),
    ("gaming", "http://127.0.0.1:8790/"),
)


@dataclass(frozen=True)
class RoomDoor:
    room: Room
    url: str
    state: DoorState
    checked_at: datetime


async def probe_rooms(client: httpx.AsyncClient, *, now: Callable[[], datetime]) -> list[RoomDoor]:
    async def probe(room: Room, url: str) -> RoomDoor:
        state: DoorState = "closed"
        # Request direto não herda cookies, autenticação nem cabeçalhos do cliente.
        request = httpx.Request(
            "GET",
            url + "api/health",
            extensions={"timeout": httpx.Timeout(1.0).as_dict()},
        )
        try:
            async with asyncio.timeout(1.0):
                response = await client.send(
                    request, stream=True, auth=None, follow_redirects=False
                )
                try:
                    # Só interessa a saúde HTTP; o corpo não é baixado nem exposto.
                    if response.status_code == 200:
                        state = "open"
                finally:
                    await response.aclose()
        except (httpx.HTTPError, TimeoutError):
            state = "closed"
        return RoomDoor(room, url, state, now())

    return list(await asyncio.gather(*(probe(room, url) for room, url in ROOMS)))
