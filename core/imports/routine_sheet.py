"""Planilha de carga de rotina (R-1): modelo para baixar e leitura de XLSX ou CSV, sem I/O de disco.

O cabeçalho é fixo em pt-BR. A leitura só confere forma (campo obrigatório, data, número); as regras
de domínio (área arquivada, hábito no passado, meta inválida) ficam no serviço.
"""

import csv
import re
import unicodedata
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
from io import BytesIO, StringIO
from typing import Literal
from zipfile import ZipFile

from openpyxl import Workbook, load_workbook

MAX_ROWS = 2000
MAX_PHYSICAL_ROWS = MAX_ROWS * 5
MAX_UNZIPPED_BYTES = 100 * 1024 * 1024
MAX_ZIP_MEMBERS = 500
MAX_INTEGER = 9007199254740991
UNITS = {
    "item": "item",
    "livro": "livro",
    "jogo": "jogo",
    "filme": "filme",
    "pagina": "pagina",
    "minuto": "minuto",
}
MARK_HEADER = "Marca"
EXAMPLE = "exemplo"

Kind = Literal["tarefa", "habito", "meta"]
ColumnType = Literal["text", "date", "int", "decimal", "unit"]


@dataclass(frozen=True, slots=True)
class Column:
    key: str
    label: str  # sem o asterisco
    kind: ColumnType = "text"
    required: bool = False
    maximum: int = 500  # tamanho do texto ou valor máximo do inteiro
    minimum: int = 0


@dataclass(frozen=True, slots=True)
class Sheet:
    kind: Kind
    name: str
    columns: tuple[Column, ...]
    example: tuple[object, ...]


SHEETS: tuple[Sheet, ...] = (
    Sheet(
        "tarefa",
        "Tarefas",
        (
            Column("title", "Tarefa", required=True, maximum=500),
            Column("planned_on", "Para quando", "date"),
            Column("due_on", "Prazo", "date"),
            Column("estimate_min", "Quanto tempo (min)", "int", minimum=1, maximum=MAX_INTEGER),
            Column("area", "Área da vida"),
        ),
        ("Exemplo: separar os livros", "05/11/2026", "10/11/2026", 30, "Casa"),
    ),
    Sheet(
        "habito",
        "Hábitos",
        (
            Column("name", "Hábito", required=True, maximum=120),
            Column("trigger", "Gatilho", maximum=120),
            Column("minimum", "Mínimo", maximum=120),
            Column("frequency_n", "Vezes", "int", minimum=1, maximum=365),
            Column("frequency_days", "A cada (dias)", "int", minimum=1, maximum=365),
            Column("start_date", "Começa em", "date"),
        ),
        ("Exemplo: caminhar", "Depois do café", "5 minutos", 3, 7, "05/11/2026"),
    ),
    Sheet(
        "meta",
        "Metas",
        (
            Column("title", "Meta", required=True, maximum=500),
            Column("area", "Área da vida", required=True),
            Column("unit", "Tipo", "unit", required=True),
            Column("target", "Alvo", "decimal", required=True),
            Column("start_date", "Começa em", "date"),
            Column("due_date", "Prazo", "date"),
            Column("remaining_minutes", "Tempo que falta (min)", "int", True, MAX_INTEGER, 0),
        ),
        ("Exemplo: ler 12 livros", "Estudos", "livro", 12, "05/11/2026", "31/12/2026", 600),
    ),
)

README = (
    "Como preencher",
    "Preencha as abas Tarefas, Hábitos e Metas. Os campos com * são obrigatórios.",
    "As linhas marcadas com 'exemplo' na coluna A são ignoradas. Apague-as ou deixe-as.",
    "Datas: dd/mm/aaaa ou aaaa-mm-dd.",
    "Área da vida: o nome de uma área. Se ela não existir, é criada na importação.",
    "Hábitos: 'Vezes' em 'A cada (dias)' dias. Sem preencher, vale 1 vez por dia.",
    "Metas, Tipo: item, livro, jogo, filme, página ou minuto. Alvo é a quantidade a alcançar.",
    "Metas, Tempo que falta: minutos que ainda faltam para concluir. Use 0 se não houver.",
    "Tarefa, hábito ou meta que já existe (mesmo nome; na tarefa, também a data) é pulada.",
    "Na importação você vê a prévia antes de confirmar. Cada importação pode ser desfeita.",
)


class RoutineSheetError(Exception):
    """Arquivo fora do modelo. `code` é o que a API devolve, sem conteúdo da planilha."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True, slots=True)
class RowError:
    field: str
    message: str


@dataclass(frozen=True, slots=True)
class SheetRow:
    line: int
    values: dict[str, object]
    error: RowError | None


def fold(text: str) -> str:
    """Sem caixa, acento e espaço repetido; o asterisco do cabeçalho é mantido aqui."""
    decomposed = unicodedata.normalize("NFKD", text)
    plain = "".join(char for char in decomposed if not unicodedata.combining(char))
    return " ".join(plain.casefold().split())


def header_key(text: str) -> str:
    return fold(text.replace("*", ""))


def build_template() -> bytes:
    workbook = Workbook()
    readme = workbook.active
    assert readme is not None
    readme.title = "Leia-me"
    for line in README:
        readme.append([line])
    readme.column_dimensions["A"].width = 110
    for sheet in SHEETS:
        worksheet = workbook.create_sheet(sheet.name)
        worksheet.append(
            [MARK_HEADER, *[c.label + ("*" if c.required else "") for c in sheet.columns]]
        )
        worksheet.append([EXAMPLE, *sheet.example])
        worksheet.column_dimensions["A"].width = 10
        for index in range(len(sheet.columns)):
            worksheet.column_dimensions[chr(ord("B") + index)].width = 24
    output = BytesIO()
    workbook.save(output)
    return output.getvalue()


def _text(value: object) -> str | None:
    if value is None:
        return None
    if isinstance(value, float) and value.is_integer():
        value = int(value)
    if isinstance(value, datetime):
        return value.date().isoformat()
    text = str(value).strip()
    return text or None


def _date(value: object) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    text = str(value).strip()
    if re.fullmatch(r"\d{2}/\d{2}/\d{4}", text):
        day, month, year = text.split("/")
        return date(int(year), int(month), int(day))
    if re.fullmatch(r"\d{4}-\d{2}-\d{2}", text):
        return date.fromisoformat(text)
    raise ValueError


def _int(value: object) -> int:
    if isinstance(value, bool):
        raise ValueError
    if isinstance(value, float):
        if not value.is_integer():
            raise ValueError
        return int(value)
    if isinstance(value, int):
        return value
    text = str(value).strip()
    if not re.fullmatch(r"\d{1,16}", text):
        raise ValueError
    return int(text)


def _decimal(value: object) -> Decimal:
    if isinstance(value, bool):
        raise ValueError
    text = str(value).strip().replace(" ", "").replace(",", ".")
    try:
        number = Decimal(text)
    except InvalidOperation:
        raise ValueError from None
    if not number.is_finite() or number <= 0:
        raise ValueError
    return number


def _convert(column: Column, raw: object) -> object:
    """Devolve o valor tipado ou levanta ValueError com a mensagem curta."""
    if column.kind == "text":
        text = _text(raw)
        if text is not None and len(text) > column.maximum:
            raise ValueError("Texto longo demais.")
        return text
    if raw is None or (isinstance(raw, str) and not raw.strip()):
        return None
    try:
        if column.kind == "date":
            return _date(raw)
        if column.kind == "int":
            number = _int(raw)
            if not column.minimum <= number <= column.maximum:
                raise ValueError(f"Use de {column.minimum} a {column.maximum}.")
            return number
        if column.kind == "decimal":
            return _decimal(raw)
        unit = UNITS.get(fold(str(raw)))
        if unit is None:
            raise ValueError("Use item, livro, jogo, filme, página ou minuto.")
        return unit
    except ValueError as error:
        if error.args:
            raise
        message = {
            "date": "Use dd/mm/aaaa.",
            "int": "Use um número inteiro.",
            "decimal": "Use um número maior que zero.",
        }[column.kind]
        raise ValueError(message) from None


def _read_rows(sheet: Sheet, table: list[tuple[int, list[object]]]) -> list[SheetRow]:
    if not table:
        return []
    by_key = {header_key(column.label): column for column in sheet.columns}
    positions: dict[str, int] = {}
    mark_at: int | None = None
    for index, cell in enumerate(table[0][1]):
        name = _text(cell)
        if name is None:
            continue
        key = header_key(name)
        if key == header_key(MARK_HEADER):
            mark_at = index
        elif key in by_key and key not in positions:
            positions[key] = index
        else:
            raise RoutineSheetError("cabecalho_invalido")
    if any(header_key(c.label) not in positions for c in sheet.columns if c.required):
        raise RoutineSheetError("cabecalho_invalido")
    rows: list[SheetRow] = []
    for line, cells in table[1:]:
        if (
            mark_at is not None
            and mark_at < len(cells)
            and fold(str(cells[mark_at] or "")) == EXAMPLE
        ):
            continue
        if all(index >= len(cells) or _text(cells[index]) is None for index in positions.values()):
            continue
        if len(rows) >= MAX_ROWS:
            raise RoutineSheetError("linhas_demais")
        values: dict[str, object] = {}
        error: RowError | None = None
        for column in sheet.columns:
            at = positions.get(header_key(column.label))
            raw = cells[at] if at is not None and at < len(cells) else None
            try:
                values[column.key] = _convert(column, raw)
            except ValueError as problem:
                values[column.key] = None
                error = error or RowError(column.label, str(problem))
                continue
            if column.required and values[column.key] is None:
                error = error or RowError(column.label, "Preencha este campo.")
        if sheet.kind == "habito":
            values["frequency_n"] = values["frequency_n"] or 1
            values["frequency_days"] = values["frequency_days"] or 1
        rows.append(SheetRow(line, values, error))
    return rows


def _guard_zip(content: bytes) -> None:
    """Descomprime em blocos só para medir: recusa zip com muitos membros ou que incha demais."""
    with ZipFile(BytesIO(content)) as archive:
        infos = archive.infolist()
        if len(infos) > MAX_ZIP_MEMBERS:
            raise RoutineSheetError("arquivo_invalido")
        total = 0
        for info in infos:
            with archive.open(info) as member:
                while chunk := member.read(1024 * 1024):
                    total += len(chunk)
                    if total > MAX_UNZIPPED_BYTES:
                        raise RoutineSheetError("arquivo_invalido")


def _read_xlsx(content: bytes) -> dict[Kind, list[SheetRow]]:
    _guard_zip(content)
    workbook = load_workbook(BytesIO(content), read_only=True, data_only=True, keep_links=False)
    try:
        by_name = {fold(sheet.name): sheet for sheet in SHEETS}
        parsed: dict[Kind, list[SheetRow]] = {}
        for worksheet in workbook.worksheets:
            sheet = by_name.get(fold(worksheet.title))
            if sheet is None:
                continue
            table: list[tuple[int, list[object]]] = []
            for line, cells in enumerate(worksheet.iter_rows(values_only=True), 1):
                if line > MAX_PHYSICAL_ROWS:
                    raise RoutineSheetError("linhas_demais")
                table.append((line, list(cells)))
            parsed[sheet.kind] = _read_rows(sheet, table)
    finally:
        workbook.close()
    if not parsed:
        raise RoutineSheetError("planilha_desconhecida")
    return parsed


def _read_csv(content: bytes) -> dict[Kind, list[SheetRow]]:
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError:
        text = content.decode("cp1252", errors="replace")
    first = text.split("\n", 1)[0]
    delimiter = ";" if first.count(";") > first.count(",") else ","
    try:
        table: list[tuple[int, list[object]]] = [
            (line, list(cells))
            for line, cells in enumerate(csv.reader(StringIO(text), delimiter=delimiter), 1)
        ]
    except csv.Error:
        # Campo acima do limite do leitor (131072 caracteres): recusa sem citar o conteúdo.
        raise RoutineSheetError("campo_grande") from None
    if len(table) > MAX_PHYSICAL_ROWS:
        raise RoutineSheetError("linhas_demais")
    heads = {header_key(str(cell)) for cell in (table[0][1] if table else [])}
    for sheet in SHEETS:
        if header_key(sheet.columns[0].label) in heads:
            return {sheet.kind: _read_rows(sheet, table)}
    raise RoutineSheetError("planilha_desconhecida")


def parse_routine_sheet(content: bytes) -> dict[Kind, list[SheetRow]]:
    """Lê o XLSX do modelo ou um CSV de uma das abas; devolve as linhas por tipo."""
    if content[:2] != b"PK":
        return _read_csv(content)
    try:
        return _read_xlsx(content)
    except RoutineSheetError:
        raise
    except Exception:  # noqa: BLE001 - openpyxl e zlib levantam tipos variados em arquivo corrompido
        raise RoutineSheetError("arquivo_invalido") from None
