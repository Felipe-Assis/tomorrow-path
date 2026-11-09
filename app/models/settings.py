"""Preferências permitidas; integrações nunca expõem payloads ou credenciais."""

from typing import Literal, Self

from pydantic import BaseModel, Field, StrictBool, model_validator

from app.models.money import Strict
from app.models.money_limits import MoneyForecast, MoneySettingsOut, NonnegativeCents, Revision
from app.models.sleep import Hour, Margin, SleepWindow, Weekday


class SettingsPatch(Strict):
    expected_revision: Revision
    mcp_enabled: StrictBool | None = None
    money_forecasts: list[MoneyForecast] | None = None
    theme: Literal["light", "dark"] | None = None
    keyboard_shortcuts: StrictBool | None = None
    sidebar_state: Literal["full", "rail", "hidden"] | None = None
    sidebar_side: Literal["left", "right"] | None = None
    reserve_target_cents: NonnegativeCents | None = None
    sleep_enabled: StrictBool | None = None
    sleep_window: dict[Weekday, SleepWindow] | None = None
    day_window: dict[Weekday, SleepWindow] | None = None
    short_night_min: int | None = Field(default=None, ge=1, le=1439, strict=True)
    margin_pct: Margin | None = None
    sky_city: Literal["Rio de Janeiro, RJ"] | None = None
    reminder_day_enabled: StrictBool | None = None
    reminder_day_time: Hour | None = None
    reminder_week_enabled: StrictBool | None = None
    reminder_week_time: Hour | None = None
    reminder_month_enabled: StrictBool | None = None
    reminder_month_time: Hour | None = None

    @model_validator(mode="after")
    def validate_changes(self) -> Self:
        for window in (self.sleep_window, self.day_window):
            if window and len(window) != 7:
                raise ValueError("Preencha os sete dias da semana.")
        for name in self.model_fields_set - {"reserve_target_cents"}:
            if getattr(self, name) is None:
                raise ValueError("Escolha um valor para o ajuste.")
        if self.money_forecasts is not None and len(
            {item.month for item in self.money_forecasts}
        ) != len(self.money_forecasts):
            raise ValueError("Mês repetido na previsão.")
        return self


class IntegrationState(BaseModel):
    name: str
    status: Literal["desligada", "ok", "atrasada", "precisa_entrar", "erro"]
    last_success_at: str | None
    last_error_code: str | None
    detail: str | None
    position_as_of: str | None = None


class SettingsOut(MoneySettingsOut):
    mcp_enabled: bool
    mcp_command: str = ""
    sleep_enabled: bool
    sleep_window: dict[Weekday, SleepWindow]
    day_window: dict[Weekday, SleepWindow]
    short_night_min: int
    margin_pct: Margin
    sky_city: Literal["Rio de Janeiro, RJ"]
    theme: Literal["light", "dark"]
    keyboard_shortcuts: bool
    sidebar_state: Literal["full", "rail", "hidden"]
    sidebar_side: Literal["left", "right"]
    reserve_target_cents: NonnegativeCents | None
    reserve_goal_id: int | None
    reminder_day_enabled: bool
    reminder_day_time: str
    reminder_week_enabled: bool
    reminder_week_time: str
    reminder_month_enabled: bool
    reminder_month_time: str
    integrations: list[IntegrationState]
