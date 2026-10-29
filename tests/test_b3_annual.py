"""Leitores anuais: valores informados, duplicatas legítimas e precedência das fontes."""

import json
import sqlite3
from dataclasses import replace
from decimal import Decimal
from pathlib import Path

import pytest

from app.services.imports import b3
from core.imports.b3_consolidado import B3Error
from tests import test_b3_service

con = test_b3_service.con

ROOT = Path(__file__).parent / "fixtures/investimentos/b3"


def tables(kind):
    return b3._read_sheets((ROOT / kind / f"b3-{kind}.sintetico.xlsx").read_bytes())


def parse(kind, sheets=None):
    if kind == "movimentacao":
        from core.imports.b3_movimentacao import parse_movimentacao

        return parse_movimentacao(tables(kind) if sheets is None else sheets)
    from core.imports.b3_negociacao import parse_negociacao

    return parse_negociacao(tables(kind) if sheets is None else sheets)


def test_movimentacao_golden_keeps_income_value_and_excludes_loan():
    expected = json.loads((ROOT / "movimentacao/esperado.json").read_text(encoding="utf-8"))
    doc = parse("movimentacao")
    income = [r for r in doc.rows if r.kind == "rendimento"]
    assert sum(r.amount_cents for r in income) == expected["proventos_centavos"] == 466
    assert [(r.asset.symbol, r.amount_cents) for r in income] == [("WXYZ11", 160), ("ABCD4", 306)]
    assert len(doc.rows) == 7
    assert doc.rows[0].amount_cents is None
    assert [r.amount_cents for r in doc.rows[-4:]] == [-15000, 30000, -90, 16000]
    assert not any(r.description == "Empréstimo" for r in doc.rows)


def test_negociacao_golden_normalizes_fractional_and_warns_future():
    doc = parse("negociacao")
    assert doc.years == (2022, 2026)
    assert len(doc.rows) == 2
    assert {r.asset.symbol for r in doc.rows} == {"ABCD3"}
    assert sum(Decimal(r.quantity) for r in doc.rows) == 107
    assert sum(r.amount_cents for r in doc.rows) == 132038
    assert "b3_future_ignored" in doc.warnings


def test_identical_lines_have_distinct_stable_ids_after_reordering():
    sheets = tables("negociacao")
    rows = sheets["Negociação"]
    rows.append(list(rows[1]))
    first = parse("negociacao", sheets)
    assert len(first.rows) == len({r.external_id for r in first.rows}) == 3
    sheets["Negociação"] = [rows[0], *reversed(rows[1:])]
    second = parse("negociacao", sheets)
    assert sorted(r.external_id for r in first.rows) == sorted(r.external_id for r in second.rows)
    assert sum(r.amount_cents for r in first.rows) == 255438


@pytest.mark.parametrize("kind", ["movimentacao", "negociacao"], ids=["mov", "neg"])
def test_unknown_header_refused(kind):
    sheets = tables(kind)
    next(iter(sheets.values()))[0][0] = "private-marker"
    with pytest.raises(B3Error, match="^b3_header_unsupported$"):
        parse(kind, sheets)


def test_institution_aliases_share_identity():
    sheets = tables("negociacao")
    row = sheets["Negociação"][1]
    row[4] = "INTER DTVM LTDA"
    first = parse("negociacao", sheets).rows[0]
    row[4] = "INTER DISTRIBUIDORA DE TITULOS E VALORES MOBILIARIOS LTDA"
    assert parse("negociacao", sheets).rows[0].external_id == first.external_id


def test_liquidation_2021_is_fallback_and_other_year_requires_negotiation():
    sheets = tables("movimentacao")
    row = sheets["Movimentação"][1]
    row[1], row[7] = "21/10/2021", Decimal("123.45")
    doc = parse("movimentacao", {"Movimentação": [sheets["Movimentação"][0], row]})
    assert doc.rows[0].kind == "compra"
    assert doc.rows[0].amount_cents == 12345


def test_annual_preview_detects_sheet_without_filename_or_month_guess():
    content = (ROOT / "negociacao/b3-negociacao.sintetico.xlsx").read_bytes()
    doc = b3.preview_import(content, filename="private-original.xlsx")
    assert doc.namespace == "b3-negociacao"
    assert len(doc.rows) == 2
    assert not doc.requires_confirmation


def commit(con, doc):
    return b3.commit_import(con, account_id=1, document=doc)


def count(con):
    return con.execute("SELECT count(*) FROM investment_movement").fetchone()[0]


def income_only():
    doc = parse("movimentacao")
    return replace(doc, rows=tuple(r for r in doc.rows if r.kind == "rendimento"))


def test_reimport_year_replaces_and_preserves_other_year(con):
    doc = parse("negociacao")
    commit(con, doc)
    commit(con, doc)
    assert count(con) == 2
    sheets = tables("negociacao")
    sheets["Negociação"] = sheets["Negociação"][:2]
    sheets["Negociação"][1][0] = "02/01/2025"
    earlier = parse("negociacao", sheets)
    commit(con, earlier)
    changed = replace(doc, rows=(replace(doc.rows[0], amount_cents=100),))
    commit(con, changed)
    assert count(con) == 2
    assert con.execute("SELECT sum(amount_cents) FROM investment_movement").fetchone()[0] == 123500


@pytest.mark.parametrize("annual_first", [False, True], ids=["monthly-first", "annual-first"])
def test_annual_income_replaces_consolidated_but_preserves_positions(con, annual_first):
    content = (
        ROOT / "consolidado-mensal/b3-relatorio-consolidado-mensal.sintetico.xlsx"
    ).read_bytes()
    monthly = b3.preview_import(content, filename="2026-setembro.xlsx")
    annual = income_only()
    for doc in [annual, monthly] if annual_first else [monthly, annual]:
        commit(con, doc)
    commit(con, monthly)
    assert count(con) == 2
    assert con.execute("SELECT sum(amount_cents) FROM investment_movement").fetchone()[0] == 466
    assert con.execute("SELECT sum(value_cents) FROM position").fetchone()[0] == 499150


@pytest.mark.parametrize("neg_first", [False, True], ids=["mov-first", "neg-first"])
def test_negotiation_suppresses_liquidation_in_both_import_orders(con, neg_first):
    mov = parse("movimentacao")
    mov = replace(mov, rows=(replace(mov.rows[0], amount_cents=123400, brl_quality="medido"),))
    neg = parse("negociacao")
    for doc in [neg, mov] if neg_first else [mov, neg]:
        commit(con, doc)
    commit(con, mov)
    assert count(con) == 2
    assert con.execute("SELECT sum(amount_cents) FROM investment_movement").fetchone()[0] == 132038


def test_failure_rolls_back_lot_metadata_and_movements(con):
    commit(con, income_only())
    con.execute(
        "CREATE TRIGGER fail_b3 BEFORE INSERT ON investment_movement "
        "BEGIN SELECT RAISE(ABORT, 'synthetic-failure'); END"
    )
    con.commit()
    before = "\n".join(con.iterdump())
    with pytest.raises(sqlite3.IntegrityError, match="synthetic-failure"):
        commit(con, parse("negociacao"))
    assert "\n".join(con.iterdump()) == before


def test_movements_do_not_create_positions(con):
    commit(con, parse("negociacao"))
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 0
    assert con.execute("PRAGMA foreign_key_check").fetchall() == []


def test_blank_rows_preserve_original_line_in_future_warning():
    sheets = tables("negociacao")
    sheets["Negociação"].insert(1, [None] * 9)
    doc = parse("negociacao", sheets)
    assert doc.skipped_rows[0].line == 5


@pytest.mark.parametrize(
    "event,direction",
    [("Compra", "Debito"), ("Venda", "Credito")],
    ids=["buy-debit", "sell-credit"],
)
def test_conflicting_direction_is_refused_instead_of_changing_guardado(event, direction):
    sheets = tables("movimentacao")
    row = sheets["Movimentação"][1]
    row[0], row[2] = direction, event
    with pytest.raises(B3Error, match="^b3_direction_unsupported$"):
        parse("movimentacao", {"Movimentação": [sheets["Movimentação"][0], row]})


def test_duplicate_movements_remain_two_and_preserve_decimal_boundary():
    sheets = tables("movimentacao")
    row = sheets["Movimentação"][3]
    row[7] = Decimal("90071992547409.91")
    doc = parse("movimentacao", {"Movimentação": [sheets["Movimentação"][0], row, list(row)]})
    assert [r.amount_cents for r in doc.rows] == [9007199254740991, 9007199254740991]
    assert doc.rows[0].external_id != doc.rows[1].external_id


def test_negotiation_sale_reduces_guardado_with_informed_value():
    sheets = tables("negociacao")
    row = sheets["Negociação"][1]
    row[1], row[8] = "Venda", Decimal("1234.01")
    doc = parse("negociacao", {"Negociação": [sheets["Negociação"][0], row]})
    assert doc.rows[0].kind == "venda"
    assert doc.rows[0].amount_cents == -123401


def test_reimport_keeps_other_account_and_manual_movements(con):
    con.execute(
        "INSERT INTO account(name,kind,currency,custodian,opening_date)"
        " VALUES ('Outra','investimento','BRL','B3','2026-01-01')"
    )
    con.execute(
        "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
        " VALUES (1,'2026-10-01','compra',700,'medido')"
    )
    con.commit()
    doc = parse("negociacao")
    b3.commit_import(con, account_id=2, document=doc)
    commit(con, doc)
    commit(con, replace(doc, rows=()))
    assert [
        tuple(row)
        for row in con.execute(
            "SELECT account_id,sum(amount_cents) FROM investment_movement GROUP BY account_id"
        )
    ] == [(1, 700), (2, 132038)]


def test_corporate_event_does_not_create_position_or_guardado(con):
    from datetime import date

    from app.services.investments import valuation

    sheets = tables("movimentacao")
    row = sheets["Movimentação"][1]
    row[2], row[7] = "Bonificação em Ativos", Decimal("500")
    doc = parse("movimentacao", {"Movimentação": [sheets["Movimentação"][0], row]})
    commit(con, doc)
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 0
    total = valuation.summary(con, on=date(2026, 10, 31)).total
    assert total.guardado_cents is None
    assert total.guardado_reason == "sem_movimentacao"
    assert total.rendeu_cents is None


@pytest.mark.parametrize(
    "product",
    ["ABCD1 - Direito sintético", "ABCD3 - Ação sintética"],
    ids=["right", "ordinary-code"],
)
def test_subscription_never_infers_an_underlying_asset(product):
    sheets = tables("movimentacao")
    row = sheets["Movimentação"][1]
    row[2], row[3] = "Direito de Subscrição", product
    doc = parse("movimentacao", {"Movimentação": [sheets["Movimentação"][0], row]})
    assert doc.rows == ()
    assert doc.warnings == ("b3_right_ignored",)
    assert doc.skipped_rows[0].code == "b3_right_ignored"


@pytest.mark.parametrize("kind", ["movimentacao", "negociacao"], ids=["mov", "neg"])
@pytest.mark.parametrize("symbol", ["ABCD1", "ABCD2", "ABCD9", "ABCD10", "ABCD1F", "ABCD10F"])
def test_traded_subscription_codes_are_skipped_independently_of_event(kind, symbol):
    sheets = tables(kind)
    name, rows = next(iter(sheets.items()))
    row = list(rows[1])
    if kind == "movimentacao":
        row[2], row[3], row[7] = "Transferência - Liquidação", f"{symbol} - Sintética", 10
    else:
        row[5] = symbol
    doc = parse(kind, {name: [rows[0], [None] * len(row), row]})
    assert doc.rows == ()
    assert doc.warnings == ("b3_right_ignored",)
    assert [(issue.line, issue.code) for issue in doc.skipped_rows] == [(3, "b3_right_ignored")]


@pytest.mark.parametrize("kind", ["movimentacao", "negociacao"], ids=["mov", "neg"])
@pytest.mark.parametrize("symbol", ["WXYZ12", "WXYZ13F", "WXYZ30"])
def test_ambiguous_fund_code_requires_existing_asset_before_import(con, kind, symbol):
    sheets = tables(kind)
    name, rows = next(iter(sheets.items()))
    row = list(rows[1])
    if kind == "movimentacao":
        row[2], row[3], row[7] = "Transferência - Liquidação", f"{symbol} - Sintética", 10
    else:
        row[5] = symbol
    doc = parse(kind, {name: [rows[0], row]})
    prepared = b3.prepare_document(con, account_id=1, document=doc)
    assert prepared.rows == ()
    assert prepared.warnings == ("b3_asset_mapping_required",)
    assert [(issue.line, issue.code) for issue in prepared.skipped_rows] == [
        (2, "b3_asset_mapping_required")
    ]
    assert commit(con, doc).movements == 0
    assert count(con) == 0
    con.execute(
        "INSERT INTO asset(name,kind,market,quote_currency,price_source,symbol)"
        " VALUES ('Fundo já conferido','outro','b3','BRL','b3-consolidado',?)",
        (symbol.removesuffix("F"),),
    )
    con.commit()
    prepared = b3.prepare_document(con, account_id=1, document=doc)
    assert prepared.skipped_rows == ()
    assert prepared.rows[0].asset.name == "Fundo já conferido"
    result = commit(con, doc)
    assert result.assets_created == 0
    assert result.movements == 1
    assert count(con) == 1
