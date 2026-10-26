"""Serviços de investimentos. Erros viram `api_error` plano `{code, message}` sem ecoar dados.

`apply_batch` é a porta dos leitores (1.14 B3, 1.15 OKX, V-8 DriveWealth): recebe as
`InvestmentRow` de um lote, resolve ou cria os ativos e grava posições, movimentações e
cotações numa transação. Reaplicar a mesma chave de lote substitui o anterior (ADR-11 item 10).
"""

import sqlite3
from collections.abc import Iterable
from dataclasses import dataclass

from app.db import write_tx
from app.services.investments import assets, movements, positions, valuation
from core.imports.investment_rows import (
    AssetRef,
    InvestmentRow,
    MovementRow,
    PositionRow,
    PriceRow,
)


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
) -> BatchResult:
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
    with write_tx(con):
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
