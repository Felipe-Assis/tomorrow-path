"""Registro dos leitores de arquivo (03 §2, R06 §7.2): formato -> função pura `bytes -> documento`.

Os leitores nascem nas WPs 1.3 (OFX), 1.4 (CSV/XLSX) e 1.5 (PDF) em `core/imports/` e entram aqui
por uma linha cada, como o registro de PDF da 05 §7. Formato sem leitor é recusado com
`400 format_unsupported`. Erro de leitura chega como `ReaderError` com um
`code` próprio; o detalhe nunca vai para log nem resposta.
"""

from collections.abc import Callable
from dataclasses import dataclass, field

from core.imports.normalized import NormalizedRow
from core.imports.ofx import PARSER_VERSION as OFX_PARSER_VERSION
from core.imports.ofx import OfxError, parse_ofx
from core.money.types import Source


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


Reader = Callable[[bytes], ParsedDocument]


def read_ofx(content: bytes) -> ParsedDocument:
    try:
        statement = parse_ofx(content)
    except OfxError as error:
        raise ReaderError(error.code) from None
    return ParsedDocument(
        rows=statement.rows, namespace=statement.namespace, parser_version=OFX_PARSER_VERSION
    )


READERS: dict[Source, Reader] = {Source.ofx: read_ofx}


def read_tabular(content: bytes, mapping: dict[str, object]) -> ParsedDocument:
    from core.imports.tabular import TabularError
    from core.imports.tabular import read_tabular as parse

    try:
        document = parse(content, mapping)
    except TabularError as error:
        raise ReaderError(error.code, line_numbers=error.line_numbers) from None
    return ParsedDocument(document.rows, document.namespace, document.parser_version)
