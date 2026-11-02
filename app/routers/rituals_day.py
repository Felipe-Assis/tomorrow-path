"""Hoje, encerramento e volta (F-22): `/api/rituals/today` e `/api/rituals/days` (03 §6)."""

from collections.abc import Callable
from datetime import date
from sqlite3 import Connection
from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel

from app.routers.time_habits import Db, Today
from app.services.rituals import day_close
from app.services.rituals.today import (
    Agenda,
    TodayTask,
    TodayView,
    cached_agenda,
    record_visit,
    today_view,
)
from app.services.rituals.today import AgendaEvent as AgendaEvent

router = APIRouter(prefix="/api/rituals", tags=["hoje"])


def get_agenda() -> Callable[[Connection, date], Agenda]:
    return cached_agenda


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
        calendar_last_error_code=found.last_error_code,
        calendar_errors=found.calendar_errors,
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
