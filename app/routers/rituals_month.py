"""F-17: estado, revisão, fechamento e reabertura do mês (03 §6)."""

from fastapi import APIRouter, Depends

from app.routers.money_core import Db
from app.routers.rituals_day import no_store
from app.services.rituals import month as service

router = APIRouter(prefix="/api/rituals/months", tags=["mês"], dependencies=[Depends(no_store)])


@router.get("/{month}")
def get_month(month: str, con: Db) -> service.MonthView:
    con.execute("BEGIN")
    return service.get_month(con, month)


@router.post("/{month}/review")
def review_month(month: str, body: service.MonthReviewIn, con: Db) -> service.MonthView:
    return service.review_month(con, month, body)


@router.post("/{month}/close")
def close_month(month: str, body: service.MonthRevisionIn, con: Db) -> service.MonthView:
    return service.close_month(con, month, body.expected_revision)


@router.post("/{month}/reopen")
def reopen_month(month: str, body: service.MonthReopenIn, con: Db) -> service.MonthView:
    return service.reopen_month(con, month, body.reason, body.expected_revision)
