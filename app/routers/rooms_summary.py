import sqlite3
from collections.abc import AsyncIterator, Callable
from contextlib import closing
from datetime import UTC, datetime
from typing import Annotated
from zoneinfo import ZoneInfo

import httpx
from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import BaseModel, Field

from app.db import get_conn
from app.errors import api_error
from app.services.rooms import CachedSummary, cached_summary, refresh_summary, select_reader
from core import clock as wall_clock
from core.goals.model import MAX_INTEGER
from core.integrations.rooms import TIMEOUT
from core.integrations.rooms_probe import Room

router = APIRouter(prefix="/api/rooms", tags=["rooms"])


async def get_connection(request: Request) -> AsyncIterator[sqlite3.Connection]:
    with closing(get_conn(request.app.state.settings.app_db_path)) as con:
        yield con


def get_clock() -> Callable[[], datetime]:
    return lambda: wall_clock.now(UTC)


async def get_summary_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(
        trust_env=False, follow_redirects=False, timeout=TIMEOUT
    ) as client:
        yield client


Connection = Annotated[sqlite3.Connection, Depends(get_connection)]
Clock = Annotated[Callable[[], datetime], Depends(get_clock)]
Client = Annotated[httpx.AsyncClient, Depends(get_summary_client)]


def requested_year(clock: Clock, year: Annotated[int | None, Query()] = None) -> int:
    value = year if year is not None else clock().astimezone(ZoneInfo("America/Sao_Paulo")).year
    if not 2000 <= value <= 2100:
        raise api_error(400, "invalid_year", "Ano inválido.")
    return value


Year = Annotated[int, Depends(requested_year)]


class ReaderSelection(BaseModel):
    reader_id: Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)]


@router.get("/{room}/summary", response_model=CachedSummary, response_model_exclude_unset=True)
async def summary(
    room: Room, year: Year, con: Connection, clock: Clock, response: Response
) -> CachedSummary:
    response.headers["Cache-Control"] = "no-store"
    return cached_summary(con, room, year, now=clock())


@router.post("/{room}/refresh", response_model=CachedSummary, response_model_exclude_unset=True)
async def refresh(
    room: Room,
    year: Year,
    con: Connection,
    clock: Clock,
    client: Client,
    response: Response,
    force: bool = False,
) -> CachedSummary:
    response.headers["Cache-Control"] = "no-store"
    return await refresh_summary(con, client, room, year, force=force, now=clock)


@router.put("/reading/reader", response_model=ReaderSelection)
async def reader(body: ReaderSelection, con: Connection, response: Response) -> ReaderSelection:
    select_reader(con, body.reader_id)
    response.headers["Cache-Control"] = "no-store"
    return body
