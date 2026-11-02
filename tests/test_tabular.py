import copy
import io
import json
import warnings
from datetime import datetime
from pathlib import Path
from zipfile import ZIP_DEFLATED, ZipFile

import pytest
from jsonschema import Draft202012Validator
from openpyxl import Workbook
from openpyxl.utils.datetime import MAC_EPOCH, WINDOWS_EPOCH, to_excel

from core.imports.tabular import MAPPING_SCHEMA, TabularError, guess_mapping, inspect, read_tabular

FIXTURES = Path(__file__).parent / "fixtures" / "tabular"
SCHEMA = json.loads(Path("docs/contracts/import-mapping-v1.schema.json").read_text("utf-8"))


def test_bundled_schema_is_the_unchanged_contract():
    assert MAPPING_SCHEMA == SCHEMA


def test_metadata_inspection_finds_header_after_four_rows():
    result = inspect((FIXTURES / "metadata" / "extrato.csv").read_bytes())
    assert result.header_row == 4
    assert result.encoding == "cp1252"
    assert result.headers == ["Data", "Descrição", "Valor"]


def mapping(**changes):
    result = {
        "version": 1,
        "file": {"kind": "csv", "encoding": None, "delimiter": ";", "sheet": None, "header_row": 0},
        "columns": dict.fromkeys(
            [
                "amount",
                "debit",
                "credit",
                "installment",
                "category",
                "original_amount",
                "original_currency",
            ]
        )
        | {"date": "Data", "description": ["Descrição"], "amount": "Valor"},
        "date_format": "dd/mm/aaaa",
        "decimal": ",",
        "sign": "natural",
        "ignore_rows_containing": [],
    }
    result.update(changes)
    return result


@pytest.mark.parametrize(
    "folder", ["bom", "metadata", "debit_credit", "disguised", "card", "legacy", "broken"]
)
def test_fixture(folder):
    directory = FIXTURES / folder
    expected = json.loads((directory / "esperado.json").read_text("utf-8"))
    content = (directory / expected["file"]).read_bytes()
    Draft202012Validator(SCHEMA).validate(expected["mapping"])
    if "error" in expected:
        with pytest.raises(TabularError) as exc:
            read_tabular(content, expected["mapping"])
        assert exc.value.code == expected["error"]
        assert exc.value.line_numbers == expected["line_numbers"]
        return
    doc = read_tabular(content, expected["mapping"])
    assert len(doc.rows) == expected["rows"]
    assert sum(row.amount_cents for row in doc.rows) == expected["sum_cents"]
    assert all(row.fitid is None for row in doc.rows)
    assert doc.namespace.startswith("tabular:")
    if folder == "card":
        assert (doc.rows[0].installment_number, doc.rows[0].installment_total) == (3, 10)
    if folder == "legacy":
        assert doc.rows[0].category_hint == "Alimentação"


def test_sign_fingerprint_and_guess():
    content = "Data;Descrição;Valor\n01/10/2026;Loja sintética;-10,15\n".encode()
    m = mapping()
    natural = read_tabular(content, m)
    m["sign"] = "invertido"
    assert natural.rows[0].amount_cents == -read_tabular(content, m).rows[0].amount_cents
    first = inspect(content)
    second = inspect(
        content.replace("Descrição".encode(), b" DESCRICAO ").replace(b"Data", b"DATA")
    )
    assert first.header_fingerprint == second.header_fingerprint
    proposed = guess_mapping(first)
    Draft202012Validator(SCHEMA).validate(proposed)
    assert first.columns[0].date_format == "dd/mm/aaaa"


@pytest.mark.parametrize(
    "change",
    [{"extra": 1}, {"version": 2}, {"decimal": ":"}, {"sign": "guess"}],
    ids=["extra", "version", "decimal", "sign"],
)
def test_contract_rejection(change):
    m = mapping(**change)
    assert not Draft202012Validator(SCHEMA).is_valid(m)
    with pytest.raises(TabularError, match="mapeamento_invalido"):
        read_tabular(b"", m)


def test_missing_column_old_xls_and_limits():
    with pytest.raises(TabularError, match="coluna_ausente"):
        read_tabular(b"Data;Outra;Valor\n", mapping())
    with pytest.raises(TabularError, match="xls_antigo"):
        inspect(bytes.fromhex("d0cf11e0") + b"fake")
    with pytest.raises(TabularError, match="arquivo_grande_demais"):
        inspect(b"Data;Descricao;Valor\n" + b"01/10/2026;Loja;1\n" * 20001)
    with pytest.raises(TabularError, match="arquivo_grande_demais"):
        inspect((";".join(["C"] * 61) + "\n").encode())


def test_excel_numeric_dates_foreign_and_ignore():
    book = Workbook()
    book.active.append(["Data", "Descrição", "Valor", "Original", "Moeda"])
    book.active.append([datetime(2026, 10, 1), "Loja sintética", -109.15, -19.99, "USD"])
    output = io.BytesIO()
    book.save(output)
    book.close()
    m = mapping(date_format="data_excel", decimal=".")
    m["file"]["kind"] = "xlsx"
    m["columns"].update(original_amount="Original", original_currency="Moeda")
    row = read_tabular(output.getvalue(), m).rows[0]
    assert (row.amount_cents, row.original_minor_units, row.original_scale) == (-10915, -1999, 2)
    m = mapping(ignore_rows_containing=["saldo do dia"])
    doc = read_tabular(
        "Data;Descrição;Valor\n;SALDO DO DIA;\n;;\n01/10/2026;Loja;1,00\n".encode(), m
    )
    assert len(doc.rows) == 1


def test_errors_never_include_cells():
    m = copy.deepcopy(mapping())
    with pytest.raises(TabularError) as exc:
        read_tabular("Data;Descrição;Valor\nruim;SEGREDO SINTETICO;R$ xyz\n".encode(), m)
    assert str(exc.value) == "linhas_invalidas"
    assert exc.value.line_numbers == [2]


def test_zip_size_and_corrupt_workbooks_are_rejected(monkeypatch):
    import core.imports.tabular as tabular

    output = io.BytesIO()
    with ZipFile(output, "w", ZIP_DEFLATED) as archive:
        archive.writestr("large.xml", "x" * 101)
    monkeypatch.setattr(tabular, "MAX_UNCOMPRESSED", 100)
    with pytest.raises(TabularError, match="arquivo_grande_demais"):
        inspect(output.getvalue())
    with pytest.raises(TabularError, match="arquivo_invalido"):
        inspect(b"PK\x03\x04corrompido")


def test_error_lines_are_limited_and_fully_empty_lines_are_skipped():
    content = "Data;Descrição;Valor\n;;\n" + "erro;Linha sintética;123,45\n" * 30
    with pytest.raises(TabularError) as exc:
        read_tabular(content.encode(), mapping())
    assert exc.value.line_numbers == list(range(3, 23))


@pytest.mark.parametrize(
    "decimal,amount,expected",
    [
        (".", "1,234.56", 123456),
        (",", "1.234,56", 123456),
        (",", "12.34,56", None),
        (".", "0.001", None),
        (",", "1.234,5.6", None),
        (".", "1,234.5,6", None),
        (",", "1.234,00.000", None),
        (",", "1.234", 123400),
        (".", "1.234", None),
        (",", "-0,00", 0),
        (",", "(38,00)", None),
        (",", "R$ 1.234,56", 123456),
    ],
    ids=[
        "dot",
        "comma",
        "group",
        "fraction",
        "fraction-group-comma",
        "fraction-group-dot",
        "fraction-group-zero",
        "integer-group",
        "subcent",
        "negative-zero",
        "parentheses",
        "currency",
    ],
)
def test_money_text_is_exact(decimal, amount, expected):
    content = f"Data;Descrição;Valor\n01/10/2026;Loja;{amount}\n".encode()
    if expected is None:
        with pytest.raises(TabularError, match="linhas_invalidas"):
            read_tabular(content, mapping(decimal=decimal))
    else:
        assert read_tabular(content, mapping(decimal=decimal)).rows[0].amount_cents == expected


@pytest.mark.parametrize(
    "amount", ["1.234,5.6", "1.234,00.000", "(38,00)"], ids=["fraction", "zeros", "parentheses"]
)
def test_invalid_money_between_valid_rows_rejects_entire_document(amount):
    content = (
        "Data;Descrição;Valor\n01/10/2026;Antes;10,00\n"
        f"02/10/2026;Inválida;{amount}\n03/10/2026;Depois;20,00\n"
    ).encode()
    with pytest.raises(TabularError) as exc:
        read_tabular(content, mapping())
    assert (exc.value.code, exc.value.line_numbers) == ("linhas_invalidas", [3])


@pytest.mark.parametrize("delimiter", [";", ",", "\t", "|"], ids=["semi", "comma", "tab", "pipe"])
def test_csv_delimiters_are_detected_and_read(delimiter):
    content = delimiter.join(["Data", "Descrição", "Valor"]) + "\n"
    content += delimiter.join(["01/10/2026", "Sintético", "-38"]) + "\n"
    inspection = inspect(content.encode())
    assert inspection.delimiter == delimiter
    assert (
        read_tabular(
            content.encode(),
            mapping(
                file={
                    "kind": "csv",
                    "encoding": None,
                    "delimiter": delimiter,
                    "sheet": None,
                    "header_row": 0,
                }
            ),
        )
        .rows[0]
        .amount_cents
        == -3800
    )


@pytest.mark.parametrize(
    "fmt,expected",
    [("dd/mm/aaaa", "2026-04-03"), ("mm/dd/aaaa", "2026-03-04")],
    ids=["day", "month"],
)
def test_ambiguous_dates_follow_explicit_mapping(fmt, expected):
    content = "Data;Descrição;Valor\n03/04/2026;Sintético;-38\n".encode()
    assert read_tabular(content, mapping(date_format=fmt)).rows[0].posted_on.isoformat() == expected


def test_headers_allow_outer_spaces_but_reject_duplicate_mapped_columns():
    content = " Data ; Descrição ; Valor \n01/10/2026;Sintético;-38\n".encode()
    assert read_tabular(content, mapping()).rows[0].amount_cents == -3800
    with pytest.raises(TabularError, match="coluna_ausente"):
        read_tabular(
            "Data;Descrição;Valor;Valor\n01/10/2026;Sintético;-38;10\n".encode(), mapping()
        )


@pytest.mark.parametrize("decimal", [",", "."], ids=["comma", "dot"])
def test_excel_typed_date_and_numeric_money_ignore_text_decimal(decimal):
    book = Workbook()
    book.epoch = MAC_EPOCH
    book.active.append(["Data", "Descrição", "Valor"])
    book.active.append([datetime(2026, 10, 1), "Sintético", 1234.56])
    output = io.BytesIO()
    book.save(output)
    book.close()
    m = mapping(decimal=decimal, date_format="data_excel")
    m["file"]["kind"] = "xlsx"
    row = read_tabular(output.getvalue(), m).rows[0]
    assert row.posted_on.isoformat() == "2026-10-01"
    assert row.amount_cents == 123456


def test_unsigned_debit_credit_are_signed_and_negative_debit_is_invalid():
    m = mapping(sign="debit_credit")
    m["columns"].update(amount=None, debit="Débito", credit="Crédito")
    content = "Data;Descrição;Débito;Crédito\n01/10/2026;Débito;38,00;\n02/10/2026;Crédito;;38,00\n"
    assert [r.amount_cents for r in read_tabular(content.encode(), m).rows] == [-3800, 3800]
    with pytest.raises(TabularError) as exc:
        read_tabular(content.replace(";38,00;", ";-38,00;").encode(), m)
    assert (exc.value.code, exc.value.line_numbers) == ("linhas_invalidas", [2])


@pytest.mark.parametrize("operation", ["inspect", "read"], ids=["inspect", "read"])
def test_out_of_range_excel_date_warnings_never_escape(operation, capsys, caplog):
    book = Workbook()
    book.active.append(["Data", "Descrição", "Valor"])
    book.active.append([999999999, "SEGREDO SINTETICO", -38])
    book.active["A2"].number_format = "yyyy-mm-dd"
    output = io.BytesIO()
    book.save(output)
    book.close()
    with warnings.catch_warnings(record=True) as emitted:
        warnings.simplefilter("always")
        if operation == "inspect":
            assert inspect(output.getvalue()).headers == ["Data", "Descrição", "Valor"]
        else:
            m = mapping(date_format="data_excel")
            m["file"]["kind"] = "xlsx"
            with pytest.raises(TabularError) as exc:
                read_tabular(output.getvalue(), m)
            assert (str(exc.value), exc.value.line_numbers) == ("linhas_invalidas", [2])
        assert emitted == []
        # O silêncio vale só no leitor, sem alterar o restante do servidor.
        warnings.warn("fora do leitor", UserWarning, stacklevel=2)
        assert [str(item.message) for item in emitted] == ["fora do leitor"]
    captured = capsys.readouterr()
    assert captured.out == captured.err == ""
    assert caplog.text == ""


@pytest.mark.parametrize(
    "stage", ["load", "iterate", "close", "csv"], ids=["load", "iterate", "close", "csv"]
)
def test_dependency_warnings_are_discarded_throughout_reader(stage, monkeypatch, capsys, caplog):
    from openpyxl.worksheet._read_only import ReadOnlyWorksheet

    import core.imports.tabular as tabular

    book = Workbook()
    book.active.append(["Data", "Descrição", "Valor"])
    book.active.append(["01/10/2026", "Sintético", -38])
    output = io.BytesIO()
    book.save(output)
    book.close()
    if stage == "load":
        owner, attribute = tabular, "load_workbook"
    elif stage == "iterate":
        owner, attribute = ReadOnlyWorksheet, "iter_rows"
    elif stage == "close":
        owner, attribute = Workbook, "close"
    else:
        owner, attribute = tabular.csv, "reader"
    original = getattr(owner, attribute)

    def warning_then_call(*args, **kwargs):
        warnings.warn("SEGREDO SINTETICO 999999999", RuntimeWarning, stacklevel=2)
        return original(*args, **kwargs)

    monkeypatch.setattr(owner, attribute, warning_then_call)
    content = (
        "Data;Descrição;Valor\n01/10/2026;Sintético;-38\n".encode()
        if stage == "csv"
        else output.getvalue()
    )
    # Mesmo uma política externa que transforma warnings em erros não vaza a célula.
    with warnings.catch_warnings(record=True) as emitted:
        warnings.simplefilter("error")
        assert inspect(content).headers == ["Data", "Descrição", "Valor"]
        assert emitted == []
    captured = capsys.readouterr()
    assert captured.out == captured.err == ""
    assert caplog.text == ""


def test_category_hint_is_outside_content_key():
    from dataclasses import replace

    from core.imports.normalized import content_key

    row = read_tabular("Data;Descrição;Valor\n01/10/2026;Loja;-1,00\n".encode(), mapping()).rows[0]
    assert content_key(account_id=1, row=row) == content_key(
        account_id=1, row=replace(row, category_hint="Alimentação")
    )


@pytest.mark.parametrize("epoch", [WINDOWS_EPOCH, MAC_EPOCH], ids=["1900", "1904"])
def test_excel_serial_date_respects_workbook_calendar(epoch):
    book = Workbook()
    book.epoch = epoch
    book.active.append(["Data", "Descrição", "Valor"])
    posted = datetime(2026, 10, 1)
    book.active.append([to_excel(posted, epoch), "Loja sintética", -10.15])
    output = io.BytesIO()
    book.save(output)
    book.close()
    m = mapping(date_format="serial_excel")
    m["file"]["kind"] = "xlsx"
    assert read_tabular(output.getvalue(), m).rows[0].posted_on == posted.date()
