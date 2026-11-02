"""Carga de rotina por planilha: modelo, prévia sem estado, confirmação e lotes (R-1)."""

from typing import Annotated

from fastapi import APIRouter, Path, Query, Request, Response

from app.errors import ApiError
from app.models.routine_import import (
    RoutineBatch,
    RoutineImportResult,
    RoutinePreview,
    RoutineUndoResult,
)
from app.routers.imports import RAW_BODY, read_body, safe_display_name
from app.routers.money_core import Db
from app.routers.time_habits import Today
from app.services import routine_import
from core.imports.routine_sheet import build_template

router = APIRouter(
    prefix="/api/routine-import",
    tags=["routine-import"],
    responses={413: {"model": ApiError}},
)
Filename = Annotated[str, Query(min_length=1, max_length=255)]
PreviewHash = Annotated[str, Query(pattern=r"^[0-9a-f]{64}$")]
XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"


@router.get("/template.xlsx", response_class=Response, responses={200: {"content": {XLSX: {}}}})
def template() -> Response:
    return Response(
        build_template(),
        media_type=XLSX,
        headers={"Content-Disposition": 'attachment; filename="modelo-rotina.xlsx"'},
    )


@router.post("/preview", openapi_extra=RAW_BODY)
async def preview(request: Request, con: Db, today: Today, filename: Filename) -> RoutinePreview:
    safe_display_name(filename)
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    return routine_import.preview_import(con, content, today)


@router.post("/commit", openapi_extra=RAW_BODY)
async def commit(
    request: Request, con: Db, today: Today, filename: Filename, preview_sha256: PreviewHash
) -> RoutineImportResult:
    safe_display_name(filename)
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    return routine_import.commit_import(con, content, preview_sha256, today)


@router.get("/batches")
def batches(con: Db) -> list[RoutineBatch]:
    return routine_import.list_batches(con)


@router.delete("/batches/{batch_id}")
def undo(con: Db, batch_id: Annotated[int, Path(ge=1)]) -> RoutineUndoResult:
    return routine_import.undo_batch(con, batch_id)
