from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.models.sleep import MarginChoice, SleepIn, SleepOut, TodayOut
from app.routers.time_habits import Db, Today
from app.services.time import sleep

router = APIRouter(prefix="/api", tags=["sono"])


@router.get("/time/sleep")
def list_sleep(
    con: Db,
    response: Response,
    start: Annotated[date, Query(alias="from")],
    end: Annotated[date, Query(alias="to")],
) -> list[SleepOut]:
    response.headers["Cache-Control"] = "no-store"
    return sleep.nights(con, start, end)


@router.put("/time/sleep/{wake_date}")
def put_sleep(
    wake_date: date, body: SleepIn, con: Db, today: Today, response: Response
) -> SleepOut:
    response.headers["Cache-Control"] = "no-store"
    return sleep.put_night(con, wake_date, body, today)


@router.delete("/time/sleep/{wake_date}", status_code=204)
def delete_sleep(wake_date: date, con: Db) -> Response:
    sleep.delete_night(con, wake_date)
    return Response(status_code=204, headers={"Cache-Control": "no-store"})


@router.get("/rituals/today")
def get_today(con: Db, today: Today, response: Response) -> TodayOut:
    response.headers["Cache-Control"] = "no-store"
    con.execute("BEGIN")
    return sleep.today_snapshot(con, today)


@router.put("/time/sleep/{wake_date}/margin")
def choose_margin(
    wake_date: date, body: MarginChoice, con: Db, today: Today, response: Response
) -> TodayOut:
    response.headers["Cache-Control"] = "no-store"
    return sleep.choose_margin(con, wake_date, body.accept, today)
