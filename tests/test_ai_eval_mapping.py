"""Só o critério puro da avaliação G16; o runner remoto nunca roda em teste."""

from copy import deepcopy

import pytest

from scripts.ai_eval_mapping import evaluate_mapping, evaluation_passed
from tests.test_ai_mapping import mapping


def test_exact_mapping_passes_all_fields():
    scores = evaluate_mapping(mapping(), mapping())
    assert scores
    assert all(scores.values())
    assert evaluation_passed([scores])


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
