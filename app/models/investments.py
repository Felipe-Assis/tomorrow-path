"""Contratos HTTP de investimentos (ADR-11; 03-arquitetura §4 Convenções).

Real em `StrictInt` de centavos; quantidade, cotação, valor na moeda do ativo e câmbio em texto
decimal com ponto (`DecimalText`): float é recusado na validação. Valor sem dado viaja como
`null` com o motivo ao lado, nunca como zero.
"""

from datetime import date
from typing import Annotated, Literal, Self

from pydantic import (
    AfterValidator,
    BaseModel,
    Field,
    StrictInt,
    StrictStr,
    field_validator,
    model_validator,
)

from app.models.money import Cents, Name, Strict
from core.imports.investment_rows import NEGATIVE_KINDS, POSITIVE_KINDS
from core.investments.decimals import ensure_decimal_text
from core.investments.types import (
    AssetKind,
    BrlQuality,
    FxSource,
    Market,
    MovementKind,
    PositionOrigin,
    PositionQuality,
    PriceSource,
    QuoteCurrency,
    Situation,
    Venue,
)
from core.money.types import Currency

DecimalText = Annotated[StrictStr, AfterValidator(ensure_decimal_text)]
Text = Annotated[str, Field(min_length=1, max_length=120)]


def not_manual(source: PriceSource) -> PriceSource:
    if source is PriceSource.manual:
        raise ValueError("A fonte de cotação do ativo não pode ser manual.")
    if source is PriceSource.alpha_vantage:
        raise ValueError("A fonte de reserva é configurada em Cotações.")
    if source is PriceSource.coingecko:
        raise ValueError("A CoinGecko só cota moeda sem par na OKX, sem escolha do ativo.")
    return source


def not_none(source: PriceSource) -> PriceSource:
    if source is PriceSource.nenhuma:
        raise ValueError("Cotação precisa de fonte.")
    return source


class AssetIn(Strict):
    name: Name
    kind: AssetKind
    market: Market
    symbol: Annotated[str, Field(min_length=1, max_length=40)] | None = None
    quote_currency: QuoteCurrency
    price_source: PriceSource
    price_asset_id: StrictInt | None = None
    issuer: Text | None = None
    indexer: Text | None = None
    maturity_on: date | None = None
    contracted_rate: Text | None = None

    _source = field_validator("price_source")(not_manual)


class AssetPatch(Strict):
    expected_revision: StrictInt
    name: Name | None = None
    kind: AssetKind | None = None
    market: Market | None = None
    symbol: Annotated[str, Field(min_length=1, max_length=40)] | None = None
    quote_currency: QuoteCurrency | None = None
    price_source: PriceSource | None = None
    price_asset_id: StrictInt | None = None
    issuer: Text | None = None
    indexer: Text | None = None
    maturity_on: date | None = None
    contracted_rate: Text | None = None
    archived: bool | None = None

    @model_validator(mode="after")
    def required_fields_cannot_be_null(self) -> Self:
        for field in ("name", "kind", "market", "quote_currency", "price_source", "archived"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError("Campo obrigatório não pode ser nulo.")
        return self

    @field_validator("price_source")
    @classmethod
    def _source(cls, value: PriceSource | None) -> PriceSource | None:
        return None if value is None else not_manual(value)


class AssetOut(BaseModel):
    id: int
    name: str
    kind: AssetKind
    market: Market
    symbol: str | None
    quote_currency: QuoteCurrency
    price_source: PriceSource
    price_asset_id: int | None
    issuer: str | None
    indexer: str | None
    maturity_on: date | None
    contracted_rate: str | None
    archived_at: str | None
    revision: int


class PositionOut(BaseModel):
    account_id: int
    asset_id: int
    as_of: date
    venue: Venue
    situation: Situation
    quantity: str | None
    value_native: str | None
    value_cents: Cents | None
    value_source: str | None = None
    applied_cents: Cents | None
    fx_rate: str | None
    fx_source: FxSource | None
    fx_date: date | None
    origin: PositionOrigin
    quality: PositionQuality
    batch_key: str | None


class ManualPositionIn(Strict):
    account_id: StrictInt
    asset_id: StrictInt
    as_of: date
    quantity: DecimalText | None = None
    value_native: DecimalText | None = None
    value_cents: Cents | None = None
    applied_cents: Cents | None = None
    venue: Venue = Venue.none
    situation: Situation = Situation.none


class ManualBalanceIn(Strict):
    account_id: StrictInt
    asset_id: StrictInt
    as_of: date
    value_native: DecimalText
    fx_rate: DecimalText
    fx_date: date
    expected_revision: Annotated[StrictStr, Field(pattern=r"^[0-9a-f]{64}$")]


class ManualBalanceRevision(BaseModel):
    account_id: int
    asset_id: int
    revision: str


class CurrentPositionOut(BaseModel):
    """Posição atual do par conta-ativo, com o valor de hoje e de onde ele veio."""

    account_id: int
    asset_id: int
    symbol: str | None
    name: str
    kind: AssetKind
    quote_currency: QuoteCurrency
    as_of: date
    quantity: str | None
    value_native: str | None
    value_cents: Cents | None
    applied_cents: Cents | None
    origin: PositionOrigin
    quality: PositionQuality
    vale_hoje_cents: Cents | None
    vale_hoje_reason: str | None
    price: str | None
    price_date: date | None
    price_source: PriceSource | None
    fx_rate: str | None
    fx_source: FxSource | None
    fx_date: date | None
    parts: list[PositionOut]
    fx_price_source: PriceSource | None = Field(
        default=None, description="Fonte registrada na cotação de câmbio usada no valor de hoje."
    )


class MovementIn(Strict):
    account_id: StrictInt
    asset_id: StrictInt | None = None
    posted_on: date
    kind: MovementKind
    description: Annotated[str, Field(min_length=1, max_length=500)] | None = None
    quantity: DecimalText | None = None
    amount_cents: Cents | None = None
    brl_quality: BrlQuality | None = None
    native_amount: DecimalText | None = None
    native_currency: QuoteCurrency | None = None
    fee_cents: Cents | None = None
    fx_rate: DecimalText | None = None
    fx_source: FxSource | None = None
    fx_date: date | None = None
    external_namespace: Text | None = None
    external_id: Annotated[StrictStr, Field(min_length=1, max_length=120)] | None = None

    @model_validator(mode="after")
    def check_invariants(self) -> Self:
        if self.external_id is not None and not self.external_id.strip():
            raise ValueError("ID externo não pode ser vazio.")
        if self.external_id is not None and not (self.external_namespace or "").strip():
            raise ValueError("ID externo exige a identificação da fonte.")
        if (self.amount_cents is None) != (self.brl_quality is None):
            raise ValueError("Valor em reais exige a qualidade (medido ou estimado), e vice-versa.")
        if self.amount_cents is not None:
            if self.kind in POSITIVE_KINDS and self.amount_cents < 0:
                raise ValueError("Esse tipo de movimentação entra no investimento: valor positivo.")
            if self.kind in NEGATIVE_KINDS and self.amount_cents > 0:
                raise ValueError("Esse tipo de movimentação sai do investimento: valor negativo.")
        if (self.native_amount is None) != (self.native_currency is None):
            raise ValueError("Valor original exige moeda, e vice-versa.")
        fx = (self.fx_rate, self.fx_source, self.fx_date)
        if any(part is None for part in fx) != all(part is None for part in fx):
            raise ValueError("Câmbio exige taxa, fonte e data.")
        return self


class MovementOut(BaseModel):
    id: int
    account_id: int
    asset_id: int | None
    posted_on: date
    kind: MovementKind
    description: str | None
    quantity: str | None
    amount_cents: Cents | None
    native_amount: str | None
    native_currency: QuoteCurrency | None
    fee_cents: Cents | None
    fx_rate: str | None
    fx_source: FxSource | None
    fx_date: date | None
    brl_quality: BrlQuality | None
    linked_movement_id: int | None
    transfer_id: int | None
    external_namespace: str | None
    external_id: str | None
    batch_key: str | None


class MovementPage(BaseModel):
    items: list[MovementOut]
    total: int
    limit: int
    offset: int


class PriceIn(Strict):
    asset_id: StrictInt
    date: date
    price: DecimalText
    currency: QuoteCurrency
    source: PriceSource

    _source = field_validator("source")(not_none)


class PriceOut(BaseModel):
    asset_id: int
    date: date
    source: PriceSource
    price: str
    currency: QuoteCurrency
    fetched_at: str


class Totals(BaseModel):
    guardado_cents: Cents | None
    guardado_reason: str | None
    guardado_unknown_count: int
    vale_hoje_cents: Cents | None
    vale_hoje_reason: str | None
    rendeu_cents: Cents | None


class AccountSummary(Totals):
    account_id: int
    name: str
    custodian: str | None
    currency: Currency
    positions_as_of: date | None
    quality: PositionQuality | None


class KindSummary(BaseModel):
    kind: AssetKind
    vale_hoje_cents: Cents | None
    vale_hoje_reason: str | None


class SummaryOut(BaseModel):
    as_of: date
    total: Totals
    accounts: list[AccountSummary]
    kinds: list[KindSummary]


class HistoryPoint(BaseModel):
    as_of: date
    source: Literal["positions", "month_close"]
    summary: SummaryOut


class StakingIncome(BaseModel):
    month_cents: Cents | None
    year_cents: Cents | None
    last_on: date | None
    source: Literal["okx:csv:funding"] = "okx:csv:funding"


class OverviewOut(BaseModel):
    summary: SummaryOut
    positions: list[CurrentPositionOut]
    assets: list[AssetOut]
    history: list[HistoryPoint]
    staking: StakingIncome
    manual_balances: list[ManualBalanceRevision]
