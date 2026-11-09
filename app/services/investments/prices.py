"""Cotações datadas, integração diária e comparação com as mesmas quantidades."""

import sqlite3
from datetime import UTC, date, datetime
from decimal import Decimal, localcontext
from typing import Literal
from zoneinfo import ZoneInfo

import httpx
from pydantic import BaseModel

from app.errors import api_error
from app.models.settings import IntegrationState
from core.integrations.alpha_vantage import AlphaVantage
from core.integrations.ptax import Ptax
from core.integrations.secrets import Secrets
from core.integrations.tiingo import PriceQuote, QuoteError, Tiingo
from core.investments.decimals import to_cents
from core.investments.types import FxSource
from core.investments.valuation import FxQuote

TZ = ZoneInfo("America/Sao_Paulo")
Provider = Literal["tiingo", "alpha_vantage"]


def utc_stamp(moment: datetime) -> str:
    """Mesmo formato do padrão da coluna `fetched_at` (UTC com Z), que ordena como texto."""
    return moment.astimezone(UTC).isoformat(timespec="milliseconds").replace("+00:00", "Z")


class QuotesSettings(BaseModel):
    tiingo_configured: bool
    alpha_vantage_configured: bool
    fallback_enabled: bool
    sources: list[IntegrationState]


class Evolution(BaseModel):
    start: date
    end: date
    native_start: str | None = None
    native_end: str | None = None
    brl_start_cents: int | None = None
    brl_end_cents: int | None = None
    usd_pct: str | None = None
    brl_pct: str | None = None
    fx_pct: str | None = None
    price_start_date: date | None = None
    price_end_date: date | None = None
    price_sources: list[str] = []
    fx_start_date: date | None = None
    fx_end_date: date | None = None
    fx_source: str | None = None
    estimated: bool = False


def latest_price(conn: sqlite3.Connection, asset_id: int, on: date) -> PriceQuote | None:
    row = conn.execute(
        "SELECT p.* FROM price p JOIN asset a ON a.id=p.asset_id"
        " WHERE p.asset_id=? AND p.date<=? AND p.currency=a.quote_currency"
        " ORDER BY p.date DESC, CASE WHEN p.source IN ('drivewealth-extrato','b3-consolidado')"
        " THEN 0 ELSE 1 END, strftime('%Y-%m-%dT%H:%M:%f', p.fetched_at) DESC, p.source LIMIT 1",
        (asset_id, on.isoformat()),
    ).fetchone()
    return PriceQuote(row["price"], row["source"], date.fromisoformat(row["date"])) if row else None


def fx_rate(conn: sqlite3.Connection, currency: str, on: date) -> FxQuote | None:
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
    return (
        FxQuote(
            row["price"],
            FxSource.ptax if currency == "USD" else FxSource.usdt_brl,
            date.fromisoformat(row["date"]),
        )
        if row
        else None
    )


def _key(provider: Provider) -> str | None:
    try:
        return Secrets().get(f"{provider}.api_key")
    except Exception:
        raise api_error(
            503, "vault_unavailable", "Não foi possível abrir o cofre do Windows."
        ) from None


def get_settings(conn: sqlite3.Connection) -> QuotesSettings:
    states = []
    price_sources = {
        "tiingo": "tiingo",
        "ptax": "bcb",
        "alpha_vantage": "alpha-vantage",
        "coingecko": "coingecko",
    }
    for row in conn.execute(
        "SELECT * FROM integration_state"
        " WHERE name IN ('tiingo','ptax','alpha_vantage','coingecko') ORDER BY name"
    ):
        state = IntegrationState(**dict(row))
        state.position_as_of = conn.execute(
            "SELECT MAX(date) FROM price WHERE source=?", (price_sources[state.name],)
        ).fetchone()[0]
        states.append(state)
    return QuotesSettings(
        tiingo_configured=bool(_key("tiingo")),
        alpha_vantage_configured=bool(_key("alpha_vantage")),
        fallback_enabled=bool(
            conn.execute("SELECT fallback_enabled FROM quote_config WHERE id=1").fetchone()[0]
        ),
        sources=states,
    )


def save_key(conn: sqlite3.Connection, provider: Provider, key: str | None) -> QuotesSettings:
    try:
        if key is None:
            Secrets().delete(f"{provider}.api_key")
        else:
            Secrets().set(f"{provider}.api_key", key)
    except Exception:
        raise api_error(
            503, "vault_unavailable", "Não foi possível salvar a chave no cofre do Windows."
        ) from None
    if key is None:
        with conn:
            conn.execute(
                "UPDATE integration_state SET status='desligada',last_error_code=NULL WHERE name=?",
                (provider,),
            )
    return get_settings(conn)


def _attempt(conn: sqlite3.Connection, provider: str, asset_id: int, on: date) -> bool:
    # Persistir antes da rede mantém o limite após reinício e entre processos.
    with conn:
        return bool(
            conn.execute(
                "INSERT OR IGNORE INTO quote_attempt(provider,asset_id,day) VALUES(?,?,?)",
                (provider, asset_id, on.isoformat()),
            ).rowcount
        )


def _state(conn: sqlite3.Connection, provider: str, ok: bool, now: datetime) -> None:
    with conn:
        if ok:
            conn.execute(
                "UPDATE integration_state SET "
                "status='ok',last_success_at=?,last_error_code=NULL WHERE name=?",
                (now.isoformat(), provider),
            )
        else:
            conn.execute(
                "UPDATE integration_state SET "
                "status='atrasada',last_error_code='unavailable' WHERE name=?",
                (provider,),
            )


def _store(
    conn: sqlite3.Connection, asset_id: int, quote: PriceQuote, currency: str, now: datetime
) -> None:
    with conn:
        conn.execute(
            "INSERT INTO "
            "price(asset_id,date,source,price,currency,fetched_at) "
            "VALUES(?,?,?,?,?,?) ON CONFLICT(asset_id,date,source) DO UPDATE "
            "SET price=excluded.price,fetched_at=excluded.fetched_at",
            (
                asset_id,
                quote.date.isoformat(),
                quote.source,
                quote.value,
                currency,
                utc_stamp(now),
            ),
        )


def refresh(conn: sqlite3.Connection, client: httpx.Client, *, now: datetime) -> QuotesSettings:
    on = now.astimezone(TZ).date()
    settings = get_settings(conn)
    assets = conn.execute(
        "SELECT DISTINCT a.* FROM asset a WHERE a.market='eua' AND "
        "a.quote_currency='USD' AND "
        "a.archived_at IS NULL"
    ).fetchall()
    if not assets:
        return settings
    usd = conn.execute(
        "SELECT id FROM asset WHERE kind='moeda' AND symbol='USD' AND "
        "market='nenhum' AND quote_currency='BRL' AND archived_at IS NULL"
    ).fetchone()
    if usd is None:
        with conn:
            conn.execute(
                "INSERT INTO "
                "asset(name,kind,market,symbol,quote_currency,price_source) "
                "VALUES('Dólar','moeda','nenhum','USD','BRL','bcb')"
            )
        usd = conn.execute(
            "SELECT id FROM asset WHERE kind='moeda' AND symbol='USD' AND "
            "market='nenhum' AND quote_currency='BRL' AND archived_at IS NULL"
        ).fetchone()
    assert usd is not None
    if _attempt(conn, "ptax", usd["id"], on):
        try:
            fx = Ptax(client).latest(on)
            _store(conn, usd["id"], PriceQuote(fx.rate, "bcb", fx.date), "BRL", now)
            _state(conn, "ptax", True, now)
        except QuoteError:
            _state(conn, "ptax", False, now)
    primary_results = []
    fallback_results = []
    for asset in assets:
        if asset["kind"] not in {"acao", "etf", "reit"}:
            continue
        existing = latest_price(conn, asset["id"], on)
        if existing and existing.date == on:
            continue
        if not settings.tiingo_configured or not _attempt(conn, "tiingo", asset["id"], on):
            continue
        try:
            quote = Tiingo(client, _key("tiingo") or "").latest(asset["symbol"], on)
            _store(conn, asset["id"], quote, "USD", now)
            primary_results.append(True)
        except QuoteError:
            primary_results.append(False)
            if (
                settings.fallback_enabled
                and settings.alpha_vantage_configured
                and _attempt(conn, "alpha_vantage", asset["id"], on)
            ):
                try:
                    quote = AlphaVantage(client, _key("alpha_vantage") or "").latest(
                        asset["symbol"], on
                    )
                    _store(conn, asset["id"], quote, "USD", now)
                    fallback_results.append(True)
                except QuoteError:
                    fallback_results.append(False)
    if primary_results:
        _state(conn, "tiingo", all(primary_results), now)
    if fallback_results:
        _state(conn, "alpha_vantage", all(fallback_results), now)
    current = get_settings(conn)
    active = [
        s
        for s in current.sources
        if s.name == "ptax" or (s.name == "tiingo" and settings.tiingo_configured)
    ]
    with conn:
        conn.execute(
            "UPDATE integration_state SET "
            "status=?,last_success_at=?,last_error_code=? WHERE name='quotes'",
            (
                "atrasada" if any(s.status == "atrasada" for s in active) else "ok",
                min((s.last_success_at for s in active if s.last_success_at), default=None),
                "unavailable" if any(s.status == "atrasada" for s in active) else None,
            ),
        )
    return current


def evolution(conn: sqlite3.Connection, *, on: date) -> Evolution:
    from app.services.investments.valuation import valued_positions

    start = on.replace(day=1)
    result = Evolution(start=start, end=on)
    assets = {
        row["id"]: row
        for row in conn.execute(
            "SELECT * FROM asset WHERE market='eua' AND quote_currency='USD' "
            "AND archived_at IS NULL"
        )
    }
    accounts = {
        row["id"]
        for row in conn.execute(
            "SELECT id,archived_at FROM account WHERE kind='investimento' AND opening_date<=?",
            (on.isoformat(),),
        )
        if row["archived_at"] is None
        or datetime.fromisoformat(row["archived_at"]).astimezone(TZ).date() > on
    }
    positions = [
        p
        for p in valued_positions(conn, on=on)
        if p.asset_id in assets and p.account_id in accounts
    ]
    if not positions:
        return result
    first_fx, last_fx = fx_rate(conn, "USD", start), fx_rate(conn, "USD", on)
    if first_fx is None or last_fx is None:
        return result
    with localcontext() as context:
        context.prec = 120
        first = last = Decimal(0)
        first_dates: list[date] = []
        last_dates: list[date] = []
        sources: set[str] = set()
        for position in positions:
            if position.kind == "moeda":
                nominal = position.value_native or position.quantity
                if nominal is None:
                    return result
                first += Decimal(nominal)
                last += Decimal(nominal)
                continue
            if position.quantity is None:
                return result
            first_price = latest_price(conn, position.asset_id, start)
            last_price = latest_price(conn, position.asset_id, on)
            if first_price is None or last_price is None:
                return result
            quantity = Decimal(position.quantity or "0")
            first += quantity * Decimal(first_price.value)
            last += quantity * Decimal(last_price.value)
            first_dates.append(first_price.date)
            last_dates.append(last_price.date)
            sources.update((first_price.source, last_price.source))
        if first <= 0:
            return result
        first_brl, last_brl = first * Decimal(first_fx.rate), last * Decimal(last_fx.rate)
        return Evolution(
            start=start,
            end=on,
            native_start=format(first, "f"),
            native_end=format(last, "f"),
            brl_start_cents=to_cents(first_brl),
            brl_end_cents=to_cents(last_brl),
            usd_pct=format((last / first - 1) * 100, "f"),
            brl_pct=format((last_brl / first_brl - 1) * 100, "f"),
            fx_pct=format((Decimal(last_fx.rate) / Decimal(first_fx.rate) - 1) * 100, "f"),
            price_start_date=min(first_dates, default=None),
            price_end_date=min(last_dates, default=None),
            price_sources=sorted(sources),
            fx_start_date=first_fx.date,
            fx_end_date=last_fx.date,
            fx_source="ptax",
            estimated=any(d != start for d in first_dates)
            or any(d != on for d in last_dates)
            or first_fx.date != start
            or last_fx.date != on,
        )
