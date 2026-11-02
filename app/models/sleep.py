"""Horários locais e resumo do Hoje, ampliável pela WP 2.5."""

from datetime import date
from typing import Annotated, Literal, Self

from pydantic import AwareDatetime, BaseModel, Field, StrictBool, StringConstraints, model_validator

from app.models.money import Strict

Hour = Annotated[str, StringConstraints(pattern=r"^([01]\d|2[0-3]):[0-5]\d$")]
Weekday = Literal["0", "1", "2", "3", "4", "5", "6"]
Margin = Literal[20, 30, 40]


class SleepWindow(Strict):
    wake: Hour
    bed: Hour

    @model_validator(mode="after")
    def different_ends(self) -> Self:
        if self.wake == self.bed:
            raise ValueError("Escolha horários diferentes para começar e terminar.")
        return self


class SleepIn(Strict):
    bed_at: AwareDatetime
    wake_at: AwareDatetime
    source: Literal["manual", "confirmado"] = "manual"

    @model_validator(mode="after")
    def ordered(self) -> Self:
        seconds = (self.wake_at - self.bed_at).total_seconds()
        if not 0 < seconds < 86400:
            raise ValueError("Confira os horários de dormir e acordar.")
        return self


class SleepOut(BaseModel):
    id: int
    wake_date: date
    bed_at: AwareDatetime
    wake_at: AwareDatetime
    asleep_min: int | None
    source: Literal["manual", "confirmado", "gadgetbridge", "garmin", "google_health"]
    recorded_at: AwareDatetime


class MarginChoice(Strict):
    accept: StrictBool


class CapacityOut(BaseModel):
    livre_min: int
    capacidade_min: int
    planejado_min: int
    saldo_min: int
    margem_pct: int
    cobertura_completa: bool
    eventos_sem_fim: int
    tarefas_sem_estimativa: int


class TodayOut(BaseModel):
    date: date
    window: SleepWindow | None
    sleep_enabled: bool
    night: SleepOut | None
    margin_pct: Margin
    margin_offer: bool
    capacity: CapacityOut | None
    calendar_coverage: bool = Field(
        default=False, description="Indica se a agenda está conectada e o cache está atualizado."
    )
