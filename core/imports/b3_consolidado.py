"""Consolidado mensal da B3 (R15 §2.1/6.2), sem I/O e sem dados de conta/contrato.

As células numéricas chegam como Decimal, preservadas do XML pelo adaptador XLSX.
Lotes individuais ficam na prévia; a persistência recebe posições agrupadas (ADR-11).
"""

import calendar
import re
from collections.abc import Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import date, datetime
from decimal import Decimal, InvalidOperation

from core.imports.investment_rows import AssetRef, InvestmentRow, MovementRow, PositionRow, PriceRow
from core.investments.decimals import cents_sum, decimal_sum, ensure_decimal_text, to_cents
from core.investments.types import (
    AssetKind,
    BrlQuality,
    Market,
    MovementKind,
    PriceSource,
    QuoteCurrency,
    Situation,
)

PARSER_VERSION = "b3-consolidado-v1"
HEADERS = {
    "Posição - Ações": (
        "Produto",
        "Instituição",
        "Conta",
        "Código de Negociação",
        "CNPJ da Empresa",
        "Código ISIN / Distribuição",
        "Tipo",
        "Escriturador",
        "Quantidade",
        "Quantidade Disponível",
        "Quantidade Indisponível",
        "Motivo",
        "Preço de Fechamento",
        "Valor Atualizado",
    ),
    "Posição - Empréstimos": (
        "Produto",
        "Instituição",
        "Natureza",
        "Número de Contrato",
        "Modalidade",
        "OPA",
        "Liquidação antecipada",
        "Taxa",
        "Comissão",
        "Data de registro",
        "Data de vencimento",
        "Quantidade",
        "Preço de Fechamento",
        "Valor Atualizado",
    ),
    "Posição - Fundos": (
        "Produto",
        "Instituição",
        "Conta",
        "Código de Negociação",
        "CNPJ do Fundo",
        "Código ISIN / Distribuição",
        "Tipo",
        "Administrador",
        "Quantidade",
        "Quantidade Disponível",
        "Quantidade Indisponível",
        "Motivo",
        "Preço de Fechamento",
        "Valor Atualizado",
    ),
    "Posição - Renda Fixa": (
        "Produto",
        "Instituição",
        "Emissor",
        "Código",
        "Indexador",
        "Tipo de regime",
        "Data de Emissão",
        "Vencimento",
        "Quantidade",
        "Quantidade Disponível",
        "Quantidade Indisponível",
        "Motivo",
        "Contraparte",
        "Preço Atualizado MTM",
        "Valor Atualizado MTM",
        "Preço Atualizado CURVA",
        "Valor Atualizado CURVA",
    ),
    "Posição - Tesouro Direto": (
        "Produto",
        "Instituição",
        "Código ISIN",
        "Indexador",
        "Vencimento",
        "Quantidade",
        "Quantidade Disponível",
        "Quantidade Indisponível",
        "Motivo",
        "Valor Aplicado",
        "Valor bruto",
        "Valor líquido",
        "Valor Atualizado",
    ),
    "Proventos Recebidos": (
        "Produto",
        "Pagamento",
        "Tipo de Evento",
        "Instituição",
        "Quantidade",
        "Preço unitário",
        "Valor líquido",
    ),
    "Negociações": (
        "Código de Negociação",
        "Período (Inicial)",
        "Período (Final)",
        "Instituição",
        "Quantidade (Compra)",
        "Quantidade (Venda)",
        "Quantidade (Líquida)",
        "Preço Médio (Compra)",
        "Preço Médio (Venda)",
    ),
}
PRIVATE_COLUMNS = frozenset({"Conta", "Número de Contrato"})
MONTHS = (
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
)
INCOME_EVENTS = frozenset(
    {
        "Rendimento",
        "Juros Sobre Capital Próprio",
        "Dividendo",
        "Reembolso",
        "Juros",
        "Restituição de Capital",
        "Amortização",
    }
)
_PT_NUMBER = re.compile(r"-?(?:[0-9]+|[0-9]{1,3}(?:\.[0-9]{3})+)(?:,[0-9]+)?")


class B3Error(ValueError):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True, slots=True)
class ParsedInvestmentDocument:
    rows: tuple[InvestmentRow, ...]
    period_key: str | None
    warnings: tuple[str, ...]
    requires_confirmation: bool
    empty: bool
    lots: tuple[PositionRow, ...] = ()
    namespace: str = "b3-consolidado"
    parser_version: str = PARSER_VERSION


def _text(value: object) -> str:
    if not isinstance(value, str) or not value.strip() or value.strip() == "-":
        raise B3Error("b3_value_invalid")
    return value.strip()


def _number(value: object) -> str | None:
    if value is None or value == "-" or value == "":
        return None
    if isinstance(value, Decimal):
        parsed = value
    elif type(value) is int:
        parsed = Decimal(value)
    elif isinstance(value, str) and _PT_NUMBER.fullmatch(value.strip()):
        parsed = Decimal(value.strip().replace(".", "").replace(",", "."))
    else:
        raise B3Error("b3_value_invalid")
    return ensure_decimal_text(format(parsed, "f"))


def _cents(value: object) -> int | None:
    number = _number(value)
    return None if number is None else to_cents(Decimal(number))


def _date(value: object) -> date:
    return datetime.strptime(_text(value), "%d/%m/%Y").date()


def _month(filename: str, confirmed: str | None) -> str | None:
    if confirmed is not None:
        if not re.fullmatch(r"[0-9]{4}-[0-9]{2}", confirmed):
            raise B3Error("b3_month_invalid")
        try:
            date.fromisoformat(confirmed + "-01")
        except ValueError:
            raise B3Error("b3_month_invalid") from None
        return confirmed
    # O nome é usado só em memória; nunca compõe a identidade persistida do lote.
    name = re.split(r"[/\\]", filename)[-1].casefold()
    match = re.fullmatch(r"([0-9]{4})-([a-zç]+|[0-9]{2})(?:\([0-9]+\))?\.xlsx", name)
    if match is None:
        return None
    year, month = match.groups()
    if month in MONTHS:
        month = f"{MONTHS.index(month) + 1:02d}"
    return _month("", f"{year}-{month}")


def _table(name: str, table: Sequence[Sequence[object]]) -> list[dict[str, object]]:
    expected = HEADERS.get(name)
    if expected is None:
        raise B3Error("b3_sheet_unsupported")
    if not table:
        raise B3Error("b3_header_unsupported")
    header = tuple(table[0])
    if name == "Posição - Renda Fixa" and header == (*expected, None, None):
        header = header[:-2]
    if header != expected:
        raise B3Error("b3_header_unsupported")
    result = []
    for row in table[1:]:
        # Dados pessoais não participam nem da detecção de rodapé.
        safe = {
            key: row[i] if i < len(row) else None
            for i, key in enumerate(expected)
            if key not in PRIVATE_COLUMNS
        }
        if all(value is None or value == "" for value in safe.values()):
            break
        if any(value == "Total" for value in safe.values()):
            break
        result.append(safe)
    return result


def _asset(row: Mapping[str, object], sheet: str) -> AssetRef:
    product = _text(row["Produto"])
    if sheet == "Posição - Renda Fixa":
        issuer = _text(row["Emissor"])
        return AssetRef(
            name=issuer,
            kind=AssetKind.renda_fixa,
            price_source=PriceSource.nenhuma,
            issuer=issuer,
            indexer=_text(row["Indexador"]),
            maturity_on=_date(row["Vencimento"]),
            market=Market.b3,
            quote_currency=QuoteCurrency.BRL,
        )
    if sheet == "Posição - Tesouro Direto":
        return AssetRef(
            name=product,
            kind=AssetKind.tesouro,
            symbol=_text(row["Código ISIN"]),
            price_source=PriceSource.nenhuma,
            indexer=_text(row["Indexador"]),
            maturity_on=_date(row["Vencimento"]),
            market=Market.b3,
            quote_currency=QuoteCurrency.BRL,
        )
    symbol = _text(row.get("Código de Negociação", product.split(" - ", 1)[0]))
    kind = (
        AssetKind.outro if sheet in ("Posição - Fundos", "Proventos Recebidos") else AssetKind.acao
    )
    return AssetRef(
        name=product,
        kind=kind,
        symbol=symbol,
        price_source=PriceSource.b3_consolidado,
        market=Market.b3,
        quote_currency=QuoteCurrency.BRL,
    )


def _parse(
    sheets: Mapping[str, Sequence[Sequence[object]]],
    filename: str,
    confirmed_month: str | None,
) -> ParsedInvestmentDocument:
    tables = {name: _table(name, table) for name, table in sheets.items()}
    period = _month(filename, confirmed_month)
    warnings: list[str] = []
    empty = not any(rows for name, rows in tables.items() if name.startswith("Posição - "))
    if empty:
        warnings.append("b3_no_position")
    if period is None:
        return ParsedInvestmentDocument((), None, (*warnings, "b3_month_required"), True, empty)
    first = date.fromisoformat(period + "-01")
    as_of = first.replace(day=calendar.monthrange(first.year, first.month)[1])
    dates = [_date(row["Pagamento"]) for row in tables.get("Proventos Recebidos", [])]
    for row in tables.get("Negociações", []):
        dates.extend([_date(row["Período (Inicial)"]), _date(row["Período (Final)"])])
    mismatch = any(value.strftime("%Y-%m") != period for value in dates)
    if mismatch:
        warnings.append("b3_month_mismatch")
    lots = []
    grouped: dict[tuple[object, ...], PositionRow] = {}
    prices: dict[str | None, PriceRow] = {}
    refs: dict[str | None, AssetRef] = {}
    for sheet, rows in tables.items():
        if not sheet.startswith("Posição - "):
            continue
        for row in rows:
            if sheet == "Posição - Empréstimos" and row["Natureza"] != "Doador":
                raise B3Error("b3_loan_unsupported")
            asset = _asset(row, sheet)
            if asset.kind == AssetKind.outro and "b3_fund_classification_required" not in warnings:
                warnings.append("b3_fund_classification_required")
            if asset.symbol is not None:
                asset = refs.setdefault(asset.symbol, asset)
            field = (
                "Valor Atualizado CURVA"
                if asset.kind == AssetKind.renda_fixa
                else "Valor Atualizado"
            )
            position = PositionRow(
                asset=asset,
                as_of=as_of,
                quantity=_number(row["Quantidade"]),
                value_native=_number(row[field]),
                value_cents=_cents(row[field]),
                applied_cents=_cents(row.get("Valor Aplicado")),
                situation=Situation.emprestada
                if sheet == "Posição - Empréstimos"
                else Situation.livre,
            )
            lots.append(position)
            key = (asset, position.situation)
            previous = grouped.get(key)
            if previous is not None:
                position = replace(
                    position,
                    quantity=decimal_sum([previous.quantity, position.quantity]),
                    value_native=decimal_sum([previous.value_native, position.value_native]),
                    value_cents=cents_sum([previous.value_cents, position.value_cents]),
                    applied_cents=cents_sum([previous.applied_cents, position.applied_cents]),
                )
            grouped[key] = position
            price = _number(row.get("Preço de Fechamento"))
            if price is not None:
                candidate = PriceRow(
                    asset, as_of, price, QuoteCurrency.BRL, PriceSource.b3_consolidado
                )
                previous_price = prices.get(asset.symbol)
                if previous_price is not None and Decimal(previous_price.price) != Decimal(price):
                    raise B3Error("b3_price_conflict")
                prices[asset.symbol] = candidate
    movements = []
    for row in tables.get("Proventos Recebidos", []):
        if row["Tipo de Evento"] not in INCOME_EVENTS:
            raise B3Error("b3_income_unsupported")
        ref = _asset(row, "Proventos Recebidos")
        asset = refs.get(ref.symbol, ref)
        amount = _cents(row["Valor líquido"])
        native = _number(row["Valor líquido"])
        movements.append(
            MovementRow(
                kind=MovementKind.rendimento,
                posted_on=_date(row["Pagamento"]),
                asset=asset,
                quantity=_number(row["Quantidade"]),
                amount_cents=amount,
                brl_quality=BrlQuality.medido if amount is not None else None,
                native_amount=native,
                native_currency=QuoteCurrency.BRL if native is not None else None,
            )
        )
    return ParsedInvestmentDocument(
        rows=(*grouped.values(), *movements, *prices.values()),
        period_key=period,
        warnings=tuple(warnings),
        requires_confirmation=mismatch and confirmed_month is None,
        empty=empty,
        lots=tuple(lots),
    )


def parse_consolidado(
    sheets: Mapping[str, Sequence[Sequence[object]]],
    *,
    filename: str,
    confirmed_month: str | None = None,
) -> ParsedInvestmentDocument:
    try:
        return _parse(sheets, filename, confirmed_month)
    except B3Error:
        raise
    except (ValueError, TypeError, InvalidOperation, OverflowError):
        raise B3Error("b3_value_invalid") from None
