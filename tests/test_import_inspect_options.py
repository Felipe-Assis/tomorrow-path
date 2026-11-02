"""I-2: a tela de mapeamento escolhe a aba e a linha do cabeçalho e pede a inspeção de novo."""

import io
from contextlib import closing
from pathlib import Path

import pytest
from openpyxl import Workbook

from app.db import get_conn
from core.imports.tabular import TabularError, inspect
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
    assert chosen.sample_rows == [["01/10/2026", "Loja sintética", "-10,15"]]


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
