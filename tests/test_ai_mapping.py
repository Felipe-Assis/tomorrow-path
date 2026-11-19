import json

import pytest

from core.ai.import_mapping import build_payload, contract_schema, strict_schema, validate_mapping
from tests.ai_adversarial_cases import ADJACENT, CASES, R3_EXPECTED, R4_CELLS, R4_URLS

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


def payload_data(sample):
    return json.loads(build_payload(**sample).split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])


def test_headers_use_unique_aliases_and_only_closed_hints():
    data = payload_data(
        {**SAMPLE, "headers": ["Data AMELIA CORREA", "Titular AMELIA CORREA", "VALOR", "VALOR"]}
    )
    assert data["headers"] == ["coluna_1", "coluna_2", "coluna_3", "coluna_4"]
    assert data["header_hints"] == [["data"], ["titular"], ["valor"], ["valor"]]
    assert "AMELIA" not in json.dumps(data)
    assert "CORREA" not in build_payload(**{**SAMPLE, "headers": ["AMELIA CORREA"]})


def test_sign_hints_preserve_which_direction_is_positive_and_negative():
    headers = [
        "Saída POSITIVA / estorno negativo (Nome Exemplo)",
        "Saída negativa / ESTORNO positivo (Nome Exemplo)",
    ]
    data = payload_data({**SAMPLE, "headers": headers})
    first, second = data["header_hints"]
    assert "saida positiva" in first and "estorno negativo" in first
    assert "saida negativa" in second and "estorno positivo" in second
    assert "estorno negativo" not in second and "saida negativa" not in first
    assert "exemplo" not in json.dumps(data).lower()


def test_restore_all_column_references_locally():
    from core.ai.import_mapping import restore_mapping_columns

    headers = ["Data privada", "Descrição privada", "Valor privado", "Categoria privada"]
    remote = mapping()
    remote["columns"].update(
        date="coluna_1",
        description=["coluna_2", "coluna_4"],
        amount="coluna_3",
        debit="coluna_3",
        credit="coluna_3",
        installment="coluna_4",
        category="coluna_4",
        original_amount="coluna_3",
        original_currency="coluna_4",
    )
    restored = restore_mapping_columns(remote, headers)
    assert restored["columns"] == {
        "date": headers[0],
        "description": [headers[1], headers[3]],
        "amount": headers[2],
        "debit": headers[2],
        "credit": headers[2],
        "installment": headers[3],
        "category": headers[3],
        "original_amount": headers[2],
        "original_currency": headers[3],
    }
    assert remote["columns"]["date"] == "coluna_1"
    assert validate_mapping(restored)


@pytest.mark.parametrize("header", ["coluna_0", "coluna_4", "Data", "[TEXTO]"])
def test_restore_rejects_unknown_column_alias(header):
    from core.ai.import_mapping import restore_mapping_columns

    remote = mapping()
    remote["columns"].update(date=header, description=["coluna_2"], amount="coluna_3")
    with pytest.raises(ValueError):
        restore_mapping_columns(remote, SAMPLE["headers"])


@pytest.mark.parametrize("headers", [["Data", "Data", "Valor"], ["Data", " Data ", "Valor"]])
def test_restore_rejects_ambiguous_original_headers(headers):
    from core.ai.import_mapping import restore_mapping_columns

    remote = mapping()
    remote["columns"].update(date="coluna_1", description=["coluna_2"], amount="coluna_3")
    with pytest.raises(ValueError):
        restore_mapping_columns(remote, headers)


def test_restored_mapping_is_validated_against_full_contract():
    from core.ai.import_mapping import restore_mapping_columns

    remote = mapping()
    remote["columns"].update(date="coluna_1", description=["coluna_2"], amount="coluna_3")
    assert validate_mapping(remote)
    with pytest.raises(ValueError):
        restore_mapping_columns(remote, ["Data", " ", "Valor"])


@pytest.mark.parametrize("case,text,expected", R4_CELLS, ids=[c[0] for c in R4_CELLS])
def test_fourth_review_data_cells_contain_only_type(case, text, expected):
    data = payload_data({**SAMPLE, "rows": [["02/11/2026", text, "-12,34"]]})
    assert data["rows"] == [["02/11/2026", expected, "-12,34"]]


@pytest.mark.parametrize(
    "text",
    [t for _, t, _ in CASES + R3_EXPECTED + R4_URLS] + [t for t, _ in ADJACENT],
    ids=[f"review-{i}" for i in range(len(CASES + R3_EXPECTED + R4_URLS) + len(ADJACENT))],
)
def test_previous_review_cells_have_no_content(text):
    data = payload_data({**SAMPLE, "rows": [[text]]})
    # Só a célula inteira pode receber a exceção de data/valor.
    if text in ("R$ \u221212,34",):
        assert data["rows"] == [["R$ -12,34"]]
    else:
        assert data["rows"][0][0] in {"[TEXTO]", "[NUMERO]"}


@pytest.mark.parametrize(
    "value,expected",
    [
        ("02/11", "02/11"),
        ("29/02", "29/02"),
        ("02/11/26", "02/11/26"),
        ("02/11/2026", "02/11/2026"),
        ("12/31/2026", "12/31/2026"),
        ("2026-11-02", "2026-11-02"),
        ("31-12-2026", "31-12-2026"),
        ("31.12.2026", "31.12.2026"),
        ("-38", "-38"),
        ("1.234,56", "1.234,56"),
        ("R$ 12,34", "R$ 12,34"),
        ("-1234567,89", "-1234567,89"),
        ("US$ -1,234.56", "US$ -1,234.56"),
        ("R$ 12345678901", "R$ 12345678901"),
        ("123456", "123456"),
        ("１２,３４", "12,34"),
        ("R$\u00a0\u221212,34", "R$ -12,34"),
        ("", "[VAZIO]"),
        (" \u200b\t", "[VAZIO]"),
        ("1234567", "[NUMERO]"),
        ("-1234567", "[NUMERO]"),
        ("1.234.567", "[NUMERO]"),
        ("\u0661\u0662\u0663", "[NUMERO]"),
        ("31/02/2026", "[NUMERO]"),
        ("12,3456", "[NUMERO]"),
        ("12,34.", "[NUMERO]"),
        ("abc", "[TEXTO]"),
        ("[TEXTO] conteúdo", "[TEXTO]"),
    ],
    ids=[f"value-{i}" for i in range(28)],
)
def test_data_cell_allowlist_requires_whole_normalized_date_or_money(value, expected):
    assert payload_data({**SAMPLE, "rows": [[value]]})["rows"] == [[expected]]


def test_column_stats_use_original_normalized_sample_and_no_content():
    sample = {
        **SAMPLE,
        "headers": ["Descrição", "Categoria", "Vazia"],
        "rows": [["cafe\u0301", "Ａ", ""], ["café", "A", ""], ["outro", "B", ""]] * 10
        + [["FORA DA AMOSTRA", "FORA", "FORA"]],
    }
    data = payload_data(sample)
    assert len(data["rows"]) == 30
    assert data["rows"] == [["[TEXTO]", "[TEXTO]", "[VAZIO]"]] * 30
    assert data["column_stats"] == [
        {"average_length": 4.33, "distinct_values": 2},
        {"average_length": 1.0, "distinct_values": 2},
        {"average_length": 0.0, "distinct_values": 1},
    ]
    assert "café" not in build_payload(**sample)
    assert "FORA" not in build_payload(**sample)


def test_column_stats_cover_missing_cells_and_empty_sample():
    data = payload_data({**SAMPLE, "rows": [["ab"], ["cd", "xy"]]})
    assert data["column_stats"] == [
        {"average_length": 2.0, "distinct_values": 2},
        {"average_length": 1.0, "distinct_values": 2},
        {"average_length": 0.0, "distinct_values": 1},
    ]
    empty = payload_data({**SAMPLE, "rows": []})
    assert empty["rows"] == []
    assert empty["column_stats"] == [{"average_length": 0.0, "distinct_values": 0}] * 3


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
