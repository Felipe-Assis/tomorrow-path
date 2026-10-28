from typing import Literal

from fastapi import APIRouter, Request

from app.routers.goals import Database, Id
from app.routers.imports import RAW_BODY, read_body
from app.services.goals import list_import, store
from core.goals import model as m

router = APIRouter(prefix="/api/lists", tags=["lists"])


@router.get("")
def index(con: Database) -> list[m.FiniteList]:
    return store.list_lists(con)


@router.post("", status_code=201)
def create(body: m.ListCreate, con: Database) -> m.FiniteList:
    return store.create_list(con, body)


@router.get("/{list_id}")
def detail(list_id: Id, con: Database) -> m.ListDetail:
    con.execute("BEGIN")
    return store.list_detail(con, list_id)


@router.patch("/{list_id}")
def patch(list_id: Id, body: m.ListPatch, con: Database) -> m.FiniteList:
    return store.patch_list(con, list_id, body)


@router.post("/{list_id}/items", status_code=201)
def create_item(list_id: Id, body: m.ListItemCreate, con: Database) -> m.ListItem:
    return store.create_item(con, list_id, body)


@router.patch("/{list_id}/items/{item_id}")
def patch_item(list_id: Id, item_id: Id, body: m.ListItemPatch, con: Database) -> m.ListItem:
    return store.patch_item(con, list_id, item_id, body)


@router.delete("/{list_id}/items/{item_id}", status_code=204)
def delete_item(
    list_id: Id, item_id: Id, con: Database, confirm_scope_change: bool = False
) -> None:
    store.delete_item(con, list_id, item_id, confirm_scope_change)


@router.post("/{list_id}/import", openapi_extra=RAW_BODY)
async def import_file(
    list_id: Id,
    request: Request,
    con: Database,
    state: Literal["quero", "concluido"] = "quero",
) -> m.ListImportResult:
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    return list_import.import_csv(con, list_id, content, state)


@router.post("/{list_id}/import/preview", openapi_extra=RAW_BODY)
async def preview_import(list_id: Id, request: Request, con: Database) -> m.ListImportPreview:
    content = await read_body(request, request.app.state.settings.import_max_bytes)
    return list_import.preview_csv(con, list_id, content)


@router.delete("/{list_id}/import/{batch}")
def undo_import(list_id: Id, batch: str, con: Database) -> m.ListImportUndo:
    return list_import.undo_import(con, list_id, batch)
