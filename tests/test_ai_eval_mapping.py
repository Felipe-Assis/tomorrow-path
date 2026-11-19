"""Só o critério puro da avaliação G16; o runner remoto nunca roda em teste."""

import json
from copy import deepcopy
from datetime import datetime

import httpx
import pytest
from openpyxl import Workbook, load_workbook

from scripts.ai_eval_mapping import FIXTURES, evaluate_mapping, evaluation_passed, load_sample
from tests.test_ai_mapping import mapping, payload_data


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


@pytest.mark.parametrize("source", ["cofre", "arquivo", "override"])
def test_g16_runner_restores_aliases_before_evaluating_original_files(
    monkeypatch, capsys, tmp_path, source
):
    from app.services.ai.openai_client import OpenAIClient
    from core.integrations.secrets import Secrets
    from scripts import ai_eval_mapping as runner
    from tests.test_ai_client import completion

    cases = fixture_cases()
    seen = []
    key = "sk-teste-" + "x" * 32
    model = runner.DEFAULT_MODEL
    argv = ["ai_eval_mapping"]
    if source == "cofre":
        Secrets().set("openai.api_key", key)
    else:
        config = tmp_path / ".env"
        config.write_text(
            f'OPENAI_API_KEY="{key}"\nOPENAI_MODEL="modelo-local"\n', encoding="utf-8"
        )
        argv.extend(["--env-file", str(config)])
        model = "modelo-local"
        if source == "override":
            model = "modelo-cli"
            argv.extend(["--model", model])

    def reply(request):
        assert request.headers["Authorization"] == f"Bearer {key}"
        assert json.loads(request.content)["model"] == model
        case = cases[len(seen)]
        sample = load_sample(FIXTURES / case["file"])
        data = json.loads(
            json.loads(request.content)["messages"][0]["content"]
            .split("<<<DADOS\n")[1]
            .split("\nDADOS>>>")[0]
        )
        assert data == payload_data(sample)
        aliases = dict(zip(sample["headers"], data["headers"], strict=True))
        proposed = deepcopy(case["mapping"])
        for field, column in proposed["columns"].items():
            if column is not None:
                proposed["columns"][field] = (
                    [aliases[name] for name in column]
                    if isinstance(column, list)
                    else aliases[column]
                )
        seen.append(request)
        return httpx.Response(200, json=completion(proposed))

    monkeypatch.setattr("sys.argv", argv)
    monkeypatch.setattr(
        runner, "OpenAIClient", lambda: OpenAIClient(transport=httpx.MockTransport(reply))
    )
    assert runner.main() == 0
    assert len(seen) == len(cases) == 6
    output = capsys.readouterr().out
    assert "PASSOU" in output and "leitura: 6/6" in output


def test_every_fixture_has_expected_local_rows_and_passes():
    from scripts.ai_eval_mapping import evaluate_fixture

    for case in fixture_cases():
        assert case["rows"]
        assert evaluation_passed([evaluate_fixture(case["mapping"], case)])


@pytest.mark.parametrize(
    "case_id,date_values,amount_values,description_index",
    [
        (
            "conta",
            ["02/11/2026", "03/11/2026", "04/11/2026"],
            [["-12,34"], ["-45,67"], ["+100,00"]],
            1,
        ),
        ("cartao", ["02/11/26", "03/11/26", "04/11/26"], [["12,34"], ["45,67"], ["-12,34"]], 1),
        (
            "debitos-creditos",
            ["2026-11-02", "2026-11-03", "2026-11-04"],
            [["12.34", "[VAZIO]"], ["[VAZIO]", "100.00"], ["45.67", "[VAZIO]"]],
            1,
        ),
        (
            "planilha",
            ["2026-11-02", "2026-11-03", "2026-11-04"],
            [["-12.34"], ["100"], ["-45.67"]],
            1,
        ),
        (
            "metadados",
            ["02/11/2026", "03/11/2026", "04/11/2026"],
            [["-12,34"], ["-45,67"], ["+100,00"]],
            1,
        ),
    ],
    ids=["conta", "cartao", "debitos-creditos", "planilha", "metadados"],
)
def test_g16_payload_keeps_layout_evidence_without_descriptions(
    case_id, date_values, amount_values, description_index
):
    case = next(c for c in fixture_cases() if c["id"] == case_id)
    sample = load_sample(FIXTURES / case["file"])
    data = payload_data(sample)
    assert data["headers"] == [f"coluna_{i + 1}" for i in range(len(sample["headers"]))]
    assert "data" in data["header_hints"][0]
    assert data["header_hints"][description_index] in [
        ["descricao"],
        ["historico"],
        ["estabelecimento"],
    ]
    assert data["header_row"] == case["mapping"]["file"]["header_row"]
    assert data["native_date_columns"] == ([0] if case_id == "planilha" else [])
    assert [row[0] for row in data["rows"]] == date_values
    assert [row[2:] for row in data["rows"]] == amount_values
    assert [row[description_index] for row in data["rows"]] == ["[TEXTO]"] * 3
    assert data["column_stats"][description_index]["distinct_values"] == 3
    assert data["column_stats"][description_index]["average_length"] > 10
    for row in case["rows"]:
        assert row["description"] not in json.dumps(data, ensure_ascii=False)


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


def test_xlsx_decimal_separator_is_decidable_from_a_text_amount():
    workbook = load_workbook(FIXTURES / "planilha.xlsx", read_only=True, data_only=True)
    try:
        assert workbook.active["C2"].value == -12.34
        assert workbook.active["C4"].value == "-45.67"
    finally:
        workbook.close()


def test_loader_matches_browser_preview_for_mixed_excel_column(tmp_path):
    workbook = Workbook()
    sheet = workbook.active
    sheet.append(["Data", "Histórico", "Valor"])
    sheet.append([datetime(2026, 11, 19), "Loja exemplo", 5])
    sheet.append(["2026-11-20 simulado", "x" * 2100, 12])
    path = tmp_path / "mista.xlsx"
    try:
        workbook.save(path)
    finally:
        workbook.close()
    sample = load_sample(path)
    assert sample["native_date_columns"] == [0]
    assert sample["rows"][0][0] == "2026-11-19"
    assert sample["rows"][1] == ["2026-11-20 simulado", "x" * 2000, "12"]


@pytest.mark.parametrize("field", ["category", "installment", "original_amount"])
def test_local_reading_requires_optional_values_present_in_the_foreign_card_fixture(field):
    from scripts.ai_eval_mapping import evaluate_fixture

    case = next(c for c in fixture_cases() if c["id"] == "cartao-internacional")
    assert evaluate_fixture(case["mapping"], case)["leitura"]
    altered = deepcopy(case["mapping"])
    altered["columns"][field] = None
    if field == "original_amount":
        altered["columns"]["original_currency"] = None
    assert not evaluate_fixture(altered, case)["leitura"]
