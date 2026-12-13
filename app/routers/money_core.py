"""Rotas de contas, categorias e lançamentos (03 §6, `/money/*`). HTTP e validação; sem fórmula."""

import sqlite3
from collections.abc import Iterator
from contextlib import closing
from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request

from app.db import get_conn, write_tx
from app.models.money import (
    AccountIn,
    AccountOut,
    AccountPatch,
    CategoryIn,
    CategoryOut,
    CategoryPatch,
    OpeningPreviewOut,
    TransactionCreated,
    TransactionIn,
    TransactionOut,
    TransactionPage,
    TransactionPatch,
)
from app.models.money_duplicates import (
    DuplicateDecisionIn,
    DuplicateDecisionOut,
    DuplicatesOut,
)
from app.models.money_quick import QuickResolveIn, QuickResolveOut
from app.services.money import accounts, categories, duplicates, quick_resolution, transactions
from core.money.types import ReviewState

router = APIRouter(prefix="/api/money", tags=["money"])


def db(request: Request) -> Iterator[sqlite3.Connection]:
    with closing(get_conn(request.app.state.settings.app_db_path)) as con:
        yield con


Db = Annotated[sqlite3.Connection, Depends(db)]


@router.get("/accounts")
def list_accounts(con: Db) -> list[AccountOut]:
    return accounts.list_accounts(con)


@router.post("/accounts", status_code=201)
def create_account(body: AccountIn, con: Db) -> AccountOut:
    with write_tx(con):
        return accounts.create_account(con, body)


@router.patch("/accounts/{account_id}")
def update_account(account_id: int, body: AccountPatch, con: Db) -> AccountOut:
    with write_tx(con):
        return accounts.update_account(con, account_id, body)


@router.get("/accounts/{account_id}/opening-preview")
def opening_preview(account_id: int, opening_date: date, con: Db) -> OpeningPreviewOut:
    return accounts.opening_preview(con, account_id, opening_date)


@router.get("/categories")
def list_categories(con: Db) -> list[CategoryOut]:
    return categories.list_categories(con)


@router.post("/categories", status_code=201)
def create_category(body: CategoryIn, con: Db) -> CategoryOut:
    with write_tx(con):
        return categories.create_category(con, body)


@router.patch("/categories/{category_id}")
def update_category(category_id: int, body: CategoryPatch, con: Db) -> CategoryOut:
    with write_tx(con):
        return categories.update_category(con, category_id, body)


@router.get("/transactions")
def list_transactions(
    con: Db,
    month: Annotated[str | None, Query(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")] = None,
    account_id: Annotated[int | None, Query(ge=1)] = None,
    category_id: Annotated[int | None, Query(ge=1)] = None,
    review_state: ReviewState | None = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 200,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> TransactionPage:
    return transactions.list_transactions(
        con,
        month=month,
        account_id=account_id,
        category_id=category_id,
        review_state=review_state,
        limit=limit,
        offset=offset,
    )


@router.post("/transactions", status_code=201)
def create_transaction(body: TransactionIn, con: Db) -> TransactionCreated:
    with write_tx(con):
        return transactions.create_transaction(con, body)


@router.patch("/transactions/{transaction_id}")
def update_transaction(transaction_id: int, body: TransactionPatch, con: Db) -> TransactionOut:
    with write_tx(con):
        return transactions.update_transaction(con, transaction_id, body)


@router.post("/transactions/resolve-quick")
def resolve_quick(body: QuickResolveIn, con: Db) -> QuickResolveOut:
    with write_tx(con):
        return quick_resolution.resolve_quick(con, body)


@router.get("/duplicates")
def list_duplicates(
    con: Db,
    limit: Annotated[int, Query(ge=1, le=50)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> DuplicatesOut:
    return duplicates.list_duplicates(con, limit, offset)


@router.post("/duplicates/decisions", status_code=201)
def decide_duplicate(body: DuplicateDecisionIn, con: Db) -> DuplicateDecisionOut:
    with write_tx(con):
        return duplicates.decide(con, body)


@router.delete("/duplicates/decisions/{decision_id}", status_code=204)
def undo_duplicate(decision_id: int, con: Db) -> None:
    with write_tx(con):
        duplicates.undo(con, decision_id)
