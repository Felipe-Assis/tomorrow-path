"""Prévia dos arquivos de investimentos, sem UID ou registros internos de deduplicação."""

from datetime import date
from decimal import Decimal
from typing import Literal, Self

from pydantic import BaseModel, ConfigDict, StrictInt, model_validator

from app.models.investments import DecimalText
from app.models.money import Strict
from core.imports.b3_movimentacao import B3Issue
from core.imports.investment_rows import AssetRef, PositionRow, PriceRow
from core.imports.pdf.drivewealth import UnknownActivity
from core.investments.types import BrlQuality, MovementKind, QuoteCurrency
from core.investments.valuation import FxQuote


class ImportMovementPreview(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    kind: MovementKind
    posted_on: date
    asset: AssetRef | None
    quantity: str | None
    amount_cents: int | None
    brl_quality: BrlQuality | None
    native_amount: str | None
    native_currency: QuoteCurrency | None
    fee_cents: int | None
    fx: FxQuote | None


class InvestmentImportPreview(BaseModel):
    source: Literal["b3", "funding", "trading"]
    month: str | None = None
    preview_sha256: str
    parser_version: str
    warnings: tuple[str, ...]
    requires_confirmation: bool = False
    positions: tuple[PositionRow, ...] = ()
    movements: tuple[ImportMovementPreview, ...] = ()
    prices: tuple[PriceRow, ...] = ()
    years: tuple[int, ...] = ()
    skipped_rows: tuple[B3Issue, ...] = ()
    internal_transfer_count: int = 0


class OkxImportResult(BaseModel):
    source: Literal["funding", "trading"]
    movements: int
    warnings: tuple[str, ...]


class DriveWealthPreview(BaseModel):
    source: Literal["drivewealth"] = "drivewealth"
    month: str
    preview_sha256: str
    parser_version: str
    warnings: tuple[str, ...]
    positions: tuple[PositionRow, ...]
    movements: tuple[ImportMovementPreview, ...]
    prices: tuple[PriceRow, ...]
    ending_value_cents: int
    holdings_value_cents: int
    difference_cents: int
    net_dividends_native: str
    classifications_required: tuple[str, ...]
    unknown_activities: tuple[UnknownActivity, ...]


class InitialCostIn(Strict):
    account_id: StrictInt
    asset_id: StrictInt
    posted_on: date
    native_amount: DecimalText
    fx_rate: DecimalText
    fx_date: date

    @model_validator(mode="after")
    def valid_amounts(self) -> Self:
        if Decimal(self.native_amount) <= 0 or Decimal(self.fx_rate) <= 0:
            raise ValueError("Valor e câmbio precisam ser positivos.")
        if (
            Decimal(self.native_amount) * 100
            != (Decimal(self.native_amount) * 100).to_integral_value()
        ):
            raise ValueError("Informe centavos de dólar.")
        if self.fx_date > self.posted_on:
            raise ValueError("A data do câmbio não pode ser posterior ao custo.")
        return self
