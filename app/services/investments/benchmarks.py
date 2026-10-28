"""Séries opt-in e comparações datadas, sem rede em leituras da carteira."""

import sqlite3
from collections import defaultdict
from datetime import date, datetime, timedelta

import httpx
from pydantic import BaseModel

from app.models.settings import IntegrationState
from app.services.investments import prices, valuation
from core.integrations.sgs import Sgs, SgsError
from core.investments.benchmarks import CashFlow, Rate, ReturnPeriod, simulate, time_weighted
from core.investments.decimals import exact_cents
from core.investments.guardado import guardado_basis
from core.investments.types import GuardadoBasis, QuoteCurrency
from core.investments.valuation import native_value, value_in_brl

SERIES = {12: "sgs_cdi", 433: "sgs_ipca"}


class BenchmarkSettings(BaseModel):
    enabled: bool
    sources: list[IntegrationState]


class BenchmarkComparison(BaseModel):
    start: date
    end: date
    cash_flows_since: date | None = None
    cdi_cents: int | None = None
    ipca_cents: int | None = None
    cdi_as_of: date | None = None
    ipca_as_of: date | None = None
    current_cents: int | None = None
    time_weighted_pct: str | None = None
    time_weighted_approximate: bool = False
    photo_dates: list[date] = []
    estimated: bool = False
    reason: str | None = None
    source: str = "Banco Central · SGS 12 e 433"


def get_settings(conn: sqlite3.Connection) -> BenchmarkSettings:
    states = []
    for series, name in SERIES.items():
        row = conn.execute("SELECT * FROM integration_state WHERE name=?", (name,)).fetchone()
        state = IntegrationState(**dict(row))
        state.position_as_of = conn.execute(
            "SELECT MAX(on_date) FROM sgs_rate WHERE series=?", (series,)
        ).fetchone()[0]
        states.append(state)
    return BenchmarkSettings(
        enabled=bool(conn.execute("SELECT enabled FROM benchmark_config WHERE id=1").fetchone()[0]),
        sources=states,
    )


def set_enabled(conn: sqlite3.Connection, enabled: bool) -> BenchmarkSettings:
    with conn:
        conn.execute("UPDATE benchmark_config SET enabled=? WHERE id=1", (enabled,))
        conn.execute(
            "UPDATE integration_state SET status=? WHERE name IN ('sgs_cdi','sgs_ipca')",
            ("atrasada" if enabled else "desligada",),
        )
    return get_settings(conn)


def cash_flows(
    conn: sqlite3.Connection, end: date, *, account_ids: set[int] | None = None
) -> list[CashFlow]:
    rows = conn.execute(
        "SELECT m.*,a.custodian FROM investment_movement m JOIN account a ON a.id=m.account_id"
        " WHERE a.kind='investimento' AND m.posted_on<=? ORDER BY m.posted_on,m.id",
        (end.isoformat(),),
    )
    result = []
    for row in rows:
        if account_ids is not None and row["account_id"] not in account_ids:
            continue
        kinds = (
            {"compra", "venda", "vencimento"}
            if guardado_basis(row["custodian"]) is GuardadoBasis.negociacao
            else {"entrada_de_dinheiro", "retirada"}
        )
        if row["kind"] in kinds:
            result.append(CashFlow(date.fromisoformat(row["posted_on"]), row["amount_cents"]))
    return result


def refresh(conn: sqlite3.Connection, client: httpx.Client, *, now: datetime) -> BenchmarkSettings:
    if not get_settings(conn).enabled:
        return get_settings(conn)
    day = now.astimezone(prices.TZ).date()
    flows = cash_flows(conn, day)
    if not flows:
        return get_settings(conn)
    first = min(flow.on for flow in flows).replace(day=1)
    for series, name in SERIES.items():
        state = conn.execute("SELECT * FROM sgs_sync WHERE series=?", (series,)).fetchone()
        if state["attempted_day"] == day.isoformat():
            continue
        with conn:
            claimed = conn.execute(
                "UPDATE sgs_sync SET attempted_day=? WHERE series=?"
                " AND (attempted_day IS NULL OR attempted_day<>?)",
                (day.isoformat(), series, day.isoformat()),
            ).rowcount
        if not claimed:
            continue
        # Buscar novamente a cauda permite incorporar revisões sem baixar todo o histórico.
        start = first
        if state["start_on"] and first.isoformat() >= state["start_on"]:
            start = max(first, date.fromisoformat(state["end_on"]) - timedelta(days=62))
            start = start.replace(day=1)
        try:
            rates = Sgs(client).fetch(series, start, day)
        except SgsError:
            with conn:
                conn.execute(
                    "UPDATE integration_state SET status='atrasada',last_error_code='unavailable'"
                    " WHERE name=?",
                    (name,),
                )
            continue
        with conn:
            conn.executemany(
                "INSERT INTO sgs_rate(series,on_date,pct,fetched_at) VALUES(?,?,?,?)"
                " ON CONFLICT(series,on_date) DO UPDATE SET pct=excluded.pct,"
                " fetched_at=excluded.fetched_at",
                [(series, rate.on.isoformat(), rate.pct, now.isoformat()) for rate in rates],
            )
            conn.execute(
                "UPDATE sgs_sync SET start_on=?,end_on=? WHERE series=?",
                (
                    min(first.isoformat(), state["start_on"] or first.isoformat()),
                    day.isoformat(),
                    series,
                ),
            )
            conn.execute(
                "UPDATE integration_state SET status='ok',last_success_at=?,last_error_code=NULL"
                " WHERE name=?",
                (now.isoformat(), name),
            )
    return get_settings(conn)


def _value(
    conn: sqlite3.Connection,
    on: date,
    account_ids: set[int],
    *,
    require_cash_coverage: bool = False,
) -> tuple[int | None, list[date]]:
    positions = [p for p in valuation.valued_positions(conn, on=on) if p.account_id in account_ids]
    if {p.account_id for p in positions} != account_ids:
        return None, []
    if not positions:
        return None, []
    if require_cash_coverage:
        for account_id in account_ids:
            flows = cash_flows(conn, on, account_ids={account_id})
            last_flow = max((flow.on for flow in flows), default=None)
            # Uma cotação nova não prova que a posição já contém o dinheiro adicionado.
            if last_flow and any(
                part.as_of < last_flow
                for position in positions
                if position.account_id == account_id
                for part in position.parts
            ):
                return None, sorted({part.as_of for p in positions for part in p.parts})
    total = 0
    dates: set[date] = set()
    for position in positions:
        value = position.vale_hoje_cents
        dates.update(part.as_of for part in position.parts)
        if position.fx_date:
            dates.add(position.fx_date)
        price_asset = conn.execute(
            "SELECT COALESCE(price_asset_id,id) FROM asset WHERE id=?", (position.asset_id,)
        ).fetchone()[0]
        quote = prices.latest_price(conn, price_asset, on)
        native = position.value_native
        if quote and position.quantity is not None and quote.date > position.as_of:
            native = native_value(position.quantity, quote.value)
            dates.add(quote.date)
            if position.quote_currency is QuoteCurrency.BRL:
                value = value_in_brl(
                    value_native=native, currency=position.quote_currency, fx=None
                ).value_cents
        if position.quote_currency is not QuoteCurrency.BRL and native is not None:
            fx = prices.fx_rate(conn, position.quote_currency, on)
            if fx and (position.fx_date is None or fx.date >= position.fx_date):
                value = value_in_brl(
                    value_native=native, currency=position.quote_currency, fx=fx
                ).value_cents
                dates.add(fx.date)
        if value is None:
            return None, sorted(dates)
        total += value
    return exact_cents(total), sorted(dates)


def _has_cash_history(conn: sqlite3.Connection, end: date, account_ids: set[int]) -> bool:
    for account in conn.execute(
        "SELECT a.id,a.custodian,MIN(p.as_of) AS first_photo FROM account a"
        " JOIN position p ON p.account_id=a.id WHERE p.as_of<=? GROUP BY a.id",
        (end.isoformat(),),
    ):
        if account["id"] not in account_ids:
            continue
        kinds = (
            ("compra", "venda", "vencimento")
            if guardado_basis(account["custodian"]) is GuardadoBasis.negociacao
            else ("entrada_de_dinheiro", "retirada")
        )
        first = conn.execute(
            "SELECT MIN(posted_on) FROM investment_movement WHERE account_id=?"
            f" AND kind IN ({','.join('?' for _ in kinds)}) AND posted_on<=?",
            (account["id"], *kinds, end.isoformat()),
        ).fetchone()[0]
        if first is None or first > account["first_photo"]:
            return False
    return True


def _twr(
    conn: sqlite3.Connection,
    flows: list[CashFlow],
    start: date,
    end: date,
    account_ids: set[int],
) -> tuple[str | None, list[date]]:
    opening, dates = _value(conn, start, account_ids, require_cash_coverage=True)
    if opening is None or not dates or min(dates) < start - timedelta(days=7):
        return None, dates
    grouped: dict[date, int] = defaultdict(int)
    for flow in flows:
        if start < flow.on <= end:
            if flow.cents is None:
                return None, dates
            grouped[flow.on] += flow.cents
    periods = []
    for day, cents in sorted(grouped.items()):
        before, used = _value(
            conn, day - timedelta(days=1), account_ids, require_cash_coverage=True
        )
        dates += used
        if before is None or not used or min(used) < day - timedelta(days=7):
            return None, sorted(set(dates))
        periods.append(ReturnPeriod(opening, before))
        opening = before + cents
    closing, used = _value(conn, end, account_ids, require_cash_coverage=True)
    dates += used
    if closing is None or not used or min(used) < end - timedelta(days=7):
        return None, sorted(set(dates))
    periods.append(ReturnPeriod(opening, closing))
    return time_weighted(periods), sorted(set(dates))


def compare(conn: sqlite3.Connection, start: date, end: date) -> BenchmarkComparison:
    # A comparação acompanha a carteira exibida hoje, inclusive nas avaliações anteriores.
    account_ids = {account.account_id for account in valuation.summary(conn, on=end).accounts}
    flows = cash_flows(conn, end, account_ids=account_ids)
    current, _ = _value(conn, end, account_ids)
    pct, photos = _twr(conn, flows, start, end, account_ids)
    result = BenchmarkComparison(
        start=start,
        end=end,
        current_cents=current,
        time_weighted_pct=pct,
        time_weighted_approximate=pct is not None,
        photo_dates=photos,
        cash_flows_since=min((flow.on for flow in flows), default=None),
    )
    if not flows:
        result.reason = "sem_movimentacao"
        return result
    if any(flow.cents is None for flow in flows):
        result.reason = "valor_desconhecido"
        return result
    if not _has_cash_history(conn, end, account_ids):
        result.reason = "historico_incompleto"
        result.time_weighted_pct = None
        result.time_weighted_approximate = False
        return result
    first = min(flow.on for flow in flows)
    for series, field in ((12, "cdi"), (433, "ipca")):
        coverage = conn.execute("SELECT * FROM sgs_sync WHERE series=?", (series,)).fetchone()
        rows = conn.execute(
            "SELECT on_date,pct FROM sgs_rate WHERE series=? AND on_date<=? ORDER BY on_date",
            (series, end.isoformat()),
        ).fetchall()
        rates = [Rate(date.fromisoformat(row["on_date"]), row["pct"]) for row in rows]
        if not rates or not coverage["start_on"] or coverage["start_on"] > first.isoformat():
            result.reason = "historico_incompleto"
            continue
        if series == 433:
            first_month = first.year * 12 + first.month
            last_month = rates[-1].on.year * 12 + rates[-1].on.month
            months = {rate.on.year * 12 + rate.on.month for rate in rates}
            if not set(range(first_month + 1, last_month + 1)) <= months:
                result.reason = "historico_incompleto"
                continue
        cents = simulate(flows, rates, end, monthly=series == 433)
        if field == "cdi":
            result.cdi_cents, result.cdi_as_of = cents, rates[-1].on
        else:
            result.ipca_cents, result.ipca_as_of = cents, rates[-1].on
        if coverage["end_on"] < end.isoformat():
            result.estimated = True
    states = get_settings(conn)
    result.estimated |= any(state.status == "atrasada" for state in states.sources)
    return result
