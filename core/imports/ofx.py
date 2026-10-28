"""Leitor OFX 1.x (SGML) e 2.x (XML) na biblioteca padrão, sem I/O (R06 §3.2, §3.2 regras 1 a 5).

Um extrator só serve aos dois formatos: cada tag abre um valor que vai até a próxima `<`, e o
fechamento é opcional. Só o subconjunto útil é lido: conta (`BANKID`), `STMTTRN` e `LEDGERBAL`.
O leitor entrega o que o arquivo diz; duplicata, categoria e tipo ficam para a importação.
Erro leva só um `code`: nada do conteúdo do arquivo entra na exceção.
"""

import re
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from html import unescape

from core.imports.normalized import NormalizedRow, normalize_description

PARSER_VERSION = "ofx-1"
_TOKEN = re.compile(r"<(/?)([A-Za-z][A-Za-z0-9.]*)\s*>([^<]*)")
_AMOUNT = re.compile(r"[\d.,]*\d[\d.,]*")
_ACCOUNT_TAGS = ("STMTRS", "CCSTMTRS")


class OfxError(Exception):
    """`code` é o que a API devolve; a mensagem nunca traz trecho do arquivo."""

    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True, slots=True)
class OfxStatement:
    rows: list[NormalizedRow]
    # Escopo do FITID (ADR-05): 'ofx:077' pelo código COMPE; cartão não tem BANKID.
    namespace: str
    ledger_balance_cents: int | None


def _decode(content: bytes) -> str:
    # R06 §3.2 regra 1: o cabeçalho dos bancos BR mente sobre o encoding; ele é ignorado.
    try:
        return content.decode("utf-8-sig")
    except UnicodeDecodeError:
        return content.decode("cp1252", errors="replace")


def _cents(raw: str) -> int:
    """Regra 3: `,` ou `.` como decimal (o último separador), parênteses como negativo."""
    text = raw.replace("−", "-").replace(" ", "").replace(" ", "")
    negative = False
    if text.startswith("(") and text.endswith(")"):
        negative, text = True, text[1:-1]
    if text and text[0] in "+-":
        negative, text = negative or text[0] == "-", text[1:]
    if not _AMOUNT.fullmatch(text):
        raise OfxError("ofx_amount_invalid")
    last = max(text.rfind("."), text.rfind(","))
    # Um separador repetido é só milhar ("1.234.567"); um único é o decimal.
    if last == -1 or text.count(text[last]) > 1:
        whole, fraction = re.sub(r"[.,]", "", text), ""
    else:
        whole, fraction = re.sub(r"[.,]", "", text[:last]), text[last + 1 :]
    try:
        value = Decimal(f"{whole or '0'}.{fraction or '0'}") * 100
    except InvalidOperation:
        raise OfxError("ofx_amount_invalid") from None
    if value != value.to_integral_value():
        raise OfxError("ofx_amount_invalid")
    return -int(value) if negative else int(value)


def _day(raw: str) -> date:
    """Regra 4: `AAAAMMDD[HHMMSS[.xxx]][fuso]`. Guarda só a data local (fuso não confiável)."""
    if not re.match(r"\d{8}", raw):
        raise OfxError("ofx_date_invalid")
    try:
        return date(int(raw[:4]), int(raw[4:6]), int(raw[6:8]))
    except ValueError:
        raise OfxError("ofx_date_invalid") from None


def _row(fields: dict[str, str]) -> NormalizedRow:
    if "DTPOSTED" not in fields or "TRNAMT" not in fields:
        raise OfxError("ofx_transaction_invalid")
    # MEMO traz a descrição completa nos bancos que preenchem os dois; NAME cobre quem só manda ele.
    description = fields.get("MEMO") or fields.get("NAME") or ""
    try:
        return NormalizedRow(
            posted_on=_day(fields["DTPOSTED"]),
            amount_cents=_cents(fields["TRNAMT"]),
            description_original=description,
            description_normalized=normalize_description(description),
            fitid=fields.get("FITID") or None,
        )
    except ValueError:
        raise OfxError("ofx_transaction_invalid") from None


def _namespace(bank_id: str | None) -> str:
    if bank_id is None:
        return "ofx:cartao"
    return f"ofx:{int(bank_id):03d}" if bank_id.isdigit() else f"ofx:{bank_id}"


def parse_ofx(content: bytes) -> OfxStatement:
    text = _decode(content)
    if not text.strip():
        raise OfxError("ofx_empty")
    start = text.upper().find("<OFX>")
    if start == -1:
        raise OfxError("ofx_invalid")
    rows: list[NormalizedRow] = []
    current: dict[str, str] | None = None
    accounts = 0
    bank_id = ledger = None
    in_ledger = False
    for closing, tag, value in _TOKEN.findall(text, start):
        tag, value = tag.upper(), unescape(value).strip()
        if tag in _ACCOUNT_TAGS and not closing:
            accounts += 1
        elif tag == "STMTTRN":
            # SGML às vezes esquece o fechamento: um novo STMTTRN também encerra o anterior.
            if current is not None:
                rows.append(_row(current))
            current = None if closing else {}
        elif current is not None and not closing:
            current.setdefault(tag, value)
        elif tag == "BANKID" and not closing and bank_id is None:
            bank_id = value
        elif tag == "LEDGERBAL":
            in_ledger = not closing
        elif tag == "BALAMT" and in_ledger and not closing and ledger is None:
            ledger = _cents(value)
    if current is not None:
        # Arquivo cortado no meio de um lançamento.
        raise OfxError("ofx_transaction_invalid")
    if accounts == 0:
        raise OfxError("ofx_invalid")
    if accounts > 1:
        raise OfxError("ofx_multiple_accounts")
    return OfxStatement(rows=rows, namespace=_namespace(bank_id), ledger_balance_cents=ledger)
