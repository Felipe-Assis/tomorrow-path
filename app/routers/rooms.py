from collections.abc import AsyncIterator
from datetime import UTC, datetime
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel

from core import clock as wall_clock
from core.integrations.rooms_probe import DoorRoom, DoorState, probe_rooms

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


class RoomDoorResponse(BaseModel):
    room: DoorRoom
    url: str
    state: DoorState
    checked_at: datetime


async def get_probe_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(trust_env=False, follow_redirects=False, timeout=1.0) as client:
        yield client


@router.get("", response_model=list[RoomDoorResponse])
async def rooms(
    response: Response, client: Annotated[httpx.AsyncClient, Depends(get_probe_client)]
) -> list[RoomDoorResponse]:
    doors = await probe_rooms(client, now=lambda: wall_clock.now(UTC))
    response.headers["Cache-Control"] = "no-store"
    return [RoomDoorResponse.model_validate(door, from_attributes=True) for door in doors]
