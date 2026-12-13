"""Extrato da conta corrente do Inter em CSV: leitura, conferência do saldo e classificação.

Contrato: docs/superpowers/specs/2026-12-12-extrato-conta-inter.md. Tudo aqui é determinístico e sem
I/O. A classificação parte do texto gravado ("Histórico: Descrição"), para a prévia, a importação e
as transferências chegarem ao mesmo grupo. O que a tabela não reconhece fica à vista, nunca some.
"""

import csv
import hashlib
import io
import re
from collections.abc import Sequence
from dataclasses import replace
from datetime import date
from decimal import InvalidOperation
from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, ValidationError

from core.imports.normalized import NormalizedRow, normalize_description
from core.imports.tabular import (
    MAX_ROWS,
    ParsedDocument,
    TabularError,
    decode,
    file_kind,
    fold,
    money,
    parse_date,
)
from core.money.types import TransactionKind

NAMESPACE = "csv:inter:conta"
PARSER_VERSION = "inter-conta-1"
HEADER = ["data lancamento", "historico", "descricao", "valor", "saldo"]
TITLE = "extrato conta corrente"
# O perfil do extrato não descreve colunas: a marca própria impede que outra planilha o reconheça.
FINGERPRINT = hashlib.sha256(NAMESPACE.encode()).hexdigest()
UNDETAILED_INVOICE = "Fatura sem detalhe"


class Choice(StrEnum):
    transferencia = "transferencia"
    despesa = "despesa"
    fatura = "fatura"


class StatementConfig(BaseModel):
    """O que a pessoa disse uma vez e vale para os próximos arquivos; mora no perfil."""

    model_config = ConfigDict(extra="forbid")
    layout: Literal["inter_conta"] = "inter_conta"
    holder_name: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
        | None
    ) = None
    # Contraparte sem acento e caixa -> o que ela é.
    choices: dict[str, Choice] = Field(default_factory=dict)


def statement_config(mapping: object) -> StatementConfig | None:
    if not isinstance(mapping, dict) or mapping.get("layout") != "inter_conta":
        return None
    try:
        return StatementConfig.model_validate(mapping)
    except ValidationError:
        raise TabularError("mapeamento_invalido") from None


class Group(StrEnum):
    propria = "propria"
    investimento = "investimento"
    pix_credito = "pix_credito"
    escolha = "escolha"
    fatura = "fatura"
    rendimento = "rendimento"
    taxa = "taxa"
    estorno = "estorno"
    gasto = "gasto"
    entrada = "entrada"
    desconhecido = "desconhecido"


TRANSFERS = frozenset({Group.propria, Group.investimento, Group.pix_credito, Group.escolha})
# Grupos que a escolha da pessoa por contraparte pode trocar. Taxa, rendimento, estorno e Pix no
# crédito ficam fora: a mesma loja pode receber um Pix e devolver um estorno.
CHOOSABLE = frozenset(
    {
        Group.propria,
        Group.investimento,
        Group.escolha,
        Group.fatura,
        Group.gasto,
        Group.entrada,
        Group.desconhecido,
    }
)


def clean(text: str) -> str:
    return " ".join(text.split())


def key_of(text: str) -> str:
    return fold(clean(text))


def split_text(text: str) -> tuple[str, str]:
    history, _, party = text.partition(": ")
    return history, party


def party_of(text: str) -> str:
    history, party = split_text(text)
    return party or history


def _table(history: str, party: str, amount: int, holder: str | None) -> Group:
    out = amount < 0
    if history.startswith("pix"):
        if (history, out) not in (("pix enviado", True), ("pix recebido", False)):
            return Group.desconhecido
        # Só o nome inteiro: há parentes com o mesmo sobrenome.
        if holder is not None and party == key_of(holder):
            return Group.propria
        return Group.gasto if out else Group.entrada
    if history.startswith(("cashback", "estorno")):
        return Group.desconhecido if out else Group.estorno
    if history == "credito liberado":
        return (
            Group.pix_credito
            if not out and party.startswith("pix no credito")
            else Group.desconhecido
        )
    if history in ("credito evento b3", "credito b3 btb"):
        return Group.desconhecido if out else Group.rendimento
    if re.match(r"(debito b3 btb|juros|impostos?|iof)\b", history):
        return Group.taxa if out else Group.desconhecido
    # "Débito B3" e "Crédito B3" valem inteiros: uma variação nova pode ser taxa ou provento.
    if history in ("debito b3", "credito b3") or re.search(
        r"^(aplicacao|resgate|vencimento)\b|\b(online td|tesouro direto|renda fixa"
        r"|conta global de investimentos?)\b",
        history,
    ):
        return Group.investimento
    if out and re.match(r"(pagamento|boleto|debito automatico|compra)\b", history):
        words = set(re.findall(r"\w+", f"{history} {party}"))
        if "fatura" in words and words & {"cartao", "inter"}:
            return Group.fatura
        return Group.gasto
    return Group.desconhecido


def classify(text: str, amount_cents: int, config: StatementConfig) -> Group:
    history, party = (key_of(part) for part in split_text(text))
    group = _table(history, party, amount_cents, config.holder_name)
    choice = config.choices.get(party or history)
    if choice is None or group not in CHOOSABLE:
        return group
    if choice is Choice.transferencia:
        return Group.escolha
    if choice is Choice.fatura:
        return Group.fatura if amount_cents < 0 else group
    return Group.gasto if amount_cents < 0 else Group.entrada


def classify_rows(rows: Sequence[NormalizedRow], config: StatementConfig) -> list[Group]:
    groups = [classify(row.description_original, row.amount_cents, config) for row in rows]
    # O Pix pago com o crédito liberado já é gasto na fatura do cartão. Contar também a saída da
    # conta dobraria a compra: cada crédito leva junto um Pix do mesmo dia e valor, o mais próximo.
    waiting: dict[tuple[date, int], list[int]] = {}
    for index, (row, group) in enumerate(zip(rows, groups, strict=True)):
        if group is not Group.propria and key_of(split_text(row.description_original)[0]) == (
            "pix enviado"
        ):
            waiting.setdefault((row.posted_on, -row.amount_cents), []).append(index)
    for index, (row, group) in enumerate(zip(rows, groups, strict=True)):
        options = waiting.get((row.posted_on, row.amount_cents))
        if group is Group.pix_credito and row.amount_cents > 0 and options:
            chosen = min(options, key=lambda item: abs(item - index))
            options.remove(chosen)
            groups[chosen] = Group.pix_credito
    return groups


def kind_of(group: Group, amount_cents: int) -> TransactionKind:
    if group in TRANSFERS:
        return TransactionKind.transferencia
    if group is Group.estorno:
        return TransactionKind.estorno
    return TransactionKind.despesa if amount_cents < 0 else TransactionKind.receita


def _hint(group: Group, text: str) -> str | None:
    if group is Group.fatura:
        return UNDETAILED_INVOICE
    if group is Group.taxa:
        return "IOF" if key_of(text).startswith("iof") else "Taxas"
    return None


def _lines(content: bytes) -> list[tuple[int, list[str]]]:
    text, _ = decode(content, None)
    reader = csv.reader(io.StringIO(text, newline=""), delimiter=";")
    return [(reader.line_num, [cell.strip() for cell in cells]) for cells in reader]


def _header_index(lines: list[tuple[int, list[str]]]) -> int | None:
    filled = [cells for _, cells in lines[:20] if any(cells)]
    if not filled or not fold(filled[0][0]).startswith(TITLE):
        return None
    for index, (_, cells) in enumerate(lines[:20]):
        if [fold(cell) for cell in cells[:5]] == HEADER and not any(cells[5:]):
            return index
    return None


def is_inter_account(content: bytes) -> bool:
    try:
        return file_kind(content) == "csv" and _header_index(_lines(content)) is not None
    except (TabularError, csv.Error):
        return False


def read_inter_account(content: bytes, config: StatementConfig) -> ParsedDocument:
    try:
        lines = _lines(content)
    except csv.Error:
        raise TabularError("arquivo_invalido") from None
    header = _header_index(lines)
    if header is None:
        raise TabularError("formato_incompativel")
    balance_line = next(
        (
            (number, cells)
            for number, cells in lines[:header]
            if fold(cells[0] if cells else "") == "saldo"
        ),
        None,
    )
    if balance_line is None:
        raise TabularError("linhas_invalidas", [lines[header][0]])
    parsed: list[tuple[int, date, str, int, int]] = []
    invalid: list[int] = []
    try:
        expected = money(balance_line[1][1], ",")
    except (ValueError, IndexError, InvalidOperation):
        raise TabularError("linhas_invalidas", [balance_line[0]]) from None
    for number, cells in lines[header + 1 :]:
        if not any(cells):
            continue
        try:
            if len(cells) < 5 or any(cells[5:]) or not cells[1]:
                raise ValueError
            text = f"{cells[1]}: {cells[2]}" if cells[2] else cells[1]
            parsed.append(
                (
                    number,
                    parse_date(cells[0], "dd/mm/aaaa"),
                    text,
                    money(cells[3], ","),
                    money(cells[4], ","),
                )
            )
        except (ValueError, InvalidOperation, OverflowError):
            invalid.append(number)
    if invalid:
        raise TabularError("linhas_invalidas", invalid)
    if not parsed:
        raise TabularError("arquivo_vazio")
    if len(parsed) > MAX_ROWS:
        raise TabularError("arquivo_grande_demais")
    previous = balance_line[0]
    for number, _, _, amount, balance in parsed:
        if balance != expected:
            raise TabularError("saldo_quebrado", [previous, number])
        expected, previous = balance - amount, number
    rows = [
        NormalizedRow(
            posted_on=posted_on,
            amount_cents=amount,
            description_original=text,
            description_normalized=normalize_description(text),
        )
        for _, posted_on, text, amount, _ in parsed
        # Linha de valor zero não move o saldo e nem cabe num lançamento.
        if amount != 0
    ]
    return ParsedDocument(
        [
            replace(
                row,
                kind=kind_of(group, row.amount_cents),
                category_hint=_hint(group, row.description_original),
            )
            for row, group in zip(rows, classify_rows(rows, config), strict=True)
        ],
        NAMESPACE,
        PARSER_VERSION,
    )
