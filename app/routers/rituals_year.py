"""F-43: `/api/rituals/years/{year}`, só leitura (V-3)."""

from fastapi import APIRouter, Depends

from app.routers.rituals_day import no_store
from app.routers.time_habits import Db, Today
from app.services.rituals import year as service

router = APIRouter(prefix="/api/rituals/years", tags=["ano"], dependencies=[Depends(no_store)])


@router.get("/{year}")
def get_year(year: int, con: Db, today: Today) -> service.YearView:
    con.execute("BEGIN")
    return service.year_view(con, year, today)
