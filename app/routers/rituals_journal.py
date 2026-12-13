"""Diário: `/api/rituals/journal`, só leitura. Tem finanças: fica fora da lista do celular."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.routers.rituals_day import no_store
from app.routers.time_habits import Db, Today
from app.services.rituals import journal as service

router = APIRouter(prefix="/api/rituals", tags=["diario"], dependencies=[Depends(no_store)])


@router.get("/journal")
def get_journal(con: Db, today: Today) -> service.JournalView:
    con.execute("BEGIN")
    return service.journal_view(con, today)


@router.get("/journal/weeks")
def get_journal_weeks(
    con: Db, today: Today, month: Annotated[str, Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]
) -> list[service.JournalWeek]:
    """Semanas de um mês recolhido."""
    con.execute("BEGIN")
    return service.journal_weeks(con, today, month)


@router.get("/journal/days/{day}")
def get_journal_day(con: Db, today: Today, day: date) -> service.JournalDayView:
    con.execute("BEGIN")
    return service.journal_day(con, today, day)
