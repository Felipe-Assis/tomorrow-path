from collections.abc import AsyncIterator
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Response
from pydantic import BaseModel, ConfigDict

from core.integrations.room_local_summary import (
    LocalSummaryResult,
    RoomLocalCode,
    fetch_local_summary,
)
from core.integrations.rooms import TIMEOUT

router = APIRouter(prefix="/api/rooms/local", tags=["rooms"])


class LocalSummaryRead(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    code: RoomLocalCode


async def get_local_summary_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(
        trust_env=False, follow_redirects=False, timeout=TIMEOUT
    ) as client:
        yield client


@router.post("/read", response_model=LocalSummaryResult, response_model_exclude_unset=True)
async def read_local_summary(
    body: LocalSummaryRead,
    response: Response,
    client: Annotated[httpx.AsyncClient, Depends(get_local_summary_client)],
) -> LocalSummaryResult:
    response.headers["Cache-Control"] = "no-store"
    return await fetch_local_summary(client, body.code)
