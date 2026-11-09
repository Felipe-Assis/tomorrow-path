"""Lembretes (W-3): o que está devido agora e a hora sugerida para encerrar o dia."""

from fastapi import APIRouter, Response

from app.routers.money_core import Db
from app.services import reminders

router = APIRouter(prefix="/api/reminders", tags=["lembretes"])


@router.get("/due")
def get_due(con: Db, response: Response) -> reminders.DueReminders:
    response.headers["Cache-Control"] = "no-store"
    con.execute("BEGIN")
    return reminders.due_reminders(con)


@router.get("/suggestion")
def get_suggestion(con: Db, response: Response) -> reminders.SuggestedTime:
    response.headers["Cache-Control"] = "no-store"
    con.execute("BEGIN")
    return reminders.suggested_day_time(con)
