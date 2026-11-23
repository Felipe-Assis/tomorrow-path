"""Contratos aditivos da F-16: sugestão, regras, alcance e cobertura mensal."""

from typing import Annotated, Literal, Self

from pydantic import (
    BaseModel,
    ConfigDict,
    Field,
    StrictBool,
    StrictInt,
    field_validator,
    model_validator,
)

from core.imports.normalized import normalize_description
from core.money.cents import JS_SAFE_MAX

Id = Annotated[StrictInt, Field(ge=1, le=JS_SAFE_MAX)]
Priority = Annotated[StrictInt, Field(ge=0, le=JS_SAFE_MAX)]
Amount = Annotated[StrictInt, Field(ge=-JS_SAFE_MAX, le=JS_SAFE_MAX)]
Description = Annotated[str, Field(min_length=1, max_length=500)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class RuleIn(Strict):
    priority: Priority = 100
    active: StrictBool = True
    account_id: Id | None = None
    description: Description
    match_mode: Literal["exact", "contains"] = "contains"
    min_amount_cents: Amount | None = None
    max_amount_cents: Amount | None = None
    category_id: Id
    origin: Literal["correcao", "manual"] = "manual"

    @field_validator("description")
    @classmethod
    def normalize(cls, value: str) -> str:
        text = normalize_description(value)
        if not text or len(text) > 500:
            raise ValueError("Descrição da regra inválida.")
        return text

    @model_validator(mode="after")
    def range_order(self) -> Self:
        if self.min_amount_cents is not None and self.max_amount_cents is not None:
            if self.min_amount_cents > self.max_amount_cents:
                raise ValueError("Faixa de valores inválida.")
        return self


class RuleOut(RuleIn):
    id: int
    revision: int
    created_at: str
    updated_at: str


class RulePatch(Strict):
    expected_revision: Id
    priority: Priority | None = None
    active: StrictBool | None = None
    account_id: Id | None = None
    description: Description | None = None
    match_mode: Literal["exact", "contains"] | None = None
    min_amount_cents: Amount | None = None
    max_amount_cents: Amount | None = None
    category_id: Id | None = None

    @field_validator(
        "priority", "active", "description", "match_mode", "category_id", mode="before"
    )
    @classmethod
    def not_null(cls, value: object) -> object:
        if value is None:
            raise ValueError("Este campo não aceita nulo.")
        return value


class RuleOrderItem(Strict):
    id: Id
    expected_revision: Id


class RuleOrderIn(Strict):
    """A lista inteira, na ordem em que as regras valem; a posição vira a prioridade."""

    rules: Annotated[list[RuleOrderItem], Field(min_length=1, max_length=10_000)]

    @model_validator(mode="after")
    def distinct_ids(self) -> Self:
        ids = [item.id for item in self.rules]
        if len(ids) != len(set(ids)):
            raise ValueError("Regra repetida na ordem.")
        return self


class RulePreviewIn(Strict):
    rule_id: Id | None = None
    rule: RuleIn | None = None
    limit: Annotated[StrictInt, Field(ge=1, le=500)] = 200
    offset: Annotated[StrictInt, Field(ge=0)] = 0

    @model_validator(mode="after")
    def one_rule(self) -> Self:
        if (self.rule_id is None) == (self.rule is None):
            raise ValueError("Informe uma regra salva ou uma proposta.")
        return self


class ApprovedTransaction(Strict):
    transaction_id: Id
    expected_revision: Id


class RulePreviewOut(BaseModel):
    rule_id: int | None
    expected_revision: int | None
    items: list[ApprovedTransaction]
    total: int
    limit: int
    offset: int


class RuleApplyIn(Strict):
    rule_id: Id
    expected_revision: Id
    transactions: Annotated[list[ApprovedTransaction], Field(min_length=1, max_length=500)]

    @model_validator(mode="after")
    def distinct_ids(self) -> Self:
        ids = [item.transaction_id for item in self.transactions]
        if len(ids) != len(set(ids)):
            raise ValueError("Lançamento repetido na seleção.")
        return self


class RuleApplied(BaseModel):
    applied_count: int


class CategoryCoverage(BaseModel):
    month: str
    total_count: int
    automatic_count: int
    percentage: str | None
