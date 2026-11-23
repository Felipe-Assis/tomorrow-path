from collections.abc import AsyncIterator, Callable
from datetime import UTC, datetime
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Query, Request, Response
from pydantic import AwareDatetime, BaseModel, ConfigDict, StrictBool

from app.routers.money_core import Db
from app.services.weather import WeatherOut, cached_weather, refresh_weather, set_enabled
from core import clock as wall_clock
from core.integrations.weather import TIMEOUT

router = APIRouter(prefix="/api/weather", tags=["weather"])


def get_clock() -> Callable[[], datetime]:
    return lambda: wall_clock.now(UTC)


async def get_weather_client() -> AsyncIterator[httpx.AsyncClient]:
    async with httpx.AsyncClient(
        trust_env=False, follow_redirects=False, timeout=TIMEOUT
    ) as client:
        yield client


Clock = Annotated[Callable[[], datetime], Depends(get_clock)]
Client = Annotated[httpx.AsyncClient, Depends(get_weather_client)]
At = Annotated[AwareDatetime | None, Query()]


class WeatherSettingsIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    enabled: StrictBool


@router.get("")
def weather(con: Db, clock: Clock, response: Response, at: At = None) -> WeatherOut:
    response.headers["Cache-Control"] = "no-store"
    con.execute("BEGIN")
    return cached_weather(con, now=clock(), at=at)


@router.post("/refresh")
async def refresh(
    con: Db,
    clock: Clock,
    client: Client,
    request: Request,
    response: Response,
    at: At = None,
) -> WeatherOut:
    response.headers["Cache-Control"] = "no-store"
    return await refresh_weather(
        con,
        client,
        clock=clock,
        contact=request.app.state.settings.weather_contact.strip(),
        at=at,
    )


@router.put("/settings")
def settings(body: WeatherSettingsIn, con: Db, clock: Clock, response: Response) -> WeatherOut:
    response.headers["Cache-Control"] = "no-store"
    return set_enabled(con, body.enabled, now=clock())
