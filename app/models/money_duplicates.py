"""Possíveis repetidos: pares sugeridos e a decisão da pessoa."""

from typing import Annotated, Self

from pydantic import BaseModel, Field, model_validator

from app.models.money import TransactionOut
from app.models.money_rules import Id, Strict
from core.money.duplicates import Level


class DuplicateItem(Strict):
    transaction_id: Id
    expected_revision: Id


class DuplicateDecisionIn(Strict):
    items: Annotated[list[DuplicateItem], Field(min_length=2, max_length=2)]
    # O que fica; nulo quando são lançamentos diferentes.
    keep_id: Id | None

    @model_validator(mode="after")
    def valid_pair(self) -> Self:
        ids = {item.transaction_id for item in self.items}
        if len(ids) != 2:
            raise ValueError("Um lançamento não se compara consigo mesmo.")
        if self.keep_id is not None and self.keep_id not in ids:
            raise ValueError("O lançamento que fica precisa ser um dos dois.")
        return self


class DuplicateSide(BaseModel):
    transaction: TransactionOut
    # Por que este lançamento não pode ser anulado; nulo quando pode.
    void_blocked: str | None


class DuplicatePairOut(BaseModel):
    first: DuplicateSide
    second: DuplicateSide
    level: Level
    reason: str
    suggested_keep_id: int


class DuplicateDecisionOut(BaseModel):
    id: int
    # Verdadeiro: `second` foi anulado e `first` ficou.
    same: bool
    # A importação do anulado foi desfeita: não há mais o que trazer de volta.
    ended: bool
    first: TransactionOut
    second: TransactionOut
    decided_at: str


class DuplicatesOut(BaseModel):
    items: list[DuplicatePairOut]
    total: int
    decided: list[DuplicateDecisionOut]
    limit: int
    offset: int
