"""Só o critério puro da avaliação G16; o runner remoto nunca roda em teste."""

import json
from copy import deepcopy
from datetime import datetime

import pytest
from openpyxl import load_workbook

from scripts.ai_eval_mapping import FIXTURES, evaluate_mapping, evaluation_passed, load_sample
from tests.test_ai_mapping import mapping


def test_exact_mapping_passes_all_fields():
    scores = evaluate_mapping(mapping(), mapping())
    assert scores
    assert all(scores.values())
    assert not evaluation_passed([scores])  # Sem leitura local, não há evidência para aprovação.


@pytest.mark.parametrize(
    "section,field,value,failed_group",
    [
        ("columns", "date", "Descrição", "data"),
        (None, "date_format", "mm/dd/aaaa", "data"),
        ("file", "header_row", 1, "data"),
        ("columns", "amount", "Descrição", "valor"),
        ("columns", "debit", "Valor", "valor"),
        ("columns", "credit", "Valor", "valor"),
        (None, "decimal", ".", "valor"),
        (None, "sign", "invertido", "sinal"),
    ],
    ids=["date", "date-format", "header", "amount", "debit", "credit", "decimal", "sign"],
)
def test_one_critical_error_fails_entire_evaluation(section, field, value, failed_group):
    actual = deepcopy(mapping())
    (actual[section] if section else actual)[field] = value
    scores = evaluate_mapping(actual, mapping())
    assert scores[failed_group] is False
    assert not evaluation_passed([evaluate_mapping(mapping(), mapping()), scores])


def test_other_fields_are_reported_separately():
    actual = mapping()
    actual["columns"]["description"] = ["Data"]
    scores = evaluate_mapping(actual, mapping())
    assert scores["columns.description"] is False
    assert scores["data"] and scores["valor"] and scores["sinal"]


@pytest.mark.parametrize(
    "actual", [{}, None, {"sign": "natural"}], ids=["empty", "null", "partial"]
)
def test_invalid_response_cannot_pass(actual):
    scores = evaluate_mapping(actual, mapping())
    assert not any(scores.values())
    assert not evaluation_passed([scores])


def test_no_results_or_missing_critical_field_cannot_pass():
    assert not evaluation_passed([])
    assert not evaluation_passed([{"data": True, "valor": True}])


def fixture_cases():
    return json.loads((FIXTURES / "expected.json").read_text(encoding="utf-8"))


def test_every_fixture_has_expected_local_rows_and_passes():
    from scripts.ai_eval_mapping import evaluate_fixture

    for case in fixture_cases():
        assert case["rows"]
        assert evaluation_passed([evaluate_fixture(case["mapping"], case)])


@pytest.mark.parametrize("mutation", ["delimiter", "sheet", "filter", "header", "sign"], ids=str)
def test_reading_errors_reject_valid_contracts(mutation):
    from scripts.ai_eval_mapping import evaluate_fixture

    cases = fixture_cases()
    case = next(
        c
        for c in cases
        if c["mapping"]["file"]["kind"] == ("xlsx" if mutation == "sheet" else "csv")
    )
    actual = deepcopy(case["mapping"])
    if mutation == "delimiter":
        actual["file"]["delimiter"] = "|"
    elif mutation == "sheet":
        actual["file"]["sheet"] = "INEXISTENTE"
    elif mutation == "filter":
        actual["ignore_rows_containing"] = ["EXEMPLO", "SINTETICO"]
    elif mutation == "header":
        actual["file"]["header_row"] += 1
    else:
        actual["sign"] = "invertido"
    scores = evaluate_fixture(actual, case)
    assert not scores["leitura"]
    assert not evaluation_passed([scores])


def test_local_result_detects_missing_row_or_wrong_cents_even_with_exact_fields():
    from scripts.ai_eval_mapping import evaluate_fixture

    for mutation in ("row", "cents", "date"):
        case = deepcopy(fixture_cases()[0])
        if mutation == "row":
            case["rows"].pop()
        elif mutation == "cents":
            case["rows"][0]["amount_cents"] += 1
        else:
            case["rows"][0]["date"] = "2026-12-31"
        assert not evaluation_passed([evaluate_fixture(case["mapping"], case)])


def test_offline_loader_keeps_header_position_without_metadata_or_answer():
    from core.ai.import_mapping import build_payload

    case = next(c for c in fixture_cases() if c["mapping"]["file"]["header_row"] > 0)
    sample = load_sample(FIXTURES / case["file"])
    assert sample["header_row"] == 2
    assert sample["headers"] == ["Data", "Descrição", "Valor"]
    assert len(sample["rows"]) == 3
    payload = build_payload(**sample)
    assert '"header_row":2' in payload
    assert "CLIENTE SINTETICO" not in payload
    assert "11122233344" not in payload


def test_offline_loader_reports_native_excel_dates():
    from core.ai.import_mapping import build_payload

    path = FIXTURES / "planilha.xlsx"
    workbook = load_workbook(path, read_only=True, data_only=True)
    try:
        assert isinstance(workbook.active["A2"].value, datetime)
    finally:
        workbook.close()
    sample = load_sample(path)
    assert sample["native_date_columns"] == [0]
    assert sample["rows"][0][0] == "2026-11-02"
    assert '"native_date_columns":[0]' in build_payload(**sample)
