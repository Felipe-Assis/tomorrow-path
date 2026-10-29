"""Hoje, encerramento e volta (F-22): `/api/rituals/today` e `/api/rituals/days` (03 §6)."""

from collections.abc import Callable
from datetime import date, datetime, time, timedelta
from sqlite3 import Connection
from typing import Annotated, NamedTuple

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel

from app.routers.time_habits import Db, Today
from app.services.rituals import day_close
from app.services.rituals.today import AgendaEvent, TodayTask, TodayView, record_visit, today_view
from app.services.time import calendar
from core.time.capacity import FUSO

router = APIRouter(prefix="/api/rituals", tags=["hoje"])


class Agenda(NamedTuple):
    connected: bool
    events: list[AgendaEvent]
    status: str = "ok"
    last_success_at: str | None = None


def get_agenda() -> Callable[[Connection, date], Agenda]:
    def cached(con: Connection, day: date) -> Agenda:
        found = calendar.view(con, day, day + timedelta(days=1))
        events = [
            AgendaEvent(
                title=e.title,
                start=e.start or datetime.combine(e.start_date or day, time.min, FUSO),
                end=e.end
                if e.start
                else datetime.combine(e.end_date or day + timedelta(days=1), time.min, FUSO),
                transparent=not e.busy,
                all_day=e.start_date is not None,
            )
            for e in found.events
            if e.response != "declined"
        ]
        return Agenda(found.connected, events, found.status, found.last_success_at)

    return cached


AgendaSource = Annotated[Callable[[Connection, date], Agenda], Depends(get_agenda)]


class VisitOut(BaseModel):
    previous_open_on: date | None


def no_store(response: Response) -> None:
    response.headers["Cache-Control"] = "no-store"


@router.get("/today", dependencies=[Depends(no_store)])
def get_today(con: Db, today: Today, agenda: AgendaSource) -> TodayView:
    found = agenda(con, today)
    con.execute("BEGIN")
    return today_view(
        con,
        today,
        events=found.events,
        calendar_connected=found.connected,
        calendar_status=found.status,
        calendar_last_success_at=found.last_success_at,
    )


@router.post("/today/visit", dependencies=[Depends(no_store)])
def visit(con: Db, today: Today, request: Request) -> VisitOut:
    request.app.state.google.enqueue_if_due(seconds=300)
    return VisitOut(previous_open_on=record_visit(con, today))


@router.post("/today/tasks", dependencies=[Depends(no_store)])
def change_tasks(body: day_close.TaskChanges, con: Db) -> list[TodayTask]:
    return day_close.apply_changes(con, body)


@router.get("/days/{day}/close", dependencies=[Depends(no_store)])
def get_close(day: date, con: Db) -> day_close.CloseOut:
    con.execute("BEGIN")
    return day_close.get_close(con, day)


@router.put("/days/{day}/close", dependencies=[Depends(no_store)])
def put_close(day: date, body: day_close.CloseIn, con: Db, today: Today) -> day_close.CloseOut:
    return day_close.put_close(con, day, body, today)


@router.post("/days/{day}/reopen", dependencies=[Depends(no_store)])
def reopen(day: date, body: day_close.ReopenIn, con: Db) -> day_close.ReopenOut:
    return day_close.reopen(con, day, body)
