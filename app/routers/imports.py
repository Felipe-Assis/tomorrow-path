"""Rotas `/api/imports` (03 §6): upload, prévia, decisão por linha, commit, undo e descarte.

O upload chega como corpo bruto `application/octet-stream` com os parâmetros na query
(decisão da WP 1.2: sem dependência de multipart). O nome do arquivo é só texto exibido e é
validado antes de qualquer uso (03 §8; GC §6): caminho UNC, unidade ou separador é recusado.
O limite de tamanho vale pelo `Content-Length` e de novo durante a leitura em stream.
"""

from contextlib import closing
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Query, Request, Response

from app.db import get_conn, write_tx
from app.errors import ApiError, api_error
from app.jobs.queue import JobRun
from app.models.import_profiles import InspectionOut
from app.models.imports import (
    AccountStatementIn,
    BatchOut,
    BatchPreview,
    CardStatementIn,
    CategoryHintOut,
    CommitIn,
    PreviewAccepted,
    RowDecisionIn,
    RowOut,
    UndoIn,
    UndoPreviewOut,
)
from app.routers.money_core import Db
from app.services.imports import account_statement, batches, profiles
from app.services.money import fetch_one
from core.imports.inter_account import is_inter_account
from core.imports.tabular import TabularError, guess_mapping, inspect
from core.money.types import Source

router = APIRouter(prefix="/api/imports", tags=["imports"])
FORBIDDEN_IN_NAME = frozenset('\\/:*?"<>|')
RAW_BODY = {
    "requestBody": {
        "required": True,
        "content": {"application/octet-stream": {"schema": {"type": "string", "format": "binary"}}},
    }
}


def safe_display_name(filename: str) -> str:
    name = filename.strip()
    if (
        not name
        or len(name) > 120
        or name in (".", "..")
        or any(ch in FORBIDDEN_IN_NAME or ord(ch) < 32 for ch in name)
    ):
        raise api_error(400, "invalid_filename", "Nome de arquivo inválido.")
    return name


async def read_body(request: Request, limit: int) -> bytes:
    too_large = api_error(413, "upload_too_large", "O arquivo passa do tamanho permitido.")
    declared = request.headers.get("content-length")
    if declared is not None and declared.isdigit() and int(declared) > limit:
        raise too_large
    content = bytearray()
    async for chunk in request.stream():
        content += chunk
        if len(content) > limit:
            raise too_large
    if not content:
        raise api_error(400, "upload_empty", "O arquivo está vazio.")
    return bytes(content)


@router.post("/inspect", openapi_extra=RAW_BODY)
async def inspect_file(
    request: Request,
    filename: Annotated[str, Query(min_length=1, max_length=255)],
    sheet: Annotated[str | None, Query(min_length=1, max_length=255)] = None,
    header_row: int | None = None,
) -> InspectionOut:
    safe_display_name(filename)
    settings = request.app.state.settings
    content = await read_body(request, settings.import_max_bytes)
    statement = is_inter_account(content)
    if statement:
        account_statement.check(content)
    try:
        inspection = inspect(content, sheet=sheet, header_row=header_row)
    except TabularError as error:
        raise api_error(422, error.code, "Não foi possível ler a planilha.") from None
    with closing(get_conn(settings.app_db_path)) as con:
        matches = profiles.recognize(con, content, inspection)
    return InspectionOut(
        inspection=inspection,
        profiles=matches,
        guess_mapping=guess_mapping(inspection),
        statement="inter_conta" if statement else None,
    )


@router.post(
    "/preview", status_code=202, responses={413: {"model": ApiError}}, openapi_extra=RAW_BODY
)
async def create_preview(
    request: Request,
    account_id: Annotated[int, Query(ge=1)],
    fmt: Annotated[Source, Query(alias="format")],
    filename: Annotated[str, Query(min_length=1, max_length=255)],
    profile_id: Annotated[int | None, Query(ge=1)] = None,
    cutoff_on: date | None = None,
) -> PreviewAccepted:
    name = safe_display_name(filename)
    settings = request.app.state.settings
    content = await read_body(request, settings.import_max_bytes)
    with closing(get_conn(settings.app_db_path)) as con:
        with write_tx(con):
            created = batches.create_preview(
                con,
                account_id=account_id,
                fmt=fmt,
                display_name=name,
                content=content,
                profile_id=profile_id,
                cutoff_on=cutoff_on,
            )
        batch_id = created.batch_id
        if created.reused and not batches.needs_parse(con, batch_id):
            row = fetch_one(con, "SELECT job_id FROM import_batch WHERE id = ?", batch_id)
            job_id = None if row is None else row["job_id"]
            return PreviewAccepted(batch_id=batch_id, job_id=job_id, reused=True)

        def work(run: JobRun) -> int:
            run.stage("leitura")
            return batches.parse_batch(run.path, batch_id)

        job_id = request.app.state.jobs.submit("import_parse", str(batch_id), work)
        with write_tx(con):
            batches.set_job(con, batch_id, job_id)
    # Lote reaproveitado cuja leitura parou no meio: mesmo lote, leitura de novo.
    return PreviewAccepted(batch_id=batch_id, job_id=job_id, reused=created.reused)


@router.get("")
def list_batches(con: Db) -> list[BatchOut]:
    return batches.list_batches(con)


@router.get("/{batch_id}")
def get_preview(
    batch_id: int,
    con: Db,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> BatchPreview:
    return batches.list_rows(con, batch_id, limit=limit, offset=offset)


@router.get("/batches/{batch_id}/category-hints")
def category_hints(batch_id: int, con: Db) -> list[CategoryHintOut]:
    return batches.category_hints(con, batch_id)


@router.patch("/{batch_id}/rows/{row_number}")
def decide_row(batch_id: int, row_number: int, body: RowDecisionIn, con: Db) -> RowOut:
    with write_tx(con):
        return batches.decide_row(
            con,
            batch_id,
            row_number,
            decision=body.decision,
            transaction_id=body.transaction_id,
            expected_revision=body.expected_revision,
        )


@router.post("/{batch_id}/commit")
def commit_batch(batch_id: int, body: CommitIn, request: Request, con: Db) -> BatchOut:
    with write_tx(con):
        return batches.commit_batch(
            con,
            batch_id,
            expected_revision=body.expected_revision,
            historical=body.historical,
            db_path=request.app.state.settings.app_db_path,
        )


@router.patch("/{batch_id}/card-statement")
def confirm_card_statement(batch_id: int, body: CardStatementIn, con: Db) -> BatchOut:
    with write_tx(con):
        return batches.confirm_card_statement(
            con,
            batch_id,
            expected_revision=body.expected_revision,
            competence_month=body.competence_month,
            closes_on=body.closes_on,
        )


@router.patch("/{batch_id}/account-statement")
def configure_account_statement(batch_id: int, body: AccountStatementIn, con: Db) -> BatchOut:
    with write_tx(con):
        return batches.configure_statement(
            con,
            batch_id,
            expected_revision=body.expected_revision,
            holder_name=body.holder_name,
            choices=body.choices,
        )


@router.post("/{batch_id}/undo-preview")
def undo_preview(batch_id: int, con: Db) -> UndoPreviewOut:
    return batches.undo_preview(con, batch_id)


@router.post("/{batch_id}/undo")
def undo_batch(batch_id: int, body: UndoIn, con: Db) -> BatchOut:
    with write_tx(con):
        return batches.undo_batch(con, batch_id, expected_revision=body.expected_revision)


@router.delete("/{batch_id}/preview", status_code=204)
def discard_preview(batch_id: int, con: Db) -> Response:
    with write_tx(con):
        batches.discard_preview(con, batch_id)
    return Response(status_code=204)
