"""Funding e Trading History da OKX, sem I/O nem retenção da linha de UID (R15 §3)."""

import csv
import io
import re
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from typing import Literal
from zoneinfo import ZoneInfo

from core.imports.investment_rows import AssetRef, MovementRow
from core.investments.decimals import decimal_sum, ensure_decimal_text, to_cents
from core.investments.types import (
    AssetKind,
    BrlQuality,
    Market,
    MovementKind,
    PriceSource,
    QuoteCurrency,
)

History = Literal["funding", "trading"]
FUNDING_HEADER = (
    "id",
    "Time",
    "Type",
    "Amount",
    "Before Balance",
    "After Balance",
    "Symbol",
    "Amount-BRL",
)
TRADING_HEADER = (
    "id",
    "Order id",
    "Time",
    "Trade Type",
    "Symbol",
    "Action",
    "Amount",
    "Trading Unit",
    "Filled Price",
    "PnL",
    "Fee",
    "Fee Unit",
    "Position Change",
    "Position Balance",
    "Balance Change",
    "Balance",
    "Balance Unit",
    "Filled_price-BRL",
    "Pnl-BRL",
    "Fee-BRL",
    "Balance-BRL",
    "Balance_change-BRL",
)
YIELDS = {"Deposit yield", "Liquid Staking earnings"}
INTERNAL = {"Stake", "Redeem staking", "Liquid Staking subscription", "Liquid Staking swapping"}
TRANSFERS = {"To unified trading account", "From unified trading account"}
CONVERSIONS = {"Convert", "Buy", "Sell"}
FUNDING_EVENTS = YIELDS | INTERNAL | TRANSFERS | CONVERSIONS | {"Deposit", "Withdrawal", "Received"}
_SYMBOL = re.compile(r"[A-Z0-9]{1,24}")
_ID = re.compile(r"[0-9]{1,64}")


class OkxReadError(ValueError):
    """Só o código sai do leitor; nenhum conteúdo do arquivo entra no erro."""

    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


@dataclass(frozen=True, slots=True)
class OkxRecord:
    external_id: str
    posted_on: date
    event: str
    symbol: str
    quantity: str
    amount_brl: str | None
    order_id: str | None = None
    pair: str | None = None
    fee: str | None = None
    fee_symbol: str | None = None
    fee_brl: str | None = None


@dataclass(frozen=True, slots=True)
class OkxOrder:
    order_id: str
    balance_by_currency: dict[str, str]
    fee_by_currency: dict[str, str]
    balance_cents: int | None
    fee_cents: int | None


@dataclass(frozen=True, slots=True)
class ParsedOkxDocument:
    source: History
    records: tuple[OkxRecord, ...]
    rows: tuple[MovementRow, ...]
    orders: tuple[OkxOrder, ...] = ()
    warnings: tuple[str, ...] = ()
    parser_version: str = "okx-csv-v1"

    @property
    def internal_transfer_count(self) -> int:
        """Transferências entre as contas Funding e Trading, que não viram movimento."""
        return sum(record.event in TRANSFERS for record in self.records)


def _number(value: str) -> str:
    return ensure_decimal_text(value)


def _optional_number(value: str) -> str | None:
    return _number(value) if value else None


def _symbol(value: str) -> str:
    if not _SYMBOL.fullmatch(value):
        raise OkxReadError("okx_invalid_row")
    return value


def _id(value: str) -> str:
    if not _ID.fullmatch(value):
        raise OkxReadError("okx_invalid_row")
    return value


def _date(value: str) -> date:
    if not re.fullmatch(r"\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}", value):
        raise OkxReadError("okx_invalid_row")
    timestamp = datetime.strptime(value, "%Y-%m-%d %H:%M:%S")
    return (
        timestamp.replace(tzinfo=timezone(timedelta(hours=-3)))
        .astimezone(ZoneInfo("America/Sao_Paulo"))
        .date()
    )


def _record(values: dict[str, str], source: History) -> OkxRecord:
    external_id, posted_on = _id(values["id"]), _date(values["Time"])
    if source == "funding":
        event = values["Type"]
        if event not in FUNDING_EVENTS:
            raise OkxReadError("okx_event_unsupported")
        quantity = _number(values["Amount"])
        amount = _optional_number(values["Amount-BRL"])
        positive = YIELDS | {
            "Deposit",
            "Received",
            "Redeem staking",
            "Liquid Staking swapping",
            "Buy",
        }
        negative = {"Withdrawal", "Stake", "Liquid Staking subscription", "Sell"}
        for number in (quantity, amount):
            if number is not None and (
                (event in positive and Decimal(number) < 0)
                or (event in negative and Decimal(number) > 0)
            ):
                raise OkxReadError("okx_invalid_row")
        return OkxRecord(external_id, posted_on, event, _symbol(values["Symbol"]), quantity, amount)
    if values["Trade Type"] != "Spot" or values["Action"] not in ("", "Buy", "Sell"):
        raise OkxReadError("okx_event_unsupported")
    pair = values["Symbol"]
    currencies = pair.removesuffix("-CONVERT").split("-")
    if len(currencies) != 2 or currencies[0] == currencies[1]:
        raise OkxReadError("okx_invalid_row")
    for currency in currencies:
        _symbol(currency)
    if not values["Action"] and not pair.endswith("-CONVERT"):
        raise OkxReadError("okx_event_unsupported")
    symbol, fee_symbol = _symbol(values["Balance Unit"]), _symbol(values["Fee Unit"])
    if symbol not in currencies or fee_symbol not in currencies:
        raise OkxReadError("okx_invalid_row")
    quantity = _number(values["Balance Change"])
    amount = _optional_number(values["Balance_change-BRL"])
    if amount is not None and Decimal(quantity) * Decimal(amount) < 0:
        raise OkxReadError("okx_invalid_row")
    return OkxRecord(
        external_id,
        posted_on,
        values["Action"] or "Convert",
        symbol,
        quantity,
        amount,
        _id(values["Order id"]),
        pair,
        _number(values["Fee"]),
        fee_symbol,
        _optional_number(values["Fee-BRL"]),
    )


def _asset(symbol: str) -> AssetRef:
    money = symbol in ("BRL", "USD", "USDT")
    return AssetRef(
        name=symbol,
        symbol=symbol,
        kind=AssetKind.moeda if money else AssetKind.cripto,
        market=Market.nenhum if symbol == "USD" else Market.okx,
        quote_currency=QuoteCurrency.BRL if money else QuoteCurrency.USDT,
        price_source=PriceSource.bcb if symbol == "USD" else PriceSource.okx,
    )


def _cents(values: list[str | None]) -> int | None:
    total = decimal_sum(values)
    return None if total is None else to_cents(Decimal(total))


def _movement(
    record: OkxRecord,
    kind: MovementKind,
    *,
    quantity: str,
    amount: int | None,
    external_id: str,
    fee: int | None = None,
) -> MovementRow:
    return MovementRow(
        kind=kind,
        posted_on=record.posted_on,
        asset=_asset(record.symbol),
        quantity=quantity,
        amount_cents=amount,
        brl_quality=BrlQuality.medido if amount is not None else None,
        external_id=external_id,
        fee_cents=fee,
    )


def _funding(records: tuple[OkxRecord, ...]) -> tuple[MovementRow, ...]:
    groups: dict[str, list[OkxRecord]] = defaultdict(list)
    for record in records:
        if record.event in TRANSFERS:
            continue
        key = (
            f"yield:{record.posted_on}:{record.symbol}"
            if record.event in YIELDS
            else record.external_id
        )
        groups[key].append(record)
    rows = []
    for key, group in groups.items():
        record = group[0]
        if record.event in YIELDS:
            kind = MovementKind.rendimento
        elif record.event == "Received":
            kind = MovementKind.airdrop
        elif record.event in INTERNAL:
            kind = MovementKind.aplicacao_interna
        elif record.event in CONVERSIONS:
            kind = MovementKind.conversao
        elif record.symbol != "BRL":
            kind = MovementKind.evento
        else:
            kind = (
                MovementKind.entrada_de_dinheiro
                if record.event == "Deposit"
                else MovementKind.retirada
            )
        quantity = decimal_sum([r.quantity for r in group])
        assert quantity is not None
        rows.append(
            _movement(
                record,
                kind,
                quantity=quantity,
                amount=_cents([r.amount_brl for r in group]),
                external_id=key,
            )
        )
    return tuple(rows)


def _trading(
    records: tuple[OkxRecord, ...],
) -> tuple[tuple[MovementRow, ...], tuple[OkxOrder, ...]]:
    groups: dict[str, list[OkxRecord]] = defaultdict(list)
    for record in records:
        assert record.order_id is not None
        groups[record.order_id].append(record)
    rows, orders = [], []
    for order_id, group in groups.items():
        if len({r.pair for r in group}) != 1 or len({r.event for r in group}) != 1:
            raise OkxReadError("okx_order_invalid")
        balances: dict[str, list[str | None]] = defaultdict(list)
        fees: dict[str, list[str | None]] = defaultdict(list)
        for record in group:
            balances[record.symbol].append(record.quantity)
            assert record.fee_symbol is not None
            fees[record.fee_symbol].append(record.fee)
        balance_totals = {symbol: decimal_sum(parts) for symbol, parts in balances.items()}
        fee_totals = {symbol: decimal_sum(parts) for symbol, parts in fees.items()}
        incoming = [
            symbol
            for symbol, value in balance_totals.items()
            if value is not None and Decimal(value) > 0
        ]
        outgoing = [
            symbol
            for symbol, value in balance_totals.items()
            if value is not None and Decimal(value) < 0
        ]
        if len(incoming) != 1 or len(outgoing) != 1 or len(balance_totals) != 2:
            raise OkxReadError("okx_order_invalid")
        received = [r for r in group if r.symbol == incoming[0]]
        # Linhas sem recebimento entram nas somas, mas não datam a conversão.
        representative = max(
            (r for r in received if Decimal(r.quantity) > 0), key=lambda r: r.posted_on
        )
        quantity = balance_totals[incoming[0]]
        assert quantity is not None
        fee = _cents([r.fee_brl for r in group])
        rows.append(
            _movement(
                representative,
                MovementKind.conversao,
                quantity=quantity,
                amount=_cents([r.amount_brl for r in received]),
                external_id=order_id,
                fee=fee,
            )
        )
        orders.append(
            OkxOrder(
                order_id,
                {k: v for k, v in balance_totals.items() if v is not None},
                {k: v for k, v in fee_totals.items() if v is not None},
                _cents([r.amount_brl for r in group]),
                fee,
            )
        )
    return tuple(rows), tuple(orders)


def build_document(source: History, records: Iterable[OkxRecord]) -> ParsedOkxDocument:
    """Recompõe os mesmos grupos depois da união dos IDs de arquivos sobrepostos."""
    unique: dict[str, OkxRecord] = {}
    for record in records:
        if record.external_id in unique and unique[record.external_id] != record:
            raise OkxReadError("okx_id_conflict")
        unique[record.external_id] = record
    items = tuple(unique.values())
    try:
        rows, orders = (_funding(items), ()) if source == "funding" else _trading(items)
        warnings = []
        if any(row.amount_cents is None for row in rows):
            warnings.append("amount_brl_missing")
        # Apesar do nome, marca depósito ou saque em cripto, que fica fora do guardado
        # mesmo quando o arquivo informa o valor em reais.
        if any(r.event in ("Deposit", "Withdrawal") and r.symbol != "BRL" for r in items):
            warnings.append("entrada sem valor em reais")
        return ParsedOkxDocument(source, items, rows, orders, tuple(warnings))
    except OkxReadError:
        raise
    except ValueError:
        raise OkxReadError("okx_invalid_row") from None


def parse_okx(content: bytes) -> ParsedOkxDocument:
    if not content.strip():
        raise OkxReadError("okx_empty_file")
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise OkxReadError("okx_invalid_encoding") from None
    try:
        reader = csv.reader(io.StringIO(text, newline=""), strict=True)
        metadata = [cell.lstrip("\ufeff") for cell in next(reader)]
        if (
            len(metadata) != 3
            or not metadata[0].startswith("UID:")
            or not metadata[1].startswith("Account Type:")
        ):
            raise OkxReadError("okx_layout_unsupported")
        if metadata[2] != "Time Zone:UTC-3":
            raise OkxReadError("okx_timezone_unsupported")
        # Não transportar UID, tipo da conta nem fuso para o documento normalizado.
        del metadata
        header = tuple(cell.lstrip("\ufeff") for cell in next(reader))
        source: History
        if header == FUNDING_HEADER:
            source = "funding"
        elif header == TRADING_HEADER:
            source = "trading"
        else:
            raise OkxReadError("okx_layout_unsupported")
        lines = []
        for cells in reader:
            if not cells:
                continue
            if len(cells) != len(header):
                raise OkxReadError("okx_invalid_row")
            lines.append((_record(dict(zip(header, cells, strict=True)), source), cells))
        if not lines:
            raise OkxReadError("okx_empty_file")
        # Só depois de validar todas as linhas: uma inválida vence o conflito, onde quer
        # que esteja. O registro normalizado não guarda horário nem saldos, então a linha
        # inteira é comparada aqui, só em memória.
        cells_by_id: dict[str, list[str]] = {}
        for record, cells in lines:
            if cells_by_id.setdefault(record.external_id, cells) != cells:
                raise OkxReadError("okx_id_conflict")
        records = [record for record, _ in lines]
        return build_document(source, records)
    except OkxReadError:
        raise
    except StopIteration:
        raise OkxReadError("okx_layout_unsupported") from None
    except (ValueError, csv.Error):
        raise OkxReadError("okx_invalid_row") from None
