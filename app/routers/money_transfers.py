"""Transferências propostas em leitura e confirmadas por ação explícita."""

from typing import Annotated

from fastapi import APIRouter, Query, Response

from app.db import write_tx
from app.models.money_links import (
    InvoicePayment,
    InvoicePaymentsIn,
    TransferGroup,
    TransferGroupIn,
    TransferIn,
    TransferOut,
    TransferRef,
    TransferRefs,
    TransferSuggestion,
    TransferView,
)
from app.routers.money_core import Db
from app.services.money import statement_transfers, transfers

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
        result = transfers.confirm(con, body)
        # A fatura pode ter sido quitada por aqui: outro pagamento à espera dela volta a ser gasto.
        statement_transfers.restore_undetailed(con)
        return result


@router.delete("/transfers/{transfer_id}", status_code=204)
def unlink(transfer_id: int, con: Db, expected_revision: Annotated[int, Query(ge=1)]) -> Response:
    with write_tx(con):
        transfers.unlink(con, transfer_id, expected_revision)
        statement_transfers.restore_undetailed(con)
    return Response(status_code=204)


@router.get("/transfer-groups")
def groups(con: Db) -> list[TransferGroup]:
    return statement_transfers.list_groups(con)


@router.post("/transfer-groups/confirm", status_code=201)
def confirm_group(body: TransferGroupIn, con: Db) -> list[TransferRef]:
    with write_tx(con):
        return statement_transfers.confirm_group(con, body.other_account_id, body.legs)


@router.post("/transfers/undo", status_code=204)
def undo_transfers(body: TransferRefs, con: Db) -> Response:
    with write_tx(con):
        statement_transfers.undo_transfers(con, body.transfers)
    return Response(status_code=204)


@router.get("/invoice-payments")
def invoice_payments(con: Db) -> list[InvoicePayment]:
    return statement_transfers.list_payments(con)


@router.post("/invoice-payments/confirm", status_code=201)
def confirm_invoice_payments(body: InvoicePaymentsIn, con: Db) -> list[TransferRef]:
    with write_tx(con):
        return statement_transfers.confirm_payments(con, body.payments)
