"""Cotações, valor de hoje e resumo (ADR-11 itens 5, 6 e 8).

Cotação é uma por dia, ativo e fonte, de fechamento. O valor de hoje de uma posição usa, nesta
ordem: a cotação mais recente até a data pedida, se for mais nova que a foto e houver
quantidade; senão o valor gravado na foto. Moeda estrangeira converte pela PTAX de venda (USD)
ou pelo USDT-BRL da OKX (USDT) do dia; sem o do dia, o último anterior, marcado "estimada".
Sem dado, `null` com o motivo: nunca zero.
"""

import sqlite3
from collections import defaultdict
from collections.abc import Callable, Iterable, Iterator
from dataclasses import replace
from datetime import date, datetime
from zoneinfo import ZoneInfo

from app.errors import api_error
from app.models.investments import (
    AccountSummary,
    CurrentPositionOut,
    KindSummary,
    PositionOut,
    PriceIn,
    PriceOut,
    SummaryOut,
    Totals,
)
from app.services.investments.assets import active_asset_or_422
from app.services.investments.positions import to_out as position_out
from app.services.money import fetch_one
from core.imports.investment_rows import AssetRef, PriceRow
from core.investments.decimals import exact_cents
from core.investments.guardado import MovementEntry, guardado_basis, guardado_cents
from core.investments.positions import CurrentPosition, PositionSnapshot, current_positions
from core.investments.types import (
    AssetKind,
    FxSource,
    GuardadoBasis,
    MovementKind,
    PositionOrigin,
    PositionQuality,
    PriceSource,
    QuoteCurrency,
    Situation,
    Venue,
)
from core.investments.valuation import (
    FX_FOR_CURRENCY,
    FxQuote,
    Valuation,
    native_value,
    rendeu_cents,
    value_in_brl,
)

_FX_SYMBOL = {QuoteCurrency.USD: "USD", QuoteCurrency.USDT: "USDT"}
_PRICE_UPSERT = (
    "INSERT INTO price(asset_id, date, source, price, currency) VALUES (?, ?, ?, ?, ?)"
    " ON CONFLICT(asset_id, date, source) DO UPDATE SET price = excluded.price,"
    " currency = excluded.currency, fetched_at = strftime('%Y-%m-%dT%H:%M:%fZ', 'now')"
)


# Cotações


def price_out(row: sqlite3.Row) -> PriceOut:
    return PriceOut.model_validate(dict(row))


def list_prices(con: sqlite3.Connection, asset_id: int) -> list[PriceOut]:
    rows = con.execute("SELECT * FROM price WHERE asset_id = ? ORDER BY date, source", (asset_id,))
    return [price_out(row) for row in rows]


def put_price(con: sqlite3.Connection, body: PriceIn) -> PriceOut:
    asset = active_asset_or_422(con, body.asset_id)
    if asset["quote_currency"] != body.currency:
        raise api_error(
            422, "price_currency_mismatch", "A moeda da cotação difere da moeda do ativo."
        )
    key = (body.asset_id, body.date.isoformat(), body.source)
    con.execute(_PRICE_UPSERT, (*key, body.price, body.currency))
    row = fetch_one(con, "SELECT * FROM price WHERE asset_id = ? AND date = ? AND source = ?", *key)
    assert row is not None
    return price_out(row)


def replace_prices(
    con: sqlite3.Connection, rows: Iterable[PriceRow], resolve: Callable[[AssetRef], int]
) -> int:
    count = 0
    for row in rows:
        asset_id = resolve(row.asset)
        asset = active_asset_or_422(con, asset_id)
        if asset["quote_currency"] != row.currency:
            raise api_error(
                422, "price_currency_mismatch", "A moeda da cotação difere da moeda do ativo."
            )
        con.execute(
            _PRICE_UPSERT,
            (
                asset_id,
                row.date.isoformat(),
                str(row.source),
                row.price,
                str(row.currency),
            ),
        )
        count += 1
    return count


def latest_price(
    con: sqlite3.Connection, asset_id: int, on: date, currency: QuoteCurrency
) -> sqlite3.Row | None:
    return fetch_one(
        con,
        "SELECT * FROM price WHERE asset_id = ? AND date <= ? AND currency = ?"
        " ORDER BY date DESC, strftime('%Y-%m-%dT%H:%M:%f', fetched_at) DESC LIMIT 1",
        asset_id,
        on.isoformat(),
        currency,
    )


def provider_fx_rate(conn: sqlite3.Connection, currency: str, on: date) -> FxQuote | None:
    """Último câmbio da fonte da importação, sem substituir por um lançamento manual."""
    result = _provider_fx_quote(conn, currency, on)
    return result[0] if result else None


def _provider_fx_quote(
    conn: sqlite3.Connection, currency: str, on: date
) -> tuple[FxQuote, PriceSource] | None:
    if currency not in {"USD", "USDT"}:
        return None
    row = conn.execute(
        "SELECT p.* FROM price p JOIN asset a ON a.id=p.asset_id"
        " WHERE a.kind='moeda' AND a.symbol=? AND a.market=? AND a.quote_currency='BRL'"
        " AND a.archived_at IS NULL AND p.currency='BRL' AND p.source=? AND p.date<=?"
        " ORDER BY p.date DESC,p.fetched_at DESC LIMIT 1",
        (
            currency,
            "nenhum" if currency == "USD" else "okx",
            "bcb" if currency == "USD" else "okx",
            on.isoformat(),
        ),
    ).fetchone()
    if row is None:
        return None
    fx = FxQuote(
        row["price"],
        FxSource.ptax if currency == "USD" else FxSource.usdt_brl,
        date.fromisoformat(row["date"]),
    )
    return fx, PriceSource(row["source"])


def fx_quote(con: sqlite3.Connection, currency: QuoteCurrency, on: date) -> FxQuote | None:
    result = _fx_quote(con, currency, on)
    return result[0] if result else None


def _fx_quote(
    con: sqlite3.Connection, currency: QuoteCurrency, on: date
) -> tuple[FxQuote, PriceSource] | None:
    symbol = _FX_SYMBOL.get(currency)
    if symbol is None:
        return None
    asset = fetch_one(
        con,
        "SELECT id FROM asset WHERE kind = 'moeda' AND symbol = ?"
        " AND market = ? AND quote_currency = 'BRL' AND archived_at IS NULL",
        symbol,
        "nenhum" if currency is QuoteCurrency.USD else "okx",
    )
    if asset is None:
        return None
    row = latest_price(con, int(asset["id"]), on, QuoteCurrency.BRL)
    if row is None:
        return None
    if row["source"] not in {"bcb", "okx", "manual"}:
        return None
    fx = FxQuote(
        rate=str(row["price"]),
        source=FX_FOR_CURRENCY[currency],
        date=date.fromisoformat(row["date"]),
    )
    return fx, PriceSource(row["source"])


# Valor de hoje


def _snapshot(row: sqlite3.Row) -> PositionSnapshot:
    return PositionSnapshot(
        account_id=row["account_id"],
        asset_id=row["asset_id"],
        as_of=date.fromisoformat(row["as_of"]),
        venue=Venue(row["venue"]),
        situation=Situation(row["situation"]),
        quantity=row["quantity"],
        value_native=row["value_native"],
        value_cents=row["value_cents"],
        origin=PositionOrigin(row["origin"]),
        quality=PositionQuality(row["quality"]),
        applied_cents=row["applied_cents"],
        fx_rate=row["fx_rate"],
        fx_source=FxSource(row["fx_source"]) if row["fx_source"] else None,
        fx_date=date.fromisoformat(row["fx_date"]) if row["fx_date"] else None,
    )


def _stored(current: CurrentPosition, on: date) -> Valuation:
    """O valor gravado na foto, com o câmbio que a foto usou."""
    if current.value_cents is None:
        return Valuation(None, PositionQuality.desconhecida, missing_reason="sem_valor")
    with_fx = [part for part in current.parts if part.fx_rate is not None]
    fx = with_fx[0] if with_fx else None
    return Valuation(
        value_cents=current.value_cents,
        quality=(
            PositionQuality.estimada
            if current.quality is PositionQuality.medida
            and any(p.fx_date is not None and p.fx_date != on for p in current.parts)
            else current.quality
        ),
        fx_rate=fx.fx_rate if fx else None,
        fx_source=fx.fx_source if fx else None,
        fx_date=fx.fx_date if fx else None,
    )


def value_position(
    con: sqlite3.Connection, current: CurrentPosition, asset: sqlite3.Row, on: date
) -> CurrentPositionOut:
    rows = con.execute(
        "SELECT * FROM position WHERE account_id = ? AND asset_id = ? AND as_of = ?",
        (current.account_id, current.asset_id, current.as_of.isoformat()),
    ).fetchall()
    return _value_position(con, current, asset, on, rows)[0]


def _value_position(
    con: sqlite3.Connection,
    current: CurrentPosition,
    asset: sqlite3.Row,
    on: date,
    part_rows: list[sqlite3.Row],
) -> tuple[CurrentPositionOut, list[date]]:
    currency = QuoteCurrency(asset["quote_currency"])
    price = (
        latest_price(con, asset["price_asset_id"] or current.asset_id, on, currency)
        if current.quantity is not None
        else None
    )
    price_date = date.fromisoformat(price["date"]) if price else None
    value_native = current.value_native
    price_used = False
    if current.quantity is not None and price is not None and price_date is not None:
        if (value_native is None and current.value_cents is None) or price_date > current.as_of:
            value_native = native_value(current.quantity, str(price["price"]))
            price_used = True
    estimated = price_used and price_date != on
    valuation = None
    fx_price_source = None
    if currency is QuoteCurrency.BRL:
        if price_used or current.value_cents is None:
            valuation = value_in_brl(
                value_native=value_native, currency=currency, fx=None, estimated=estimated
            )
    else:
        # Desfaz a conversão da ingestão da CoinGecko com o câmbio da OKX da data da cotação.
        converted = price_used and price is not None and price["source"] == "coingecko"
        if converted and price_date is not None:
            quote = _provider_fx_quote(con, currency, price_date)
            if quote is not None and quote[0].date != price_date:
                quote = None
        else:
            quote = _fx_quote(con, currency, on)
        fx, quote_source = quote if quote else (None, None)
        stored_fx = max((p.fx_date for p in current.parts if p.fx_date), default=None)
        fresher = fx is not None and (stored_fx is None or fx.date >= stored_fx)
        if value_native is not None and (price_used or current.value_cents is None or fresher):
            valuation = value_in_brl(
                value_native=value_native,
                currency=currency,
                fx=fx,
                estimated=estimated
                or converted
                or (not price_used and current.as_of != on)
                or (fx is not None and fx.date != on),
            )
            fx_price_source = quote_source
    if valuation is None:
        valuation = _stored(current, on)
        fx_dates = (
            [part.fx_date for part in current.parts if part.fx_date is not None]
            if valuation.value_cents is not None
            else []
        )
    else:
        fx_dates = [valuation.fx_date] if valuation.fx_date is not None else []
    quality_order = (PositionQuality.medida, PositionQuality.estimada, PositionQuality.desconhecida)
    quality = max((valuation.quality, *(p.quality for p in current.parts)), key=quality_order.index)
    valuation = replace(valuation, quality=quality)
    reason = valuation.missing_reason
    if reason == "sem_valor" and current.quantity is not None and price is None:
        reason = "sem_cotacao"
    position = CurrentPositionOut(
        account_id=current.account_id,
        asset_id=current.asset_id,
        symbol=asset["symbol"],
        name=asset["name"],
        kind=AssetKind(asset["kind"]),
        quote_currency=currency,
        as_of=current.as_of,
        quantity=current.quantity,
        value_native=value_native,
        value_cents=current.value_cents,
        applied_cents=current.applied_cents,
        origin=current.origin,
        quality=valuation.quality,
        vale_hoje_cents=valuation.value_cents,
        vale_hoje_reason=reason,
        price=str(price["price"]) if price_used and price else None,
        price_date=price_date if price_used else None,
        price_source=PriceSource(price["source"]) if price_used and price else None,
        fx_rate=valuation.fx_rate,
        fx_source=valuation.fx_source,
        fx_date=valuation.fx_date,
        parts=_position_parts(current, part_rows),
        fx_price_source=fx_price_source,
    )
    return position, fx_dates


def _position_parts(current: CurrentPosition, rows: list[sqlite3.Row]) -> list[PositionOut]:
    kept = {(part.venue, part.situation) for part in current.parts}
    parts = (row for row in rows if (row["venue"], row["situation"]) in kept)
    return [
        position_out(row) for row in sorted(parts, key=lambda row: (row["venue"], row["situation"]))
    ]


def valued_positions(
    con: sqlite3.Connection, *, on: date, account_id: int | None = None
) -> list[CurrentPositionOut]:
    return [
        position
        for position, _ in valued_positions_with_fx_dates(con, on=on, account_id=account_id)
    ]


def valued_positions_with_fx_dates(
    con: sqlite3.Connection, *, on: date, account_id: int | None = None
) -> Iterator[tuple[CurrentPositionOut, list[date]]]:
    latest = "SELECT account_id, asset_id, MAX(as_of) AS as_of FROM position WHERE as_of <= ?"
    params: list[object] = [on.isoformat()]
    # A primeira parte com câmbio determina os metadados do valor gravado na foto.
    order = "p.rowid"
    if account_id is not None:
        latest += " AND account_id = ?"
        params.append(account_id)
        order = "p.asset_id, p.venue, p.situation"
    sql = (
        "SELECT p.*, a.symbol, a.name, a.kind, a.quote_currency, a.price_asset_id"
        f" FROM ({latest} GROUP BY account_id, asset_id) latest"
        " JOIN position p USING (account_id, asset_id, as_of)"
        " LEFT JOIN asset a ON a.id = p.asset_id"
        f" ORDER BY {order}"
    )
    rows_by_position: dict[tuple[int, int], list[sqlite3.Row]] = defaultdict(list)
    snapshots = []
    for row in con.execute(sql, params):
        snapshot = _snapshot(row)
        snapshots.append(snapshot)
        rows_by_position[snapshot.account_id, snapshot.asset_id].append(row)
    for current in current_positions(snapshots):
        rows = rows_by_position[current.account_id, current.asset_id]
        asset = rows[0]
        assert asset["kind"] is not None
        yield _value_position(con, current, asset, on, rows)


# Resumo: guardado, vale hoje e rendeu


def _vale_hoje(positions: list[CurrentPositionOut]) -> tuple[int | None, str | None]:
    if not positions:
        return None, "sem_posicao"
    missing = [p.vale_hoje_reason for p in positions if p.vale_hoje_cents is None]
    if missing:
        return None, missing[0]
    return exact_cents(
        sum(p.vale_hoje_cents for p in positions if p.vale_hoje_cents is not None)
    ), None


def _worst(positions: list[CurrentPositionOut]) -> PositionQuality | None:
    order = (PositionQuality.medida, PositionQuality.estimada, PositionQuality.desconhecida)
    if not positions:
        return None
    return max((p.quality for p in positions), key=order.index)


def _guardado(
    con: sqlite3.Connection, account: sqlite3.Row, on: date
) -> tuple[int | None, int, str | None]:
    rows = con.execute(
        "SELECT kind, amount_cents, posted_on FROM investment_movement"
        " WHERE account_id = ? AND posted_on <= ?",
        (account["id"], on.isoformat()),
    )
    entries = [
        MovementEntry(
            kind=MovementKind(row["kind"]),
            amount_cents=row["amount_cents"],
            posted_on=date.fromisoformat(row["posted_on"]),
        )
        for row in rows
    ]
    basis = guardado_basis(account["custodian"])
    kinds = (
        (MovementKind.compra, MovementKind.venda, MovementKind.vencimento)
        if basis is GuardadoBasis.negociacao
        else (MovementKind.entrada_de_dinheiro, MovementKind.retirada)
    )
    if not any(entry.kind in kinds for entry in entries):
        return None, 0, "sem_movimentacao"
    result = guardado_cents(entries, basis)
    return (
        result.cents,
        result.unknown_count,
        "valor_desconhecido" if result.unknown_count else None,
    )


def summary(con: sqlite3.Connection, *, on: date) -> SummaryOut:
    return summary_with_positions(con, on=on)[0]


def summary_with_positions(
    con: sqlite3.Connection, *, on: date
) -> tuple[SummaryOut, list[CurrentPositionOut]]:
    accounts = con.execute(
        "SELECT * FROM account WHERE kind = 'investimento' AND opening_date <= ? ORDER BY id",
        (on.isoformat(),),
    ).fetchall()
    accounts = [
        account
        for account in accounts
        if account["archived_at"] is None
        or datetime.fromisoformat(account["archived_at"])
        .astimezone(ZoneInfo("America/Sao_Paulo"))
        .date()
        > on
    ]
    account_ids = {account["id"] for account in accounts}
    positions = [p for p in valued_positions(con, on=on) if p.account_id in account_ids]
    by_account: dict[int, list[CurrentPositionOut]] = defaultdict(list)
    by_kind: dict[AssetKind, list[CurrentPositionOut]] = defaultdict(list)
    for position in positions:
        by_account[position.account_id].append(position)
        by_kind[position.kind].append(position)
    summaries: list[AccountSummary] = []
    total_guardado = total_unknown = 0
    missing_movement = not accounts
    for account in accounts:
        mine = by_account.get(int(account["id"]), [])
        guardado, unknown, guardado_reason = _guardado(con, account, on)
        missing_movement |= guardado_reason == "sem_movimentacao"
        vale, reason = _vale_hoje(mine)
        if guardado is not None:
            total_guardado += guardado
        total_unknown += unknown
        summaries.append(
            AccountSummary(
                account_id=account["id"],
                name=account["name"],
                custodian=account["custodian"],
                currency=account["currency"],
                positions_as_of=max((p.as_of for p in mine), default=None),
                quality=_worst(mine),
                guardado_cents=guardado,
                guardado_reason=guardado_reason,
                guardado_unknown_count=unknown,
                vale_hoje_cents=vale,
                vale_hoje_reason=reason,
                rendeu_cents=rendeu_cents(vale_hoje_cents=vale, guardado_cents=guardado),
            )
        )
    vale, reason = _vale_hoje(positions)
    for account_summary in summaries:
        if account_summary.vale_hoje_cents is None:
            vale, reason = None, account_summary.vale_hoje_reason
            break
    complete_guardado = None if total_unknown or missing_movement else exact_cents(total_guardado)
    summary = SummaryOut(
        as_of=on,
        total=Totals(
            guardado_cents=complete_guardado,
            guardado_reason=(
                "sem_movimentacao"
                if missing_movement
                else "valor_desconhecido"
                if total_unknown
                else None
            ),
            guardado_unknown_count=total_unknown,
            vale_hoje_cents=vale,
            vale_hoje_reason=reason,
            rendeu_cents=rendeu_cents(vale_hoje_cents=vale, guardado_cents=complete_guardado),
        ),
        accounts=summaries,
        kinds=[
            KindSummary(kind=kind, vale_hoje_cents=value, vale_hoje_reason=why)
            for kind, group in sorted(by_kind.items())
            for value, why in [_vale_hoje(group)]
        ],
    )
    return summary, positions
