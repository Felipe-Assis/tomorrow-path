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


@pytest.fixture(params=["csv", "xlsx"])
def currency_table(request):
    def make(headers, *rows):
        if request.param == "csv":
            return "\n".join(";".join(map(str, row)) for row in (headers, *rows)).encode()
        with io.BytesIO() as output:
            book = Workbook()
            try:
                for row in (headers, *rows):
                    book.active.append(row)
                book.save(output)
                return output.getvalue()
            finally:
                book.close()

    config = mapping()
    config["file"]["kind"] = request.param
    return make, config


@pytest.mark.parametrize(
    "header,account,other",
    [
        ("Saída positiva BRL / estorno negativo", "BRL", "USD"),
        ("Valor (R$)", "BRL", "USD"),
        ("Amount [USD]", "USD", "BRL"),
        ("US$ Amount", "USD", "BRL"),
        ("Valor_USD", "USD", "BRL"),
    ],
)
def test_currency_header_uses_exact_saved_mapping(currency_table, header, account, other):
    make, config = currency_table
    config["columns"]["amount"] = header
    content = make(["Data", "Descrição", header], ["01/10/2026", "Sintético", -81])

    doc = read_tabular(content, config, account_currency=account)
    assert doc.rows[0].amount_cents == -8100
    assert doc.parser_version == "tabular-2"
    assert read_tabular(content, config).namespace == doc.namespace
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config, account_currency=other)
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [1])


@pytest.mark.parametrize("account", ["BRL", "USD"])
@pytest.mark.parametrize(
    "header", ["Valor BRLíquido", "Valor_USDolar", "Valor_ContraUSD", "All Fees", "Valor złoty"]
)
def test_neutral_amount_ignores_labels_and_original_currency(currency_table, account, header):
    make, config = currency_table
    config["columns"].update(amount=header, original_amount="USD", original_currency="Moeda")
    content = make(
        ["Data", "Descrição", header, "USD", "Moeda"],
        ["01/10/2026", "R$ da Loja USD", -81, "US$ -10", "USD"],
        ["02/10/2026", "Outro estorno", 50, 6, "EUR"],
    )

    doc = read_tabular(content, config, account_currency=account)
    assert [
        (row.amount_cents, row.original_currency, row.original_minor_units) for row in doc.rows
    ] == [(-8100, "USD", -1000), (5000, "EUR", 600)]


@pytest.mark.parametrize(
    "header,currency",
    [
        ("Valor (EUR)", "EUR"),
        ("Valor_GBP", "GBP"),
        ("CAD Amount", "CAD"),
        ("Valor ARS", "ARS"),
        ("Valor (€)", "€"),
        ("Valor (TRY)", "TRY"),
        ("Valor (zł)", "PLN"),
    ],
)
def test_unsupported_currency_in_mapped_header(currency_table, header, currency):
    make, config = currency_table
    config["columns"]["amount"] = header
    content = make(["Data", "Descrição", header], ["01/10/2026", "Sintético", 10])
    assert inspect(content).columns[2].currencies == [currency]
    for account in (None, "BRL", "USD"):
        with pytest.raises(TabularError) as exc:
            read_tabular(content, config, account_currency=account)
        assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [1])


def formatted_workbook(headers, row, formats):
    with io.BytesIO() as output:
        book = Workbook()
        try:
            book.active.append(headers)
            book.active.append(row)
            for coordinate, number_format in formats.items():
                book.active[coordinate].number_format = number_format
            book.save(output)
            return output.getvalue()
        finally:
            book.close()


@pytest.mark.parametrize(
    "number_format,currency",
    [
        ('"R$"#,##0.00', "BRL"),
        ("[$R$-416] #,##0.00", "BRL"),
        (r"R\$0.00", "BRL"),
        ('#,##0.00 "USD"', "USD"),
        ("[$US$-en-US] #,##0.00", "USD"),
        ("[$EUR ]#,##0.00_-", None),
        ('"GBP"#,##0.00', None),
        ("[$CAD-en-CA] #,##0.00", None),
        ("[$C$-en-CA] #,##0.00", None),
        ("[$kr-sv-SE] #,##0.00", None),
        ('0.00" ARS"', None),
        ("#,##0.00€", None),
        ('#,##0.00" zł"', "PLN"),
        ("[$zł-415] #,##0.00", "PLN"),
    ],
)
def test_xlsx_currency_in_numeric_amount_format(number_format, currency):
    config = mapping()
    config["file"]["kind"] = "xlsx"
    content = formatted_workbook(
        ["Data", "Descrição", "Valor"],
        ["01/10/2026", "Sintético", -5.17],
        {"C2": number_format},
    )
    if currency in {"BRL", "USD"}:
        assert read_tabular(content, config, account_currency=currency).rows[0].amount_cents == -517
        other_accounts = ["USD"] if currency == "BRL" else ["BRL"]
    else:
        other_accounts = [None, "BRL", "USD"]
    for account in other_accounts:
        with pytest.raises(TabularError) as exc:
            read_tabular(content, config, account_currency=account)
        assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [2])

    sample = inspect(content)
    assert sample.headers == ["Data", "Descrição", "Valor"]
    assert (sample.sample_rows[0][2], sample.sample_types[0][2]) == ("-5.17", "number")
    if currency is not None:
        assert sample.columns[2].currencies == [currency]


def test_xlsx_currency_style_ignores_locale_text_section_and_original_fields():
    config = mapping(date_format="data_excel")
    config["file"]["kind"] = "xlsx"
    config["columns"].update(original_amount="Valor original (EUR)", original_currency="Moeda")
    content = formatted_workbook(
        ["Data", "Descrição", "Valor", "Valor original (EUR)", "Moeda"],
        [datetime(2026, 10, 1), "Sintético", -5.17, -1, "EUR"],
        {
            "A2": 'yyyy-mm-dd" R$"',
            "C2": '[$$-416]0.00;[Red]0.00;[$-416]0.00;"R$"@',
            "D2": "[$€-de-DE]0.00",
        },
    )
    row = read_tabular(content, config, account_currency="USD").rows[0]
    assert (row.amount_cents, row.original_minor_units, row.original_currency) == (
        -517,
        -100,
        "EUR",
    )


@pytest.mark.parametrize(
    "number_format,amount",
    [
        ('"US$"0.00;("R$"0.00);0.00;"GBP"@', 7),
        ('[>=100]"US$"0.00;[<100]"R$"0.00;0.00;"GBP"@', 150),
    ],
    ids=["sinal", "condicao"],
)
def test_xlsx_currency_declared_by_all_numeric_format_sections(number_format, amount):
    config = mapping()
    config["file"]["kind"] = "xlsx"
    content = formatted_workbook(
        ["Data", "Descrição", "Valor"],
        ["01/10/2026", "Saldo do dia", amount],
        {"C2": number_format},
    )
    assert inspect(content).columns[2].currencies == ["BRL", "USD"]
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config, account_currency="USD")
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [2])

    config["ignore_rows_containing"] = ["saldo do dia"]
    assert read_tabular(content, config, account_currency="USD").rows == []


def test_inspection_combines_distinct_currency_evidence_without_changing_cell_values():
    with io.BytesIO() as output:
        book = Workbook()
        try:
            sheet = book.active
            sheet.append(["Data", "Descrição", "Valor_CAD", "Neutro"])
            sheet.append([datetime(2026, 10, 1), "Sintético", -5.17, 2])
            sheet.append([datetime(2026, 10, 2), "Sintético", "US$ 2", 3])
            sheet.append([datetime(2026, 10, 3), "Sintético", "BRL -1", "$ 4"])
            sheet.append([datetime(2026, 10, 4), "Sintético", "USD fora do formato", None])
            sheet["A2"].number_format = 'yyyy-mm-dd" R$"'
            sheet["C2"].number_format = "[$R$-pt-BR]0.00"
            sheet["D2"].number_format = "[$$-pt-BR]0.00"
            sheet["D3"].number_format = "[$-en-US]0.00"
            book.save(output)
            content = output.getvalue()
        finally:
            book.close()

    result = inspect(content)
    assert result.headers == ["Data", "Descrição", "Valor_CAD", "Neutro"]
    assert [column.currencies for column in result.columns] == [[], [], ["BRL", "CAD", "USD"], []]
    assert [row[2] for row in result.sample_rows] == [
        "-5.17",
        "US$ 2",
        "BRL -1",
        "USD fora do formato",
    ]
    assert [row[2] for row in result.sample_types] == ["number", "text", "text", "text"]


def test_inspection_csv_only_marks_valid_monetary_prefixes():
    content = (
        "Data;Descrição;Valor (CAD);Neutro\n01/10/2026;Loja sintética;US$ 5,17;USD inválido\n"
    ).encode()
    result = inspect(content)
    assert [column.currencies for column in result.columns] == [[], [], ["CAD", "USD"], []]


@pytest.mark.parametrize("coordinate", ["C2", "D2"])
def test_xlsx_currency_style_checks_debit_and_credit(coordinate):
    config = mapping(sign="debit_credit")
    config["file"]["kind"] = "xlsx"
    config["columns"].update(amount=None, debit="Débito (USD)", credit="Crédito")
    content = formatted_workbook(
        ["Data", "Descrição", "Débito (USD)", "Crédito"],
        ["01/10/2026", "Sintético", 2, 1],
        {coordinate: '"R$"0.00'},
    )
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config, account_currency="USD")
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [2])


def test_currency_prefixes_conflict_across_rows_even_without_destination(currency_table):
    make, config = currency_table
    headers = ["Data", "Descrição", "Valor"]
    debit = ["01/10/2026", "Sintético", "R$ -10"]
    credit = ["02/10/2026", "Sintético", "US$ 20"]
    for account, row, cents in [("BRL", debit, -1000), ("USD", credit, 2000)]:
        doc = read_tabular(make(headers, row), config, account_currency=account)
        assert doc.rows[0].amount_cents == cents

    content = make(headers, debit, credit)
    for account, lines in [(None, [3]), ("BRL", [3]), ("USD", [2])]:
        with pytest.raises(TabularError) as exc:
            read_tabular(content, config, account_currency=account)
        assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", lines)

    config["columns"]["amount"] = "Valor (USD)"
    content = make(["Data", "Descrição", "Valor (USD)"], debit)
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config)
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [2])


def test_debit_credit_currency_validates_both_headers_and_both_cells(currency_table):
    make, config = currency_table
    config["sign"] = "debit_credit"
    config["columns"].update(amount=None, debit="Débito", credit="Crédito")
    content = make(
        ["Data", "Descrição", "Débito", "Crédito"],
        ["01/10/2026", "Sintético", "USD 10", "US$ 20"],
    )
    doc = read_tabular(content, config, account_currency="USD")
    assert doc.rows[0].amount_cents == 1000
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config, account_currency="BRL")
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [2])

    content = make(
        ["Data", "Descrição", "Débito", "Crédito"],
        ["01/10/2026", "Sintético", "BRL 10", "USD 20"],
    )
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config)
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [2])

    config["columns"].update(debit="Débito (BRL)", credit="Crédito (USD)")
    content = make(
        ["Data", "Descrição", "Débito (BRL)", "Crédito (USD)"],
        ["01/10/2026", "Sintético", 10, ""],
    )
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config, account_currency="BRL")
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [1])


@pytest.mark.parametrize(
    "debit,credit,amounts,expected",
    [
        ("Debito_USD", "Credito", (10, ""), -1000),
        ("Debito", "Credito_USD", ("", 10), 1000),
    ],
)
def test_debit_credit_currency_header_with_underscore(
    currency_table, debit, credit, amounts, expected
):
    make, config = currency_table
    config["sign"] = "debit_credit"
    config["columns"].update(amount=None, debit=debit, credit=credit)
    content = make(["Data", "Descrição", debit, credit], ["01/10/2026", "Sintético", *amounts])

    doc = read_tabular(content, config, account_currency="USD")
    assert doc.rows[0].amount_cents == expected
    with pytest.raises(TabularError) as exc:
        read_tabular(content, config, account_currency="BRL")
    assert (exc.value.code, exc.value.line_numbers) == ("currency_mismatch", [1])


def test_tabular_adapter_propagates_currency_error_without_cell_data():
    from app.services.imports.readers import ReaderError
    from app.services.imports.readers import read_tabular as adapt

    config = mapping(ignore_rows_containing=["saldo do dia"])
    config["file"]["header_row"] = 1
    content = (
        "Dados fictícios\nData;Descrição;Valor\n"
        "01/10/2026;Saldo do dia;USD 10\n"
        "02/10/2026;Loja fictícia;BRL -5\n"
    ).encode()
    doc = adapt(content, config, account_currency="BRL")
    assert (doc.parser_version, doc.rows[0].amount_cents) == ("tabular-2", -500)
    with pytest.raises(ReaderError) as exc:
        adapt(content, config, account_currency="USD")
    assert (str(exc.value), exc.value.line_numbers, exc.value.detail) == (
        "currency_mismatch",
        [4],
        None,
    )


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
