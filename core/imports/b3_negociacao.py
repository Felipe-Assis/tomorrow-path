"""Negociação XLSX (R15 §2.3): pregão, fracionário e aviso para futuros."""

from collections import Counter
from collections.abc import Mapping, Sequence
from decimal import Decimal

from core.imports.b3_consolidado import B3Error, _cents, _date, _number, _text
from core.imports.b3_movimentacao import (
    B3Issue,
    ParsedAnnualDocument,
    annual_table,
    listed_asset,
    movement_id,
    normalized_institution,
)
from core.imports.investment_rows import MovementRow
from core.investments.types import AssetKind, BrlQuality, MovementKind

HEADERS = (
    "Data do Negócio",
    "Tipo de Movimentação",
    "Mercado",
    "Prazo/Vencimento",
    "Instituição",
    "Código de Negociação",
    "Quantidade",
    "Preço",
    "Valor",
)


def parse_negociacao(sheets: Mapping[str, Sequence[Sequence[object]]]) -> ParsedAnnualDocument:
    try:
        source = annual_table(sheets, "Negociação", HEADERS)
        rows = []
        lines = []
        years = set()
        skipped = []
        counts: Counter[str] = Counter()
        for line, row in source:
            posted = _date(row["Data do Negócio"])
            years.add(posted.year)
            market = _text(row["Mercado"])
            if market == "Futuro":
                skipped.append(B3Issue(line, "b3_future_ignored"))
                continue
            if market not in {"Mercado à Vista", "Mercado Fracionário"}:
                raise B3Error("b3_market_unsupported")
            direction = _text(row["Tipo de Movimentação"])
            if direction not in {"Compra", "Venda"}:
                raise B3Error("b3_direction_unsupported")
            product = _text(row["Código de Negociação"])
            asset = listed_asset(product)
            if asset is None or asset.symbol is None:
                raise B3Error("b3_asset_unsupported")
            if asset.kind == AssetKind.direito:
                skipped.append(B3Issue(line, "b3_right_ignored"))
                continue
            quantity = _number(row["Quantidade"])
            price = _number(row["Preço"])
            amount = _cents(row["Valor"])
            if (
                quantity is None
                or Decimal(quantity) <= 0
                or price is None
                or Decimal(price) < 0
                or amount is None
                or amount < 0
            ):
                raise B3Error("b3_value_invalid")
            if direction == "Venda":
                amount = -amount
            identity = movement_id(
                (
                    "b3-negociacao-v1",
                    posted.isoformat(),
                    direction,
                    product,
                    normalized_institution(row["Instituição"]),
                    market,
                    quantity,
                    amount,
                ),
                counts,
            )
            rows.append(
                MovementRow(
                    MovementKind.compra if direction == "Compra" else MovementKind.venda,
                    posted,
                    asset=asset,
                    quantity=quantity,
                    amount_cents=amount,
                    brl_quality=BrlQuality.medido,
                    external_id=identity,
                    description=direction,
                )
            )
            lines.append(line)
        return ParsedAnnualDocument(
            tuple(rows),
            None,
            tuple(sorted({issue.code for issue in skipped})),
            False,
            not source,
            namespace="b3-negociacao",
            parser_version="b3-negociacao-v1",
            years=tuple(sorted(years)),
            line_numbers=tuple(lines),
            skipped_rows=tuple(skipped),
        )
    except B3Error:
        raise
    except (ValueError, TypeError, ArithmeticError):
        raise B3Error("b3_value_invalid") from None
