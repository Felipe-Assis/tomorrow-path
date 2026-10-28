"""Posições (ADR-11 item 3): fotos datadas e append-only, à mão ou vindas de um lote.

A posição à mão (conta dos EUA no MVP) tem origem `manual` e qualidade `medida`; repetir a
mesma foto (conta, ativo, data, venue, situação) substitui, outra data acrescenta. Um lote de
arquivo substitui o lote anterior de mesma chave em vez de somar (ADR-11 item 10).
"""

import sqlite3
from collections.abc import Callable, Iterable

from app.errors import api_error
from app.models.investments import ManualPositionIn, PositionOut
from app.services.investments.assets import active_asset_or_422
from app.services.money import fetch_one
from app.services.settings import record_read
from core.imports.investment_rows import AssetRef, PositionRow

COLUMNS = (
    "account_id",
    "asset_id",
    "as_of",
    "venue",
    "situation",
    "quantity",
    "value_native",
    "value_cents",
    "applied_cents",
    "fx_rate",
    "fx_source",
    "fx_date",
    "origin",
    "quality",
    "batch_key",
)
_UPSERT = (
    f"INSERT INTO position({', '.join(COLUMNS)}) VALUES ({', '.join('?' for _ in COLUMNS)})"
    " ON CONFLICT(account_id, asset_id, as_of, venue, situation) DO UPDATE SET "
    + ", ".join(f"{column} = excluded.{column}" for column in COLUMNS[5:])
    + ", value_source = NULL"
    + " WHERE excluded.origin <> 'calculada' OR position.origin = 'calculada'"
)


def to_out(row: sqlite3.Row) -> PositionOut:
    return PositionOut.model_validate(dict(row))


def investment_account_or_422(con: sqlite3.Connection, account_id: int) -> sqlite3.Row:
    row = fetch_one(con, "SELECT * FROM account WHERE id = ? AND archived_at IS NULL", account_id)
    if row is None:
        raise api_error(422, "account_unknown", "Conta não encontrada ou arquivada.")
    if row["kind"] != "investimento":
        raise api_error(422, "account_not_investment", "A conta não é de investimento.")
    return row


def list_history(con: sqlite3.Connection, account_id: int, asset_id: int) -> list[PositionOut]:
    rows = con.execute(
        "SELECT * FROM position WHERE account_id = ? AND asset_id = ?"
        " ORDER BY as_of, venue, situation",
        (account_id, asset_id),
    )
    return [to_out(row) for row in rows]


def _get(con: sqlite3.Connection, key: tuple[object, ...]) -> PositionOut:
    row = fetch_one(
        con,
        "SELECT * FROM position WHERE account_id = ? AND asset_id = ? AND as_of = ?"
        " AND venue = ? AND situation = ?",
        *key,
    )
    assert row is not None
    return to_out(row)


def put_manual(con: sqlite3.Connection, body: ManualPositionIn) -> PositionOut:
    investment_account_or_422(con, body.account_id)
    asset = active_asset_or_422(con, body.asset_id)
    key = (body.account_id, body.asset_id, body.as_of.isoformat(), body.venue, body.situation)
    con.execute(
        _UPSERT,
        (
            *key,
            body.quantity,
            body.value_native,
            body.value_cents,
            body.applied_cents,
            None,
            None,
            None,
            "manual",
            "medida",
            None,
        ),
    )
    if asset["market"] == "eua":
        record_read(con, "inter", "manual")
    return _get(con, key)


def replace_batch(
    con: sqlite3.Connection,
    *,
    account_id: int,
    batch_key: str,
    rows: Iterable[PositionRow],
    resolve: Callable[[AssetRef], int],
) -> int:
    prepared = []
    seen: set[tuple[object, ...]] = set()
    for row in rows:
        asset_id = resolve(row.asset)
        key = (asset_id, row.as_of.isoformat(), row.venue, row.situation)
        if key in seen:
            raise api_error(422, "position_duplicate", "O lote contém posições com a mesma chave.")
        seen.add(key)
        prepared.append((key, row))
    calculated_keys = {key for key, row in prepared if row.origin == "calculada"}
    previous = con.execute(
        "SELECT * FROM position WHERE account_id = ? AND batch_key = ?", (account_id, batch_key)
    ).fetchall()
    for stored in previous:
        key = tuple(stored[column] for column in ("asset_id", "as_of", "venue", "situation"))
        if key in calculated_keys and stored["origin"] != "calculada":
            continue
        con.execute(
            "DELETE FROM position WHERE account_id = ? AND asset_id = ? AND as_of = ?"
            " AND venue = ? AND situation = ?",
            (account_id, *key),
        )
    count = 0
    for key, row in prepared:
        fx = row.fx
        con.execute(
            _UPSERT,
            (
                account_id,
                *key,
                row.quantity,
                row.value_native,
                row.value_cents,
                row.applied_cents,
                fx.rate if fx else None,
                str(fx.source) if fx else None,
                fx.date.isoformat() if fx else None,
                str(row.origin),
                str(row.quality),
                batch_key,
            ),
        )
        count += 1
    return count
