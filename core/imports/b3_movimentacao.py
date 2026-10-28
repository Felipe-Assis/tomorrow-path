"""Movimentação XLSX (R15 §2.2): tabela exata, sem I/O ou cálculo de imposto."""

import hashlib
import json
import re
from collections import Counter
from collections.abc import Mapping, Sequence
from dataclasses import dataclass
from decimal import Decimal

from core.imports.b3_consolidado import (
    INCOME_EVENTS,
    B3Error,
    ParsedInvestmentDocument,
    _cents,
    _date,
    _number,
    _text,
)
from core.imports.investment_rows import AssetRef, MovementRow
from core.investments.types import (
    AssetKind,
    BrlQuality,
    Market,
    MovementKind,
    PriceSource,
    QuoteCurrency,
)

HEADERS = (
    "Entrada/Saída",
    "Data",
    "Movimentação",
    "Produto",
    "Instituição",
    "Quantidade",
    "Preço unitário",
    "Valor da Operação",
)
EVENTS = frozenset(
    {
        "Atualização",
        "Desdobro",
        "Grupamento",
        "Bonificação em Ativos",
        "Incorporação",
        "Fração em Ativos",
        "Leilão de Fração",
        "Resgate de Cotas",
    }
)
SUBSCRIPTION_EVENTS = frozenset(
    {
        "Direito de Subscrição",
        "Direitos de Subscrição - Exercido",
        "Direitos de Subscrição - Não Exercido",
        "Cessão de Direitos",
        "Cessão de Direitos - Solicitada",
        "Recibo de Subscrição",
        "Solicitação de Subscrição",
        "Direito Sobras de Subscrição",
        "Direito Sobras de Subscrição - Não Exercido",
    }
)


@dataclass(frozen=True, slots=True)
class B3Issue:
    line: int
    code: str


@dataclass(frozen=True, slots=True)
class ParsedAnnualDocument(ParsedInvestmentDocument):
    years: tuple[int, ...] = ()
    # Alinha a linha original com cada movimento, mesmo após excluir empréstimos/futuros.
    line_numbers: tuple[int, ...] = ()
    skipped_rows: tuple[B3Issue, ...] = ()


def annual_table(
    sheets: Mapping[str, Sequence[Sequence[object]]], name: str, headers: tuple[str, ...]
) -> list[tuple[int, dict[str, object]]]:
    if set(sheets) != {name}:
        raise B3Error("b3_sheet_unsupported")
    table = sheets[name]
    if not table or tuple(table[0]) != headers:
        raise B3Error("b3_header_unsupported")
    result = []
    for line, row in enumerate(table[1:], 2):
        if not row or all(value is None or value == "" for value in row):
            continue
        if len(row) != len(headers):
            raise B3Error("b3_value_invalid")
        result.append((line, dict(zip(headers, row, strict=True))))
    return result


def normalized_institution(value: object) -> str:
    text = _text(value)
    if text in {"INTER DTVM LTDA", "INTER DISTRIBUIDORA DE TITULOS E VALORES MOBILIARIOS LTDA"}:
        return "INTER DTVM LTDA"
    return text


def movement_id(values: tuple[object, ...], counts: Counter[str]) -> str:
    key = hashlib.sha256(json.dumps(values, ensure_ascii=False).encode()).hexdigest()
    counts[key] += 1
    return f"{key}:{counts[key]}"


def listed_asset(product: str) -> AssetRef | None:
    symbol = product.split(" - ", 1)[0]
    if re.fullmatch(r"(?:WIN|WDO)[A-Z][0-9]{2}", symbol):
        return None
    if re.fullmatch(r"[A-Z]{4}[0-9]{1,2}F?", symbol):
        symbol = symbol.removesuffix("F")
        kind = AssetKind.acao if symbol[-1] in "345678" and len(symbol) == 5 else AssetKind.outro
        if re.fullmatch(r"[A-Z]{4}(?:[129]|10)", symbol):
            kind = AssetKind.direito
        return AssetRef(
            product, kind, Market.b3, QuoteCurrency.BRL, PriceSource.b3_consolidado, symbol=symbol
        )
    kind = AssetKind.tesouro if product.startswith("Tesouro ") else AssetKind.renda_fixa
    if kind == AssetKind.renda_fixa and not product.startswith(("CDB - ", "LIG - ")):
        raise B3Error("b3_asset_unsupported")
    return AssetRef(product, kind, Market.b3, QuoteCurrency.BRL, PriceSource.nenhuma)


def parse_movimentacao(
    sheets: Mapping[str, Sequence[Sequence[object]]],
) -> ParsedAnnualDocument:
    try:
        source = annual_table(sheets, "Movimentação", HEADERS)
        rows: list[MovementRow] = []
        lines = []
        years = set()
        warnings = set()
        skipped = []
        counts: Counter[str] = Counter()
        for line, row in source:
            posted = _date(row["Data"])
            years.add(posted.year)
            event = _text(row["Movimentação"])
            direction = _text(row["Entrada/Saída"])
            if direction not in {"Credito", "Debito"}:
                raise B3Error("b3_direction_unsupported")
            institution = normalized_institution(row["Instituição"])
            product = _text(row["Produto"])
            quantity = _number(row["Quantidade"])
            amount = _cents(row["Valor da Operação"])
            if (quantity is not None and Decimal(quantity) < 0) or (
                amount is not None and amount < 0
            ):
                raise B3Error("b3_value_invalid")
            if event in {"Empréstimo", "Transferência"}:
                continue
            if event in SUBSCRIPTION_EVENTS:
                warnings.add("b3_right_ignored")
                skipped.append(B3Issue(line, "b3_right_ignored"))
                continue
            asset = listed_asset(product)
            if asset is not None and asset.kind == AssetKind.direito:
                warnings.add("b3_right_ignored")
                skipped.append(B3Issue(line, "b3_right_ignored"))
                continue
            if asset is None:
                warnings.add("b3_future_ignored")
                skipped.append(B3Issue(line, "b3_future_ignored"))
                continue
            if event in INCOME_EVENTS or event == "Dividendo - Transferido":
                if direction != "Credito":
                    raise B3Error("b3_direction_unsupported")
                kind = MovementKind.rendimento
            elif event in {"Compra", "APLICAÇÃO"}:
                if direction != "Credito":
                    raise B3Error("b3_direction_unsupported")
                kind = MovementKind.compra
            elif event in {"Venda", "RESGATE ANTECIPADO/", "RETIRADA DE CUSTODIA"}:
                if direction != "Debito":
                    raise B3Error("b3_direction_unsupported")
                kind = MovementKind.venda
            elif event in {"Transferência - Liquidação", "COMPRA / VENDA"}:
                kind = MovementKind.compra if direction == "Credito" else MovementKind.venda
            elif event == "Cobrança de Taxa Semestral":
                if direction != "Debito":
                    raise B3Error("b3_direction_unsupported")
                kind = MovementKind.taxa
            elif event in EVENTS:
                kind = MovementKind.evento
            else:
                raise B3Error("b3_movement_unsupported")
            if kind in {MovementKind.venda, MovementKind.taxa} and amount is not None:
                amount = -amount
            # Evento societário não transforma seu valor informativo em guardado.
            identity = movement_id(
                (
                    "b3-movimentacao-v1",
                    posted.isoformat(),
                    event,
                    product,
                    institution,
                    direction,
                    quantity,
                    amount,
                ),
                counts,
            )
            rows.append(
                MovementRow(
                    kind,
                    posted,
                    asset=asset,
                    quantity=quantity,
                    amount_cents=amount,
                    brl_quality=BrlQuality.medido if amount is not None else None,
                    external_id=identity,
                    description=event,
                )
            )
            lines.append(line)
        return ParsedAnnualDocument(
            tuple(rows),
            None,
            tuple(sorted(warnings)),
            False,
            not source,
            namespace="b3-movimentacao",
            parser_version="b3-movimentacao-v1",
            years=tuple(sorted(years)),
            line_numbers=tuple(lines),
            skipped_rows=tuple(skipped),
        )
    except B3Error:
        raise
    except (ValueError, TypeError, ArithmeticError):
        raise B3Error("b3_value_invalid") from None
