"""DriveWealth em memória; substituir o mês e gravar etiquetas na mesma transação."""

import sqlite3
from dataclasses import replace

from app.errors import api_error
from app.models.investment_imports import InitialCostIn
from app.models.investments import MovementIn, MovementOut
from app.services.imports.readers import ReaderError
from app.services.investments import BatchResult, apply_batch, checked_write
from app.services.investments.assets import active_asset_or_422
from app.services.investments.movements import create_movement
from app.services.investments.positions import investment_account_or_422
from app.services.investments.valuation import fx_quote
from app.services.settings import record_read
from core.imports.investment_rows import AssetRef, InvestmentRow, MovementRow, PositionRow, PriceRow
from core.imports.pdf import PdfReadError, extract_pdf
from core.imports.pdf.drivewealth import DriveWealthBatch
from core.investments.decimals import decimal_sum
from core.investments.types import AssetKind, BrlQuality, FxSource, MovementKind, QuoteCurrency
from core.investments.valuation import FxQuote, value_in_brl


def check_account(con: sqlite3.Connection, account_id: int) -> None:
    account = investment_account_or_422(con, account_id)
    if account["custodian"] != "DriveWealth" or account["currency"] != "USD":
        raise api_error(422, "drivewealth_account_required", "Escolha a conta do Inter em dólar.")


def preview_import(content: bytes) -> DriveWealthBatch:
    try:
        document = extract_pdf(content)
    except PdfReadError as error:
        raise ReaderError(error.code) from None
    if not isinstance(document, DriveWealthBatch):
        raise ReaderError("drivewealth_layout_unknown")
    return document


def classifications_required(
    con: sqlite3.Connection, document: DriveWealthBatch
) -> tuple[str, ...]:
    return tuple(
        dict.fromkeys(
            row.asset.symbol
            for row in document.rows
            if isinstance(row, (PositionRow, MovementRow))
            and row.asset is not None
            and row.asset.kind != AssetKind.moeda
            and row.asset.symbol is not None
            and con.execute(
                "SELECT 1 FROM asset WHERE market='eua' AND symbol=? AND archived_at IS NULL",
                (row.asset.symbol,),
            ).fetchone()
            is None
        )
    )


def net_dividends(document: DriveWealthBatch) -> str:
    return (
        decimal_sum([r.native_amount for r in document.rows if isinstance(r, MovementRow)])
        or "0.00"
    )


def commit_import(
    con: sqlite3.Connection,
    *,
    account_id: int,
    document: DriveWealthBatch,
    classifications: dict[str, AssetKind],
    difference_confirmed: bool,
) -> BatchResult:
    with checked_write(con):
        check_account(con, account_id)
        if document.difference_cents and not difference_confirmed:
            raise api_error(
                409,
                "drivewealth_difference_confirmation_required",
                "Confira a diferença entre o resumo e as posições antes de importar.",
            )
        required = classifications_required(con, document)
        if any(symbol not in classifications for symbol in required):
            raise api_error(
                409,
                "drivewealth_classification_required",
                "Informe o tipo de cada investimento novo, incluindo os REITs.",
            )
        if any(
            kind not in (AssetKind.acao, AssetKind.etf, AssetKind.reit)
            for kind in classifications.values()
        ):
            raise api_error(
                422, "drivewealth_classification_invalid", "Tipo de investimento inválido."
            )
        refs: dict[AssetRef, AssetRef] = {}
        rows: list[InvestmentRow] = []
        for row in document.rows:
            if not isinstance(row, (PositionRow, MovementRow, PriceRow)) or row.asset is None:
                raise api_error(400, "drivewealth_layout_unknown", "O layout do extrato mudou.")
            if row.asset not in refs:
                kind = classifications.get(row.asset.symbol or "", row.asset.kind)
                refs[row.asset] = (
                    replace(row.asset, kind=kind) if row.asset.symbol in required else row.asset
                )
            row = replace(row, asset=refs[row.asset])
            if isinstance(row, (PositionRow, MovementRow)):
                on = row.as_of if isinstance(row, PositionRow) else row.posted_on
                fx = fx_quote(con, QuoteCurrency.USD, on)
                value = value_in_brl(
                    value_native=row.value_native
                    if isinstance(row, PositionRow)
                    else row.native_amount,
                    currency=QuoteCurrency.USD,
                    fx=fx,
                    estimated=True,
                )
                if isinstance(row, PositionRow):
                    row = replace(row, fx=fx, value_cents=value.value_cents)
                else:
                    row = replace(
                        row,
                        fx=fx,
                        amount_cents=value.value_cents,
                        brl_quality=BrlQuality.estimado if value.value_cents is not None else None,
                    )
            rows.append(row)
        for row in rows:
            if isinstance(row, PositionRow) and row.situation == "livre":
                # O saldo manual sem situação é a reserva desta foto, não outra parte dela.
                con.execute(
                    "DELETE FROM position WHERE account_id=? AND as_of=? AND venue=?"
                    " AND situation='' AND origin='manual' AND asset_id IN"
                    " (SELECT id FROM asset WHERE market=? AND symbol=? AND archived_at IS NULL)",
                    (
                        account_id,
                        row.as_of.isoformat(),
                        row.venue,
                        row.asset.market,
                        row.asset.symbol,
                    ),
                )
        result = apply_batch(
            con,
            account_id=account_id,
            batch_key=f"drivewealth:{document.period_key}",
            rows=rows,
            external_namespace="drivewealth:v1",
            manage_transaction=False,
        )
        record_read(con, "inter", "arquivo")
        return result


def initial_cost(con: sqlite3.Connection, body: InitialCostIn) -> MovementOut:
    with checked_write(con):
        check_account(con, body.account_id)
        asset = active_asset_or_422(con, body.asset_id)
        if asset["market"] != "eua" or asset["quote_currency"] != "USD":
            raise api_error(
                422, "drivewealth_asset_required", "Escolha um investimento em dólar dos EUA."
            )
        if con.execute(
            "SELECT 1 FROM investment_movement WHERE account_id=? AND asset_id=?"
            " AND external_namespace='drivewealth:initial-cost'",
            (body.account_id, body.asset_id),
        ).fetchone():
            raise api_error(
                409, "drivewealth_initial_cost_exists", "O custo inicial já foi informado."
            )
        fx = FxQuote(body.fx_rate, FxSource.ptax, body.fx_date)
        value = value_in_brl(
            value_native=body.native_amount, currency=QuoteCurrency.USD, fx=fx, estimated=True
        )
        return create_movement(
            con,
            MovementIn(
                account_id=body.account_id,
                asset_id=body.asset_id,
                posted_on=body.posted_on,
                kind=MovementKind.entrada_de_dinheiro,
                description="Saldo inicial do relatório anual · estimado",
                native_amount=body.native_amount,
                native_currency=QuoteCurrency.USD,
                amount_cents=value.value_cents,
                brl_quality=BrlQuality.estimado,
                fx_rate=body.fx_rate,
                fx_source=FxSource.ptax,
                fx_date=body.fx_date,
                external_namespace="drivewealth:initial-cost",
                external_id=str(body.asset_id),
            ),
        )
