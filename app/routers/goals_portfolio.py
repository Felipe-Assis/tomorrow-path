from datetime import date

from fastapi import APIRouter

from app.routers.goals import Database, Id
from app.services.goals.portfolio_progress import (
    PortfolioOut,
    PortfolioSelection,
    portfolio,
    replace_selection,
)
from core import clock as wall_clock
from core.time.capacity import FUSO

router = APIRouter(prefix="/api/goals", tags=["goals"])


@router.get("/{goal_id}/portfolio")
def get_portfolio(goal_id: Id, con: Database, as_of: date | None = None) -> PortfolioOut:
    con.execute("BEGIN")
    return portfolio(con, goal_id, as_of or wall_clock.now(FUSO).date())


@router.put("/{goal_id}/portfolio")
def put_portfolio(goal_id: Id, body: PortfolioSelection, con: Database) -> PortfolioOut:
    return replace_selection(con, goal_id, body, wall_clock.now(FUSO).date())
