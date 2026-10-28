"""Prévia XLSX da B3 e aplicação pelo contrato InvestmentRow da 1.13.

O registro financeiro da 1.2 recebe NormalizedRow e não é alterado por este leitor.
Nome original, Conta e Número de Contrato nunca são persistidos.
"""

import posixpath
import re
import sqlite3
from dataclasses import replace
from datetime import date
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
from core.imports.b3_movimentacao import B3Issue, ParsedAnnualDocument, parse_movimentacao
from core.imports.b3_negociacao import parse_negociacao
from core.imports.investment_rows import AssetRef, InvestmentRow, MovementRow
from core.investments.types import AssetKind, Market, PriceSource, QuoteCurrency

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
        if "Movimentação" in sheets:
            return parse_movimentacao(sheets)
        if "Negociação" in sheets:
            return parse_negociacao(sheets)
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
    expected_document: ParsedInvestmentDocument | None = None,
) -> BatchResult:
    if document.requires_confirmation or (
        document.period_key is None and not isinstance(document, ParsedAnnualDocument)
    ):
        raise api_error(
            409, "b3_month_confirmation_required", "Confirme o mês do relatório antes de importar."
        )
    account = investment_account_or_422(con, account_id)
    if account["custodian"] != "B3" or account["currency"] != "BRL":
        raise api_error(
            422, "b3_account_required", "Escolha uma conta de investimento da B3 em reais."
        )
    with checked_write(con):
        document = prepare_document(con, account_id=account_id, document=document)
        if expected_document is not None and document != expected_document:
            raise api_error(
                409,
                "investment_preview_changed",
                "O arquivo ou os dados mudaram. Confira uma nova prévia.",
            )
        if isinstance(document, ParsedAnnualDocument):
            result = _commit_annual(con, account_id, document)
            record_read(con, "b3", "arquivo")
            return result
        result = apply_batch(
            con,
            account_id=account_id,
            batch_key=f"{document.namespace}:{document.period_key}",
            rows=document.rows,
            manage_transaction=False,
        )
        record_read(con, "b3", "arquivo")
    return result


def _has_year(con: sqlite3.Connection, account_id: int, source: str, year: int) -> bool:
    return (
        con.execute(
            "SELECT 1 FROM b3_annual_import WHERE account_id=? AND source=? AND year=?",
            (account_id, source, year),
        ).fetchone()
        is not None
    )


def prepare_document(
    con: sqlite3.Connection, *, account_id: int, document: ParsedInvestmentDocument
) -> ParsedInvestmentDocument:
    """A prévia e o commit usam a mesma precedência, sempre recalculada no banco atual."""
    rows: list[InvestmentRow] = []
    warnings = set(document.warnings)
    issues = list(document.skipped_rows) if isinstance(document, ParsedAnnualDocument) else []
    lines = []
    for index, row in enumerate(document.rows):
        if not isinstance(row, MovementRow):
            rows.append(row)
            continue
        line = document.line_numbers[index] if isinstance(document, ParsedAnnualDocument) else 0
        if document.namespace == "b3-consolidado" and _has_year(
            con, account_id, "b3-movimentacao", row.posted_on.year
        ):
            continue
        if row.description == "Transferência - Liquidação" and _has_year(
            con, account_id, "b3-negociacao", row.posted_on.year
        ):
            warnings.add("b3_liquidation_ignored")
            issues.append(B3Issue(line, "b3_liquidation_ignored"))
            continue
        ref = row.asset
        code_mapping = (
            ref is not None
            and ref.kind == AssetKind.outro
            and ref.symbol is not None
            and re.fullmatch(r"[A-Z]{4}(?:1[2-9]|2[0-9]|30)", ref.symbol) is not None
        )
        if ref is not None and (
            code_mapping or ref.kind in {AssetKind.renda_fixa, AssetKind.tesouro}
        ):
            # O anual não traz ISIN, indexador ou vencimento. Não invente esses campos.
            if code_mapping:
                # Finais 12–30 podem ser cotas ou recibos; só o código já cadastrado resolve.
                candidates = con.execute(
                    "SELECT * FROM asset WHERE market='b3' AND quote_currency='BRL'"
                    " AND archived_at IS NULL AND symbol=? AND kind NOT IN ('direito','futuro')",
                    (ref.symbol,),
                ).fetchall()
            else:
                candidates = con.execute(
                    "SELECT * FROM asset WHERE market='b3' AND kind=? AND quote_currency='BRL'"
                    " AND archived_at IS NULL AND (name=? OR name=?)",
                    (ref.kind, ref.name, ref.name.removeprefix("CDB - ").removeprefix("LIG - ")),
                ).fetchall()
            if len(candidates) != 1:
                code = "b3_asset_mapping_required" if not candidates else "b3_asset_ambiguous"
                warnings.add(code)
                issues.append(B3Issue(line, code))
                continue
            current = candidates[0]
            row = replace(
                row,
                asset=AssetRef(
                    name=current["name"],
                    kind=AssetKind(current["kind"]),
                    market=Market.b3,
                    quote_currency=QuoteCurrency.BRL,
                    price_source=PriceSource(current["price_source"]),
                    symbol=current["symbol"],
                    issuer=current["issuer"],
                    indexer=current["indexer"],
                    maturity_on=date.fromisoformat(current["maturity_on"])
                    if current["maturity_on"]
                    else None,
                    contracted_rate=current["contracted_rate"],
                ),
            )
        rows.append(row)
        lines.append(line)
    if isinstance(document, ParsedAnnualDocument):
        return replace(
            document,
            rows=tuple(rows),
            warnings=tuple(sorted(warnings)),
            skipped_rows=tuple(issues),
            line_numbers=tuple(lines),
        )
    return replace(document, rows=tuple(rows), warnings=tuple(sorted(warnings)))


def _commit_annual(
    con: sqlite3.Connection, account_id: int, document: ParsedAnnualDocument
) -> BatchResult:
    created = movements = 0
    for year in document.years:
        rows = [
            row
            for row in document.rows
            if isinstance(row, MovementRow) and row.posted_on.year == year
        ]
        if document.namespace == "b3-movimentacao":
            con.execute(
                "DELETE FROM investment_movement WHERE account_id=?"
                " AND batch_key GLOB 'b3-consolidado:*' AND kind='rendimento'"
                " AND substr(posted_on,1,4)=?",
                (account_id, f"{year:04d}"),
            )
        elif document.namespace == "b3-negociacao":
            con.execute(
                "DELETE FROM investment_movement WHERE account_id=?"
                " AND batch_key=? AND description='Transferência - Liquidação'",
                (account_id, f"b3-movimentacao:{year:04d}"),
            )
        result = apply_batch(
            con,
            account_id=account_id,
            batch_key=f"{document.namespace}:{year:04d}",
            external_namespace=document.parser_version,
            rows=rows,
            manage_transaction=False,
        )
        created += result.assets_created
        movements += result.movements
        con.execute(
            "INSERT OR IGNORE INTO b3_annual_import(account_id,source,year) VALUES (?,?,?)",
            (account_id, document.namespace, year),
        )
    return BatchResult(created, 0, movements, 0)
