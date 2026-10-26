from fastapi import APIRouter

from app.routers.goals import Database, Id
from app.services.goals import store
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
