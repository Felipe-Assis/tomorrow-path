"""Prévia XLSX da B3 e aplicação pelo contrato InvestmentRow da 1.13.

O registro financeiro da 1.2 recebe NormalizedRow e não é alterado por este leitor.
Nome original, Conta e Número de Contrato nunca são persistidos.
"""

import posixpath
import sqlite3
from decimal import Decimal
from io import BytesIO
from xml.etree import ElementTree as ET
from zipfile import BadZipFile, ZipFile

from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException

from app.errors import api_error
from app.services.imports.readers import ReaderError
from app.services.investments import BatchResult, apply_batch, checked_write
from app.services.investments.positions import investment_account_or_422
from app.services.settings import record_read
from core.imports.b3_consolidado import (
    PRIVATE_COLUMNS,
    B3Error,
    ParsedInvestmentDocument,
    parse_consolidado,
)

_MAIN = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
_REL = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"


def _read_zip_member(source: ZipFile, name: str) -> bytes:
    try:
        return source.read(name)
    except (RuntimeError, NotImplementedError):
        # zipfile usa essas exceções para criptografia e compressão não suportadas.
        raise B3Error("b3_file_invalid") from None


def _read_sheets(content: bytes) -> dict[str, list[list[object]]]:
    # openpyxl converte células numéricas em float. Preserve o literal XML antes
    # dessa conversão: até 90071992547409.91 deve chegar como centavos exatos.
    buffered = BytesIO()
    numbers: dict[str, dict[str, Decimal]] = {}
    with ZipFile(BytesIO(content)) as source, ZipFile(buffered, "w") as target:
        workbook_xml = ET.fromstring(_read_zip_member(source, "xl/workbook.xml"))
        if workbook_xml.tag != _MAIN + "workbook":
            raise B3Error("b3_file_invalid")
        sheet_elements = workbook_xml.findall(f"{_MAIN}sheets/{_MAIN}sheet")
        # Os relatórios antigos sem posição podem conter só workbook.xml (R15 §2.1).
        if not sheet_elements:
            return {}
        relationships = ET.fromstring(_read_zip_member(source, "xl/_rels/workbook.xml.rels"))
        paths = {
            item.attrib["Id"]: posixpath.normpath(
                posixpath.join("xl", item.attrib["Target"])
            ).lstrip("/")
            for item in relationships
        }
        sheet_paths = {
            item.attrib["name"]: paths[item.attrib[_REL + "id"]] for item in sheet_elements
        }
        if not set(sheet_paths.values()).issubset(source.namelist()):
            raise B3Error("b3_file_invalid")
        for item in source.infolist():
            data = _read_zip_member(source, item.filename)
            if item.filename in sheet_paths.values():
                root = ET.fromstring(data)
                numeric_cells = numbers[item.filename] = {}
                for xml_cell in root.iter(_MAIN + "c"):
                    value = xml_cell.find(_MAIN + "v")
                    if xml_cell.find(_MAIN + "f") is not None:
                        raise B3Error("b3_formula_unsupported")
                    if xml_cell.get("t", "n") == "n" and value is not None and value.text:
                        numeric_cells[xml_cell.attrib["r"]] = Decimal(value.text)
                        xml_cell.set("t", "str")
                data = ET.tostring(root)
            target.writestr(item, data)
    buffered.seek(0)
    workbook = load_workbook(buffered, read_only=True, data_only=True, keep_links=False)
    try:
        if sorted(sheet.title for sheet in workbook) != sorted(
            item.attrib["name"] for item in sheet_elements
        ):
            raise B3Error("b3_file_invalid")
        tables: dict[str, list[list[object]]] = {}
        for sheet in workbook:
            numeric_cells = numbers[sheet_paths[sheet.title]]
            rows: list[list[object]] = []
            private_indexes: set[int] = set()
            for index, cells in enumerate(sheet.iter_rows()):
                row: list[object] = []
                for column, cell in enumerate(cells):
                    if index > 0 and column in private_indexes:
                        row.append(None)
                    else:
                        coordinate = getattr(cell, "coordinate", "")
                        row.append(numeric_cells.get(coordinate, cell.value))
                if index == 0:
                    private_indexes = {i for i, value in enumerate(row) if value in PRIVATE_COLUMNS}
                rows.append(row)
            tables[sheet.title] = rows
        return tables
    finally:
        workbook.close()


def preview_import(
    content: bytes,
    *,
    filename: str,
    confirmed_month: str | None = None,
) -> ParsedInvestmentDocument:
    try:
        sheets = _read_sheets(content)
        return parse_consolidado(sheets, filename=filename, confirmed_month=confirmed_month)
    except B3Error as error:
        raise ReaderError(error.code) from None
    except (
        BadZipFile,
        InvalidFileException,
        ET.ParseError,
        ValueError,
        KeyError,
        TypeError,
        IndexError,
        OSError,
        ArithmeticError,
    ):
        raise ReaderError("b3_file_invalid") from None


def commit_import(
    con: sqlite3.Connection,
    *,
    account_id: int,
    document: ParsedInvestmentDocument,
) -> BatchResult:
    if document.requires_confirmation or document.period_key is None:
        raise api_error(
            409, "b3_month_confirmation_required", "Confirme o mês do relatório antes de importar."
        )
    account = investment_account_or_422(con, account_id)
    if account["custodian"] != "B3" or account["currency"] != "BRL":
        raise api_error(
            422, "b3_account_required", "Escolha uma conta de investimento da B3 em reais."
        )
    with checked_write(con):
        result = apply_batch(
            con,
            account_id=account_id,
            batch_key=f"{document.namespace}:{document.period_key}",
            rows=document.rows,
            manage_transaction=False,
        )
        record_read(con, "b3", "arquivo")
    return result
