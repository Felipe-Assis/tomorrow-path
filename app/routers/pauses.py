"""Pausas (F-23): `/api/pauses` (03 §6). Por ora só de hábito; a de meta chega com a F-32."""

from datetime import date
from typing import Annotated, Self

from fastapi import APIRouter
from pydantic import BaseModel, ConfigDict, StringConstraints, model_validator

from app.routers.time_habits import Db, PauseOut, connect
from app.services.time import pauses

router = APIRouter(prefix="/api/pauses", tags=["tempo"])

Reason = Annotated[str, StringConstraints(strip_whitespace=True, max_length=200)]


class PauseCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    habit_id: int
    start_date: date
    end_date: date | None = None
    reason: Reason | None = None

    @model_validator(mode="after")
    def interval(self) -> Self:
        if self.end_date is not None and self.end_date < self.start_date:
            raise ValueError("intervalo")
        return self


class PauseUpdate(BaseModel):
    """Encerrar é mandar `end_date` (fim exclusivo); `null` reabre a pausa."""

    model_config = ConfigDict(extra="forbid")
    expected_revision: int
    start_date: date | None = None
    end_date: date | None = None
    reason: Reason | None = None


@router.post("", status_code=201)
def create_pause(body: PauseCreate, db: Db) -> PauseOut:
    with connect(db) as con:
        return PauseOut.model_validate(pauses.create_pause(con, body.model_dump()))


@router.patch("/{pause_id}")
def update_pause(pause_id: int, body: PauseUpdate, db: Db) -> PauseOut:
    changes = body.model_dump(include=body.model_fields_set - {"expected_revision"})
    with connect(db) as con:
        return PauseOut.model_validate(
            pauses.update_pause(con, pause_id, body.expected_revision, changes)
        )
