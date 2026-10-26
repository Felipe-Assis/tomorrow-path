"""Movimentações (ADR-11 item 4): tipos fechados, valor em reais nulo quando o arquivo não traz.

`imposto retido` liga-se ao provento do mesmo dia, conta e ativo; sem provento, é recusado.
Um lote de arquivo substitui o lote anterior de mesma chave (ADR-11 item 10).
"""

import sqlite3
from collections.abc import Callable, Iterable

from app.errors import api_error
from app.models.investments import MovementIn, MovementOut, MovementPage
from app.services.investments.assets import active_asset_or_422
from app.services.investments.positions import investment_account_or_422
from app.services.money import fetch_one
from core.imports.investment_rows import AssetRef, MovementRow
from core.investments.types import MovementKind

COLUMNS = (
    "account_id",
    "asset_id",
    "posted_on",
    "kind",
    "description",
    "quantity",
    "amount_cents",
    "native_amount",
    "native_currency",
    "fee_cents",
    "fx_rate",
    "fx_source",
    "fx_date",
    "brl_quality",
    "linked_movement_id",
    "external_namespace",
    "external_id",
    "batch_key",
)
_INSERT = (
    f"INSERT INTO investment_movement({', '.join(COLUMNS)})"
    f" VALUES ({', '.join('?' for _ in COLUMNS)})"
)


def to_out(row: sqlite3.Row) -> MovementOut:
    return MovementOut.model_validate(dict(row))


def get_movement(con: sqlite3.Connection, movement_id: int) -> MovementOut:
    row = fetch_one(con, "SELECT * FROM investment_movement WHERE id = ?", movement_id)
    if row is None:
        raise api_error(404, "not_found", "Movimentação não encontrada.")
    return to_out(row)


def list_movements(
    con: sqlite3.Connection,
    *,
    account_id: int | None,
    month: str | None,
    kind: MovementKind | None,
    limit: int,
    offset: int,
) -> MovementPage:
    clauses: list[str] = []
    params: list[object] = []
    if account_id is not None:
        clauses.append("account_id = ?")
        params.append(account_id)
    if month is not None:
        clauses.append("substr(posted_on, 1, 7) = ?")
        params.append(month)
    if kind is not None:
        clauses.append("kind = ?")
        params.append(kind)
    where = f" WHERE {' AND '.join(clauses)}" if clauses else ""
    total = con.execute(f"SELECT COUNT(*) FROM investment_movement{where}", params).fetchone()[0]
    rows = con.execute(
        f"SELECT * FROM investment_movement{where} ORDER BY posted_on, id LIMIT ? OFFSET ?",
        (*params, limit, offset),
    )
    return MovementPage(
        items=[to_out(row) for row in rows], total=total, limit=limit, offset=offset
    )


def _dividend_id(
    con: sqlite3.Connection, *, account_id: int, asset_id: int | None, posted_on: str
) -> int:
    if asset_id is None:
        raise api_error(422, "dividend_missing", "Imposto retido precisa do ativo do provento.")
    row = fetch_one(
        con,
        "SELECT id FROM investment_movement WHERE account_id = ? AND asset_id = ?"
        " AND posted_on = ? AND kind = 'rendimento' ORDER BY id LIMIT 1",
        account_id,
        asset_id,
        posted_on,
    )
    if row is None:
        raise api_error(422, "dividend_missing", "Não há provento do mesmo dia e ativo.")
    return int(row["id"])


def _insert(con: sqlite3.Connection, values: dict[str, object]) -> int:
    if (
        values.get("external_id") is not None
        and not str(values.get("external_namespace") or "").strip()
    ):
        raise api_error(
            422, "external_namespace_required", "ID externo exige a identificação da fonte."
        )
    if values["kind"] == MovementKind.imposto_retido:
        values["linked_movement_id"] = _dividend_id(
            con,
            account_id=int(str(values["account_id"])),
            asset_id=values["asset_id"] if isinstance(values["asset_id"], int) else None,
            posted_on=str(values["posted_on"]),
        )
    try:
        cursor = con.execute(_INSERT, tuple(values.get(column) for column in COLUMNS))
    except sqlite3.IntegrityError as error:
        if "UNIQUE" in str(error):
            raise api_error(409, "movement_exists", "Essa movimentação já foi gravada.") from None
        raise
    assert cursor.lastrowid is not None
    return cursor.lastrowid


def create_movement(con: sqlite3.Connection, body: MovementIn) -> MovementOut:
    investment_account_or_422(con, body.account_id)
    if body.asset_id is not None:
        active_asset_or_422(con, body.asset_id)
    values = body.model_dump()
    values["posted_on"] = body.posted_on.isoformat()
    values["fx_date"] = body.fx_date.isoformat() if body.fx_date else None
    return get_movement(con, _insert(con, values))


def replace_batch(
    con: sqlite3.Connection,
    *,
    account_id: int,
    batch_key: str,
    rows: Iterable[MovementRow],
    resolve: Callable[[AssetRef], int],
    external_namespace: str | None = None,
) -> int:
    con.execute(
        "DELETE FROM investment_movement WHERE account_id = ? AND batch_key = ?",
        (account_id, batch_key),
    )
    # O provento entra antes do imposto retido do mesmo dia, para a ligação existir.
    ordered = sorted(rows, key=lambda row: (row.posted_on, row.kind is MovementKind.imposto_retido))
    count = 0
    for row in ordered:
        fx = row.fx
        _insert(
            con,
            {
                "account_id": account_id,
                "asset_id": resolve(row.asset) if row.asset is not None else None,
                "posted_on": row.posted_on.isoformat(),
                "kind": str(row.kind),
                "description": row.description,
                "quantity": row.quantity,
                "amount_cents": row.amount_cents,
                "native_amount": row.native_amount,
                "native_currency": str(row.native_currency) if row.native_currency else None,
                "fee_cents": row.fee_cents,
                "fx_rate": fx.rate if fx else None,
                "fx_source": str(fx.source) if fx else None,
                "fx_date": fx.date.isoformat() if fx else None,
                "brl_quality": str(row.brl_quality) if row.brl_quality else None,
                "external_namespace": external_namespace,
                "external_id": row.external_id,
                "batch_key": batch_key,
            },
        )
        count += 1
    return count
