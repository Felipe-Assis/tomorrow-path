"""Account Statement: Holdings pela direita, Activity pelo código, R15 §10.4.

Só os códigos observados na fixture são importados. Descrição de atividade,
conta, titular, endereço e nome original do arquivo não fazem parte do resultado.
"""

import calendar
import re
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, localcontext

from core.imports.investment_rows import AssetRef, MovementRow, PositionRow, PriceRow
from core.imports.pdf import ImportBatch, PdfReadError
from core.investments.decimals import ensure_decimal_text, to_cents
from core.investments.types import (
    AssetKind,
    Market,
    MovementKind,
    PriceSource,
    QuoteCurrency,
    Situation,
)

PARSER_VERSION = "drivewealth-v1"
TITLE = "Account Statement Inter Co Securities LLC"
HOLDINGS_HEADER = (
    "Description Symbol Quantity Unit Cost Total Cost Market Price "
    "Market Value Gain/ (Loss) A/C Type"
)
ACTIVITY_HEADER = (
    "Trade Date Settle Date Currency Activity Type Symbol / Description Quantity Price Amount"
)
_NUMBER = re.compile(r"\(?-?(?:[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+)(?:\.[0-9]+)?\)?")
_MONTHS = {month: i for i, month in enumerate(calendar.month_name) if month}
_PERIOD = re.compile(r"([A-Za-z]+) ([0-9]{2}) ([0-9]{4}) To ([A-Za-z]+) ([0-9]{2}) ([0-9]{4})\b")
_SYMBOL = re.compile(r"[A-Z][A-Z0-9.\-]{0,15}")


@dataclass(frozen=True, slots=True)
class UnknownActivity:
    posted_on: date
    activity_type: str
    native_amount: str


@dataclass(frozen=True, slots=True)
class DriveWealthBatch(ImportBatch):
    ending_value_cents: int = 0
    holdings_value_cents: int = 0
    unknown_activities: tuple[UnknownActivity, ...] = ()

    @property
    def difference_cents(self) -> int:
        return self.ending_value_cents - self.holdings_value_cents


def _number(text: str) -> str:
    if not _NUMBER.fullmatch(text) or text.startswith("(") != text.endswith(")"):
        raise PdfReadError("drivewealth_number_invalid")
    value = text.replace(",", "")
    if value.startswith("("):
        value = "-" + value[1:-1]
    return ensure_decimal_text(value)


def _period(lines: list[str]) -> date:
    periods: set[date] = set()
    for line in lines:
        match = _PERIOD.match(line)
        if match:
            start_month, start_day, start_year, end_month, end_day, end_year = match.groups()
            start = date(int(start_year), _MONTHS[start_month], int(start_day))
            end = date(int(end_year), _MONTHS[end_month], int(end_day))
            if start.day != 1 or start.year != end.year or start.month != end.month:
                raise PdfReadError("drivewealth_period_invalid")
            if end.day != calendar.monthrange(end.year, end.month)[1]:
                raise PdfReadError("drivewealth_period_invalid")
            periods.add(end)
    if len(periods) != 1:
        raise PdfReadError("drivewealth_period_invalid")
    return periods.pop()


def _holding(line: str, *, sweep: bool, as_of: date) -> tuple[PositionRow, PriceRow]:
    fields = line.rsplit(None, 8)
    if len(fields) != 9:
        raise PdfReadError("drivewealth_layout_unknown")
    description, symbol, *numbers, account_type = fields
    if not _SYMBOL.fullmatch(symbol) or account_type != "M":
        raise PdfReadError("drivewealth_layout_unknown")
    quantity, unit_cost, total_cost, price, value, gain = map(_number, numbers)
    if any(Decimal(n) < 0 for n in (quantity, unit_cost, total_cost, price, value)):
        raise PdfReadError("drivewealth_number_invalid")
    kind = AssetKind.moeda if sweep else AssetKind.etf if "ETF" in description else AssetKind.acao
    asset = AssetRef(
        name="Dólar em conta" if sweep else description,
        symbol=symbol,
        kind=kind,
        market=Market.eua,
        quote_currency=QuoteCurrency.USD,
        price_source=PriceSource.drivewealth_extrato,
    )
    return (
        PositionRow(
            asset=asset,
            as_of=as_of,
            quantity=quantity,
            value_native=value,
            situation=Situation.livre,
        ),
        PriceRow(
            asset=asset,
            date=as_of,
            price=price,
            currency=QuoteCurrency.USD,
            source=PriceSource.drivewealth_extrato,
        ),
    )


def _parse(text: str) -> DriveWealthBatch:
    lines = [" ".join(line.split()) for line in text.splitlines() if line.strip()]
    if not lines or lines[0] != TITLE:
        raise PdfReadError("drivewealth_layout_unknown")
    as_of = _period(lines)
    rows: list[PositionRow | MovementRow | PriceRow] = []
    assets: dict[str, AssetRef] = {}
    ending: int | None = None
    holdings_value = Decimal(0)
    unknown: list[UnknownActivity] = []
    seen_movements: set[str] = set()
    seen_headers: set[str] = set()
    section = ""
    sweep = False
    header_ready = False
    page_header = False
    for line in lines:
        # Essas linhas são descartadas antes de interpretar qualquer tabela.
        if line == TITLE:
            page_header = True
            continue
        if page_header:
            if line.startswith("Account ") and "Account Name:" in line:
                page_header = False
            continue
        if (
            line == TITLE
            or line.startswith(("Account ", "Page ", "Clearing and execution "))
            or _PERIOD.match(line)
        ):
            continue
        if line.startswith("Ending Account Value "):
            ending = to_cents(Decimal(_number(line.split()[-2].removeprefix("$"))))
        if line in ("HOLDINGS", "ACTIVITY", "SWEEP ACTIVITY"):
            section, header_ready = line, False
            continue
        if line in ("CURRENT MONTH AGGREGATE INTEREST ACCRUED", "BANK BALANCE ALLOCATION"):
            section = ""
            continue
        if section == "HOLDINGS":
            if line in ("Equity", "MoneyMarket funds"):
                sweep = line == "MoneyMarket funds"
                header_ready = False
                continue
            if line == HOLDINGS_HEADER:
                seen_headers.add("HOLDINGS")
                header_ready = True
                continue
            if line == "BY SIPC)" and sweep:
                continue
            if not header_ready:
                raise PdfReadError("drivewealth_layout_unknown")
            position, price = _holding(line, sweep=sweep, as_of=as_of)
            symbol = position.asset.symbol
            assert symbol is not None
            if symbol in assets:
                raise PdfReadError("drivewealth_position_duplicate")
            assets[symbol] = position.asset
            rows.extend((position, price))
            holdings_value += Decimal(position.value_native or "0")
        elif section in ("ACTIVITY", "SWEEP ACTIVITY"):
            if line == ACTIVITY_HEADER:
                seen_headers.add(section)
                header_ready = True
                continue
            if not header_ready:
                raise PdfReadError("drivewealth_layout_unknown")
            head = line.split(None, 4)
            if len(head) != 5:
                raise PdfReadError("drivewealth_layout_unknown")
            trade, settle, currency, activity_type, rest = head
            posted_on = datetime.strptime(trade, "%m/%d/%Y").date()
            datetime.strptime(settle, "%m/%d/%Y")
            if currency != "USD" or posted_on.strftime("%Y-%m") != as_of.strftime("%Y-%m"):
                raise PdfReadError("drivewealth_activity_invalid")
            description, quantity, activity_price, amount = rest.rsplit(None, 3)
            _number(quantity)
            _number(activity_price)
            native = _number(amount)
            if section == "SWEEP ACTIVITY":
                continue
            if activity_type not in ("DIV", "DIVNRA"):
                # Código só; o texto livre pode conter identificadores privados.
                if not re.fullmatch(r"[A-Z][A-Z0-9_]{0,20}", activity_type):
                    raise PdfReadError("drivewealth_activity_invalid")
                unknown.append(UnknownActivity(posted_on, activity_type, native))
                continue
            match = re.search(rf"\b{activity_type}:([A-Z][A-Z0-9.\-]*)\(", description)
            if match is None or not _SYMBOL.fullmatch(match[1]):
                raise PdfReadError("drivewealth_activity_invalid")
            symbol = match[1]
            if symbol not in assets:
                # Activity pode pagar um ativo já vendido; não cria uma posição no fim do mês.
                assets[symbol] = AssetRef(
                    name=symbol,
                    symbol=symbol,
                    kind=AssetKind.acao,
                    market=Market.eua,
                    quote_currency=QuoteCurrency.USD,
                    price_source=PriceSource.drivewealth_extrato,
                )
            asset = assets[symbol]
            if (activity_type == "DIV" and Decimal(native) < 0) or (
                activity_type == "DIVNRA" and Decimal(native) > 0
            ):
                raise PdfReadError("drivewealth_activity_invalid")
            with localcontext() as context:
                context.prec = 120
                canonical_amount = format(Decimal(native).normalize(), "f")
            key = f"{posted_on}:{activity_type}:{asset.symbol}:{canonical_amount}"
            if key in seen_movements:
                continue
            seen_movements.add(key)
            rows.append(
                MovementRow(
                    asset=asset,
                    posted_on=posted_on,
                    kind=MovementKind.rendimento
                    if activity_type == "DIV"
                    else MovementKind.imposto_retido,
                    native_amount=native,
                    native_currency=QuoteCurrency.USD,
                    external_id=key,
                )
            )
    if ending is None or not assets or not {"HOLDINGS", "ACTIVITY"}.issubset(seen_headers):
        raise PdfReadError("drivewealth_layout_unknown")
    dividends = {
        (r.posted_on, r.asset)
        for r in rows
        if isinstance(r, MovementRow) and r.kind == MovementKind.rendimento
    }
    if any(
        isinstance(r, MovementRow)
        and r.kind == MovementKind.imposto_retido
        and (r.posted_on, r.asset) not in dividends
        for r in rows
    ):
        raise PdfReadError("drivewealth_dividend_missing")
    total = to_cents(holdings_value)
    warnings = []
    if ending != total:
        warnings.append("drivewealth_total_mismatch")
    if unknown:
        warnings.append("drivewealth_unknown_activity")
    return DriveWealthBatch(
        rows=tuple(rows),
        namespace="drivewealth",
        parser_version=PARSER_VERSION,
        period_key=as_of.strftime("%Y-%m"),
        warnings=tuple(warnings),
        ending_value_cents=ending,
        holdings_value_cents=total,
        unknown_activities=tuple(unknown),
    )


def parse_text(text: str) -> DriveWealthBatch:
    try:
        return _parse(text)
    except PdfReadError:
        raise
    except (ValueError, ArithmeticError, KeyError, IndexError):
        raise PdfReadError("drivewealth_layout_unknown") from None
