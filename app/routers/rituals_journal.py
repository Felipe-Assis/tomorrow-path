"""Diário: `/api/rituals/journal`, só leitura. Tem finanças: fica fora da lista do celular."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query

from app.routers.rituals_day import no_store
from app.routers.time_habits import Db, Today
from app.services.rituals import journal as service

router = APIRouter(prefix="/api/rituals", tags=["diario"], dependencies=[Depends(no_store)])


@router.get("/journal")
def get_journal(
    con: Db,
    today: Today,
    before: date | None = None,
    limit: Annotated[int, Query(ge=1, le=service.MAX_DAYS)] = service.DEFAULT_DAYS,
) -> service.JournalView:
    con.execute("BEGIN")
    return service.journal_view(con, today, before, limit)
