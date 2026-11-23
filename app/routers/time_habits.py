"""Hábitos (F-23): `/api/time/habits` (03 §6)."""

import sqlite3
from collections.abc import Iterator
from contextlib import closing
from datetime import date
from typing import Annotated, Literal, Self
from zoneinfo import ZoneInfo

from fastapi import APIRouter, Depends, Request
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

from app.db import get_conn
from app.services.time import habits
from core import clock as wall_clock

router = APIRouter(prefix="/api/time/habits", tags=["tempo"])

FUSO = ZoneInfo("America/Sao_Paulo")

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=120)]
Unit = Annotated[str, StringConstraints(strip_whitespace=True, max_length=30)]
DecimalText = Annotated[str, StringConstraints(pattern=r"^\d{1,9}(\.\d{1,3})?$")]
Result = Literal["feito", "minimo", "falta"]


def get_today() -> date:
    return wall_clock.now(FUSO).date()


def get_db(request: Request) -> Iterator[sqlite3.Connection]:
    with closing(get_conn(request.app.state.settings.app_db_path)) as con:
        yield con


Db = Annotated[sqlite3.Connection, Depends(get_db)]
Today = Annotated[date, Depends(get_today)]


class AutoRule(BaseModel):
    """Esquema fechado da R11 §3.3; quem usa é a janela de sono (2.11)."""

    model_config = ConfigDict(extra="forbid")
    kind: Literal["acordar_ate", "deitar_ate"]
    time: Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
    tolerance_min: int = Field(ge=0, le=180)


class HabitCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")
    name: Name
    trigger: Text | None = None
    minimum: Text | None = None
    frequency_n: int = Field(default=1, ge=1, le=365)
    frequency_days: int = Field(default=1, ge=1, le=365)
    start_date: date | None = None
    target: DecimalText | None = None
    unit: Unit | None = None
    auto_rule: AutoRule | None = None

    @model_validator(mode="after")
    def frequency(self) -> Self:
        if self.frequency_n > self.frequency_days:
            raise ValueError("frequência")
        return self


class HabitUpdate(BaseModel):
    """Só os campos enviados mudam; `null` limpa um campo opcional."""

    model_config = ConfigDict(extra="forbid")
    expected_revision: int
    name: Name | None = None
    trigger: Text | None = None
    minimum: Text | None = None
    frequency_n: int | None = Field(default=None, ge=1, le=365)
    frequency_days: int | None = Field(default=None, ge=1, le=365)
    target: DecimalText | None = None
    unit: Unit | None = None
    auto_rule: AutoRule | None = None
    archived: bool | None = None


class RecordIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    result: Result
    value: DecimalText | None = None
    actual_min: int | None = Field(default=None, ge=0, le=1440)


class DayOut(BaseModel):
    date: date
    result: Result | None
    paused: bool


class OpenPeriodOut(BaseModel):
    start: date
    end: date | None
    done: int
    target: int


class PauseOut(BaseModel):
    id: int
    habit_id: int
    start_date: date
    end_date: date | None
    reason: str | None
    revision: int


class HabitOut(BaseModel):
    id: int
    name: str
    trigger: str | None
    minimum: str | None
    frequency_n: int
    frequency_days: int
    start_date: date
    target: str | None
    unit: str | None
    archived: bool
    auto_rule: AutoRule | None
    revision: int
    strength: float = Field(description="Força consolidada de 0 a 1, sem arredondar.")
    missed_in_row: int = Field(description="Oportunidades vencidas seguidas sem marca.")
    paused: bool
    pause: PauseOut | None
    open_period: OpenPeriodOut | None
    days: list[DayOut] = Field(description="Os 7 dias até hoje, do mais antigo ao mais novo.")


class HabitList(BaseModel):
    date: date
    habits: list[HabitOut]


@router.get("")
def list_habits(con: Db, today: Today, date: date | None = None) -> HabitList:
    day = date or today
    return HabitList(
        date=day, habits=[HabitOut.model_validate(h) for h in habits.list_habits(con, day)]
    )


@router.post("", status_code=201)
def create_habit(body: HabitCreate, con: Db, today: Today) -> HabitOut:
    return HabitOut.model_validate(habits.create_habit(con, body.model_dump(), today))


@router.patch("/{habit_id}")
def update_habit(habit_id: int, body: HabitUpdate, con: Db, today: Today) -> HabitOut:
    changes = body.model_dump(include=body.model_fields_set - {"expected_revision"})
    return HabitOut.model_validate(
        habits.update_habit(con, habit_id, body.expected_revision, changes, today)
    )


@router.put("/{habit_id}/records/{day}")
def put_record(habit_id: int, day: date, body: RecordIn, con: Db, today: Today) -> HabitOut:
    return HabitOut.model_validate(habits.put_record(con, habit_id, day, body.model_dump(), today))


@router.delete("/{habit_id}/records/{day}")
def delete_record(habit_id: int, day: date, con: Db, today: Today) -> HabitOut:
    return HabitOut.model_validate(habits.delete_record(con, habit_id, day, today))
