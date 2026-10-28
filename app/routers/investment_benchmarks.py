import calendar
from datetime import date, datetime
from typing import Annotated

import httpx
from fastapi import APIRouter, Depends, Response
from pydantic import StrictBool

from app.errors import api_error
from app.models.money import Strict
from app.routers.money_core import Db
from app.routers.quotes import get_client, get_now
from app.services.investments import benchmarks
from app.services.investments.prices import TZ

router = APIRouter(prefix="/api/investments/benchmarks", tags=["investments"])


class BenchmarkEnabled(Strict):
    enabled: StrictBool


@router.get("/settings")
def settings(con: Db, response: Response) -> benchmarks.BenchmarkSettings:
    response.headers["Cache-Control"] = "no-store"
    return benchmarks.get_settings(con)


@router.patch("/settings")
def configure(body: BenchmarkEnabled, con: Db, response: Response) -> benchmarks.BenchmarkSettings:
    response.headers["Cache-Control"] = "no-store"
    return benchmarks.set_enabled(con, body.enabled)


@router.post("/refresh")
def refresh(
    con: Db,
    response: Response,
    client: Annotated[httpx.Client, Depends(get_client)],
    now: Annotated[datetime, Depends(get_now)],
) -> benchmarks.BenchmarkSettings:
    response.headers["Cache-Control"] = "no-store"
    return benchmarks.refresh(con, client, now=now)


@router.get("")
def compare(
    con: Db,
    response: Response,
    now: Annotated[datetime, Depends(get_now)],
    start: date | None = None,
    end: date | None = None,
) -> benchmarks.BenchmarkComparison:
    today = now.astimezone(TZ).date()
    end = end or today
    if start is None:
        start = (
            end.replace(
                year=end.year - 1,
                day=min(end.day, calendar.monthrange(end.year - 1, end.month)[1]),
            )
            if end.year > 1
            else end
        )
    if start > end or end > today:
        raise api_error(400, "invalid_period", "Confira as datas do período.")
    response.headers["Cache-Control"] = "no-store"
    return benchmarks.compare(con, start, end)
