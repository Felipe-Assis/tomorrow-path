"""Cotação diária da CoinGecko para cripto sem par na OKX, gravada em USDT (R12 §2)."""

import sqlite3
from datetime import datetime, timedelta
from decimal import Decimal, localcontext

from app.services.investments.prices import TZ, fx_rate
from core.integrations.coingecko import CoinGecko
from core.integrations.okx import OkxClient, OkxError
from core.integrations.tiingo import QuoteError

# Os termos da CoinGecko pedem cache de 24 h.
CACHE = timedelta(hours=24)


def candidates(conn: sqlite3.Connection) -> list[sqlite3.Row]:
    return conn.execute(
        "SELECT * FROM asset a WHERE kind='cripto' AND market='okx' AND quote_currency='USDT'"
        " AND archived_at IS NULL AND price_asset_id IS NULL"
        " AND symbol GLOB '[A-Z0-9]*' AND EXISTS (SELECT 1 FROM position p WHERE p.asset_id=a.id)"
        " ORDER BY id"
    ).fetchall()


def _fresh(conn: sqlite3.Connection, asset_id: int, now: datetime) -> bool:
    row = conn.execute(
        "SELECT max(fetched_at) FROM price WHERE asset_id=? AND source='coingecko'", (asset_id,)
    ).fetchone()
    return bool(row[0]) and now - datetime.fromisoformat(row[0]) < CACHE


def _state(conn: sqlite3.Connection, ok: bool, now: datetime) -> None:
    with conn:
        if ok:
            conn.execute(
                "UPDATE integration_state SET status='ok',last_success_at=?,last_error_code=NULL"
                " WHERE name='coingecko'",
                (now.isoformat(),),
            )
        else:
            conn.execute(
                "UPDATE integration_state SET status='atrasada',last_error_code='unavailable'"
                " WHERE name='coingecko'"
            )


def refresh(conn: sqlite3.Connection, gecko: CoinGecko, okx: OkxClient, *, now: datetime) -> None:
    on = now.astimezone(TZ).date()
    todo = [a for a in candidates(conn) if not _fresh(conn, a["id"], now)]
    if not todo:
        return
    results = []
    try:
        todo = [
            a
            for a in todo
            if not (okx.has_pair(a["symbol"] + "-BRL") or okx.has_pair(a["symbol"] + "-USDT"))
        ]
        fx = fx_rate(conn, "USDT", on) if todo else None
        for asset in todo:
            try:
                if fx is None:
                    raise QuoteError()
                quote = gecko.price_brl(asset["symbol"], on)
                with localcontext() as context:
                    context.prec = 120
                    usdt = Decimal(quote.value) / Decimal(fx.rate)
                text = format(usdt.quantize(Decimal("1e-18")).normalize(), "f")
                with conn:
                    conn.execute(
                        "INSERT INTO price(asset_id,date,source,price,currency,fetched_at)"
                        " VALUES(?,?,'coingecko',?,'USDT',?) ON CONFLICT(asset_id,date,source)"
                        " DO UPDATE SET price=excluded.price,fetched_at=excluded.fetched_at",
                        (asset["id"], on.isoformat(), text, now.isoformat()),
                    )
                results.append(True)
            except QuoteError:
                results.append(False)
    except OkxError:
        results.append(False)
    if results:
        _state(conn, all(results), now)
