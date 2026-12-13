"""Extrato da conta corrente do Inter em CSV: leitura, conferência do saldo e tabela.

Contrato: docs/superpowers/specs/2026-12-12-extrato-conta-inter.md.
"""

import csv
import io
import re
from datetime import date
from decimal import InvalidOperation

from core.imports.normalized import NormalizedRow, normalize_description
from core.imports.statement_groups import Group, key_of
from core.imports.tabular import MAX_ROWS, TabularError, decode, file_kind, fold, money, parse_date

NAMESPACE = "csv:inter:conta"
PARSER_VERSION = "inter-conta-1"
HEADER = ["data lancamento", "historico", "descricao", "valor", "saldo"]
TITLE = "extrato conta corrente"


def inter_table(history: str, party: str, amount: int, holder: str | None) -> Group:
    out = amount < 0
    if (history, out) in (("pix enviado devolvido", False), ("pix recebido devolvido", True)):
        return Group.devolucao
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
    if history == "debito evento b3":
        return Group.investimento if out else Group.desconhecido
    if re.match(r"(debito b3 btb|juros|impostos?|(debito )?iof)\b", history):
        return Group.taxa if out else Group.desconhecido
    # "Débito B3" e "Crédito B3" valem inteiros: uma variação nova pode ser taxa ou provento.
    if history in ("debito b3", "credito b3") or re.search(
        r"^(aplicacao|resgate|vencimento)\b|\b(online td|tesouro direto|renda fixa)\b"
        # O banco corta este histórico em tamanhos diferentes.
        r"|\bconta global de inv",
        history,
    ):
        return Group.investimento
    if out and re.match(r"(pagamento|boleto|debito automatico|compra)\b", history):
        words = set(re.findall(r"\w+", f"{history} {party}"))
        if party.startswith("pagamento fatura") or (
            "fatura" in words and words & {"cartao", "inter"}
        ):
            return Group.fatura
        return Group.gasto
    return Group.desconhecido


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


def read_inter_account(content: bytes) -> list[NormalizedRow]:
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
    return [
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
