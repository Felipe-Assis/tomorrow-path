"""Contratos HTTP de contas, categorias e lançamentos (03-arquitetura §4.1 e §6).

Dinheiro é `StrictInt` em centavos: float, texto e bool são recusados na validação, e a faixa
é a dos inteiros exatos do JavaScript (ADR-03). Quantidades e cotações viajam como texto decimal.
"""

from datetime import date
from typing import Annotated, Self

from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.models.money_rules import RuleIn
from core.money.cents import JS_SAFE_MAX, exchange_rate_text
from core.money.types import (
    AccountKind,
    CategorySource,
    CategoryType,
    Currency,
    ExchangeRateSource,
    IofMode,
    ReviewState,
    Source,
    TransactionKind,
)

Cents = Annotated[StrictInt, Field(ge=-JS_SAFE_MAX, le=JS_SAFE_MAX)]
Month = Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]
Name = Annotated[str, Field(min_length=1, max_length=120)]
Day = Annotated[int, Field(ge=1, le=31)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


def not_null(value: object) -> object:
    """Nos `Patch`, campo omitido é "não mexer"; `null` explícito só vale em coluna anulável."""
    if value is None:
        raise ValueError("Este campo não aceita nulo.")
    return value


class AccountIn(Strict):
    name: Name
    institution: str | None = Field(default=None, max_length=120)
    kind: AccountKind
    currency: Currency = Currency.BRL
    custodian: str | None = Field(default=None, max_length=120)
    opening_balance_cents: Cents = 0
    opening_date: date
    closing_day: Day | None = None
    due_day: Day | None = None

    @model_validator(mode="after")
    def card_days(self) -> Self:
        if self.kind != AccountKind.cartao and (
            self.closing_day is not None or self.due_day is not None
        ):
            raise ValueError("Fechamento e vencimento pertencem ao cartão.")
        return self


class AccountPatch(Strict):
    expected_revision: StrictInt
    name: Name | None = None
    institution: str | None = Field(default=None, max_length=120)
    kind: AccountKind | None = None
    currency: Currency | None = None
    custodian: str | None = Field(default=None, max_length=120)
    opening_balance_cents: Cents | None = None
    opening_date: date | None = None
    transactions_sum_cents: Cents | None = None
    transactions_count: Annotated[StrictInt, Field(ge=0)] | None = None
    closing_day: Day | None = None
    due_day: Day | None = None
    archived: bool | None = None

    _required = field_validator(
        "name", "kind", "currency", "opening_balance_cents", "opening_date", mode="before"
    )(not_null)


class AccountOut(BaseModel):
    id: int
    name: str
    institution: str | None
    kind: AccountKind
    currency: Currency
    custodian: str | None
    opening_balance_cents: int
    opening_date: date
    closing_day: int | None
    due_day: int | None
    archived_at: str | None
    balance_cents: int
    balance_as_of: date
    revision: int


class OpeningPreviewOut(BaseModel):
    """Saldo de abertura sugerido para recuar a data de abertura sem mudar o saldo atual."""

    opening_date: date
    opening_balance_cents: int
    transactions_count: int
    transactions_sum_cents: int


class CategoryIn(Strict):
    name: Name
    type: CategoryType
    parent_id: StrictInt | None = None


class CategoryPatch(Strict):
    expected_revision: StrictInt
    name: Name | None = None
    parent_id: StrictInt | None = None
    archived: bool | None = None

    _required = field_validator("name", mode="before")(not_null)


class CategoryOut(BaseModel):
    id: int
    name: str
    type: CategoryType
    parent_id: int | None
    archived_at: str | None
    revision: int


def decimal_text(value: str | None) -> str | None:
    return None if value is None else exchange_rate_text(value)


def sign_matches(kind: TransactionKind, amount_cents: int) -> bool:
    if kind is TransactionKind.despesa:
        return amount_cents < 0
    if kind is TransactionKind.transferencia:
        return amount_cents != 0
    return amount_cents > 0


class TransactionIn(Strict):
    account_id: StrictInt
    posted_on: date
    competence_month: Month | None = None
    amount_cents: Cents
    kind: TransactionKind
    description: Annotated[str, Field(min_length=1, max_length=500)]
    category_id: StrictInt | None = None
    invoice_id: StrictInt | None = None
    installment_id: StrictInt | None = None
    original_currency: Annotated[str, Field(min_length=3, max_length=3)] | None = None
    original_minor_units: Cents | None = None
    original_scale: Annotated[int, Field(ge=0, le=8)] | None = None
    exchange_rate_decimal: str | None = None
    iof_cents: Cents | None = None
    iof_mode: IofMode | None = None

    _rate = field_validator("exchange_rate_decimal")(decimal_text)

    @model_validator(mode="after")
    def check_invariants(self) -> Self:
        if not sign_matches(self.kind, self.amount_cents):
            raise ValueError("Sinal do valor não combina com o tipo do lançamento.")
        foreign = (self.original_currency, self.original_minor_units, self.original_scale)
        if any(part is None for part in foreign) != all(part is None for part in foreign):
            raise ValueError("Moeda original exige código, valor e escala.")
        if self.exchange_rate_decimal is not None and self.original_currency is None:
            raise ValueError("Cotação só acompanha valor em moeda original.")
        if (self.iof_cents is None) != (self.iof_mode is None):
            raise ValueError("IOF exige valor e modo.")
        return self


class TransactionPatch(Strict):
    expected_revision: StrictInt
    review_state: ReviewState | None = None
    category_id: StrictInt | None = None
    reversal_of_id: StrictInt | None = None
    iof_of_id: StrictInt | None = None

    _required = field_validator("review_state", mode="before")(not_null)


class TransactionOut(BaseModel):
    rule_suggestion: RuleIn | None = None
    id: int
    account_id: int
    posted_on: date
    competence_month: str
    amount_cents: int
    kind: TransactionKind
    description_original: str
    description_normalized: str
    category_id: int | None
    category_source: CategorySource | None
    review_state: ReviewState
    invoice_id: int | None
    installment_id: int | None
    reversal_of_id: int | None
    iof_of_id: int | None
    source: Source
    external_namespace: str | None
    fitid: str | None
    content_key: str
    original_currency: str | None
    original_minor_units: int | None
    original_scale: int | None
    exchange_rate_decimal: str | None
    exchange_rate_source: ExchangeRateSource | None
    iof_cents: int | None
    iof_mode: IofMode | None
    voided_at: str | None
    revision: int


class TransactionCreated(BaseModel):
    transaction: TransactionOut
    possible_duplicate_ids: list[int]


class TransactionPage(BaseModel):
    items: list[TransactionOut]
    total: int
    oldest_competence_month: Month | None
    limit: int
    offset: int
