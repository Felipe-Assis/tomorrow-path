"""Contas que se repetem (W-4). Só leitura; a conta fixa nasce pelo POST /api/money/fixed-bills."""

from fastapi import APIRouter, Response

from app.routers.money_core import Db
from app.services.money import recurring
from app.services.rituals import calendar

router = APIRouter(prefix="/api/money", tags=["money"])


@router.get("/recurring-suggestions")
def recurring_suggestions(con: Db, response: Response) -> list[recurring.RecurringSuggestion]:
    response.headers["Cache-Control"] = "no-store"
    return recurring.suggestions(con, calendar.today())
