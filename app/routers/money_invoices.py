"""Rotas de fatura e parcelas (03 §6)."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.db import write_tx
from app.models.money import Month
from app.models.money_links import (
    InstallmentOut,
    InvoiceIn,
    InvoiceOut,
    InvoicePatch,
    PurchaseOut,
    PurchasePatch,
)
from app.routers.money_core import Db
from app.routers.time_habits import Today
from app.services.money import installments, invoices, statement_transfers
from app.services.money.free import FreeToday, free_today

router = APIRouter(prefix="/api/money", tags=["money"])


@router.get("/invoices")
def list_invoices(
    con: Db,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> list[InvoiceOut]:
    return invoices.list_invoices(con, limit, offset)


@router.get("/invoices/{invoice_id}")
def get_invoice(invoice_id: int, con: Db) -> InvoiceOut:
    return invoices.get_invoice(con, invoice_id)


@router.post("/invoices", status_code=201)
def create_invoice(body: InvoiceIn, con: Db) -> InvoiceOut:
    with write_tx(con):
        return invoices.create_invoice(con, body)


@router.patch("/invoices/{invoice_id}")
def update_invoice(invoice_id: int, body: InvoicePatch, con: Db) -> InvoiceOut:
    with write_tx(con):
        result = invoices.update_invoice(con, invoice_id, body)
        # Com outro total, as compras podem deixar de explicar a fatura.
        statement_transfers.restore_undetailed(con)
        return result


@router.get("/installments")
def list_installments(
    con: Db, start: Annotated[Month, Query(alias="from")], end: Annotated[Month, Query(alias="to")]
) -> list[InstallmentOut]:
    return installments.list_installments(con, start, end)


@router.get("/installment-purchases")
def list_purchases(
    con: Db, account_id: Annotated[int | None, Query(ge=1)] = None
) -> list[PurchaseOut]:
    return installments.list_purchases(con, account_id)


@router.patch("/installment-purchases/{purchase_id}")
def update_purchase(purchase_id: int, body: PurchasePatch, con: Db) -> PurchaseOut:
    with write_tx(con):
        return installments.update_purchase(con, purchase_id, body)


@router.get("/free-today")
def get_free_today(con: Db, today: Today) -> FreeToday | None:
    """Livre de verdade de hoje; nulo sem conta corrente em real (o Hoje traz o mesmo campo)."""
    return free_today(con, today)
