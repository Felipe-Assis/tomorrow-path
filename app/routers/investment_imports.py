"""Upload em memória; a confirmação relê os bytes e confere o contexto da prévia."""

import hashlib
import sqlite3
from datetime import date
from typing import Annotated, Literal

from fastapi import APIRouter, HTTPException, Query, Request
from pydantic import TypeAdapter, ValidationError

from app.errors import ApiError, api_error
from app.models.investment_imports import (
    DriveWealthPreview,
    ImportMovementPreview,
    InitialCostIn,
    InvestmentImportPreview,
    OkxImportResult,
)
from app.models.investments import MovementOut
from app.routers.imports import RAW_BODY, read_body, safe_display_name
from app.routers.money_core import Db
from app.services.imports import b3, drivewealth, okx
from app.services.imports.readers import ReaderError
from app.services.investments import BatchResult
from app.services.investments.positions import investment_account_or_422
from core.imports.b3_consolidado import ParsedInvestmentDocument
from core.imports.b3_movimentacao import ParsedAnnualDocument
from core.imports.investment_rows import MovementRow, PositionRow, PriceRow
from core.imports.okx_csv import OkxReadError
from core.investments.types import AssetKind

router = APIRouter(
    prefix="/api/investments/imports",
    tags=["investment-imports"],
    responses={413: {"model": ApiError}},
)
AccountId = Annotated[int, Query(ge=1)]
Filename = Annotated[str, Query(min_length=1, max_length=255)]
Month = Annotated[str, Query(pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")]
PreviewHash = Annotated[str, Query(pattern=r"^[0-9a-f]{64}$")]


def check_account(con: sqlite3.Connection, account_id: int, source: Literal["b3", "okx"]) -> None:
    account = investment_account_or_422(con, account_id)
    if source == "b3" and (account["custodian"] != "B3" or account["currency"] != "BRL"):
        raise api_error(
            422, "b3_account_required", "Escolha uma conta de investimento da B3 em reais."
        )
    if source == "okx" and account["custodian"] != "OKX":
        raise api_error(422, "okx_account_required", "Escolha uma conta de investimento da OKX.")


def preview_hash(content: bytes, source: str, account_id: int, month: str = "") -> str:
    # O mês e a conta também precisam ser os que a pessoa conferiu na prévia.
    context = f"investment-import-v1\0{source}\0{account_id}\0{month}\0".encode()
    return hashlib.sha256(context + content).hexdigest()


def check_hash(expected: str, actual: str) -> None:
    if expected != actual:
        raise api_error(
            409,
            "investment_preview_changed",
            "O arquivo ou os dados mudaram. Confira uma nova prévia.",
        )


def b3_preview_hash(
    content: bytes, account_id: int, month: str, document: ParsedInvestmentDocument
) -> str:
    # A resolução de ativos e a precedência podem mudar entre prévia e confirmação.
    state = hashlib.sha256(
        repr(
            (
                document.rows,
                document.warnings,
                document.skipped_rows if isinstance(document, ParsedAnnualDocument) else (),
            )
        ).encode()
    ).hexdigest()
    return preview_hash(content, f"b3:{state}", account_id, month)


def read_b3(content: bytes, month: str, *, confirmed: bool = False) -> ParsedInvestmentDocument:
    try:
        date.fromisoformat(month + "-01")
    except ValueError:
        raise api_error(
            422, "b3_month_invalid", "Informe um mês válido para o relatório."
        ) from None
    try:
        # O mês informado prevalece sobre o nome original; o leitor ainda confere as datas internas.
        return b3.preview_import(
            content,
            filename=f"{month}.xlsx",
            confirmed_month=month if confirmed else None,
        )
    except ReaderError as error:
        raise api_error(400, error.code, "Não foi possível ler o relatório da B3.") from None


@router.post("/b3/preview", openapi_extra=RAW_BODY)
async def preview_b3(
    request: Request, con: Db, account_id: AccountId, filename: Filename, month: Month
) -> InvestmentImportPreview:
    safe_display_name(filename)
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    check_account(con, account_id, "b3")
    document = read_b3(content, month)
    document = b3.prepare_document(con, account_id=account_id, document=document)
    return InvestmentImportPreview(
        source="b3",
        month=month,
        preview_sha256=b3_preview_hash(content, account_id, month, document),
        parser_version=document.parser_version,
        warnings=document.warnings,
        requires_confirmation=True,
        positions=tuple(row for row in document.rows if isinstance(row, PositionRow)),
        movements=tuple(
            ImportMovementPreview.model_validate(row)
            for row in document.rows
            if isinstance(row, MovementRow)
        ),
        prices=tuple(row for row in document.rows if isinstance(row, PriceRow)),
        years=document.years if isinstance(document, ParsedAnnualDocument) else (),
        skipped_rows=document.skipped_rows if isinstance(document, ParsedAnnualDocument) else (),
    )


@router.post("/b3/confirm", openapi_extra=RAW_BODY)
async def confirm_b3(
    request: Request,
    con: Db,
    account_id: AccountId,
    filename: Filename,
    month: Month,
    preview_sha256: PreviewHash,
    month_confirmed: bool = False,
) -> BatchResult:
    safe_display_name(filename)
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    if not month_confirmed:
        raise api_error(
            409, "b3_month_confirmation_required", "Confirme o mês do relatório antes de importar."
        )
    document = read_b3(content, month, confirmed=True)
    prepared = b3.prepare_document(con, account_id=account_id, document=document)
    check_hash(preview_sha256, b3_preview_hash(content, account_id, month, prepared))
    return b3.commit_import(
        con, account_id=account_id, document=document, expected_document=prepared
    )


def okx_error(error: OkxReadError) -> HTTPException:
    # A prévia e a confirmação recusam o mesmo arquivo com a mesma resposta.
    if error.code == "okx_id_conflict":
        # A divergência pode estar entre duas linhas do próprio arquivo, sem nada importado antes.
        return api_error(
            409,
            error.code,
            "O mesmo registro da OKX aparece com dados diferentes,"
            " no arquivo ou em uma importação anterior.",
        )
    return api_error(400, error.code, "Não foi possível ler o arquivo da OKX.")


@router.post("/okx/preview", openapi_extra=RAW_BODY)
async def preview_okx(
    request: Request, con: Db, account_id: AccountId, filename: Filename
) -> InvestmentImportPreview:
    safe_display_name(filename)
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    check_account(con, account_id, "okx")
    try:
        document = okx.preview_import(con, account_id=account_id, content=content)
    except OkxReadError as error:
        raise okx_error(error) from None
    return InvestmentImportPreview(
        source=document.source,
        preview_sha256=okx.preview_hash(content, account_id, document),
        parser_version=document.parser_version,
        warnings=document.warnings,
        movements=tuple(ImportMovementPreview.model_validate(row) for row in document.rows),
        internal_transfer_count=document.internal_transfer_count,
    )


@router.post("/okx/confirm", openapi_extra=RAW_BODY)
async def confirm_okx(
    request: Request,
    con: Db,
    account_id: AccountId,
    filename: Filename,
    preview_sha256: PreviewHash,
) -> OkxImportResult:
    safe_display_name(filename)
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    try:
        document = okx.import_okx(
            con, account_id=account_id, content=content, expected_sha256=preview_sha256
        )
    except OkxReadError as error:
        raise okx_error(error) from None
    return OkxImportResult(
        source=document.source, movements=len(document.rows), warnings=document.warnings
    )


def read_drivewealth(content: bytes):
    try:
        return drivewealth.preview_import(content)
    except ReaderError as error:
        raise api_error(
            400, error.code, "Não foi possível ler o extrato. Confira o título e o layout do PDF."
        ) from None


@router.post("/drivewealth/preview", openapi_extra=RAW_BODY)
async def preview_drivewealth(
    request: Request, con: Db, account_id: AccountId
) -> DriveWealthPreview:
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    drivewealth.check_account(con, account_id)
    document = read_drivewealth(content)
    return DriveWealthPreview(
        month=document.period_key,
        preview_sha256=preview_hash(content, "drivewealth", account_id),
        parser_version=document.parser_version,
        warnings=document.warnings,
        positions=tuple(r for r in document.rows if isinstance(r, PositionRow)),
        movements=tuple(
            ImportMovementPreview.model_validate(r)
            for r in document.rows
            if isinstance(r, MovementRow)
        ),
        prices=tuple(r for r in document.rows if isinstance(r, PriceRow)),
        ending_value_cents=document.ending_value_cents,
        holdings_value_cents=document.holdings_value_cents,
        difference_cents=document.difference_cents,
        net_dividends_native=drivewealth.net_dividends(document),
        classifications_required=drivewealth.classifications_required(con, document),
        unknown_activities=document.unknown_activities,
    )


@router.post("/drivewealth/confirm", openapi_extra=RAW_BODY)
async def confirm_drivewealth(
    request: Request,
    con: Db,
    account_id: AccountId,
    preview_sha256: PreviewHash,
    classifications: Annotated[str, Query(max_length=12000)] = "{}",
    difference_confirmed: bool = False,
) -> BatchResult:
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    check_hash(preview_sha256, preview_hash(content, "drivewealth", account_id))
    try:
        labels = TypeAdapter(dict[str, AssetKind]).validate_json(classifications)
    except ValidationError:
        raise api_error(
            422, "drivewealth_classification_invalid", "Tipo de investimento inválido."
        ) from None
    return drivewealth.commit_import(
        con,
        account_id=account_id,
        document=read_drivewealth(content),
        classifications=labels,
        difference_confirmed=difference_confirmed,
    )


@router.post("/drivewealth/initial-cost", status_code=201)
def create_initial_cost(body: InitialCostIn, con: Db) -> MovementOut:
    return drivewealth.initial_cost(con, body)
