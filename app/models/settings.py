"""Preferências permitidas; integrações nunca expõem payloads ou credenciais."""

from typing import Literal, Self

from pydantic import BaseModel, StrictBool, model_validator

from app.models.money import Strict
from app.models.money_limits import MoneyForecast, MoneySettingsOut, NonnegativeCents, Revision


class SettingsPatch(Strict):
    expected_revision: Revision
    money_forecasts: list[MoneyForecast] | None = None
    theme: Literal["light", "dark"] | None = None
    keyboard_shortcuts: StrictBool | None = None
    sidebar_state: Literal["full", "rail", "hidden"] | None = None
    sidebar_side: Literal["left", "right"] | None = None
    reserve_target_cents: NonnegativeCents | None = None

    @model_validator(mode="after")
    def validate_changes(self) -> Self:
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
    theme: Literal["light", "dark"]
    keyboard_shortcuts: bool
    sidebar_state: Literal["full", "rail", "hidden"]
    sidebar_side: Literal["left", "right"]
    reserve_target_cents: NonnegativeCents | None
    reserve_goal_id: int | None
    integrations: list[IntegrationState]
