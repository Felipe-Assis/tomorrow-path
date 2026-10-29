"""Semana (F-24): `/api/rituals/weeks/{week_start}` (03 §6)."""

from collections.abc import Callable
from datetime import date, timedelta
from sqlite3 import Connection
from typing import Annotated, NamedTuple

from fastapi import APIRouter, Depends

from app.routers.rituals_day import no_store
from app.routers.time_habits import Db, Today
from app.services.rituals import week

router = APIRouter(prefix="/api/rituals/weeks", tags=["semana"])


class WeekAgenda(NamedTuple):
    connected: bool
    # Minutos de compromisso por dia, já sem cancelados e recusados (2.1).
    minutes: dict[date, int]


def get_week_agenda() -> Callable[[Connection, date, date], WeekAgenda]:
    from app.services.time.calendar import busy_minutes, view

    def cached(con: Connection, start: date, end: date) -> WeekAgenda:
        found = view(con, start, end + timedelta(days=1))
        return WeekAgenda(
            found.connected and found.status == "ok", busy_minutes(found.events, start, end)
        )

    return cached


AgendaSource = Annotated[Callable[[Connection, date, date], WeekAgenda], Depends(get_week_agenda)]


def _agenda(source: Callable[[Connection, date, date], WeekAgenda], con: Connection, start: date):
    found = source(con, start, start + timedelta(days=13))
    return found.minutes if found.connected else None


@router.get("/{week_start}", dependencies=[Depends(no_store)])
def get_week(week_start: date, con: Db, today: Today, agenda: AgendaSource) -> week.WeekView:
    minutes = _agenda(agenda, con, week_start)
    con.execute("BEGIN")
    return week.week_view(con, week_start, today, minutes)


@router.put("/{week_start}", dependencies=[Depends(no_store)])
def put_week(
    week_start: date, body: week.ReviewIn, con: Db, today: Today, agenda: AgendaSource
) -> week.ReviewOut:
    return week.save_review(con, week_start, body, today, _agenda(agenda, con, week_start))
