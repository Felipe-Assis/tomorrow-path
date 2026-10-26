"""Registro dos leitores de arquivo (03 §2, R06 §7.2): formato -> função pura `bytes -> documento`.

Os leitores nascem nas WPs 1.3 (OFX), 1.4 (CSV/XLSX) e 1.5 (PDF) em `core/imports/` e entram aqui
por uma linha cada, como o registro de PDF da 05 §7. Hoje o registro está vazio: formato sem
leitor é recusado com `400 format_unsupported`. Erro de leitura chega como `ReaderError` com um
`code` próprio; o detalhe nunca vai para log nem resposta.
"""

from collections.abc import Callable
from dataclasses import dataclass, field

from core.imports.normalized import NormalizedRow
from core.money.types import Source


class ReaderError(Exception):
    """Arquivo vazio, corrompido ou fora do layout. `code` é o que a API devolve."""

    def __init__(self, code: str, detail: str | None = None) -> None:
        super().__init__(code)
        self.code = code
        self.detail = detail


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

READERS: dict[Source, Reader] = {}
