"""R15 §2.1/6.2: somente a fixture sintética e variações em memória."""

import json
from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest
from openpyxl import load_workbook

from core.imports.investment_rows import MovementRow, PositionRow, PriceRow

FIXTURE = Path("tests/fixtures/investimentos/b3/consolidado-mensal")
EXPECTED = json.loads((FIXTURE / "esperado.json").read_text(encoding="utf-8"))


@pytest.fixture
def sheets():
    workbook = load_workbook(FIXTURE / EXPECTED["arquivo"], data_only=True)
    try:
        return {
            sheet.title: [
                [Decimal(str(v)) if type(v) in (int, float) else v for v in row]
                for row in sheet.values
            ]
            for sheet in workbook
        }
    finally:
        workbook.close()


def parse(sheets, filename="2026-setembro.xlsx", confirmed_month=None):
    from core.imports.b3_consolidado import parse_consolidado

    return parse_consolidado(sheets, filename=filename, confirmed_month=confirmed_month)


def positions(document):
    return [r for r in document.rows if isinstance(r, PositionRow)]


def test_six_sheets_match_golden_and_keep_loan_only_share(sheets):
    document = parse(sheets)
    rows = positions(document)
    assert len(rows) == 5
    assert sum(r.value_cents for r in rows) == EXPECTED["patrimonio_centavos"]
    shares = [r for r in rows if r.asset.kind == "acao"]
    assert sum(r.value_cents for r in shares) == EXPECTED["acoes_incluindo_emprestimos_centavos"]
    loan = next(r for r in rows if r.asset.symbol == "ABCD4")
    assert (loan.quantity, loan.value_cents, loan.situation) == ("40", 36000, "emprestada")
    assert all(r.as_of == date(2026, 9, 30) for r in rows)
    treasury = next(r for r in rows if r.asset.kind == "tesouro")
    assert treasury.applied_cents == EXPECTED["tesouro_valor_aplicado_centavos"]
    fixed = next(r for r in rows if r.asset.kind == "renda_fixa")
    assert fixed.value_cents == 30150
    assert fixed.asset.maturity_on == date(2028, 10, 2)
    assert fixed.asset.price_source == treasury.asset.price_source == "nenhuma"
    income = [r for r in document.rows if isinstance(r, MovementRow)]
    assert [r.quantity for r in income] == ["1000", "12.5"]
    assert [r.posted_on for r in income] == [date(2026, 9, 15), date(2026, 9, 20)]
    assert sum(r.amount_cents for r in income) == 8125
    prices = [r for r in document.rows if isinstance(r, PriceRow)]
    assert {r.asset.symbol: r.price for r in prices} == {
        "ABCD3": "12.5",
        "ABCD4": "9",
        "WXYZ11": "95",
    }
    assert all(r.source == "b3-consolidado" for r in prices)
    assert next(r for r in rows if r.asset.symbol == "WXYZ11").asset.kind == "outro"
    assert "b3_fund_classification_required" in document.warnings


def test_same_share_free_and_lent_keeps_two_situations(sheets):
    sheets["Posição - Empréstimos"][1][0] = "ABCD3 - EMPRESA EXEMPLO S.A."
    sheets["Posição - Empréstimos"][1][12] = Decimal("12.5")
    document = parse(sheets)
    shares = [r for r in positions(document) if r.asset.symbol == "ABCD3"]
    assert {r.situation for r in shares} == {"livre", "emprestada"}
    assert sum(Decimal(r.quantity) for r in shares) == 140
    assert sum(r.value_cents for r in shares) == 161000


def test_fixed_income_groups_lots_but_preview_keeps_each_lot(sheets):
    sheet = sheets["Posição - Renda Fixa"]
    second = sheet[1].copy()
    second[3] = "CDBOUTROLOTE"
    second[8] = Decimal("2")
    second[16] = Decimal("600.01")
    sheet.insert(2, second)
    document = parse(sheets)
    fixed = [r for r in positions(document) if r.asset.kind == "renda_fixa"]
    assert len(fixed) == 1
    assert (fixed[0].quantity, fixed[0].value_cents) == ("3", 90151)
    assert len([r for r in document.lots if r.asset.kind == "renda_fixa"]) == 2


def test_unknown_part_does_not_become_zero_in_group(sheets):
    sheet = sheets["Posição - Renda Fixa"]
    second = sheet[1].copy()
    second[8] = second[16] = "-"
    sheet.insert(2, second)
    fixed = next(r for r in positions(parse(sheets)) if r.asset.kind == "renda_fixa")
    assert fixed.quantity is None
    assert fixed.value_cents is None
    assert fixed.value_native is None


@pytest.mark.parametrize(
    "filename,month",
    [
        ("2024-fevereiro.xlsx", "2024-02"),
        ("2026-outubro(1).xlsx", "2026-10"),
        ("2026-09.xlsx", "2026-09"),
    ],
)
def test_month_from_filename_and_last_day(filename, month):
    document = parse({}, filename)
    assert document.period_key == month
    assert document.rows == ()
    assert document.empty
    assert "b3_no_position" in document.warnings


def test_missing_month_requires_explicit_confirmation_without_inference(sheets):
    document = parse(sheets, EXPECTED["arquivo"])
    assert document.period_key is None
    assert document.requires_confirmation
    assert document.rows == ()
    confirmed = parse(sheets, EXPECTED["arquivo"], "2026-09")
    assert not confirmed.requires_confirmation
    assert len(positions(confirmed)) == 5


def test_divergent_income_and_negotiation_dates_warn_until_confirmed(sheets):
    sheets["Negociações"] = [
        [
            "Código de Negociação",
            "Período (Inicial)",
            "Período (Final)",
            "Instituição",
            "Quantidade (Compra)",
            "Quantidade (Venda)",
            "Quantidade (Líquida)",
            "Preço Médio (Compra)",
            "Preço Médio (Venda)",
        ],
        ["ABCD3", "01/08/2026", "31/08/2026", "CORRETORA EXEMPLO", 1, 0, 1, 1, "-"],
    ]
    document = parse(sheets)
    assert "b3_month_mismatch" in document.warnings
    assert document.requires_confirmation
    assert not parse(sheets, confirmed_month="2026-09").requires_confirmation


def test_total_without_blank_row_and_rows_after_blank_are_not_positions(sheets):
    del sheets["Posição - Ações"][2]
    sheets["Posição - Ações"].append(sheets["Posição - Ações"][1].copy())
    assert sum(r.value_cents for r in positions(parse(sheets))) == 499150


@pytest.mark.parametrize("sheet_name", list(EXPECTED["abas"]))
def test_changed_header_refused_with_safe_code(sheets, sheet_name):
    from core.imports.b3_consolidado import B3Error

    sheets[sheet_name][0][0] = "DADO PRIVADO FICTICIO"
    with pytest.raises(B3Error) as error:
        parse(sheets)
    assert error.value.code == "b3_header_unsupported"
    assert "DADO PRIVADO FICTICIO" not in str(error.value)


def test_fixed_income_accepts_only_two_unnamed_extra_columns(sheets):
    from core.imports.b3_consolidado import B3Error

    sheet = sheets["Posição - Renda Fixa"]
    for row in sheet:
        row.extend([None, None])
    assert len(positions(parse(sheets))) == 5
    sheet[0][-1] = "Nova coluna"
    with pytest.raises(B3Error, match="b3_header_unsupported"):
        parse(sheets)


@pytest.mark.parametrize("value", ["NaN", "1,2,3", "1.23", True, "DADO FICTICIO"])
def test_invalid_numbers_are_refused_without_echo(sheets, value):
    from core.imports.b3_consolidado import B3Error

    sheets["Posição - Ações"][1][13] = value
    with pytest.raises(B3Error, match="b3_value_invalid"):
        parse(sheets)


def test_money_rounding_uses_decimal_half_even(sheets):
    sheets["Posição - Ações"][1][13] = Decimal("1.005")
    assert positions(parse(sheets))[0].value_cents == 100
    sheets["Posição - Ações"][1][13] = Decimal("1.015")
    assert positions(parse(sheets))[0].value_cents == 102
