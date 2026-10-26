"""Prévia dos arquivos de investimentos, sem UID ou registros internos de deduplicação."""

from datetime import date
from typing import Literal

from pydantic import BaseModel, ConfigDict

from core.imports.investment_rows import AssetRef, PositionRow, PriceRow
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


class OkxImportResult(BaseModel):
    source: Literal["funding", "trading"]
    movements: int
    warnings: tuple[str, ...]
