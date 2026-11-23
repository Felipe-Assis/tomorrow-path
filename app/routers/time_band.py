"""Pulseira (V-10): pasta do Gadgetbridge, leitura sob demanda e desfazer (`/api/time/band`)."""

from collections.abc import Callable
from datetime import UTC, datetime
from typing import Annotated

from fastapi import APIRouter, Depends, Response

from app.models.money import Strict
from app.routers.time_habits import Db
from app.services.time import sleep_import
from app.services.time.sleep_import import BandOut
from core import clock as wall_clock

router = APIRouter(prefix="/api/time/band", tags=["pulseira"])


def get_clock() -> Callable[[], datetime]:
    return lambda: wall_clock.now(UTC)


Clock = Annotated[Callable[[], datetime], Depends(get_clock)]


class BandIn(Strict):
    folder: str | None
    device_id: int | None = None
    # Ausente mantém a escolha atual.
    daily_metrics_enabled: bool | None = None


@router.get("")
def get_band(con: Db, response: Response) -> BandOut:
    response.headers["Cache-Control"] = "no-store"
    return sleep_import.status(con)


@router.put("")
def put_band(body: BandIn, con: Db, response: Response) -> BandOut:
    response.headers["Cache-Control"] = "no-store"
    return sleep_import.configure(con, body.folder, body.device_id, body.daily_metrics_enabled)


@router.post("/read")
def read_now(con: Db, clock: Clock, response: Response) -> BandOut:
    response.headers["Cache-Control"] = "no-store"
    return sleep_import.import_now(con, now=clock())


@router.post("/batches/{batch_id}/undo")
def undo(batch_id: int, con: Db, clock: Clock, response: Response) -> BandOut:
    response.headers["Cache-Control"] = "no-store"
    return sleep_import.undo_batch(con, batch_id, now=clock())
