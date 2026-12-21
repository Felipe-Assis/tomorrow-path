"""Leitor OFX 1.x (SGML) e 2.x (XML) na biblioteca padrão, sem I/O (R06 §3.2, §3.2 regras 1 a 5).

Um extrator só serve aos dois formatos: cada tag abre um valor que vai até a próxima `<`, e o
fechamento das folhas é opcional no SGML. O leitor reconhece a moeda e o status do extrato,
a conta (`BANKID`), os lançamentos (`STMTTRN`) e o saldo (`LEDGERBAL`).
O leitor entrega o que o arquivo diz; duplicata, categoria e tipo ficam para a importação.
Erro leva só um `code`: nada do conteúdo do arquivo entra na exceção.
"""

import re
from collections.abc import Iterator
from dataclasses import dataclass
from datetime import date
from decimal import Decimal, InvalidOperation
from html import unescape

from core.imports.normalized import NormalizedRow, normalize_description

PARSER_VERSION = "ofx-2"
_TOKEN = re.compile(r"<(/?)([A-Za-z][A-Za-z0-9.]*)\s*>([^<]*)")
_EMPTY_CURRENCY = re.compile(r"<CURRENCY\s*/>", re.IGNORECASE)
_EMPTY_DIAGNOSTIC_TAG = re.compile(
    r"<(CURDEF|CURSYM|CURRATE|STATUS|CODE|SEVERITY|MESSAGE)\s*/>", re.IGNORECASE
)
_AMOUNT = re.compile(r"[\d.,]*\d[\d.,]*")
_ACCOUNT_TAGS = ("STMTRS", "CCSTMTRS")
_STATUS_PARENTS = ("SONRS", "STMTTRNRS", "CCSTMTTRNRS", *_ACCOUNT_TAGS)
_TRANSACTION_BOUNDARIES = ("BANKTRANLIST", "LEDGERBAL", *_ACCOUNT_TAGS)
_AGGREGATES = {
    "OFX",
    "STMTTRN",
    "STATUS",
    "CURRENCY",
    "ORIGCURRENCY",
    "BANKACCTFROM",
    *_STATUS_PARENTS,
    *_TRANSACTION_BOUNDARIES,
}
# Milhar agrupado com um único tipo de separador: "1.234" ou "1,234,567".
_GROUPED = re.compile(r"\d{1,3}([.,])\d{3}(?:\1\d{3})*")
_BANK_ID = re.compile(r"[0-9A-Za-z]{1,20}")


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
    currency_confirmed: bool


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
    if last == -1:
        whole, fraction = text, ""
    elif text.count(text[last]) > 1:
        # Separador repetido só vale como milhar ("1.234.567"), com grupos de três dígitos.
        if not _GROUPED.fullmatch(text):
            raise OfxError("ofx_amount_invalid")
        whole, fraction = re.sub(r"[.,]", "", text), ""
    else:
        # Um único separador é o decimal; a parte inteira só pode ter milhar no outro separador.
        whole, fraction = text[:last], text[last + 1 :]
        if not whole.isdecimal() and not _GROUPED.fullmatch(whole):
            raise OfxError("ofx_amount_invalid")
        whole = re.sub(r"[.,]", "", whole)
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
    if not _BANK_ID.fullmatch(bank_id):
        raise OfxError("ofx_bank_invalid")
    return f"ofx:{int(bank_id):03d}" if bank_id.isdigit() else f"ofx:{bank_id}"


def _nested_openings(tokens: list[tuple[str, str, str]]) -> set[int]:
    """Reconhece agregados adicionais pelo fechamento, inclusive em mensagens auxiliares."""
    openings: dict[str, list[int]] = {}
    nested = set()
    for index, (closing, tag, _) in enumerate(tokens):
        if not closing:
            openings.setdefault(tag, []).append(index)
        elif pending := openings.get(tag):
            opening = pending.pop()
            if opening < index - 1:
                nested.add(opening)
    return nested


def _scoped_tags(
    tokens: list[tuple[str, str, str]],
) -> Iterator[tuple[bool, str, str, list[str], bool]]:
    """Produz aberturas e fechamentos de agregados com a pilha dos pais."""
    nested = _nested_openings(tokens)
    parents: list[str] = []
    for index, (closing, tag, value) in enumerate(tokens):
        if (
            parents
            and parents[-1] == "STMTTRN"
            and (tag in _TRANSACTION_BOUNDARIES or (tag == "STMTTRN" and not closing))
        ):
            # Alguns bancos omitem </STMTTRN> no SGML.
            parents.pop()
            yield True, "STMTTRN", "", parents, True
        if closing:
            if parents and parents[-1] == tag:
                parents.pop()
                yield True, tag, "", parents, True
            elif index == 0 or tokens[index - 1][:2] != ("", tag):
                if "CURRENCY" in parents:
                    raise OfxError("ofx_currency_unsupported")
                raise OfxError("ofx_truncated")
            continue
        if (tag == "OFX") != (index == 0) or (index > 0 and not parents):
            raise OfxError("ofx_invalid")
        aggregate = tag in _AGGREGATES or index in nested
        yield False, tag, value, parents, aggregate
        if aggregate:
            parents.append(tag)
    if "CURRENCY" in parents:
        raise OfxError("ofx_currency_unsupported")
    if "STMTTRN" in parents:
        raise OfxError("ofx_transaction_invalid")
    if parents:
        raise OfxError("ofx_truncated")


def _check_status(fields: dict[str, str]) -> None:
    code = fields.get("CODE", "")
    fallback = "ERROR" if code.strip("0") else "INFO"
    severity = fields.get("SEVERITY", fallback).upper()
    if not re.fullmatch(r"[0-9]+", code) or severity not in ("INFO", "WARN"):
        raise OfxError("ofx_status_error")


def parse_ofx(content: bytes) -> OfxStatement:
    """Lê o extrato. O hub exige que `currency_confirmed` prove o CURDEF em BRL."""
    text = _decode(content)
    if not text.strip():
        raise OfxError("ofx_empty")
    # O agregado vazio do XML passa pela mesma verificação de CURSYM que o SGML.
    text = _EMPTY_CURRENCY.sub("<CURRENCY></CURRENCY>", text)
    start = text.upper().find("<OFX>")
    if start == -1:
        raise OfxError("ofx_invalid")
    text = text[start:]
    expanded, count = _EMPTY_DIAGNOSTIC_TAG.subn(r"<\1></\1>", text)
    if count:
        # Estas tags já eram recusadas. A expansão só pode tornar a recusa mais específica.
        try:
            _parse_statement(expanded)
        except Exception as error:
            if isinstance(error, OfxError) and error.code in (
                "ofx_currency_unsupported",
                "ofx_status_error",
            ):
                raise
        raise OfxError("ofx_truncated")
    return _parse_statement(text)


def _parse_statement(text: str) -> OfxStatement:
    rows: list[NormalizedRow] = []
    current: dict[str, str] | None = None
    status: dict[str, str] | None = None
    accounts = 0
    bank_id = ledger = None
    currency_confirmed = False
    currency_seen = currency_symbol_seen = False
    tokens = [
        (match[1], match[2].upper(), unescape(match[3]).strip()) for match in _TOKEN.finditer(text)
    ]
    # Cada `<` precisa abrir uma tag completa; sobra de `<` é tag cortada ou lixo no fim.
    if text.count("<") != len(tokens):
        raise OfxError("ofx_truncated")
    for closing, tag, value, parents, aggregate in _scoped_tags(tokens):
        parent = parents[-1] if parents else None
        if status is not None:
            if closing:
                _check_status(status)
                status = None
            else:
                if aggregate or tag in status:
                    raise OfxError("ofx_status_error")
                status[tag] = value
            continue
        if closing:
            if tag == "CURRENCY" and current is not None and not currency_symbol_seen:
                raise OfxError("ofx_currency_unsupported")
            if tag == "STMTTRN" and current is not None:
                rows.append(_row(current))
                current = None
            continue
        if tag == "CURDEF" and any(account in parents for account in _ACCOUNT_TAGS):
            if parent not in _ACCOUNT_TAGS or aggregate or value.upper() != "BRL":
                raise OfxError("ofx_currency_unsupported")
            currency_confirmed = True
        if tag == "STATUS" and parent in _STATUS_PARENTS:
            if value:
                raise OfxError("ofx_status_error")
            status = {}
        elif tag in _ACCOUNT_TAGS:
            accounts += 1
        elif tag == "STMTTRN":
            if parent not in _ACCOUNT_TAGS and not (
                parent == "BANKTRANLIST" and len(parents) >= 2 and parents[-2] in _ACCOUNT_TAGS
            ):
                raise OfxError("ofx_invalid")
            current = {}
            currency_seen = currency_symbol_seen = False
        elif current is not None:
            # CURRENCY dá a unidade de TRNAMT. ORIGCURRENCY descreve o valor já convertido.
            if tag == "CURRENCY":
                if parent != "STMTTRN" or currency_seen or value:
                    raise OfxError("ofx_currency_unsupported")
                currency_seen = True
            elif tag == "CURSYM" and currency_seen and "CURRENCY" in parents:
                if (
                    parent != "CURRENCY"
                    or currency_symbol_seen
                    or aggregate
                    or value.upper() != "BRL"
                ):
                    raise OfxError("ofx_currency_unsupported")
                currency_symbol_seen = True
            elif parent == "STMTTRN" and not aggregate:
                current.setdefault(tag, value)
        elif tag == "BANKID" and parent == "BANKACCTFROM" and bank_id is None:
            bank_id = value
        elif tag == "BALAMT" and parent == "LEDGERBAL" and ledger is None:
            ledger = _cents(value)
    if accounts == 0:
        raise OfxError("ofx_invalid")
    if accounts > 1:
        raise OfxError("ofx_multiple_accounts")
    return OfxStatement(rows, _namespace(bank_id), ledger, currency_confirmed)
