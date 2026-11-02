"""Leitura pura da planilha de rotina (R-1): modelo, XLSX, CSV, datas e limites."""

import zipfile
from datetime import date
from decimal import Decimal
from io import BytesIO

import pytest
from openpyxl import Workbook, load_workbook

from core.imports.routine_sheet import (
    MAX_ROWS,
    RoutineSheetError,
    build_template,
    fold,
    parse_routine_sheet,
)


def workbook_bytes(sheets: dict[str, list[list[object]]]) -> bytes:
    wb = Workbook()
    wb.remove(wb.active)
    for name, rows in sheets.items():
        ws = wb.create_sheet(name)
        for row in rows:
            ws.append(row)
    out = BytesIO()
    wb.save(out)
    return out.getvalue()


def test_template_has_the_four_sheets_and_one_example_per_data_sheet():
    wb = load_workbook(BytesIO(build_template()))
    assert wb.sheetnames == ["Leia-me", "Tarefas", "Hábitos", "Metas"]
    for name in ("Tarefas", "Hábitos", "Metas"):
        rows = list(wb[name].iter_rows(values_only=True))
        assert len(rows) == 2
        assert rows[1][0] == "exemplo"
    assert [c.value for c in wb["Tarefas"][1]][1:] == [
        "Tarefa*",
        "Para quando",
        "Prazo",
        "Quanto tempo (min)",
        "Área da vida",
    ]


def test_template_reads_back_with_no_rows():
    parsed = parse_routine_sheet(build_template())
    assert parsed == {"tarefa": [], "habito": [], "meta": []}


def test_header_ignores_case_accent_and_asterisk_and_dates_accept_three_forms():
    content = workbook_bytes(
        {
            "tarefas": [
                ["TAREFA", "para quando", "PRAZO*", "Quanto tempo (MIN)", "area da VIDA"],
                ["Pagar a luz", "05/11/2026", "2026-11-10", 30, "Casa"],
                ["Outra", date(2026, 11, 6), None, "45", None],
            ]
        }
    )
    rows = parse_routine_sheet(content)["tarefa"]
    assert [r.error for r in rows] == [None, None]
    assert rows[0].line == 2
    assert rows[0].values == {
        "title": "Pagar a luz",
        "planned_on": date(2026, 11, 5),
        "due_on": date(2026, 11, 10),
        "estimate_min": 30,
        "area": "Casa",
    }
    assert rows[1].values["planned_on"] == date(2026, 11, 6)
    assert rows[1].values["estimate_min"] == 45
    assert rows[1].values["area"] is None


def test_row_errors_name_the_column_and_stay_short():
    content = workbook_bytes(
        {
            "Tarefas": [
                ["Marca", "Tarefa*", "Para quando", "Quanto tempo (min)"],
                [None, None, None, None],
                [None, "Sem data certa", "31/02/2026", None],
                [None, "Tempo ruim", None, "abc"],
                [None, "", "01/11/2026", None],
            ]
        }
    )
    rows = parse_routine_sheet(content)["tarefa"]
    assert [(r.line, r.error.field if r.error else None) for r in rows] == [
        (3, "Para quando"),
        (4, "Quanto tempo (min)"),
        (5, "Tarefa"),
    ]
    assert all(len(r.error.message) < 60 for r in rows)


def test_example_rows_and_blank_rows_are_ignored():
    content = workbook_bytes(
        {
            "Hábitos": [
                ["Marca", "Hábito*", "Vezes", "A cada (dias)"],
                ["exemplo", "Caminhar", 3, 7],
                [None, None, None, None],
                [None, "Ler", None, None],
            ]
        }
    )
    (row,) = parse_routine_sheet(content)["habito"]
    assert row.values["name"] == "Ler"
    assert row.values["frequency_n"] == 1
    assert row.values["frequency_days"] == 1


def test_goal_columns_and_unit_accent():
    content = workbook_bytes(
        {
            "Metas": [
                [
                    "Meta*",
                    "Área da vida*",
                    "Tipo*",
                    "Alvo*",
                    "Começa em",
                    "Prazo",
                    "Tempo que falta (min)*",
                ],
                ["Ler 12 livros", "Estudos", "Livro", "12", None, "31/12/2026", 600],
                ["Sem tipo", "Estudos", "dólar", 1, None, None, 0],
                ["Meio livro", "Estudos", "página", "10,5", None, None, 0],
            ]
        }
    )
    rows = parse_routine_sheet(content)["meta"]
    assert rows[0].values["unit"] == "livro"
    assert rows[0].values["target"] == Decimal("12")
    assert rows[0].values["due_date"] == date(2026, 12, 31)
    assert rows[1].error and rows[1].error.field == "Tipo"
    assert rows[2].values["unit"] == "pagina"
    assert rows[2].values["target"] == Decimal("10.5")


def test_csv_with_semicolon_and_cp1252_matches_the_sheet_by_header():
    csv_bytes = "Hábito*;Gatilho;Vezes;A cada (dias)\nAlongar;Depois do café;3;7\n".encode("cp1252")
    parsed = parse_routine_sheet(csv_bytes)
    assert list(parsed) == ["habito"]
    assert parsed["habito"][0].values["trigger"] == "Depois do café"
    assert parsed["habito"][0].values["frequency_days"] == 7


def test_csv_with_unknown_header_is_refused():
    with pytest.raises(RoutineSheetError) as error:
        parse_routine_sheet(b"Nome,Valor\nA,1\n")
    assert error.value.code == "planilha_desconhecida"
    with pytest.raises(RoutineSheetError) as error:
        parse_routine_sheet(b"Tarefa*,Cor\nA,azul\n")
    assert error.value.code == "cabecalho_invalido"


def test_workbook_without_known_sheets_is_refused():
    with pytest.raises(RoutineSheetError) as error:
        parse_routine_sheet(workbook_bytes({"Outra": [["a"], [1]]}))
    assert error.value.code == "planilha_desconhecida"


def test_not_a_spreadsheet_and_broken_zip_are_refused():
    with pytest.raises(RoutineSheetError) as error:
        parse_routine_sheet(b"PK\x03\x04quebrado")
    assert error.value.code == "arquivo_invalido"


def test_row_limit_per_sheet():
    header = ["Tarefa*"]
    ok = workbook_bytes({"Tarefas": [header, *[[f"t{i}"] for i in range(MAX_ROWS)]]})
    assert len(parse_routine_sheet(ok)["tarefa"]) == MAX_ROWS
    over = workbook_bytes({"Tarefas": [header, *[[f"t{i}"] for i in range(MAX_ROWS + 1)]]})
    with pytest.raises(RoutineSheetError) as error:
        parse_routine_sheet(over)
    assert error.value.code == "linhas_demais"


def test_zip_that_inflates_too_much_is_refused(monkeypatch):
    import core.imports.routine_sheet as module

    monkeypatch.setattr(module, "MAX_UNZIPPED_BYTES", 1000)
    big = BytesIO()
    with zipfile.ZipFile(big, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("xl/workbook.xml", b"0" * 50_000)
    with pytest.raises(RoutineSheetError) as error:
        parse_routine_sheet(big.getvalue())
    assert error.value.code == "arquivo_invalido"


def test_fold():
    assert fold("  Hábito   Ação* ") == "habito acao*"


def test_csv_field_over_the_reader_limit_is_refused_without_the_content():
    content = ("Tarefa*\n" + "x" * 140_000 + "\n").encode("utf-8")
    with pytest.raises(RoutineSheetError) as error:
        parse_routine_sheet(content)
    assert error.value.code == "campo_grande"
