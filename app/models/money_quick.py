"""Seleção explícita para categorizar e revisar lançamentos pendentes."""

from typing import Annotated, Self

from pydantic import BaseModel, Field, model_validator

from app.models.money_rules import Id, RuleIn, Strict


class QuickResolveItem(Strict):
    transaction_id: Id
    expected_revision: Id
    category_id: Id


class QuickResolveIn(Strict):
    items: Annotated[list[QuickResolveItem], Field(min_length=1, max_length=500)]
    rules: Annotated[list[RuleIn], Field(max_length=500)] = Field(default_factory=list)

    @model_validator(mode="after")
    def distinct_ids(self) -> Self:
        ids = [item.transaction_id for item in self.items]
        if len(ids) != len(set(ids)):
            raise ValueError("Lançamento repetido na seleção.")
        return self


class QuickResolveOut(BaseModel):
    resolved_count: int
    saved_rule_count: int
