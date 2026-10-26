"""Calendário e contas fixas recorrentes; contrato aprovado no WP 1.18."""

from typing import Annotated

from fastapi import APIRouter, Path, Query, Response

from app.db import write_tx
from app.models.money import Month
from app.routers.money_core import Db
from app.services.rituals import calendar
from core.money.cents import JS_SAFE_MAX

router = APIRouter(prefix="/api", tags=["calendar"])
BillId = Annotated[int, Path(ge=1, le=JS_SAFE_MAX)]


@router.get("/rituals/months/{month}/calendar")
def get_calendar(month: Month, con: Db, response: Response) -> calendar.CalendarOut:
    response.headers["Cache-Control"] = "no-store"
    con.execute("BEGIN")
    return calendar.month_calendar(con, month)


@router.get("/money/fixed-bills")
def list_bills(con: Db, response: Response) -> list[calendar.FixedBillOut]:
    response.headers["Cache-Control"] = "no-store"
    return calendar.list_bills(con)


@router.post("/money/fixed-bills", status_code=201)
def create_bill(body: calendar.FixedBillIn, con: Db) -> calendar.FixedBillOut:
    with write_tx(con):
        return calendar.create_bill(con, body)


@router.patch("/money/fixed-bills/{bill_id}")
def update_bill(bill_id: BillId, body: calendar.FixedBillPatch, con: Db) -> calendar.FixedBillOut:
    with write_tx(con):
        return calendar.update_bill(con, bill_id, body)


@router.delete("/money/fixed-bills/{bill_id}", status_code=204)
def deactivate_bill(
    bill_id: BillId, con: Db, expected_revision: Annotated[int, Query(ge=1)]
) -> None:
    with write_tx(con):
        calendar.deactivate_bill(con, bill_id, expected_revision)


@router.put("/money/fixed-bills/{bill_id}/links/{month}")
def link_bill(
    bill_id: BillId, month: Month, body: calendar.BillLinkIn, con: Db
) -> calendar.FixedBillOut:
    with write_tx(con):
        return calendar.link_bill(con, bill_id, month, body)
