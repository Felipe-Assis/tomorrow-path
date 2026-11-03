"""Leitura tabular local: detecção não confirma um mapeamento pelo usuário."""

import csv
import hashlib
import io
import re
import unicodedata
import warnings
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import Annotated, Literal
from zipfile import ZipFile

from jsonschema import Draft202012Validator  # type: ignore[import-untyped]
from openpyxl import load_workbook
from openpyxl.utils.datetime import MAC_EPOCH, WINDOWS_EPOCH, from_excel
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from core.imports.normalized import NormalizedRow, normalize_description

# Cópia do contrato para distribuição sem I/O; teste exige igualdade com o original.
MAPPING_SCHEMA = {
    "$schema": "https://json-schema.org/draft/2020-12/schema",
    "$id": "tomorrowpath/import-mapping-v1",
    "title": "Mapeamento de planilha de lançamentos (v1)",
    "description": (
        "Diz como ler um CSV ou XLSX de lançamentos de uma conta. É o formato do perfil "
        "salvo (WP I-1) e da sugestão da IA (WP A-1). O leitor local aplica o "
        "mapeamento; a IA só propõe. Colunas são referidas pelo texto exato do "
        "cabeçalho, depois de tirar espaços das pontas. Todos os campos são obrigatórios "
        "e os opcionais aceitam null, para servir de schema estrito na API da OpenAI."
    ),
    "type": "object",
    "additionalProperties": False,
    "required": [
        "version",
        "file",
        "columns",
        "date_format",
        "decimal",
        "sign",
        "ignore_rows_containing",
    ],
    "properties": {
        "version": {"const": 1},
        "file": {
            "type": "object",
            "additionalProperties": False,
            "required": ["kind", "encoding", "delimiter", "sheet", "header_row"],
            "properties": {
                "kind": {
                    "enum": ["csv", "xlsx"],
                    "description": (
                        "Pelo conteúdo, nunca pela extensão: XLSX com extensão .xls é "
                        "xlsx. XLS antigo (BIFF) é recusado."
                    ),
                },
                "encoding": {
                    "enum": ["utf-8", "utf-8-sig", "cp1252", None],
                    "description": "Só CSV. null = detectar.",
                },
                "delimiter": {
                    "enum": [";", ",", "\t", "|", None],
                    "description": "Só CSV. null = detectar entre ; , e tab.",
                },
                "sheet": {
                    "type": ["string", "null"],
                    "description": "Só XLSX. null = primeira aba.",
                },
                "header_row": {
                    "type": "integer",
                    "minimum": 0,
                    "maximum": 200,
                    "description": (
                        "Índice, a partir de 0, da linha do cabeçalho. Linhas antes dela "
                        "são metadados e são ignoradas."
                    ),
                },
            },
        },
        "columns": {
            "type": "object",
            "additionalProperties": False,
            "required": [
                "date",
                "description",
                "amount",
                "debit",
                "credit",
                "installment",
                "category",
                "original_amount",
                "original_currency",
            ],
            "properties": {
                "date": {"type": "string", "minLength": 1},
                "description": {
                    "type": "array",
                    "minItems": 1,
                    "maxItems": 3,
                    "items": {"type": "string", "minLength": 1},
                    "description": "Uma ou mais colunas, unidas por um espaço na ordem dada.",
                },
                "amount": {
                    "type": ["string", "null"],
                    "description": (
                        "Coluna única de valor com sinal. null quando sign = debit_credit."
                    ),
                },
                "debit": {"type": ["string", "null"], "description": "Só com sign = debit_credit."},
                "credit": {
                    "type": ["string", "null"],
                    "description": "Só com sign = debit_credit.",
                },
                "installment": {
                    "type": ["string", "null"],
                    "description": "Coluna com 'n/N' ou 'PARC n/N'.",
                },
                "category": {
                    "type": ["string", "null"],
                    "description": (
                        "Categoria da planilha antiga. Só vale se bater com o nome de "
                        "uma categoria ativa."
                    ),
                },
                "original_amount": {
                    "type": ["string", "null"],
                    "description": "Valor em moeda estrangeira, quando a planilha traz.",
                },
                "original_currency": {
                    "type": ["string", "null"],
                    "description": "Coluna com o código de três letras da moeda original.",
                },
            },
        },
        "date_format": {
            "enum": [
                "dd/mm/aaaa",
                "dd/mm/aa",
                "aaaa-mm-dd",
                "mm/dd/aaaa",
                "dd-mm-aaaa",
                "dd.mm.aaaa",
                "serial_excel",
                "data_excel",
            ]
        },
        "decimal": {
            "enum": [",", "."],
            "description": (
                "Separador decimal do valor em texto. Ignorado quando a célula XLSX já é número."
            ),
        },
        "sign": {
            "enum": ["natural", "invertido", "debit_credit"],
            "description": (
                "natural: negativo é saída. invertido: positivo é saída (comum em fatura "
                "de cartão). debit_credit: duas colunas sem sinal."
            ),
        },
        "ignore_rows_containing": {
            "type": "array",
            "maxItems": 10,
            "items": {"type": "string", "minLength": 2, "maxLength": 40},
            "description": (
                "Linha cuja descrição contém um destes textos (sem diferenciar caixa) é "
                "pulada, ex.: 'SALDO DO DIA'."
            ),
        },
    },
}
MAPPING_VALIDATOR = Draft202012Validator(MAPPING_SCHEMA)

PARSER_VERSION = "tabular-1"
MAX_ROWS = 20_000
MAX_COLUMNS = 60
MAX_UNCOMPRESSED = 100 * 1024 * 1024
# Esse limite é global no módulo csv; manter o padrão usado pelos outros leitores do app.
csv.field_size_limit(128 * 1024)
DATE_FORMATS = {
    "dd/mm/aaaa": "%d/%m/%Y",
    "dd/mm/aa": "%d/%m/%y",
    "aaaa-mm-dd": "%Y-%m-%d",
    "mm/dd/aaaa": "%m/%d/%Y",
    "dd-mm-aaaa": "%d-%m-%Y",
    "dd.mm.aaaa": "%d.%m.%Y",
}
Cell = object


class TabularError(ValueError):
    def __init__(self, code: str, line_numbers: list[int] | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.line_numbers = (line_numbers or [])[:20]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class FileMapping(Strict):
    kind: Literal["csv", "xlsx"]
    encoding: Literal["utf-8", "utf-8-sig", "cp1252"] | None
    delimiter: Literal[";", ",", "\t", "|"] | None
    sheet: str | None
    header_row: Annotated[int, Field(ge=0, le=200)]


class ColumnsMapping(Strict):
    date: Annotated[str, Field(min_length=1)]
    description: Annotated[
        list[Annotated[str, Field(min_length=1)]], Field(min_length=1, max_length=3)
    ]
    amount: str | None
    debit: str | None
    credit: str | None
    installment: str | None
    category: str | None
    original_amount: str | None
    original_currency: str | None


class Mapping(Strict):
    version: Literal[1]
    file: FileMapping
    columns: ColumnsMapping
    date_format: Literal[
        "dd/mm/aaaa",
        "dd/mm/aa",
        "aaaa-mm-dd",
        "mm/dd/aaaa",
        "dd-mm-aaaa",
        "dd.mm.aaaa",
        "serial_excel",
        "data_excel",
    ]
    decimal: Literal[",", "."]
    sign: Literal["natural", "invertido", "debit_credit"]
    ignore_rows_containing: Annotated[
        list[Annotated[str, Field(min_length=2, max_length=40)]], Field(max_length=10)
    ]


def validate_mapping(mapping: object) -> Mapping:
    try:
        if not MAPPING_VALIDATOR.is_valid(mapping):
            raise ValueError
        result = Mapping.model_validate(mapping)
        cols = result.columns
        if result.sign == "debit_credit":
            if cols.amount is not None or not cols.debit or not cols.credit:
                raise ValueError
        elif not cols.amount or cols.debit is not None or cols.credit is not None:
            raise ValueError
        if (cols.original_amount is None) != (cols.original_currency is None):
            raise ValueError
        return result
    except (ValidationError, ValueError):
        raise TabularError("mapeamento_invalido") from None


@dataclass(frozen=True)
class ColumnFormat:
    name: str
    kind: str
    date_format: str | None = None
    decimal: str | None = None


@dataclass(frozen=True)
class TabularInspection:
    kind: str
    encoding: str | None
    delimiter: str | None
    sheets: list[str]
    sheet: str | None
    header_row: int
    headers: list[str]
    sample_rows: list[list[str]]
    columns: list[ColumnFormat]
    header_fingerprint: str
    # A tela converte a amostra para mostrar antes de salvar: texto e número com o mesmo
    # conteúdo leem diferente, e a série de data depende do calendário do arquivo.
    sample_types: list[list[Literal["text", "number", "date", "empty"]]]
    date1904: bool


@dataclass(frozen=True)
class ParsedDocument:
    rows: list[NormalizedRow]
    namespace: str
    parser_version: str = PARSER_VERSION


def fold(text: str) -> str:
    return "".join(
        c
        for c in unicodedata.normalize("NFKD", text.strip().casefold())
        if not unicodedata.combining(c)
    )


def fingerprint(headers: list[str]) -> str:
    return hashlib.sha256("\x1f".join(fold(h) for h in headers).encode()).hexdigest()


def cell_text(value: Cell) -> str:
    if value is None:
        return ""
    return value.isoformat() if isinstance(value, (date, datetime)) else str(value).strip()


def cell_type(value: Cell) -> Literal["text", "number", "date", "empty"]:
    if not cell_text(value):
        return "empty"
    if isinstance(value, (date, datetime)):
        return "date"
    if isinstance(value, (int, float, Decimal)) and not isinstance(value, bool):
        return "number"
    return "text"


def file_kind(content: bytes) -> str:
    if content.startswith(bytes.fromhex("d0cf11e0")):
        raise TabularError("xls_antigo")
    return "xlsx" if content.startswith(b"PK\x03\x04") else "csv"


def decode(content: bytes, encoding: str | None) -> tuple[str, str]:
    candidates = (
        [encoding]
        if encoding
        else ["utf-8-sig"]
        if content.startswith(b"\xef\xbb\xbf")
        else ["utf-8", "cp1252"]
    )
    for candidate in candidates:
        assert candidate is not None
        try:
            return content.decode(candidate), candidate
        except UnicodeDecodeError:
            continue
    raise TabularError("arquivo_invalido")


def separator(text: str) -> str:
    # Metadados com menos colunas não devem confundir o Sniffer.
    lines = text.splitlines()[:230]
    for start in range(min(len(lines), 30)):
        try:
            return (
                csv.Sniffer()
                .sniff("\n".join(lines[start : start + 30]), delimiters=";,\t|")
                .delimiter
            )
        except csv.Error:
            continue
    return ";"


def load(
    content: bytes, config: FileMapping | None = None
) -> tuple[list[list[Cell]], str | None, str | None, list[str], str | None, datetime]:
    kind = file_kind(content)
    if config and config.kind != kind:
        raise TabularError("formato_incompativel")
    rows: list[list[Cell]] = []
    encoding = delimiter = sheet_name = None
    sheets: list[str] = []
    epoch = WINDOWS_EPOCH
    # Bibliotecas podem incluir células nos warnings, inclusive durante a leitura lazy.
    with warnings.catch_warnings(action="ignore"):
        try:
            if kind == "xlsx":
                with ZipFile(io.BytesIO(content)) as archive:
                    if sum(item.file_size for item in archive.infolist()) > MAX_UNCOMPRESSED:
                        raise TabularError("arquivo_grande_demais")
                book = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
                try:
                    epoch = book.epoch
                    sheets = book.sheetnames
                    sheet_name = config.sheet if config and config.sheet is not None else sheets[0]
                    if sheet_name not in sheets:
                        raise TabularError("aba_ausente")
                    sheet = book[sheet_name]
                    if (sheet.max_row or 0) > MAX_ROWS or (sheet.max_column or 0) > MAX_COLUMNS:
                        raise TabularError("arquivo_grande_demais")
                    # A dimensão declarada pode estar errada: percorra e confira o conteúdo real.
                    sheet.reset_dimensions()
                    for values in sheet.iter_rows(values_only=True):
                        rows.append(list(values))
                        check_size(rows)
                finally:
                    book.close()
            else:
                text, encoding = decode(content, config.encoding if config else None)
                delimiter = config.delimiter if config and config.delimiter else separator(text)
                for csv_values in csv.reader(
                    io.StringIO(text, newline=""), delimiter=delimiter, strict=True
                ):
                    rows.append(list(csv_values))
                    check_size(rows)
        except TabularError:
            raise
        except Exception:
            raise TabularError("arquivo_invalido") from None
    return rows, encoding, delimiter, sheets, sheet_name, epoch


def check_size(rows: list[list[Cell]]) -> None:
    if len(rows) > MAX_ROWS or len(rows[-1]) > MAX_COLUMNS:
        raise TabularError("arquivo_grande_demais")


def parse_date(value: Cell, fmt: str, epoch: datetime = WINDOWS_EPOCH) -> date:
    if fmt == "data_excel":
        if isinstance(value, datetime):
            return value.date()
        if isinstance(value, date):
            return value
        raise ValueError
    if fmt == "serial_excel":
        # A data não participa de cálculo monetário.
        parsed = from_excel(float(str(value)), epoch=epoch)
        if isinstance(parsed, datetime):
            return parsed.date()
        raise ValueError
    return datetime.strptime(cell_text(value), DATE_FORMATS[fmt]).date()


def money(value: Cell, decimal: str) -> int:
    if isinstance(value, bool) or value is None:
        raise ValueError
    if isinstance(value, (int, float, Decimal)):
        number = Decimal(str(value))
    else:
        text = str(value).strip().replace("\u00a0", " ")
        text = re.sub(r"^(?:R\$|US\$|USD|BRL)\s*", "", text).strip()
        thousands = "." if decimal == "," else ","
        integer = r"(?:[0-9]+|[0-9]{1,3}(?:" + re.escape(thousands) + r"[0-9]{3})+)"
        if not re.fullmatch(r"[+-]?" + integer + r"(?:" + re.escape(decimal) + r"[0-9]+)?", text):
            raise ValueError
        number = Decimal(text.replace(thousands, "").replace(decimal, "."))
    cents = number * 100
    if not cents.is_finite() or cents != cents.to_integral_value():
        raise ValueError
    return int(cents)


def column_format(name: str, values: list[Cell]) -> ColumnFormat:
    nonempty = [v for v in values if cell_text(v)]
    if not nonempty:
        return ColumnFormat(name, "empty")
    for fmt in ["data_excel", *DATE_FORMATS]:
        try:
            for value in nonempty:
                parse_date(value, fmt)
            return ColumnFormat(name, "date", date_format=fmt)
        except (ValueError, TypeError, OverflowError):
            pass
    for decimal in [",", "."]:
        try:
            for value in nonempty:
                money(value, decimal)
            return ColumnFormat(name, "amount", decimal=decimal)
        except (ValueError, InvalidOperation):
            pass
    return ColumnFormat(name, "text")


def detect_header(rows: list[list[Cell]]) -> int:
    for index, values in enumerate(rows[:30]):
        filled = [v for v in values if cell_text(v)]
        text_count = sum(
            isinstance(v, str) and column_format("", [v]).kind == "text" for v in filled
        )
        following = next((r for r in rows[index + 1 :] if any(cell_text(v) for v in r)), [])
        has_date = any(column_format("", [v]).kind == "date" for v in following if cell_text(v))
        if filled and text_count > len(filled) / 2 and has_date:
            return index
    return 0


def inspect(
    content: bytes, sheet: str | None = None, header_row: int | None = None
) -> TabularInspection:
    """Sem `sheet` e `header_row`, a aba é a primeira e o cabeçalho é detectado; com eles, a
    tela de mapeamento lê de novo a aba e a linha que o dono escolheu."""
    if header_row is not None and not 0 <= header_row <= 200:
        raise TabularError("linha_cabecalho_invalida")
    config = None
    if sheet is not None:
        if file_kind(content) != "xlsx":
            raise TabularError("aba_ausente")
        config = FileMapping(
            kind="xlsx", encoding=None, delimiter=None, sheet=sheet, header_row=header_row or 0
        )
    rows, encoding, delimiter, sheets, sheet, epoch = load(content, config)
    if not rows:
        raise TabularError("arquivo_invalido")
    if header_row is not None and header_row >= len(rows):
        raise TabularError("linha_cabecalho_invalida")
    header = detect_header(rows) if header_row is None else header_row
    headers = [cell_text(v) for v in rows[header]]
    sample = rows[header + 1 : header + 31]
    columns = [
        column_format(name, [r[i] if i < len(r) else None for r in sample])
        for i, name in enumerate(headers)
    ]
    return TabularInspection(
        file_kind(content),
        encoding,
        delimiter,
        sheets,
        sheet,
        header,
        headers,
        [[cell_text(v) for v in r] for r in sample],
        columns,
        fingerprint(headers),
        [[cell_type(v) for v in r] for r in sample],
        epoch == MAC_EPOCH,
    )


def fingerprints_at(content: bytes, files: list[object]) -> list[str | None]:
    """Fingerprint do cabeçalho em cada configuração de arquivo (a aba e a linha de perfis salvos).

    Lê o arquivo uma vez por aba, codificação e separador. None quando a configuração não serve
    para este arquivo (outro tipo, aba ausente, linha depois do fim)."""
    loaded: dict[tuple[str, str | None, str | None, str | None], list[list[Cell]] | None] = {}
    result: list[str | None] = []
    for raw in files:
        try:
            file = FileMapping.model_validate(raw)
        except ValidationError:
            result.append(None)
            continue
        key = (file.kind, file.encoding, file.delimiter, file.sheet)
        if key not in loaded:
            try:
                loaded[key] = load(content, file)[0]
            except TabularError:
                loaded[key] = None
        rows = loaded[key]
        if rows is None or file.header_row >= len(rows):
            result.append(None)
        else:
            result.append(fingerprint([cell_text(v) for v in rows[file.header_row]]))
    return result


def guess_mapping(inspection: TabularInspection) -> dict[str, object] | None:
    names = {fold(c.name): c.name for c in inspection.columns}

    def find(*aliases: str) -> str | None:
        return next((names[a] for a in aliases if a in names), None)

    date_col = find("data", "date")
    if date_col is None:
        date_col = next((c.name for c in inspection.columns if c.kind == "date"), None)
    description = find("descricao", "historico", "lancamento", "estabelecimento", "description")
    amount = find("valor", "amount")
    debit, credit = find("debito", "debit"), find("credito", "credit")
    if not date_col or not description or not (amount or (debit and credit)):
        return None
    date_fmt = next((c.date_format for c in inspection.columns if c.name == date_col), None)
    decimal = next(
        (c.decimal for c in inspection.columns if c.name in [amount, debit, credit] and c.decimal),
        ",",
    )
    return {
        "version": 1,
        "file": {
            "kind": inspection.kind,
            "encoding": inspection.encoding,
            "delimiter": inspection.delimiter,
            "sheet": inspection.sheet,
            "header_row": inspection.header_row,
        },
        "columns": {
            "date": date_col,
            "description": [description],
            "amount": amount,
            "debit": None if amount else debit,
            "credit": None if amount else credit,
            "installment": find("parcela"),
            "category": find("categoria"),
            "original_amount": None,
            "original_currency": None,
        },
        "date_format": date_fmt or "dd/mm/aaaa",
        "decimal": decimal,
        "sign": "natural" if amount else "debit_credit",
        "ignore_rows_containing": [],
    }


def read_tabular(content: bytes, mapping: dict[str, object]) -> ParsedDocument:
    config = validate_mapping(mapping)
    rows, _, _, _, _, epoch = load(content, config.file)
    if config.file.header_row >= len(rows):
        raise TabularError("coluna_ausente")
    headers = [cell_text(v) for v in rows[config.file.header_row]]
    needed = [config.columns.date, *config.columns.description]
    needed += [
        v
        for k, v in config.columns.model_dump().items()
        if k not in ("date", "description") and v is not None
    ]
    if any(headers.count(name) != 1 for name in needed):
        raise TabularError("coluna_ausente")
    indices = {name: headers.index(name) for name in needed}
    parsed: list[NormalizedRow] = []
    invalid: list[int] = []
    for number, values in enumerate(
        rows[config.file.header_row + 1 :], start=config.file.header_row + 2
    ):
        if not any(cell_text(v) for v in values):
            continue

        def value(name: str | None, values: list[Cell] = values) -> Cell:
            if name is None:
                return None
            index = indices[name]
            return values[index] if index < len(values) else None

        description = " ".join(
            cell_text(value(name)) for name in config.columns.description
        ).strip()
        if any(
            ignore.casefold() in description.casefold() for ignore in config.ignore_rows_containing
        ):
            continue
        try:
            if len(values) > len(headers):
                raise ValueError
            if config.sign == "debit_credit":
                debit = (
                    money(value(config.columns.debit), config.decimal)
                    if cell_text(value(config.columns.debit))
                    else 0
                )
                credit = (
                    money(value(config.columns.credit), config.decimal)
                    if cell_text(value(config.columns.credit))
                    else 0
                )
                if (
                    debit < 0
                    or credit < 0
                    or not (
                        cell_text(value(config.columns.debit))
                        or cell_text(value(config.columns.credit))
                    )
                ):
                    raise ValueError
                amount = credit - debit
            else:
                amount = money(value(config.columns.amount), config.decimal)
                if config.sign == "invertido":
                    amount = -amount
            installment = cell_text(value(config.columns.installment))
            n = total = None
            if installment and fold(installment) != "unica":
                match = re.fullmatch(r"(?:PARC\s+)?(\d{1,3})\s*/\s*(\d{1,3})", installment, re.I)
                if not match:
                    raise ValueError
                n, total = map(int, match.groups())
            original = cell_text(value(config.columns.original_amount))
            currency = cell_text(value(config.columns.original_currency)).upper()
            if bool(original) != bool(currency) or (
                currency and not re.fullmatch("[A-Z]{3}", currency)
            ):
                raise ValueError
            parsed.append(
                NormalizedRow(
                    posted_on=parse_date(value(config.columns.date), config.date_format, epoch),
                    amount_cents=amount,
                    description_original=description,
                    description_normalized=normalize_description(description),
                    installment_number=n,
                    installment_total=total,
                    original_currency=currency or None,
                    original_minor_units=money(
                        value(config.columns.original_amount), config.decimal
                    )
                    if original
                    else None,
                    original_scale=2 if original else None,
                    category_hint=cell_text(value(config.columns.category)) or None,
                )
            )
        except (ValueError, TypeError, InvalidOperation, OverflowError):
            if len(invalid) < 20:
                invalid.append(number)
    if invalid:
        raise TabularError("linhas_invalidas", invalid)
    return ParsedDocument(parsed, "tabular:" + fingerprint(headers)[:12])
