"""Foto completa da OKX e emenda diária com CSV, aplicada em uma transação."""

import json
import logging
import re
import sqlite3
from collections import defaultdict
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal, localcontext
from typing import Any
from zoneinfo import ZoneInfo

from pydantic import BaseModel

from app.db import write_tx
from app.services.investments import apply_batch, checked_write
from app.services.investments.assets import resolve_asset
from app.services.investments.movements import replace_batch
from core.imports.investment_rows import AssetRef, MovementRow, PositionRow, PriceRow
from core.integrations.okx import OkxClient, OkxError
from core.investments.decimals import decimal_sum, ensure_decimal_text, to_cents
from core.investments.types import (
    AssetKind,
    BrlQuality,
    FxSource,
    Market,
    MovementKind,
    PositionOrigin,
    PositionQuality,
    PriceSource,
    QuoteCurrency,
    Venue,
)
from core.investments.valuation import FxQuote

ZONE = ZoneInfo("America/Sao_Paulo")
logger = logging.getLogger(__name__)


class SyncResult(BaseModel):
    enabled: bool
    status: str
    last_success_at: str | None
    error_code: str | None
    warnings: list[str]


def status(conn: sqlite3.Connection) -> SyncResult:
    connection = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
    state = conn.execute("SELECT * FROM integration_state WHERE name='okx'").fetchone()
    enabled = bool(connection and connection["enabled"])
    return SyncResult(
        enabled=enabled,
        status=state["status"] if enabled else "desligada",
        last_success_at=connection["last_success_at"] if connection else None,
        error_code=connection["error_code"] if connection else None,
        warnings=json.loads(connection["warnings_json"]) if connection else [],
    )


def record_failure(
    conn: sqlite3.Connection, code: str, now: datetime, *, revision: int | None = None
) -> SyncResult:
    with write_tx(conn):
        current = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
        if (
            not current
            or not current["enabled"]
            or (revision is not None and current["revision"] != revision)
        ):
            return status(conn)
        conn.execute(
            "UPDATE okx_connection SET last_attempt_at=?,error_code=? WHERE id=1",
            (now.isoformat(), code),
        )
        generic = "unauthorized" if code in {"okx_permission", "okx_credentials"} else "unavailable"
        conn.execute(
            "UPDATE integration_state SET status=?,last_error_code=? WHERE name='okx'",
            ("atrasada" if current["last_success_at"] else "erro", generic),
        )
    return status(conn)


def _decimal(value: Any) -> Decimal:
    return Decimal(ensure_decimal_text(value))


def _text(value: Decimal) -> str:
    return format(value.quantize(Decimal("0.000000000000000001")).normalize(), "f")


def _symbol(value: Any) -> str:
    if not isinstance(value, str) or not re.fullmatch(r"[A-Z0-9]{1,20}", value):
        raise OkxError("okx_response")
    return value


def _date(ts: str) -> date:
    return datetime.fromtimestamp(int(ts) / 1000, UTC).astimezone(ZONE).date()


def _ref(symbol: str) -> AssetRef:
    money = symbol in {"BRL", "USDT"}
    return AssetRef(
        symbol,
        AssetKind.moeda if money else AssetKind.cripto,
        Market.okx,
        QuoteCurrency.BRL if money else QuoteCurrency.USDT,
        PriceSource.okx,
        symbol,
    )


def _cutoffs(conn: sqlite3.Connection, account_id: int) -> dict[str, str]:
    return {
        r[0]: r[1]
        for r in conn.execute(
            "SELECT source,max(json_extract(payload_json,'$.posted_on')) FROM okx_import_record"
            " WHERE account_id=? GROUP BY source",
            (account_id,),
        )
    }


def _pages(
    client: OkxClient,
    endpoint: str,
    params: dict[str, str],
    *,
    cursor: str,
    oldest: str | None = None,
) -> list[dict[str, Any]]:
    result: list[dict[str, Any]] = []
    seen: set[str] = set()
    for _ in range(10000):
        page = client.get(endpoint, {**params, "limit": "100"})
        result.extend(page)
        if len(page) < 100:
            return result
        if oldest is not None and min(int(row["ts"]) for row in page) <= int(oldest):
            return result
        last = str(page[-1][cursor])
        if last in seen:
            raise OkxError("okx_pagination")
        seen.add(last)
        if endpoint.startswith("fiat/"):
            params = {**params, "before": last}
        else:
            # A primeira página de funding usa ts; as demais usam billId para não
            # perder itens que compartilham o mesmo milissegundo.
            params = {k: v for k, v in params.items() if k != "before"}
            params["after"] = last
            if endpoint == "asset/bills-history":
                params["pagingType"] = "2"
        client.sleep(1)
    raise OkxError("okx_pagination")


def _fetch(
    conn: sqlite3.Connection, client: OkxClient, connection: sqlite3.Row, today: date
) -> tuple[
    list[PositionRow | PriceRow],
    list[tuple[Any, ...]],
    str | None,
    str | None,
    list[str],
    dict[str, str],
]:
    client.authorize()
    trading = client.get("account/balance")
    funding = client.get("asset/balances")
    earn = client.get("finance/staking-defi/orders-active")
    valuation = client.get("asset/asset-valuation", {"ccy": "USDT"})
    quantities: dict[tuple[str, str], Decimal] = defaultdict(Decimal)
    if len(trading) != 1 or not isinstance(trading[0].get("details"), list):
        raise OkxError("okx_response")
    for row in trading[0]["details"]:
        quantities[(_symbol(row["ccy"]), "trading")] += _decimal(row["eq"])
    for row in funding:
        quantities[(_symbol(row["ccy"]), "funding")] += _decimal(row["bal"])
    for order in earn:
        for row in order["investData"]:
            quantities[(_symbol(row["ccy"]), "earn")] += _decimal(row["amt"])
    for row in conn.execute(
        "SELECT DISTINCT a.symbol FROM position p JOIN asset a ON a.id=p.asset_id"
        " WHERE p.account_id=? AND a.market='okx' AND a.archived_at IS NULL"
        " AND a.symbol IS NOT NULL",
        (connection["account_id"],),
    ):
        if not re.fullmatch(r"[A-Z0-9]{1,20}", row[0]):
            continue
        for venue in ("trading", "funding", "earn"):
            quantities.setdefault((row[0], venue), Decimal(0))
    warnings = []
    rows: list[PositionRow | PriceRow] = []
    prices: dict[str, Decimal | None] = {}
    value_sources: dict[str, str] = {}

    def ticker(pair: str) -> Decimal | None:
        if pair not in prices:
            if not client.has_pair(pair):
                prices[pair] = None
            else:
                data = client.get("market/ticker", {"instId": pair})
                price = _decimal(data[0]["last"])
                if price <= 0:
                    raise OkxError("okx_response")
                prices[pair] = price
        return prices[pair]

    fx = ticker("USDT-BRL")
    if fx is not None:
        rows.append(PriceRow(_ref("USDT"), today, str(fx), QuoteCurrency.BRL, PriceSource.okx))
    total = Decimal(0)
    complete = True
    for (symbol, venue), quantity in sorted(quantities.items()):
        ref = _ref(symbol)
        native = None
        value = None
        conversion = None
        if symbol == "BRL":
            native = quantity
            value = to_cents(quantity)
            if fx:
                total += quantity / fx
            elif quantity:
                complete = False
        elif symbol == "USDT":
            if fx:
                native = quantity * fx
                value = to_cents(native)
            total += quantity
        else:
            direct = ticker(symbol + "-BRL")
            if direct is not None:
                value = to_cents(quantity * direct)
                value_sources[symbol] = f"okx market/ticker {symbol}-BRL"
                price = direct / fx if fx else None
            else:
                price = ticker(symbol + "-USDT")
            if price is not None:
                rows.append(PriceRow(ref, today, _text(price), QuoteCurrency.USDT, PriceSource.okx))
                native = quantity * price
                total += native
                if fx and direct is None:
                    value = to_cents(native * fx)
                    value_sources[symbol] = f"okx market/ticker {symbol}-USDT × USDT-BRL"
                if fx:
                    conversion = FxQuote(str(fx), FxSource.usdt_brl, today)
            elif quantity:
                complete = False
        if value is None and quantity:
            warnings.append("okx_price_missing")
        # Um saldo ausente em uma foto completa é zero; preço ausente não é.
        if not quantity:
            native, value = Decimal(0), 0
        rows.append(
            PositionRow(
                ref,
                today,
                str(quantity),
                _text(native) if native is not None else None,
                value,
                venue=Venue(venue),
                origin=PositionOrigin.api,
                quality=PositionQuality.medida,
                fx=conversion,
            )
        )
    expected = _decimal(valuation[0]["totalBal"])
    if complete and (
        (expected == 0 and total != 0)
        or (expected != 0 and abs(total - expected) / abs(expected) > Decimal("0.02"))
    ):
        warnings.append("okx_valuation_difference")
    if not complete:
        warnings.append("okx_valuation_incomplete")
    cutoffs = _cutoffs(conn, connection["account_id"])
    starts = {
        source: int(
            (datetime.fromisoformat(day).replace(tzinfo=ZONE) + timedelta(days=1)).timestamp()
        )
        * 1000
        for source, day in cutoffs.items()
    }
    funding_floor = max(int(connection["funding_ts"] or 0), starts.get("funding", 1) - 1)
    funding_params = {"before": str(funding_floor)} if funding_floor else {}
    bills = _pages(
        client,
        "asset/bills-history",
        funding_params,
        cursor="billId",
        oldest=str(funding_floor) if funding_floor else None,
    )
    fills_params = {"instType": "SPOT"}
    if "trading" in starts:
        fills_params["begin"] = str(starts["trading"])
    if connection["fills_id"]:
        fills_params["before"] = connection["fills_id"]
    fills = _pages(client, "trade/fills-history", fills_params, cursor="billId")
    events: list[tuple[Any, ...]] = []
    for bill in bills:
        ts, symbol = str(bill["ts"]), _symbol(bill["ccy"])
        change = str(_decimal(bill["balChg"]))
        if bill["type"] in {"83", "89", "139"}:
            kind = "rendimento"
        elif bill["type"] in {"1", "2"} and symbol != "BRL":
            kind = "evento"
        else:
            continue
        events.append(("funding", str(bill["billId"]), ts, symbol, change, kind, None))
    for source, endpoint, kind, sign in [
        ("deposits", "deposit", "entrada_de_dinheiro", 1),
        ("withdrawals", "withdrawal", "retirada", -1),
    ]:
        params = {"ccy": "BRL", "state": "completed"}
        # Uma ordem criada antes da última leitura pode concluir só hoje.
        # Relemos as ordens concluídas e deduplicamos por ordId.
        for row in _pages(client, f"fiat/{endpoint}-order-history", params, cursor="cTime"):
            if (
                row["state"] == "completed"
                and row["ccy"] == "BRL"
                and row["paymentMethod"] == "PIX"
            ):
                amount = _decimal(row["amt"])
                if amount < 0:
                    raise OkxError("okx_response")
                events.append(
                    (
                        source,
                        str(row["ordId"]),
                        str(row["cTime"]),
                        None,
                        None,
                        kind,
                        to_cents(amount) * sign,
                    )
                )
    for fill in fills:
        symbol = _symbol(fill["instId"].split("-")[0])
        qty = _decimal(fill["fillSz"])
        if fill["side"] not in {"buy", "sell"} or qty < 0:
            raise OkxError("okx_response")
        qty *= 1 if fill["side"] == "buy" else -1
        events.append(
            ("fills", str(fill["billId"]), str(fill["ts"]), symbol, str(qty), "conversao", None)
        )
    funding_ts = str(max([int(b["ts"]) for b in bills] + [funding_floor]))
    fills_id = str(fills[0]["billId"]) if fills else connection["fills_id"]
    return rows, events, funding_ts, fills_id, sorted(set(warnings)), value_sources


def _update_history_gap(conn: sqlite3.Connection, connection: sqlite3.Row, now: datetime) -> None:
    start, end = connection["history_gap_start"], connection["history_gap_end"]
    previous = connection["last_success_at"]
    if previous and now - datetime.fromisoformat(previous) > timedelta(days=60):
        missed_start = datetime.fromisoformat(previous).astimezone(ZONE).date().isoformat()
        missed_end = (now.astimezone(ZONE).date() - timedelta(days=60)).isoformat()
        start = min(start, missed_start) if start else missed_start
        end = max(end, missed_end) if end else missed_end
    conn.execute(
        "UPDATE okx_connection SET history_gap_start=?,history_gap_end=? WHERE id=1", (start, end)
    )
    _reconcile_history_gap(conn, connection["account_id"])


def _reconcile_history_gap(conn: sqlite3.Connection, account_id: int) -> None:
    connection = conn.execute(
        "SELECT * FROM okx_connection WHERE id=1 AND account_id=?", (account_id,)
    ).fetchone()
    if not connection:
        return
    start, end = connection["history_gap_start"], connection["history_gap_end"]
    if start:
        first, last = conn.execute(
            "SELECT min(json_extract(payload_json,'$.posted_on')),"
            "max(json_extract(payload_json,'$.posted_on')) FROM okx_import_record"
            " WHERE account_id=? AND source='trading'",
            (account_id,),
        ).fetchone()
        if first and first <= start and last >= end:
            start, end = None, None
    warnings = set(json.loads(connection["warnings_json"]))
    warnings.discard("okx_csv_needed")
    if start:
        warnings.add("okx_csv_needed")
    conn.execute(
        "UPDATE okx_connection SET history_gap_start=?,history_gap_end=?,warnings_json=?"
        " WHERE id=1",
        (start, end, json.dumps(sorted(warnings))),
    )


def _apply_events(conn: sqlite3.Connection, account_id: int, events: list[tuple[Any, ...]]) -> None:
    conn.executemany(
        "INSERT OR IGNORE INTO okx_api_event VALUES(?,?,?,?,?,?,?,?)",
        [(account_id, *e) for e in events],
    )
    cutoffs = _cutoffs(conn, account_id)
    groups: dict[tuple[str, str, str | None, str, str], list[sqlite3.Row]] = defaultdict(list)
    for event in conn.execute("SELECT * FROM okx_api_event WHERE account_id=?", (account_id,)):
        source = "trading" if event["source"] == "fills" else "funding"
        day = _date(event["ts"]).isoformat()
        if day <= cutoffs.get(source, ""):
            continue
        key = "daily" if event["kind"] == "rendimento" else event["external_id"]
        groups[(source, day, event["symbol"], event["kind"], key)].append(event)
    prepared: dict[str, list[MovementRow]] = {"funding": [], "trading": []}
    for (source, day, symbol, kind, key), parts in groups.items():
        qty = decimal_sum([p["quantity"] for p in parts])
        amount = parts[0]["amount_cents"]
        prepared[source].append(
            MovementRow(
                MovementKind(kind),
                date.fromisoformat(day),
                asset=_ref(symbol) if symbol else None,
                quantity=qty if symbol else None,
                amount_cents=amount,
                brl_quality=BrlQuality.medido if amount is not None else None,
                external_id=f"{day}:{symbol}:{kind}:{key}",
            )
        )
    for source, movements in prepared.items():
        namespace = f"okx:api:{source}"
        replace_batch(
            conn,
            account_id=account_id,
            batch_key=namespace,
            rows=movements,
            resolve=lambda ref: resolve_asset(conn, ref)[0],
            external_namespace=namespace,
        )


def reconcile_csv(conn: sqlite3.Connection, account_id: int) -> None:
    """O corte do CSV e a poda da API pertencem à mesma transação da importação."""
    if not conn.in_transaction:
        raise ValueError("A emenda exige a transação da importação.")
    if conn.execute(
        "SELECT 1 FROM okx_api_event WHERE account_id=? LIMIT 1", (account_id,)
    ).fetchone():
        _apply_events(conn, account_id, [])
    _reconcile_history_gap(conn, account_id)


def sync(conn: sqlite3.Connection, client: OkxClient) -> SyncResult:
    connection = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
    return _sync(conn, client, connection)


def _sync(
    conn: sqlite3.Connection, client: OkxClient, connection: sqlite3.Row | None
) -> SyncResult:
    if connection is None or not connection["enabled"]:
        return status(conn)
    current = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
    if not current or not current["enabled"] or current["revision"] != connection["revision"]:
        return status(conn)
    now = client.clock()
    today = now.astimezone(ZONE).date()
    if (
        connection["last_success_at"]
        and datetime.fromisoformat(connection["last_success_at"]).astimezone(ZONE).date() == today
    ):
        return status(conn)
    try:
        with localcontext() as context:
            context.prec = 120
            rows, events, funding_ts, fills_id, warnings, sources = _fetch(
                conn, client, connection, today
            )
        with checked_write(conn):
            current = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
            if (
                not current
                or not current["enabled"]
                or current["revision"] != connection["revision"]
            ):
                return status(conn)
            account_id = connection["account_id"]
            # A foto completa substitui o agregado manual só no dia atual.
            conn.execute(
                "DELETE FROM position WHERE account_id=? AND as_of=? AND origin='manual'"
                " AND asset_id IN (SELECT id FROM asset WHERE market='okx')",
                (account_id, today.isoformat()),
            )
            # Agregados sem símbolo não viram moedas. Uma foto zero encerra o saldo anterior.
            conn.execute(
                "INSERT INTO position(account_id,asset_id,as_of,quantity,value_native,value_cents,"
                "origin,quality,batch_key)"
                " SELECT ?,a.id,?,'0','0',0,'api','medida',? FROM asset a"
                " WHERE a.market='okx' AND a.symbol IS NULL AND EXISTS"
                " (SELECT 1 FROM position p WHERE p.account_id=? AND p.asset_id=a.id"
                " AND p.origin='manual' AND p.as_of<?)"
                " ON CONFLICT(account_id,asset_id,as_of,venue,situation) DO NOTHING",
                (
                    account_id,
                    today.isoformat(),
                    f"okx:retired:{today}",
                    account_id,
                    today.isoformat(),
                ),
            )
            apply_batch(
                conn,
                account_id=connection["account_id"],
                batch_key=f"okx:api:{today}",
                rows=rows,
                manage_transaction=False,
            )
            _apply_events(conn, connection["account_id"], events)
            for symbol, source in sources.items():
                conn.execute(
                    "UPDATE position SET value_source=? WHERE account_id=? AND batch_key=?"
                    " AND asset_id IN (SELECT id FROM asset WHERE market='okx' AND symbol=?)",
                    (source, account_id, f"okx:api:{today}", symbol),
                )
            conn.execute(
                "UPDATE okx_connection SET last_success_at=?,last_attempt_at=?,funding_ts=?,"
                "fills_id=?,warnings_json=?,error_code=NULL WHERE id=1",
                (now.isoformat(), now.isoformat(), funding_ts, fills_id, json.dumps(warnings)),
            )
            conn.execute(
                "UPDATE integration_state SET status='ok',last_success_at=?,last_error_code=NULL,"
                "detail='v1' WHERE name='okx'",
                (now.isoformat(),),
            )
            _update_history_gap(conn, connection, now)
    except (OkxError, ValueError, KeyError, IndexError, TypeError, ArithmeticError) as error:
        code = error.code if isinstance(error, OkxError) else "okx_response"
        return record_failure(conn, code, now, revision=connection["revision"])
    except Exception as error:
        # Toda falha grava a tentativa; sem isso a rotina diária repetiria a chamada a cada minuto.
        logger.error("Falha inesperada na OKX.", extra={"exception_type": type(error).__name__})
        return record_failure(conn, "okx_internal", now, revision=connection["revision"])
    return status(conn)
