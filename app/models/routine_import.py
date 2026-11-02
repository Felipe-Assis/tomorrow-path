"""Contratos da carga de rotina por planilha (R-1)."""

from datetime import datetime
from typing import Literal

from pydantic import BaseModel

RowStatus = Literal["ok", "ja_existe", "erro"]


class RowError(BaseModel):
    field: str
    message: str


class PreviewRow(BaseModel):
    line: int
    title: str
    status: RowStatus
    error: RowError | None = None


class SheetPreview(BaseModel):
    rows: list[PreviewRow]
    ok: int
    ja_existe: int
    erro: int


class RoutinePreview(BaseModel):
    tarefas: SheetPreview
    habitos: SheetPreview
    metas: SheetPreview
    areas_novas: list[str]
    erros: int
    preview_sha256: str


class RoutineImportResult(BaseModel):
    batch_id: int | None
    areas: int
    tarefas: int
    habitos: int
    metas: int
    ja_existiam: int


class RoutineBatch(BaseModel):
    id: int
    created_at: datetime
    areas: int
    tarefas: int
    habitos: int
    metas: int
    undone_at: datetime | None


class RoutineUndoResult(BaseModel):
    removed: int
