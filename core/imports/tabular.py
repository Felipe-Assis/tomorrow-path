"""Leitura tabular local: detecção não confirma um mapeamento pelo usuário."""

import csv
import hashlib
import io
import re
import unicodedata
import warnings
from dataclasses import dataclass, field, replace
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from typing import TYPE_CHECKING, Annotated, Literal
from zipfile import ZipFile

from jsonschema import Draft202012Validator  # type: ignore[import-untyped]
from openpyxl import load_workbook
from openpyxl.utils.datetime import MAC_EPOCH, WINDOWS_EPOCH, from_excel
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from core.imports.normalized import NormalizedRow, normalize_description

if TYPE_CHECKING:
    from collections.abc import Iterable

    from openpyxl.cell import Cell as WorksheetCell
    from openpyxl.cell import MergedCell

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

PARSER_VERSION = "tabular-2"
MAX_ROWS = 20_000
MAX_COLUMNS = 60
MAX_UNCOMPRESSED = 100 * 1024 * 1024
_HEADER_SEARCH_ROWS = 30
_SAMPLE_ROWS = 30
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
_CURRENCY_MARKERS = {"R$": "BRL", "BRL": "BRL", "US$": "USD", "USD": "USD"}
_CURRENCY_MARKER_PATTERN = "|".join(map(re.escape, _CURRENCY_MARKERS))
_CELL_CURRENCY_PREFIX = re.compile(rf"^({_CURRENCY_MARKER_PATTERN})\s*")
_ACCOUNT_CURRENCIES = {"BRL", "USD"}
_CURRENCY_CODES = frozenset(
    """
    AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BOV BRL BSD BTN
    BWP BYN BZD CAD CDF CHE CHF CHW CLF CLP CNY COP COU CRC CUP CVE CZK DJF DKK DOP DZD EGP ERN
    ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HTG HUF IDR ILS INR IQD IRR ISK JMD
    JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT
    MOP MRU MUR MVR MWK MXN MXV MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG
    QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC SYP SZL THB TJS TMT
    TND TOP TRY TTD TWD TZS UAH UGX USD USN UYI UYU UYW UZS VED VES VND VUV WST XAF XAG XAU XBA
    XBB XBC XBD XCD XCG XDR XOF XPD XPF XPT XSU XTS XUA XXX YER ZAR ZMW ZWG
    """.split()
)
# Estes códigos também aparecem como palavras. Exija um delimitador explícito.
_WORDLIKE_CURRENCY_CODES = frozenset("ALL BAM BOB COP CUP GEL MAD MOP PEN SOS TOP TRY XXX".split())
_UNAMBIGUOUS_CURRENCY_CODES = _CURRENCY_CODES - _WORDLIKE_CURRENCY_CODES
_DELIMITED_CURRENCY_SYMBOLS = {
    "R$": "BRL",
    "US$": "USD",
    "AR$": "ARS",
    "C$": "C$",
    "CA$": "CAD",
    "CAN$": "CAD",
    "A$": "AUD",
    "HK$": "HKD",
    "MX$": "MXN",
    "NZ$": "NZD",
    "SG$": "SGD",
    "ZŁ": "PLN",
}
_FOREIGN_CURRENCY_SYMBOLS = "€£¥₣₹₩₽₺₪₫₱฿₴₦"
_DELIMITED_CURRENCY_SYMBOL_PATTERN = "|".join(map(re.escape, _DELIMITED_CURRENCY_SYMBOLS))
_DECLARED_CURRENCY_MARKER = re.compile(
    rf"(?<!\w)(?:{_DELIMITED_CURRENCY_SYMBOL_PATTERN}|[A-Z]{{3}})(?!\w)"
    rf"|[{_FOREIGN_CURRENCY_SYMBOLS}]",
    re.I,
)
_DELIMITED_CURRENCY_CODE = re.compile(r"[\[(]\s*([A-Z]{3})\s*[\])]", re.I)
_XLSX_FORMAT_PART = re.compile(r'"[^"]*"|\[[^\]]*\]|[\\_*].|;|[^"\[\\_*;]+')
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
    currencies: list[str] = field(default_factory=list)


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


def _declared_currencies(text: str) -> set[str]:
    text = text.replace("_", " ")
    markers = {marker.upper() for marker in _DECLARED_CURRENCY_MARKER.findall(text)}
    delimited = {code.upper() for code in _DELIMITED_CURRENCY_CODE.findall(text)}
    return (
        (markers & _UNAMBIGUOUS_CURRENCY_CODES)
        | (delimited & _WORDLIKE_CURRENCY_CODES)
        | {
            _DELIMITED_CURRENCY_SYMBOLS[marker]
            for marker in markers & _DELIMITED_CURRENCY_SYMBOLS.keys()
        }
        | markers.intersection(_FOREIGN_CURRENCY_SYMBOLS)
    )


def _xlsx_format_currencies(number_format: str) -> frozenset[str]:
    """Reúne as moedas das seções numéricas, independentemente de sinais ou condições."""
    currencies: set[str] = set()
    section_currencies: set[str] = set()
    visible: list[str] = []
    text_section = False
    sections = 0
    for part in [*_XLSX_FORMAT_PART.findall(number_format), ";"]:
        if part == ";":
            if not text_section:
                currencies.update(section_currencies)
                currencies.update(_declared_currencies("".join(visible)))
            sections += 1
            if sections == 3:
                break
            visible.clear()
            section_currencies.clear()
            text_section = False
        elif part.startswith("[$"):
            # Em [$R$-pt-BR], só R$ declara moeda. O locale sozinho não declara.
            symbol = part[2:-1].partition("-")[0].strip()
            if symbol and symbol != "$":
                section_currencies.update(_declared_currencies(f"({symbol})") or {"unsupported"})
            visible.append(" ")
        elif part[0] in ('"', "\\"):
            visible.append(part[1:-1] if part[0] == '"' else part[1:])
        elif part[0] not in "[_*":
            text_section |= "@" in part
            visible.append(part.replace("0", " "))
    return frozenset(currencies)


def _load_styled_rows(
    sheet_rows: "Iterable[tuple[WorksheetCell | MergedCell, ...]]",
    header_number: int,
    currency_columns: tuple[str, ...],
    sample_style_rows: range,
) -> tuple[list[list[Cell]], dict[int, dict[int, frozenset[str]]]]:
    rows: list[list[Cell]] = []
    styled_currencies: dict[int, dict[int, frozenset[str]]] = {}
    currency_indices: list[int] = []
    format_cache: dict[str, frozenset[str]] = {}
    for number, cells in enumerate(sheet_rows, start=1):
        values: list[Cell] = [cell.value for cell in cells]
        rows.append(values)
        check_size(rows)
        if sample_style_rows:
            if number not in sample_style_rows:
                continue
            indices: Iterable[int] = range(len(cells))
        elif number == header_number:
            currency_indices = [
                i for i, value in enumerate(values) if cell_text(value) in currency_columns
            ]
            continue
        else:
            indices = currency_indices
        for i in indices:
            if i >= len(cells):
                continue
            cell = cells[i]
            if (
                not isinstance(cell.value, (int, float))
                or isinstance(cell.value, bool)
                or not cell.has_style
            ):
                continue
            fmt = cell.number_format
            if fmt not in format_cache:
                format_cache[fmt] = _xlsx_format_currencies(fmt)
            markers = format_cache[fmt]
            if markers:
                styled_currencies.setdefault(number, {})[i] = markers
    return rows, styled_currencies


def load(
    content: bytes,
    config: FileMapping | None = None,
    *,
    currency_columns: tuple[str, ...] = (),
    sample_style_rows: range = range(0),
) -> tuple[
    list[list[Cell]],
    str | None,
    str | None,
    list[str],
    str | None,
    datetime,
    dict[int, dict[int, frozenset[str]]],
]:
    kind = file_kind(content)
    if config and config.kind != kind:
        raise TabularError("formato_incompativel")
    rows: list[list[Cell]] = []
    encoding = delimiter = sheet_name = None
    sheets: list[str] = []
    epoch = WINDOWS_EPOCH
    styled_currencies: dict[int, dict[int, frozenset[str]]] = {}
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
                    if currency_columns or sample_style_rows:
                        rows, styled_currencies = _load_styled_rows(
                            sheet.iter_rows(),
                            config.header_row + 1 if config is not None else 1,
                            currency_columns,
                            sample_style_rows,
                        )
                    else:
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
    return rows, encoding, delimiter, sheets, sheet_name, epoch, styled_currencies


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


def _money_with_currency(value: Cell, decimal: str) -> tuple[int, str | None]:
    currency = None
    if isinstance(value, bool) or value is None:
        raise ValueError
    if isinstance(value, (int, float, Decimal)):
        number = Decimal(str(value))
    else:
        text = str(value).strip().replace("\u00a0", " ")
        prefix = _CELL_CURRENCY_PREFIX.match(text)
        if prefix is not None:
            currency = _CURRENCY_MARKERS[prefix[1]]
            text = text[prefix.end() :]
        thousands = "." if decimal == "," else ","
        integer = r"(?:[0-9]+|[0-9]{1,3}(?:" + re.escape(thousands) + r"[0-9]{3})+)"
        if not re.fullmatch(r"[+-]?" + integer + r"(?:" + re.escape(decimal) + r"[0-9]+)?", text):
            raise ValueError
        number = Decimal(text.replace(thousands, "").replace(decimal, "."))
    cents = number * 100
    if not cents.is_finite() or cents != cents.to_integral_value():
        raise ValueError
    return int(cents), currency


def money(value: Cell, decimal: str) -> int:
    return _money_with_currency(value, decimal)[0]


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
    for index, values in enumerate(rows[:_HEADER_SEARCH_ROWS]):
        filled = [v for v in values if cell_text(v)]
        text_count = sum(
            isinstance(v, str) and column_format("", [v]).kind == "text" for v in filled
        )
        following = next((r for r in rows[index + 1 :] if any(cell_text(v) for v in r)), [])
        has_date = any(column_format("", [v]).kind == "date" for v in following if cell_text(v))
        if filled and text_count > len(filled) / 2 and has_date:
            return index
    return 0


def _sample_currency_prefixes(values: list[Cell]) -> set[str]:
    currencies: set[str] = set()
    for value in values:
        if not isinstance(value, str) or not _CELL_CURRENCY_PREFIX.match(value.strip()):
            continue
        for decimal in (",", "."):
            try:
                _, currency = _money_with_currency(value, decimal)
            except (ValueError, InvalidOperation):
                continue
            if currency is not None:
                currencies.add(currency)
            break
    return currencies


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
    # A leitura ainda verifica o tamanho real de toda a aba. Só a janela que pode virar
    # amostra precisa consultar os formatos das células.
    style_window = (
        range(2, _HEADER_SEARCH_ROWS + _SAMPLE_ROWS + 1)
        if header_row is None
        else range(header_row + 2, header_row + _SAMPLE_ROWS + 2)
    )
    rows, encoding, delimiter, sheets, sheet, epoch, styled_currencies = load(
        content, config, sample_style_rows=style_window
    )
    if not rows:
        raise TabularError("arquivo_invalido")
    if header_row is not None and header_row >= len(rows):
        raise TabularError("linha_cabecalho_invalida")
    header = detect_header(rows) if header_row is None else header_row
    headers = [cell_text(v) for v in rows[header]]
    sample = rows[header + 1 : header + _SAMPLE_ROWS + 1]
    sample_styles: dict[int, set[str]] = {}
    for number in range(header + 2, header + 2 + len(sample)):
        for index, markers in styled_currencies.get(number, {}).items():
            sample_styles.setdefault(index, set()).update(markers)
    columns = []
    for index, name in enumerate(headers):
        values = [row[index] if index < len(row) else None for row in sample]
        currencies = _declared_currencies(name) | _sample_currency_prefixes(values)
        currencies.update(sample_styles.get(index, ()))
        columns.append(replace(column_format(name, values), currencies=sorted(currencies)))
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


def read_tabular(
    content: bytes, mapping: dict[str, object], *, account_currency: str | None = None
) -> ParsedDocument:
    config = validate_mapping(mapping)
    currency_columns = tuple(
        name
        for name in (config.columns.amount, config.columns.debit, config.columns.credit)
        if name is not None
    )
    rows, _, _, _, _, epoch, styled_currencies = load(
        content, config.file, currency_columns=currency_columns
    )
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
    currencies = {currency for name in currency_columns for currency in _declared_currencies(name)}
    if account_currency is not None:
        currencies.add(account_currency)
    if currencies - _ACCOUNT_CURRENCIES or len(currencies) > 1:
        raise TabularError("currency_mismatch", [config.file.header_row + 1])

    parsed: list[NormalizedRow] = []
    invalid: list[int] = []
    currency_mismatches: list[int] = []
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
                debit_value = value(config.columns.debit)
                credit_value = value(config.columns.credit)
                has_debit = bool(cell_text(debit_value))
                has_credit = bool(cell_text(credit_value))
                debit, debit_currency = (
                    _money_with_currency(debit_value, config.decimal) if has_debit else (0, None)
                )
                credit, credit_currency = (
                    _money_with_currency(credit_value, config.decimal) if has_credit else (0, None)
                )
                if debit < 0 or credit < 0 or not (has_debit or has_credit):
                    raise ValueError
                amount = credit - debit
                markers = {debit_currency, credit_currency}
            else:
                amount, amount_currency = _money_with_currency(
                    value(config.columns.amount), config.decimal
                )
                if config.sign == "invertido":
                    amount = -amount
                markers = {amount_currency}
            row_currencies = {currency for currency in markers if currency is not None}
            for style_currencies in styled_currencies.get(number, {}).values():
                row_currencies.update(style_currencies)
            if row_currencies - _ACCOUNT_CURRENCIES or len(currencies | row_currencies) > 1:
                if len(currency_mismatches) < 20:
                    currency_mismatches.append(number)
                continue
            currencies.update(row_currencies)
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
    if currency_mismatches:
        raise TabularError("currency_mismatch", currency_mismatches)
    if invalid:
        raise TabularError("linhas_invalidas", invalid)
    return ParsedDocument(parsed, "tabular:" + fingerprint(headers)[:12])
