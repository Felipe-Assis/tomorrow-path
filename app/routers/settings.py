from fastapi import APIRouter, Response

from app.db import write_tx
from app.models.settings import SettingsOut, SettingsPatch
from app.routers.money_core import Db
from app.services import settings

router = APIRouter(prefix="/api/settings", tags=["settings"])


@router.get("")
def get_settings(con: Db, response: Response) -> SettingsOut:
    response.headers["Cache-Control"] = "no-store"
    con.execute("BEGIN")
    return settings.get_settings(con)


@router.patch("")
def update_settings(body: SettingsPatch, con: Db, response: Response) -> SettingsOut:
    response.headers["Cache-Control"] = "no-store"
    with write_tx(con):
        return settings.update_settings(con, body)
