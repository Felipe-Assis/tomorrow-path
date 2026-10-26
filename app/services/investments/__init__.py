"""Serviços de investimentos. Erros viram `api_error` plano `{code, message}` sem ecoar dados.

`apply_batch` é a porta dos leitores (1.14 B3, 1.15 OKX, V-8 DriveWealth): recebe as
`InvestmentRow` de um lote, resolve ou cria os ativos e grava posições, movimentações e
cotações numa transação. Reaplicar a mesma chave de lote substitui o anterior (ADR-11 item 10).
"""

import sqlite3
from collections.abc import Iterable, Iterator
from contextlib import contextmanager, nullcontext
from dataclasses import dataclass
from datetime import date

from app.db import write_tx
from app.errors import api_error
from app.services.goals.portfolio_progress import snapshot_all
from app.services.investments import assets, movements, positions, valuation
from core.imports.investment_rows import (
    AssetRef,
    InvestmentRow,
    MovementRow,
    PositionRow,
    PriceRow,
)
from core.investments.decimals import NumericRangeError


@contextmanager
def numeric_errors() -> Iterator[None]:
    try:
        yield
    except NumericRangeError:
        raise api_error(
            422, "investment_value_out_of_range", "Valor fora da faixa permitida."
        ) from None


@contextmanager
def checked_write(con: sqlite3.Connection) -> Iterator[None]:
    with numeric_errors(), write_tx(con):
        yield
        # Uma gravação retroativa pode alterar também as avaliações posteriores.
        dates = con.execute(
            "SELECT as_of FROM position UNION SELECT date FROM price"
            " UNION SELECT posted_on FROM investment_movement"
        ).fetchall()
        for row in dates:
            valuation.summary(con, on=date.fromisoformat(row[0]))
        snapshot_all(con)


@dataclass(frozen=True, slots=True)
class BatchResult:
    assets_created: int
    positions: int
    movements: int
    prices: int


def apply_batch(
    con: sqlite3.Connection,
    *,
    account_id: int,
    batch_key: str,
    rows: Iterable[InvestmentRow],
    external_namespace: str | None = None,
    manage_transaction: bool = True,
) -> BatchResult:
    """Com False, o chamador deve envolver lote e metadados em `checked_write`."""
    if not manage_transaction and not con.in_transaction:
        raise ValueError("O lote exige uma transação ativa.")
    created = 0
    cache: dict[AssetRef, int] = {}

    def resolve(ref: AssetRef) -> int:
        nonlocal created
        if ref not in cache:
            asset_id, is_new = assets.resolve_asset(con, ref)
            cache[ref] = asset_id
            created += is_new
        return cache[ref]

    rows = list(rows)
    with checked_write(con) if manage_transaction else nullcontext():
        positions.investment_account_or_422(con, account_id)
        position_count = positions.replace_batch(
            con,
            account_id=account_id,
            batch_key=batch_key,
            rows=[row for row in rows if isinstance(row, PositionRow)],
            resolve=resolve,
        )
        movement_count = movements.replace_batch(
            con,
            account_id=account_id,
            batch_key=batch_key,
            rows=[row for row in rows if isinstance(row, MovementRow)],
            resolve=resolve,
            external_namespace=external_namespace,
        )
        price_count = valuation.replace_prices(
            con, [row for row in rows if isinstance(row, PriceRow)], resolve
        )
    return BatchResult(
        assets_created=created,
        positions=position_count,
        movements=movement_count,
        prices=price_count,
    )
