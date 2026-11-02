import json

import pytest

from core.ai.import_mapping import build_payload, contract_schema, strict_schema, validate_mapping

SAMPLE = {
    "file_kind": "csv",
    "headers": ["Data", "Descrição", "Valor"],
    "rows": [["02/11/2026", "PIX NOME SINTETICO", "-12,34"]],
    "delimiter": ";",
    "encoding": "utf-8",
}


def mapping():
    return {
        "version": 1,
        "file": {
            "kind": "csv",
            "encoding": "utf-8",
            "delimiter": ";",
            "sheet": None,
            "header_row": 0,
        },
        "columns": {
            "date": "Data",
            "description": ["Descrição"],
            "amount": "Valor",
            "debit": None,
            "credit": None,
            "installment": None,
            "category": None,
            "original_amount": None,
            "original_currency": None,
        },
        "date_format": "dd/mm/aaaa",
        "decimal": ",",
        "sign": "natural",
        "ignore_rows_containing": [],
    }


def test_payload_is_masked_and_delimited():
    payload = build_payload(**SAMPLE)
    assert "NOME SINTETICO" not in payload
    assert "-12,34" in payload
    assert "<<<DADOS" in payload
    assert "SCHEMA" in payload
    assert build_payload(**SAMPLE) == payload


def test_schema_is_static_and_strict():
    text = json.dumps(strict_schema())
    assert "minLength" not in text
    assert "$schema" not in text
    assert "NOME SINTETICO" not in text
    assert strict_schema()["properties"]["version"] == {"type": "integer", "enum": [1]}
    assert contract_schema()["properties"]["columns"]["properties"]["date"]["minLength"] == 1


@pytest.mark.parametrize("change", ["empty", "extra", "bool", "too-many", "missing"], ids=str)
def test_full_contract_validation(change):
    result = mapping()
    if change == "empty":
        result["columns"]["date"] = ""
    elif change == "extra":
        result["extra"] = True
    elif change == "bool":
        result["file"]["header_row"] = True
    elif change == "too-many":
        result["ignore_rows_containing"] = ["xx"] * 11
    else:
        del result["file"]["kind"]
    assert not validate_mapping(result)


def test_valid_mapping():
    assert validate_mapping(mapping())


def test_packaged_contract_matches_canonical():
    from pathlib import Path

    canonical = Path(__file__).resolve().parents[1] / "docs/contracts/import-mapping-v1.schema.json"
    assert contract_schema() == json.loads(canonical.read_text(encoding="utf-8"))
