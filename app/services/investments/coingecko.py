"""Cotação diária da CoinGecko para cripto sem par na OKX, gravada em USDT (R12 §2)."""

import sqlite3
from datetime import datetime, timedelta
from decimal import Decimal, localcontext

from app.services.investments.prices import TZ, fx_rate, utc_stamp
from core.integrations.coingecko import AmbiguousSymbol, CoinGecko
from core.integrations.okx import OkxClient, OkxError
from core.integrations.tiingo import QuoteError
from core.investments.decimals import ensure_decimal_text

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
        "SELECT max(strftime('%Y-%m-%dT%H:%M:%fZ', fetched_at)) FROM price"
        " WHERE asset_id=? AND source='coingecko'",
        (asset_id,),
    ).fetchone()
    return bool(row[0]) and now - datetime.fromisoformat(row[0]) < CACHE


def _state(conn: sqlite3.Connection, ok: bool, now: datetime, ambiguous: bool) -> None:
    with conn:
        if ok:
            conn.execute(
                "UPDATE integration_state SET status='ok',last_success_at=?,last_error_code=NULL"
                " WHERE name='coingecko'",
                (now.isoformat(),),
            )
        else:
            # `detail` só aceita valores fixos; "invalid_response" aqui é o símbolo ambíguo, e a
            # tela de Cotações traduz em "mais de uma moeda com esse símbolo".
            conn.execute(
                "UPDATE integration_state SET status='atrasada',last_error_code=?"
                " WHERE name='coingecko'",
                ("invalid_response" if ambiguous else "unavailable",),
            )


def _usdt(brl: str, rate: str) -> str:
    """BRL ÷ USDT-BRL como texto decimal do contrato; positivo e sem arredondar para zero."""
    with localcontext() as context:
        context.prec = 120
        usdt = (Decimal(brl) / Decimal(rate)).quantize(Decimal("1e-18"))
        if usdt <= 0:
            raise QuoteError()
        return ensure_decimal_text(format(usdt.normalize(), "f"))


def refresh(conn: sqlite3.Connection, gecko: CoinGecko, okx: OkxClient, *, now: datetime) -> None:
    on = now.astimezone(TZ).date()
    todo = [a for a in candidates(conn) if not _fresh(conn, a["id"], now)]
    if not todo:
        return
    results = []
    ambiguous = False
    try:
        todo = [
            a
            for a in todo
            if not (okx.has_pair(a["symbol"] + "-BRL") or okx.has_pair(a["symbol"] + "-USDT"))
        ]
        for asset in todo:
            try:
                quote = gecko.price_brl(asset["symbol"], on)
                # O câmbio da data da cotação: com outro, o valor em BRL mudaria sem o preço mudar.
                fx = fx_rate(conn, "USDT", quote.date)
                if fx is None or fx.date != quote.date:
                    raise QuoteError()
                text = _usdt(quote.value, fx.rate)
                with conn:
                    conn.execute(
                        "INSERT INTO price(asset_id,date,source,price,currency,fetched_at)"
                        " VALUES(?,?,'coingecko',?,'USDT',?) ON CONFLICT(asset_id,date,source)"
                        " DO UPDATE SET price=excluded.price,fetched_at=excluded.fetched_at",
                        (asset["id"], quote.date.isoformat(), text, utc_stamp(now)),
                    )
                # Resposta 200 com preço de outro dia fica gravada com a data dele, mas atrasada.
                results.append(quote.date == on)
            except AmbiguousSymbol:
                ambiguous = True
                results.append(False)
            except (QuoteError, ArithmeticError, ValueError):
                results.append(False)
    except OkxError:
        results.append(False)
    if results:
        _state(conn, all(results), now, ambiguous)
