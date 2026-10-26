"""Consulta de custo e ritmo, sem mutação (03 §6)."""

from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query

from app.errors import api_error
from app.routers.goals import Database, Id
from app.services.goals.fit import GoalFit, evaluate

router = APIRouter(prefix="/api/goals", tags=["goals"])


@router.get("/{goal_id}/fit")
def goal_fit(
    goal_id: Id,
    con: Database,
    start: Annotated[date, Query(alias="from")],
    end: Annotated[date, Query(alias="to")],
    covered_by_category: bool = False,
) -> GoalFit:
    con.execute("BEGIN")
    try:
        return evaluate(con, goal_id, start, end, covered_by_category)
    except (ValueError, OverflowError):
        raise api_error(422, "out_of_range", "Total fora da faixa suportada.") from None
