"""I-2: a tela de mapeamento escolhe a aba e a linha do cabeçalho e pede a inspeção de novo."""

import io
from contextlib import closing
from datetime import date, datetime
from pathlib import Path

import pytest
from openpyxl import Workbook
from openpyxl.utils.datetime import MAC_EPOCH

from app.db import get_conn
from core.imports.tabular import TabularError, fingerprint, fingerprints_at, inspect, read_tabular
from tests.test_import_profiles import HEADERS, client  # noqa: F401

FIXTURES = Path(__file__).parent / "fixtures" / "tabular"
METADATA = (FIXTURES / "metadata" / "extrato.csv").read_bytes()


def two_sheets() -> bytes:
    book = Workbook()
    first = book.active
    first.title = "Resumo"
    first.append(["Texto sintético"])
    second = book.create_sheet("Lançamentos")
    second.append(["Data", "Histórico", "Valor"])
    second.append(["01/10/2026", "Loja sintética", "-10,15"])
    second.append(["02/10/2026", "Outro lançamento", -1])
    second["C3"].number_format = "[$R$-pt-BR]0.00"
    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def test_header_row_chosen_by_hand_replaces_detection():
    detected = inspect(METADATA)
    chosen = inspect(METADATA, header_row=detected.header_row - 1)
    assert chosen.header_row == detected.header_row - 1
    assert chosen.headers != detected.headers
    assert chosen.sample_rows[0] == detected.headers
    assert chosen.header_fingerprint != detected.header_fingerprint
    assert inspect(METADATA, header_row=detected.header_row) == detected


def test_sheet_chosen_by_hand_reads_that_sheet():
    content = two_sheets()
    assert inspect(content).sheet == "Resumo"
    chosen = inspect(content, sheet="Lançamentos")
    assert chosen.sheet == "Lançamentos"
    assert chosen.sheets == ["Resumo", "Lançamentos"]
    assert chosen.headers == ["Data", "Histórico", "Valor"]
    assert chosen.sample_rows == [
        ["01/10/2026", "Loja sintética", "-10,15"],
        ["02/10/2026", "Outro lançamento", "-1"],
    ]


@pytest.mark.parametrize("header_row", [29, 200], ids=["detectado", "manual"])
def test_inspection_reads_cell_formats_only_in_sample_window(header_row, monkeypatch):
    from openpyxl.worksheet._read_only import ReadOnlyWorksheet

    import core.imports.tabular as tabular

    book = Workbook()
    book.active.title = "Resumo"
    book.active.append(["Sintético"])
    sheet = book.create_sheet("Movimentos")
    headers = ["Data", "Descrição", "Valor"]
    sheet.cell(header_row + 1, 1, headers[0])
    sheet.cell(header_row + 1, 2, headers[1])
    sheet.cell(header_row + 1, 3, headers[2])
    sheet.append(["01/10/2026", "Na amostra", -1])
    brl_format = "[$R$-416]0.00"
    sheet.cell(header_row + 2, 3).number_format = brl_format
    sheet.cell(header_row + 32, 3, -2).number_format = "[$GBP-en-GB]0.00"
    with io.BytesIO() as output:
        book.save(output)
        content = output.getvalue()
    book.close()

    scanned = []
    formats = []
    original_iter = ReadOnlyWorksheet.iter_rows
    original_currencies = tabular._xlsx_format_currencies

    def iter_rows(ws, *args, **kwargs):
        scanned.append(kwargs.get("values_only", False))
        return original_iter(ws, *args, **kwargs)

    def currencies(number_format):
        formats.append(number_format)
        return original_currencies(number_format)

    monkeypatch.setattr(ReadOnlyWorksheet, "iter_rows", iter_rows)
    monkeypatch.setattr(tabular, "_xlsx_format_currencies", currencies)
    options = {} if header_row == 29 else {"header_row": header_row}
    result = inspect(content, sheet="Movimentos", **options)
    assert result.header_row == header_row
    assert [column.currencies for column in result.columns] == [[], [], ["BRL"]]
    assert len(result.sample_rows) == 30
    assert (scanned, formats) == ([False], [brl_format])

    file = {
        "kind": "xlsx",
        "encoding": None,
        "delimiter": None,
        "sheet": "Movimentos",
        "header_row": header_row,
    }
    assert fingerprints_at(content, [file]) == [result.header_fingerprint]
    assert (scanned, formats) == ([False, True], [brl_format])


@pytest.mark.parametrize(
    ("content", "options", "code"),
    [
        (two_sheets(), {"sheet": "Outra"}, "aba_ausente"),
        (METADATA, {"sheet": "Resumo"}, "aba_ausente"),
        (METADATA, {"header_row": 201}, "linha_cabecalho_invalida"),
        (METADATA, {"header_row": -1}, "linha_cabecalho_invalida"),
        (METADATA, {"header_row": 200}, "linha_cabecalho_invalida"),
    ],
    ids=["aba", "aba-csv", "acima", "negativa", "depois-do-fim"],
)
def test_invalid_choices_have_their_own_code(content, options, code):
    with pytest.raises(TabularError) as error:
        inspect(content, **options)
    assert error.value.code == code


def test_api_accepts_sheet_and_header_row_without_writing(client):  # noqa: F811
    path = client.app.state.settings.app_db_path

    def counts() -> tuple[int, int, int]:
        with closing(get_conn(path)) as con:
            return tuple(  # type: ignore[return-value]
                con.execute(f"SELECT COUNT(*) FROM {table}").fetchone()[0]
                for table in ("import_profile", "import_batch", "import_upload")
            )

    before = counts()
    response = client.post(
        "/api/imports/inspect",
        params={"filename": "extrato.xlsx", "sheet": "Lançamentos", "header_row": 0},
        content=two_sheets(),
        headers=HEADERS,
    )
    assert response.status_code == 200, response.text
    body = response.json()
    assert body["inspection"]["sheet"] == "Lançamentos"
    assert body["inspection"]["headers"] == ["Data", "Histórico", "Valor"]
    assert [column["currencies"] for column in body["inspection"]["columns"]] == [[], [], ["BRL"]]
    assert counts() == before


@pytest.mark.parametrize(
    ("params", "code"),
    [
        ({"sheet": "Outra"}, "aba_ausente"),
        ({"header_row": 201}, "linha_cabecalho_invalida"),
        ({"header_row": -1}, "linha_cabecalho_invalida"),
    ],
    ids=["aba", "acima", "negativa"],
)
def test_api_refuses_invalid_choices_with_422_and_code(client, params, code):  # noqa: F811
    response = client.post(
        "/api/imports/inspect",
        params={"filename": "extrato.xlsx", **params},
        content=two_sheets(),
        headers=HEADERS,
    )
    assert response.status_code == 422
    assert response.json()["code"] == code
    assert "Outra" not in response.text


# Revisão de código, achado 3: o perfil salvo com aba ou cabeçalho escolhido à mão é reconhecido
# lendo o arquivo na aba e na linha do próprio perfil.

WRONG_HEADER = (
    "Conta;Agência;Período\n"
    "01/10/2026;0001;out/2026\n"
    "Data;Histórico;Valor\n"
    "01/10/2026;Loja sintética;-10,15\n"
).encode()


def saved_profile(client, *, kind, sheet, header_row, headers, delimiter=None, encoding=None):  # noqa: F811
    response = client.post(
        "/api/imports/profiles",
        json={
            "name": "Perfil sintético",
            "header_fingerprint": fingerprint(headers),
            "mapping": {
                "version": 1,
                "file": {
                    "kind": kind,
                    "encoding": encoding,
                    "delimiter": delimiter,
                    "sheet": sheet,
                    "header_row": header_row,
                },
                "columns": {
                    "date": headers[0],
                    "description": [headers[1]],
                    "amount": headers[2],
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
            },
            "origin": "manual",
        },
        headers=HEADERS,
    )
    assert response.status_code == 201, response.text
    return response.json()


def recognized(client, content, filename):  # noqa: F811
    response = client.post(
        "/api/imports/inspect", params={"filename": filename}, content=content, headers=HEADERS
    )
    assert response.status_code == 200, response.text
    return [item["id"] for item in response.json()["profiles"]]


def test_profile_on_second_sheet_is_recognized(client):  # noqa: F811
    assert inspect(two_sheets()).sheet == "Resumo"
    saved = saved_profile(
        client,
        kind="xlsx",
        sheet="Lançamentos",
        header_row=0,
        headers=["Data", "Histórico", "Valor"],
    )
    assert recognized(client, two_sheets(), "extrato.xlsx") == [saved["id"]]


def test_profile_with_header_chosen_by_hand_is_recognized(client):  # noqa: F811
    assert inspect(WRONG_HEADER).header_row == 0
    saved = saved_profile(
        client,
        kind="csv",
        sheet=None,
        header_row=2,
        headers=["Data", "Histórico", "Valor"],
        delimiter=";",
        encoding="utf-8",
    )
    assert recognized(client, WRONG_HEADER, "extrato.csv") == [saved["id"]]


@pytest.mark.parametrize(
    ("kind", "sheet", "header_row", "headers"),
    [
        ("xlsx", "Outra", 0, ["Data", "Histórico", "Valor"]),
        ("xlsx", "Lançamentos", 150, ["Data", "Histórico", "Valor"]),
        ("xlsx", "Lançamentos", 0, ["Data", "Descrição", "Valor"]),
        ("csv", None, 0, ["Data", "Histórico", "Valor"]),
    ],
    ids=["aba-ausente", "linha-depois-do-fim", "outro-cabecalho", "outro-tipo"],
)
def test_profile_position_needs_a_real_match(client, kind, sheet, header_row, headers):  # noqa: F811
    saved_profile(client, kind=kind, sheet=sheet, header_row=header_row, headers=headers)
    assert recognized(client, two_sheets(), "extrato.xlsx") == []


# Revisão de código, achado 2: a amostra diz o tipo de cada célula e o calendário do XLSX, para a
# conversão da tela repetir o leitor.


def typed_book(*, mac: bool = False) -> bytes:
    book = Workbook()
    if mac:
        book.epoch = MAC_EPOCH
    sheet = book.active
    sheet.append(["Data", "Serial", "Descrição", "Obs", "Valor"])
    sheet.append([datetime(2026, 10, 1), 44836, "Loja sintética", "nota", "109.15"])
    sheet.append([datetime(2026, 10, 2), 44837, "Padaria sintética", None, 109.15])
    output = io.BytesIO()
    book.save(output)
    return output.getvalue()


def test_sample_says_the_type_of_each_cell():
    inspection = inspect(typed_book())
    assert inspection.sample_rows[0][4] == inspection.sample_rows[1][4] == "109.15"
    assert inspection.sample_types == [
        ["date", "number", "text", "text", "text"],
        ["date", "number", "text", "empty", "number"],
    ]
    assert inspection.date1904 is False
    assert inspect(METADATA).sample_types[0] == ["text", "text", "text"]
    assert inspect(METADATA).date1904 is False


def test_sample_says_the_1904_calendar():
    assert inspect(typed_book(mac=True)).date1904 is True


def typed_mapping(date_column, date_format, amount="Valor"):
    return {
        "version": 1,
        "file": {
            "kind": "xlsx",
            "encoding": None,
            "delimiter": None,
            "sheet": None,
            "header_row": 0,
        },
        "columns": {
            "date": date_column,
            "description": ["Descrição"],
            "amount": amount,
            "debit": None,
            "credit": None,
            "installment": None,
            "category": None,
            "original_amount": None,
            "original_currency": None,
        },
        "date_format": date_format,
        "decimal": ",",
        "sign": "natural",
        "ignore_rows_containing": [],
    }


def test_reader_values_that_the_screen_repeats():
    """Os valores que `frontend/tests/importacao.test.ts` espera da conversão da tela."""
    # Texto "109.15" com vírgula decimal não é valor; o número 109.15 é.
    with pytest.raises(TabularError) as error:
        read_tabular(typed_book(), typed_mapping("Data", "data_excel"))
    assert error.value.code == "linhas_invalidas" and error.value.line_numbers == [2]
    # Série 44836: 02/10/2022 no calendário de 1900, 03/10/2026 no de 1904.
    serial = typed_mapping("Serial", "serial_excel")
    serial["decimal"] = "."
    assert read_tabular(typed_book(), serial).rows[0].posted_on == date(2022, 10, 2)
    assert read_tabular(typed_book(mac=True), serial).rows[0].posted_on == date(2026, 10, 3)
