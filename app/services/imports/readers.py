"""Registro dos leitores de arquivo (03 §2, R06 §7.2): formato -> função pura `bytes -> documento`.

Os leitores nascem nas WPs 1.3 (OFX), 1.4 (CSV/XLSX) e 1.5 (PDF) em `core/imports/` e entram aqui
por uma linha cada, como o registro de PDF da 05 §7. Formato sem leitor é recusado com
`400 format_unsupported`. Erro de leitura chega como `ReaderError` com um
`code` próprio; o detalhe nunca vai para log nem resposta.
"""

from collections.abc import Callable
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from core.imports.normalized import NormalizedRow
from core.imports.ofx import PARSER_VERSION as OFX_PARSER_VERSION
from core.imports.ofx import OfxError, parse_ofx
from core.money.types import Source

if TYPE_CHECKING:
    from core.imports.pdf.card_statement import CardStatementMetadata


class ReaderError(Exception):
    """Arquivo vazio, corrompido ou fora do layout. `code` é o que a API devolve."""

    def __init__(
        self, code: str, detail: str | None = None, line_numbers: list[int] | None = None
    ) -> None:
        super().__init__(code)
        self.code = code
        self.detail = detail
        self.line_numbers = line_numbers or []


@dataclass(frozen=True, slots=True)
class ParsedDocument:
    rows: list[NormalizedRow]
    # Escopo do FITID (ADR-05), ex.: 'ofx:077'. Define também a identidade do lote de mês.
    namespace: str
    parser_version: str
    # Lote de mês inteiro com chave composta (B3, DriveWealth): 'YYYY-MM'. O commit de um lote
    # com a mesma conta, namespace e período substitui o anterior (ADR-11 item 10).
    period_key: str | None = None
    # Fatura: competência do mês da fatura aplicada a todas as linhas (03 §4.1).
    competence_month: str | None = None
    warnings: list[str] = field(default_factory=list)
    card_statement: "CardStatementMetadata | None" = None


Reader = Callable[[bytes], ParsedDocument]


def read_ofx(content: bytes) -> ParsedDocument:
    try:
        statement = parse_ofx(content)
    except OfxError as error:
        raise ReaderError(error.code) from None
    if not statement.currency_confirmed:
        raise ReaderError("ofx_currency_unsupported")
    return ParsedDocument(
        rows=statement.rows, namespace=statement.namespace, parser_version=OFX_PARSER_VERSION
    )


def read_card_pdf(content: bytes) -> ParsedDocument:
    from app.services.imports.card_statement import from_metadata, validate_total
    from core.imports.pdf import PdfReadError, extract_pdf

    try:
        document = extract_pdf(content)
    except PdfReadError as error:
        raise ReaderError(error.code) from None
    if document.card_statement is None or document.namespace != "pdf:inter:card":
        raise ReaderError("pdf_layout_unknown")
    if any(not isinstance(row, NormalizedRow) for row in document.rows):
        raise ReaderError("pdf_layout_unknown")
    rows = [row for row in document.rows if isinstance(row, NormalizedRow)]
    statement = from_metadata(document.card_statement)
    validate_total(statement, rows)
    return ParsedDocument(
        rows=rows,
        namespace=document.namespace,
        parser_version=document.parser_version,
        competence_month=statement.competence_month,
        warnings=list(document.warnings),
        card_statement=document.card_statement,
    )


READERS: dict[Source, Reader] = {Source.ofx: read_ofx, Source.pdf: read_card_pdf}


def read_tabular(
    content: bytes, mapping: dict[str, object], *, account_currency: str | None = None
) -> ParsedDocument:
    from core.imports.account_statement import read_statement, statement_config
    from core.imports.tabular import TabularError
    from core.imports.tabular import read_tabular as parse

    try:
        config = statement_config(mapping)
        document = (
            parse(content, mapping, account_currency=account_currency)
            if config is None
            else read_statement(content, config)
        )
    except TabularError as error:
        raise ReaderError(error.code, line_numbers=error.line_numbers) from None
    return ParsedDocument(document.rows, document.namespace, document.parser_version)
