"""Edição do saldo total e da PTAX com comparação atômica do conteúdo observado."""

import hashlib
import json
import sqlite3
from decimal import Decimal

from app.errors import api_error
from app.models.investments import (
    ManualBalanceIn,
    ManualPositionIn,
    PositionOut,
    PriceIn,
)
from app.services.investments import positions, valuation
from app.services.investments.assets import active_asset_or_422
from core.investments.types import PriceSource, QuoteCurrency


def usd_asset_id(con: sqlite3.Connection) -> int:
    row = con.execute(
        "SELECT id FROM asset WHERE kind = 'moeda' AND symbol = 'USD'"
        " AND market = 'nenhum' AND quote_currency = 'BRL' AND archived_at IS NULL"
    ).fetchone()
    if row is None:
        raise api_error(422, "usd_missing", "Cadastre o dólar antes de informar o saldo.")
    return int(row["id"])


def revision(con: sqlite3.Connection, account_id: int, asset_id: int, usd_id: int) -> str:
    # Inclui todas as datas: mudar a data no formulário não pode ignorar outra gravação.
    snapshots = con.execute(
        "SELECT * FROM position WHERE account_id = ? AND asset_id = ?"
        " ORDER BY as_of, venue, situation",
        (account_id, asset_id),
    ).fetchall()
    prices = con.execute(
        "SELECT * FROM price WHERE asset_id = ? ORDER BY date, source",
        (usd_id,),
    ).fetchall()
    content = json.dumps(
        [
            account_id,
            asset_id,
            usd_id,
            [dict(row) for row in snapshots],
            [dict(row) for row in prices],
        ],
        sort_keys=True,
        separators=(",", ":"),
    )
    return hashlib.sha256(content.encode()).hexdigest()


def put_balance(con: sqlite3.Connection, body: ManualBalanceIn) -> PositionOut:
    # O router mantém BEGIN IMMEDIATE desde a comparação até as duas gravações.
    account = positions.investment_account_or_422(con, body.account_id)
    asset = active_asset_or_422(con, body.asset_id)
    if (
        account["custodian"] != "DriveWealth"
        or account["currency"] != "USD"
        or asset["quote_currency"] != "USD"
    ):
        raise api_error(
            422, "balance_currency_mismatch", "Escolha a conta e o investimento em dólar."
        )
    if Decimal(body.value_native) < 0 or Decimal(body.fx_rate) <= 0:
        raise api_error(
            422,
            "balance_invalid",
            "O saldo não pode ser negativo e a PTAX deve ser maior que zero.",
        )
    usd_id = usd_asset_id(con)
    if revision(con, body.account_id, body.asset_id, usd_id) != body.expected_revision:
        raise api_error(
            409,
            "revision_conflict",
            "O saldo ou a PTAX mudou em outra edição. "
            "Feche e atualize os investimentos antes de conferir e salvar de novo.",
        )
    valuation.put_price(
        con,
        PriceIn(
            asset_id=usd_id,
            date=body.fx_date,
            price=body.fx_rate,
            currency=QuoteCurrency.BRL,
            source=PriceSource.manual,
        ),
    )
    con.execute(
        "DELETE FROM position WHERE account_id = ? AND asset_id = ? AND as_of = ?",
        (body.account_id, body.asset_id, body.as_of.isoformat()),
    )
    return positions.put_manual(
        con,
        ManualPositionIn(
            account_id=body.account_id,
            asset_id=body.asset_id,
            as_of=body.as_of,
            value_native=body.value_native,
        ),
    )
