"""Limites e previsões explícitas (03 §4.1, §4.4 e §6)."""

from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, StrictInt, field_validator, model_validator

from app.models.money import Cents, Month, Strict
from core.money.cents import JS_SAFE_MAX

NonnegativeCents = Annotated[Cents, Field(ge=0)]
Revision = Annotated[StrictInt, Field(ge=1)]


class LimitIn(Strict):
    limit_cents: NonnegativeCents
    expected_revision: Annotated[StrictInt, Field(ge=0)]


class LimitOut(BaseModel):
    month: Month
    category_id: int
    limit_cents: NonnegativeCents
    revision: int
    spent_cents: Cents
    pending_cents: Cents
    remaining_cents: Cents
    exceeded_cents: NonnegativeCents


class FlowOut(BaseModel):
    entradas_cents: Cents
    saidas_cents: Cents
    fluxo_cents: Cents
    entradas_pendentes_cents: Cents
    saidas_pendentes_cents: Cents


class LimitsOut(BaseModel):
    month: Month
    basis: Literal["competence_month"] = "competence_month"
    flow: FlowOut
    items: list[LimitOut]


class ExpenseForecast(Strict):
    category_id: Annotated[StrictInt, Field(ge=1, le=JS_SAFE_MAX)] | None
    amount_cents: NonnegativeCents


class MoneyForecast(Strict):
    month: Month
    income_cents: NonnegativeCents
    reserve_cents: NonnegativeCents
    expenses: list[ExpenseForecast]

    @model_validator(mode="after")
    def unique_categories(self) -> Self:
        if len({item.category_id for item in self.expenses}) != len(self.expenses):
            raise ValueError("Categoria repetida na previsão.")
        return self


class SettingsPatch(Strict):
    expected_revision: Revision
    money_forecasts: list[MoneyForecast]

    @field_validator("money_forecasts")
    @classmethod
    def unique_months(cls, forecasts: list[MoneyForecast]) -> list[MoneyForecast]:
        if len({item.month for item in forecasts}) != len(forecasts):
            raise ValueError("Mês repetido na previsão.")
        return forecasts


class MoneySettingsOut(BaseModel):
    reading_reader_id: int
    revision: int
    money_forecasts: list[MoneyForecast]
