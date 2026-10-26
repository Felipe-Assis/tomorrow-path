"""Ativos (ADR-11 item 2): cadastro com moeda, mercado e fonte de cotação.

Um ativo é único por mercado e símbolo enquanto ativo; o leitor chega com `AssetRef` e o
serviço resolve ou cria. Cadastro referenciado é arquivado, nunca apagado.
"""

import sqlite3

from app.errors import api_error
from app.models.investments import AssetIn, AssetOut, AssetPatch
from app.services.money import fetch_one, now_iso, require_revision
from core.imports.investment_rows import REFUSED_KINDS, AssetRef

COLUMNS = (
    "name",
    "kind",
    "market",
    "symbol",
    "quote_currency",
    "price_source",
    "price_asset_id",
    "issuer",
    "indexer",
    "maturity_on",
    "contracted_rate",
)


def to_out(row: sqlite3.Row) -> AssetOut:
    return AssetOut.model_validate(dict(row))


def get_asset(con: sqlite3.Connection, asset_id: int) -> AssetOut:
    row = fetch_one(con, "SELECT * FROM asset WHERE id = ?", asset_id)
    if row is None:
        raise api_error(404, "not_found", "Ativo não encontrado.")
    return to_out(row)


def list_assets(con: sqlite3.Connection) -> list[AssetOut]:
    return [to_out(row) for row in con.execute("SELECT * FROM asset ORDER BY id")]


def active_asset_or_422(con: sqlite3.Connection, asset_id: int) -> sqlite3.Row:
    row = fetch_one(con, "SELECT * FROM asset WHERE id = ? AND archived_at IS NULL", asset_id)
    if row is None:
        raise api_error(422, "asset_unknown", "Ativo não encontrado ou arquivado.")
    if row["kind"] in REFUSED_KINDS:
        raise api_error(422, "asset_refused", "Esse tipo de ativo não entra na carteira.")
    return row


def _check_price_asset(con: sqlite3.Connection, price_asset_id: int | None, currency: str) -> None:
    if price_asset_id is None:
        return
    row = fetch_one(con, "SELECT * FROM asset WHERE id = ?", price_asset_id)
    if row is None:
        raise api_error(422, "price_asset_unknown", "Ativo de referência de preço não existe.")
    if row["quote_currency"] != currency:
        raise api_error(
            422, "price_currency_mismatch", "A moeda da cotação difere da moeda do ativo."
        )


def _insert(con: sqlite3.Connection, values: dict[str, object]) -> int:
    placeholders = ", ".join("?" for _ in COLUMNS)
    try:
        cursor = con.execute(
            f"INSERT INTO asset({', '.join(COLUMNS)}) VALUES ({placeholders})",
            tuple(values.get(column) for column in COLUMNS),
        )
    except sqlite3.IntegrityError as error:
        if "UNIQUE" in str(error):
            raise api_error(409, "asset_exists", "Já existe um ativo com esse símbolo.") from None
        raise
    assert cursor.lastrowid is not None
    return cursor.lastrowid


def create_asset(con: sqlite3.Connection, body: AssetIn) -> AssetOut:
    _check_price_asset(con, body.price_asset_id, body.quote_currency)
    values = body.model_dump()
    values["maturity_on"] = body.maturity_on.isoformat() if body.maturity_on else None
    return get_asset(con, _insert(con, values))


def update_asset(con: sqlite3.Connection, asset_id: int, body: AssetPatch) -> AssetOut:
    current = require_revision(con, "asset", asset_id, body.expected_revision)
    changes = body.model_dump(exclude={"expected_revision", "archived"}, exclude_unset=True)
    if body.kind in REFUSED_KINDS:
        used = fetch_one(
            con,
            "SELECT 1 FROM position WHERE asset_id = ? UNION ALL"
            " SELECT 1 FROM investment_movement WHERE asset_id = ? LIMIT 1",
            asset_id,
            asset_id,
        )
        if used is not None:
            raise api_error(422, "asset_refused", "Esse tipo de ativo não entra na carteira.")
    if "maturity_on" in changes:
        changes["maturity_on"] = body.maturity_on.isoformat() if body.maturity_on else None
    if "price_asset_id" in changes:
        if body.price_asset_id == asset_id:
            raise api_error(422, "price_asset_self", "O ativo não pode referenciar a si mesmo.")
    _check_price_asset(
        con,
        changes.get("price_asset_id", current["price_asset_id"]),
        changes.get("quote_currency", current["quote_currency"]),
    )
    if "quote_currency" in changes and changes["quote_currency"] != current["quote_currency"]:
        used = fetch_one(
            con,
            "SELECT 1 FROM price WHERE asset_id = ? UNION ALL"
            " SELECT 1 FROM position WHERE asset_id = ? UNION ALL"
            " SELECT 1 FROM asset WHERE price_asset_id = ? LIMIT 1",
            asset_id,
            asset_id,
            asset_id,
        )
        if used is not None:
            raise api_error(
                422, "asset_currency_in_use", "A moeda de um ativo com dados não pode mudar."
            )
    if body.archived is not None:
        changes["archived_at"] = now_iso() if body.archived else None
    changes["updated_at"] = now_iso()
    changes["revision"] = current["revision"] + 1
    assignments = ", ".join(f"{column} = ?" for column in changes)
    try:
        con.execute(
            f"UPDATE asset SET {assignments} WHERE id = ? AND revision = ?",
            (*changes.values(), asset_id, body.expected_revision),
        )
    except sqlite3.IntegrityError as error:
        if "UNIQUE" in str(error):
            raise api_error(409, "asset_exists", "Já existe um ativo com esse símbolo.") from None
        raise
    return get_asset(con, asset_id)


def resolve_asset(con: sqlite3.Connection, ref: AssetRef) -> tuple[int, bool]:
    """ID do ativo ativo que corresponde à referência do leitor; cria se não existir."""
    if ref.symbol is not None:
        row = fetch_one(
            con,
            "SELECT id FROM asset WHERE market = ? AND symbol = ? AND archived_at IS NULL",
            ref.market,
            ref.symbol,
        )
    else:
        row = fetch_one(
            con,
            "SELECT id FROM asset WHERE market = ? AND symbol IS NULL AND name = ? AND kind = ?"
            " AND issuer IS ? AND indexer IS ? AND maturity_on IS ?"
            " AND archived_at IS NULL ORDER BY id LIMIT 1",
            ref.market,
            ref.name,
            ref.kind,
            ref.issuer,
            ref.indexer,
            ref.maturity_on.isoformat() if ref.maturity_on else None,
        )
    if row is not None:
        asset_id = int(row["id"])
        current = active_asset_or_422(con, asset_id)
        if current["quote_currency"] != ref.quote_currency:
            raise api_error(422, "asset_currency_mismatch", "A moeda difere do cadastro do ativo.")
        return asset_id, False
    values: dict[str, object] = {
        "name": ref.name,
        "kind": str(ref.kind),
        "market": str(ref.market),
        "symbol": ref.symbol,
        "quote_currency": str(ref.quote_currency),
        "price_source": str(ref.price_source),
        "issuer": ref.issuer,
        "indexer": ref.indexer,
        "maturity_on": ref.maturity_on.isoformat() if ref.maturity_on else None,
        "contracted_rate": ref.contracted_rate,
    }
    return _insert(con, values), True
