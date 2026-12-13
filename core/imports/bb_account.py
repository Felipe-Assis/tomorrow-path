"""Extrato da conta corrente do Banco do Brasil em CSV, um arquivo por mês: leitura e tabela.

Contrato: docs/superpowers/specs/2026-12-12-extrato-conta-inter.md, seção Banco do Brasil.
"Detalhes" vem com data, hora e às vezes CNPJ antes do nome; o texto gravado fica só com o nome,
para regras e repetições enxergarem a mesma contraparte.
"""

import csv
import io
import re
from decimal import InvalidOperation

from core.imports.normalized import NormalizedRow, normalize_description
from core.imports.statement_groups import Group, clean, key_of
from core.imports.tabular import MAX_ROWS, TabularError, decode, file_kind, fold, money, parse_date

NAMESPACE = "csv:bb:conta"
PARSER_VERSION = "bb-conta-1"
COLUMNS = ("data", "lancamento", "detalhes", None, "valor", "tipo lancamento")
# O banco corta o nome aqui. Só um nome deste tamanho pode ser comparado pelo começo.
NAME_LIMIT = 25
_PREFIX = re.compile(
    r"^\d{2}/\d{2}(?:/\d{2,4})?\s+\d{2}:\d{2}(?::\d{2})?\s*"
    r"|^(?:\d{11}|\d{14}|\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2})\s+(?=\D)"
)
_RETURNED = ("pix - rejeitado", "pix-envio devolvido", "pix-recebimento devolvido")


def _is_header(cells: list[str]) -> bool:
    return len(cells) >= len(COLUMNS) and all(
        expected is None or fold(clean(cell)) == expected
        for cell, expected in zip(cells, COLUMNS, strict=False)
    )


def is_bb_account(content: bytes) -> bool:
    try:
        if file_kind(content) != "csv":
            return False
        text, _ = decode(content, None)
        return _is_header(next(csv.reader(io.StringIO(text, newline="")), []))
    except (TabularError, csv.Error):
        return False


def counterparty(details: str) -> str:
    text = clean(details)
    return _PREFIX.sub("", _PREFIX.sub("", text, count=1), count=1)


def read_bb_account(content: bytes) -> list[NormalizedRow]:
    try:
        reader = csv.reader(io.StringIO(decode(content, None)[0], newline=""))
        lines = [(reader.line_num, [cell.strip() for cell in cells]) for cells in reader]
    except csv.Error:
        raise TabularError("arquivo_invalido") from None
    if not lines or not _is_header(lines[0][1]):
        raise TabularError("formato_incompativel")
    rows: list[NormalizedRow] = []
    invalid: list[int] = []
    balance: int | None = None
    # Última linha em que o saldo fechou, para dizer entre quais linhas ele quebrou.
    checked = lines[0][0]
    broken: list[int] = []
    closed = False
    for number, cells in lines[1:]:
        if not any(cells):
            continue
        try:
            if len(cells) < len(COLUMNS) or closed:
                raise ValueError
            history, cents = clean(cells[1]), money(cells[4], ",")
            key = fold(history)
            if key == "saldo anterior" and balance is None:
                balance, checked = cents, number
                continue
            if balance is None or not history:
                raise ValueError
            if key in ("saldo do dia", "s a l d o"):
                # Depois de uma linha ilegível a soma já não vale; quem responde é ela.
                if balance != cents and not invalid and not broken:
                    broken = [checked, number]
                checked, closed = number, key == "s a l d o"
                continue
            if cents and fold(cells[5]) not in ("", "saida" if cents < 0 else "entrada"):
                raise ValueError
            posted_on = parse_date(cells[0], "dd/mm/aaaa")
        except (ValueError, InvalidOperation, OverflowError):
            invalid.append(number)
            continue
        balance += cents
        if cents:
            party = counterparty(cells[2])
            text = f"{history}: {party}" if party else history
            rows.append(
                NormalizedRow(
                    posted_on=posted_on,
                    amount_cents=cents,
                    description_original=text,
                    description_normalized=normalize_description(text),
                )
            )
    if invalid or not closed:
        raise TabularError("linhas_invalidas", invalid or [lines[-1][0]])
    if broken:
        raise TabularError("saldo_quebrado", broken)
    if not rows:
        raise TabularError("arquivo_vazio")
    if len(rows) > MAX_ROWS:
        raise TabularError("arquivo_grande_demais")
    return rows


def same_holder(party: str, holder: str | None) -> bool:
    """Nome inteiro igual, ou o começo dele quando o banco cortou no limite."""
    if holder is None or not party:
        return False
    name = key_of(holder)
    # Cortado logo depois de uma palavra, o espaço final some e sobra um caractere a menos.
    return party in (name, name[:NAME_LIMIT].rstrip()) or (
        len(party) >= NAME_LIMIT and name.startswith(party)
    )


def bb_table(history: str, party: str, amount: int, holder: str | None) -> Group:
    out = amount < 0
    if history.startswith("bb rende facil"):
        return Group.automatica
    if history in _RETURNED:
        return Group.devolucao if out == (history == _RETURNED[2]) else Group.desconhecido
    if history.startswith("pix"):
        if (history, out) not in (
            ("pix - enviado", True),
            ("pix - agendamento", True),
            ("pix - recebido", False),
        ):
            return Group.desconhecido
        if same_holder(party, holder):
            return Group.propria
        return Group.gasto if out else Group.entrada
    if re.match(r"(recebimentos diversos|ordem bancaria)\b", history):
        return Group.desconhecido if out else Group.entrada
    if history.startswith("estorno"):
        return Group.desconhecido if out else Group.estorno
    if re.match(r"(tarifa|juros|impostos?|iof)\b", history):
        return Group.taxa if out else Group.desconhecido
    if out and re.match(r"(pagamento|pagto|pgto|boleto|debito automatico|compra)\b", history):
        paying = not history.startswith("compra")
        if paying and re.search(r"\bfatura\b|\bcartao\b", f"{history} {party}"):
            return Group.fatura
        return Group.gasto
    return Group.desconhecido
