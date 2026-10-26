"""Entrada XLSX e aplicação real no SQLite temporário, sem rede nem arquivos do dono."""

from contextlib import closing
from io import BytesIO
from struct import pack_into, unpack_from
from zipfile import ZIP_DEFLATED, ZipFile

import pytest
from fastapi import HTTPException
from openpyxl import load_workbook

from app.db import get_conn, init_db
from app.models.money import AccountIn
from app.services.money.accounts import create_account
from tests.test_b3_consolidado import EXPECTED, FIXTURE


def fixture_bytes():
    return (FIXTURE / EXPECTED["arquivo"]).read_bytes()


def change_workbook(change):
    workbook = load_workbook(BytesIO(fixture_bytes()))
    try:
        change(workbook)
        target = BytesIO()
        workbook.save(target)
        return target.getvalue()
    finally:
        workbook.close()


@pytest.fixture
def con(tmp_path):
    path = tmp_path / "b3.db"
    init_db(path)
    with closing(get_conn(path)) as connection:
        create_account(
            connection,
            AccountIn(
                name="Carteira sintética",
                kind="investimento",
                custodian="B3",
                opening_date="2026-01-01",
            ),
        )
        connection.commit()
        yield connection


def preview(data=None, filename="2026-setembro.xlsx", confirmed_month=None):
    from app.services.imports.b3 import preview_import

    return preview_import(
        fixture_bytes() if data is None else data,
        filename=filename,
        confirmed_month=confirmed_month,
    )


def test_preview_does_not_write_and_same_month_replaces_batch(con):
    from app.services.imports.b3 import commit_import

    document = preview()
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 0
    result = commit_import(con, account_id=1, document=document)
    assert (result.positions, result.movements, result.prices) == (5, 2, 3)
    commit_import(con, account_id=1, document=document)
    assert con.execute("SELECT sum(value_cents) FROM position").fetchone()[0] == 499150
    assert con.execute("SELECT count(*) FROM investment_movement").fetchone()[0] == 2
    changed = change_workbook(lambda w: w["Posição - Ações"].cell(2, 14, 1251))
    commit_import(con, account_id=1, document=preview(changed))
    assert con.execute("SELECT sum(value_cents) FROM position").fetchone()[0] == 499250
    commit_import(con, account_id=1, document=preview(confirmed_month="2026-10"))
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 10
    assert (
        con.execute("SELECT count(*) FROM price WHERE source = 'b3-consolidado'").fetchone()[0] == 6
    )


@pytest.mark.parametrize("missing", ["xl/worksheets/sheet1.xml", "xl/worksheets/"])
def test_missing_declared_worksheets_preserves_previous_batch(con, missing):
    from app.services.imports.b3 import commit_import
    from app.services.imports.readers import ReaderError

    commit_import(con, account_id=1, document=preview())
    before = "\n".join(con.iterdump())
    changed = BytesIO()
    with ZipFile(BytesIO(fixture_bytes())) as source, ZipFile(changed, "w") as target:
        for item in source.infolist():
            if not item.filename.startswith(missing):
                target.writestr(item, source.read(item.filename))

    with pytest.raises(ReaderError, match="^b3_file_invalid$"):
        commit_import(con, account_id=1, document=preview(changed.getvalue()))

    assert "\n".join(con.iterdump()) == before
    assert tuple(con.execute("SELECT count(*), sum(value_cents) FROM position").fetchone()) == (
        5,
        499150,
    )


def test_commit_blocks_missing_or_divergent_month_until_confirmed(con):
    from app.services.imports.b3 import commit_import

    for filename in (EXPECTED["arquivo"], "2026-outubro.xlsx"):
        with pytest.raises(HTTPException) as error:
            commit_import(con, account_id=1, document=preview(filename=filename))
        assert error.value.status_code == 409
        assert error.value.detail["code"] == "b3_month_confirmation_required"
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 0
    commit_import(con, account_id=1, document=preview(confirmed_month="2026-09"))
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 5


def test_private_columns_and_filename_absent_from_document_database_and_logs(con, caplog):
    from app.services.imports.b3 import commit_import

    def change(w):
        w["Posição - Ações"].cell(2, 3, "CONTA-FICTICIA-PRIVADA")
        w["Posição - Empréstimos"].cell(2, 4, "CONTRATO-FICTICIO-PRIVADO")

    caplog.set_level("DEBUG")
    document = preview(change_workbook(change), "NOME-FICTICIO-PRIVADO.xlsx", "2026-09")
    commit_import(con, account_id=1, document=document)
    captured = repr(document) + "\n".join(con.iterdump()) + caplog.text
    for private in ("CONTA-FICTICIA-PRIVADA", "CONTRATO-FICTICIO-PRIVADO", "NOME-FICTICIO-PRIVADO"):
        assert private not in captured


def test_corrupt_and_unknown_layout_errors_do_not_echo_payload(caplog):
    from app.services.imports.readers import ReaderError

    caplog.set_level("DEBUG")
    for data in (
        b"CONTA-FICTICIA-PRIVADA",
        change_workbook(lambda w: w["Posição - Ações"].cell(1, 1, "CONTA-FICTICIA-PRIVADA")),
    ):
        with pytest.raises(ReaderError) as error:
            preview(data)
        assert error.value.code in {"b3_file_invalid", "b3_header_unsupported"}
        assert "CONTA-FICTICIA-PRIVADA" not in str(error.value) + caplog.text


@pytest.mark.parametrize("malformation", ["encrypted", "unsupported_compression"])
def test_zip_decoding_errors_are_safe_reader_errors(malformation, caplog):
    from app.services.imports.readers import ReaderError

    data = bytearray(fixture_bytes())
    # Altera os campos nos cabeçalhos locais e centrais, sem simular o zipfile.
    for signature, flags_offset, compression_offset in (
        (b"PK\x03\x04", 6, 8),
        (b"PK\x01\x02", 8, 10),
    ):
        position = data.find(signature)
        while position != -1:
            if malformation == "encrypted":
                flags = unpack_from("<H", data, position + flags_offset)[0]
                pack_into("<H", data, position + flags_offset, flags | 1)
            else:
                pack_into("<H", data, position + compression_offset, 99)
            position = data.find(signature, position + len(signature))

    caplog.set_level("DEBUG")
    with pytest.raises(ReaderError) as error:
        preview(bytes(data), filename="NOME-FICTICIO-PRIVADO-2026-setembro.xlsx")
    assert error.value.code == "b3_file_invalid"
    assert error.value.detail is None
    assert str(error.value) == "b3_file_invalid"
    assert error.value.__suppress_context__
    assert "xl/" not in caplog.text
    assert "NOME-FICTICIO-PRIVADO" not in caplog.text


def test_numeric_xml_preserves_cents_beyond_float_precision():
    original = BytesIO(fixture_bytes())
    changed = BytesIO()
    with ZipFile(original) as source, ZipFile(changed, "w", ZIP_DEFLATED) as target:
        for item in source.infolist():
            data = source.read(item.filename)
            if item.filename == "xl/worksheets/sheet1.xml":
                data = data.replace(b"<v>1250</v>", b"<v>90071992547409.91</v>", 1)
            target.writestr(item, data)
    document = preview(changed.getvalue())
    assert document.lots[0].value_cents == 9007199254740991


def test_workbook_with_zero_sheets_is_empty_not_corrupt():
    source_bytes = BytesIO(fixture_bytes())
    target_bytes = BytesIO()
    from xml.etree import ElementTree as ET

    with ZipFile(source_bytes) as source, ZipFile(target_bytes, "w", ZIP_DEFLATED) as target:
        for item in source.infolist():
            data = source.read(item.filename)
            if item.filename == "xl/workbook.xml":
                root = ET.fromstring(data)
                root.find(
                    "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}sheets"
                ).clear()
                data = ET.tostring(root)
            target.writestr(item, data)
    document = preview(target_bytes.getvalue())
    assert document.empty
    assert document.rows == ()
    assert "b3_no_position" in document.warnings


def test_non_b3_account_refused_before_any_write(con):
    from app.services.imports.b3 import commit_import

    con.execute("UPDATE account SET custodian='OKX' WHERE id=1")
    con.commit()
    with pytest.raises(HTTPException) as error:
        commit_import(con, account_id=1, document=preview())
    assert error.value.detail["code"] == "b3_account_required"
    assert con.execute("SELECT count(*) FROM position").fetchone()[0] == 0


def test_formula_without_a_fresh_cache_is_refused():
    from app.services.imports.readers import ReaderError

    data = change_workbook(lambda w: w["Posição - Ações"].cell(2, 14, "=100*12.5"))
    with pytest.raises(ReaderError, match="b3_formula_unsupported"):
        preview(data)


def test_relative_worksheet_relationship_paths_are_read():
    changed = BytesIO()
    with ZipFile(BytesIO(fixture_bytes())) as source, ZipFile(changed, "w") as target:
        for item in source.infolist():
            data = source.read(item.filename)
            if item.filename == "xl/_rels/workbook.xml.rels":
                data = data.replace(b'Target="/xl/worksheets/', b'Target="worksheets/')
            target.writestr(item, data)
    assert sum(row.value_cents for row in preview(changed.getvalue()).lots) == 499150


def test_historical_workbook_without_sheets_or_relationships_is_empty():
    data = BytesIO()
    with ZipFile(data, "w") as archive:
        archive.writestr(
            "xl/workbook.xml",
            '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
            "<sheets/></workbook>",
        )
    document = preview(data.getvalue(), "2021-julho.xlsx")
    assert document.empty
    assert document.rows == ()
    assert document.period_key == "2021-07"
