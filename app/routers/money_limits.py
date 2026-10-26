"""Caminhos de limites e preferências conforme 03 §6."""

from typing import Annotated

from fastapi import APIRouter, Path, Query, Response

from app.db import write_tx
from app.models.money import Month
from app.models.money_limits import LimitIn, LimitOut, LimitsOut, MoneySettingsOut, SettingsPatch
from app.routers.money_core import Db
from app.services.money import limits
from core.money.cents import JS_SAFE_MAX

router = APIRouter(prefix="/api", tags=["money"])
CategoryId = Annotated[int, Path(ge=1, le=JS_SAFE_MAX)]


@router.get("/money/limits")
def month_limits(con: Db, month: Month, response: Response) -> LimitsOut:
    response.headers["Cache-Control"] = "no-store"
    con.execute("BEGIN")
    return limits.month_limits(con, month)


@router.put("/money/limits/{month}/{category_id}")
def set_limit(month: Month, category_id: CategoryId, body: LimitIn, con: Db) -> LimitOut:
    with write_tx(con):
        return limits.set_limit(con, month, category_id, body)


@router.delete("/money/limits/{month}/{category_id}", status_code=204)
def delete_limit(
    month: Month, category_id: CategoryId, con: Db, expected_revision: Annotated[int, Query(ge=1)]
) -> None:
    with write_tx(con):
        limits.delete_limit(con, month, category_id, expected_revision)


@router.get("/settings")
def get_settings(con: Db, response: Response) -> MoneySettingsOut:
    response.headers["Cache-Control"] = "no-store"
    return limits.get_settings(con)


@router.patch("/settings")
def update_settings(body: SettingsPatch, con: Db) -> MoneySettingsOut:
    with write_tx(con):
        return limits.update_settings(con, body)
