"""Rotas de investimentos (`/api/investments/*`). HTTP e validação; a regra mora em `core/`."""

from datetime import date
from typing import Annotated
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Query, Response

from app.models.investments import (
    AssetIn,
    AssetOut,
    AssetPatch,
    CurrentPositionOut,
    ManualBalanceIn,
    ManualPositionIn,
    MovementIn,
    MovementOut,
    MovementPage,
    OverviewOut,
    PositionOut,
    PriceIn,
    PriceOut,
    SummaryOut,
)
from app.routers.money_core import Db
from app.services.investments import (
    assets,
    balance,
    checked_write,
    movements,
    numeric_errors,
    overview,
    positions,
    valuation,
)
from core import clock as wall_clock
from core.investments.types import MovementKind

router = APIRouter(prefix="/api/investments", tags=["investments"])
_TZ = ZoneInfo("America/Sao_Paulo")


def today() -> date:
    return wall_clock.now(_TZ).date()


@router.get("/assets")
def list_assets(con: Db) -> list[AssetOut]:
    return assets.list_assets(con)


@router.post("/assets", status_code=201)
def create_asset(body: AssetIn, con: Db) -> AssetOut:
    with checked_write(con):
        return assets.create_asset(con, body)


@router.patch("/assets/{asset_id}")
def update_asset(asset_id: int, body: AssetPatch, con: Db) -> AssetOut:
    with checked_write(con):
        return assets.update_asset(con, asset_id, body)


@router.get("/positions")
def list_positions(
    con: Db,
    as_of: date | None = None,
    account_id: Annotated[int | None, Query(ge=1)] = None,
) -> list[CurrentPositionOut]:
    with numeric_errors():
        return valuation.valued_positions(con, on=as_of or today(), account_id=account_id)


@router.get("/positions/history")
def position_history(
    con: Db,
    account_id: Annotated[int, Query(ge=1)],
    asset_id: Annotated[int, Query(ge=1)],
) -> list[PositionOut]:
    return positions.list_history(con, account_id, asset_id)


@router.put("/positions/manual")
def put_manual_position(body: ManualPositionIn, con: Db) -> PositionOut:
    with checked_write(con):
        return positions.put_manual(con, body)


@router.put("/balance/manual")
def put_manual_balance(body: ManualBalanceIn, con: Db) -> PositionOut:
    with checked_write(con):
        return balance.put_balance(con, body)


@router.get("/movements")
def list_movements(
    con: Db,
    account_id: Annotated[int | None, Query(ge=1)] = None,
    month: Annotated[str | None, Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")] = None,
    kind: MovementKind | None = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> MovementPage:
    return movements.list_movements(
        con, account_id=account_id, month=month, kind=kind, limit=limit, offset=offset
    )


@router.post("/movements", status_code=201)
def create_movement(body: MovementIn, con: Db) -> MovementOut:
    with checked_write(con):
        return movements.create_movement(con, body)


@router.get("/prices")
def list_prices(con: Db, asset_id: Annotated[int, Query(ge=1)]) -> list[PriceOut]:
    return valuation.list_prices(con, asset_id)


@router.put("/prices")
def put_price(body: PriceIn, con: Db) -> PriceOut:
    with checked_write(con):
        return valuation.put_price(con, body)


@router.get("/summary")
def get_summary(con: Db, as_of: date | None = None) -> SummaryOut:
    with numeric_errors():
        return valuation.summary(con, on=as_of or today())


@router.get("/overview")
def get_overview(con: Db, response: Response, as_of: date | None = None) -> OverviewOut:
    response.headers["Cache-Control"] = "no-store"
    with numeric_errors():
        con.execute("BEGIN")
        return overview.overview(con, on=as_of or today())
