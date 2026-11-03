"""Registro de leitores por título; PDF sem camada de texto não usa OCR.

`extract_pdf` recebe bytes em memória. `read_pdf` é a entrada por caminho local
exigida pelo contrato da Task 9; o caminho nunca vem da requisição HTTP.
"""

import re
from collections.abc import Callable
from dataclasses import dataclass
from io import BytesIO
from pathlib import Path

import pdfplumber
from pdfminer.pdfdocument import PDFPasswordIncorrect
from pdfplumber.utils.exceptions import PdfminerException

from core.imports.investment_rows import InvestmentRow
from core.imports.normalized import NormalizedRow
from core.imports.pdf.card_statement import CardStatementMetadata


class PdfReadError(ValueError):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


@dataclass(frozen=True, slots=True)
class ImportBatch:
    rows: tuple[InvestmentRow | NormalizedRow, ...]
    namespace: str
    parser_version: str
    period_key: str | None = None
    warnings: tuple[str, ...] = ()
    card_statement: CardStatementMetadata | None = None


Reader = Callable[[str], ImportBatch]
_READERS: dict[str, Reader] = {}


def register(title_pattern: str, reader: Reader) -> None:
    re.compile(title_pattern)
    _READERS[title_pattern] = reader


def extract_pdf(content: bytes, *, password: str | None = None) -> ImportBatch:
    try:
        with pdfplumber.open(BytesIO(content), password=password) as pdf:
            text = "\n".join(page.extract_text() or "" for page in pdf.pages)
    except PDFPasswordIncorrect:
        raise PdfReadError("pdf_password_required") from None
    except PdfminerException as error:
        if error.args and isinstance(error.args[0], PDFPasswordIncorrect):
            raise PdfReadError("pdf_password_required") from None
        raise PdfReadError("pdf_invalid") from None
    except Exception:
        # As exceções da biblioteca podem incluir conteúdo privado do documento.
        raise PdfReadError("pdf_invalid") from None
    if not text.strip():
        raise PdfReadError("nao_suportado")
    title = text.splitlines()[0].strip()
    readers = [reader for pattern, reader in _READERS.items() if re.fullmatch(pattern, title)]
    if len(readers) != 1:
        raise PdfReadError("pdf_layout_unknown")
    return readers[0](text)


def read_pdf(path: Path) -> ImportBatch:
    return extract_pdf(path.read_bytes())


from core.imports.pdf.drivewealth import parse_text  # noqa: E402
from core.imports.pdf.inter import parse_text as parse_inter  # noqa: E402

register(r"Account Statement Inter Co Securities LLC", parse_text)
register(r"Resumo da fatura", parse_inter)
