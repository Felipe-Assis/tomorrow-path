"""Transferências propostas em leitura e confirmadas por ação explícita."""

from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.db import write_tx
from app.models.money_links import TransferIn, TransferOut, TransferSuggestion, TransferView
from app.routers.money_core import Db
from app.services.money import transfers

router = APIRouter(prefix="/api/money", tags=["money"])


@router.get("/transfer-suggestions")
def suggestions(
    con: Db,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[TransferSuggestion]:
    return transfers.suggestions(con, limit, offset)


@router.get("/transfers")
def listed(
    con: Db,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[TransferView]:
    return transfers.list_transfers(con, limit, offset)


@router.post("/transfers", status_code=201)
def confirm(body: TransferIn, con: Db) -> TransferOut:
    with write_tx(con):
        return transfers.confirm(con, body)


@router.delete("/transfers/{transfer_id}", status_code=204)
def unlink(transfer_id: int, con: Db, expected_revision: Annotated[int, Query(ge=1)]) -> Response:
    with write_tx(con):
        transfers.unlink(con, transfer_id, expected_revision)
    return Response(status_code=204)
