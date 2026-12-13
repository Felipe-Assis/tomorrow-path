"""Extratos de conta corrente de layout conhecido: reconhecimento, leitura e grupo de cada linha.

Contrato: docs/superpowers/specs/2026-12-12-extrato-conta-inter.md. Tudo aqui é determinístico e sem
I/O. A classificação parte do texto gravado ("Histórico: Contraparte"), para a prévia, a importação
e as transferências chegarem ao mesmo grupo. O que a tabela do banco não reconhece fica à vista.
"""

import hashlib
from collections import defaultdict
from collections.abc import Callable, Iterable, Sequence
from dataclasses import dataclass, replace
from datetime import date, timedelta

from pydantic import ValidationError

from core.imports import bb_account, inter_account
from core.imports.normalized import NormalizedRow
from core.imports.statement_groups import (
    CHOOSABLE,
    TRANSFERS,
    UNDETAILED_INVOICE,
    Choice,
    Group,
    LayoutKey,
    StatementConfig,
    key_of,
    split_text,
)
from core.imports.tabular import ParsedDocument, TabularError
from core.money.types import TransactionKind

RETURN_WINDOW = timedelta(days=3)


@dataclass(frozen=True, slots=True)
class Layout:
    key: LayoutKey
    namespace: str
    parser_version: str
    profile_name: str
    recognizes: Callable[[bytes], bool]
    read: Callable[[bytes], list[NormalizedRow]]
    table: Callable[[str, str, int, str | None], Group]

    @property
    def fingerprint(self) -> str:
        """O perfil não descreve colunas: a marca própria impede outra planilha de casar com ele."""
        return hashlib.sha256(self.namespace.encode()).hexdigest()


LAYOUTS: dict[LayoutKey, Layout] = {
    layout.key: layout
    for layout in (
        Layout(
            "inter_conta",
            inter_account.NAMESPACE,
            inter_account.PARSER_VERSION,
            "Extrato da conta Inter",
            inter_account.is_inter_account,
            inter_account.read_inter_account,
            inter_account.inter_table,
        ),
        Layout(
            "bb_conta",
            bb_account.NAMESPACE,
            bb_account.PARSER_VERSION,
            "Extrato da conta Banco do Brasil",
            bb_account.is_bb_account,
            bb_account.read_bb_account,
            bb_account.bb_table,
        ),
    )
}
NAMESPACES = tuple(layout.namespace for layout in LAYOUTS.values())
# Constantes do código, seguras dentro do SQL.
NAMESPACES_SQL = ", ".join(f"'{namespace}'" for namespace in NAMESPACES)


def detect(content: bytes) -> Layout | None:
    return next((layout for layout in LAYOUTS.values() if layout.recognizes(content)), None)


def statement_config(mapping: object) -> StatementConfig | None:
    if not isinstance(mapping, dict) or mapping.get("layout") not in LAYOUTS:
        return None
    try:
        return StatementConfig.model_validate(mapping)
    except ValidationError:
        raise TabularError("mapeamento_invalido") from None


def classify(text: str, amount_cents: int, config: StatementConfig) -> Group:
    history, party = (key_of(part) for part in split_text(text))
    group = LAYOUTS[config.layout].table(history, party, amount_cents, config.holder_name)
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
    _credited_pix(rows, groups)
    _returned_pix(rows, groups)
    return groups


def _credited_pix(rows: Sequence[NormalizedRow], groups: list[Group]) -> None:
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


def _returned_pix(rows: Sequence[NormalizedRow], groups: list[Group]) -> None:
    """Pix devolvido anula o original de mesmo valor, até 3 dias antes, se o par for único."""
    originals: dict[int, list[int]] = defaultdict(list)
    for index, (row, group) in enumerate(zip(rows, groups, strict=True)):
        if group is not Group.devolucao and key_of(row.description_original).startswith("pix"):
            originals[-row.amount_cents].append(index)
    options = {
        index: [
            item
            for item in originals[row.amount_cents]
            if timedelta(0) <= row.posted_on - rows[item].posted_on <= RETURN_WINDOW
        ]
        for index, (row, group) in enumerate(zip(rows, groups, strict=True))
        if group is Group.devolucao
    }
    claims: dict[int, int] = defaultdict(int)
    for found in options.values():
        for item in found:
            claims[item] += 1
    for index, found in options.items():
        if len(found) == 1 and claims[found[0]] == 1:
            groups[index] = groups[found[0]] = Group.devolvido


def kind_of(group: Group, amount_cents: int) -> TransactionKind:
    if group in TRANSFERS:
        return TransactionKind.transferencia
    # Devolução sem par: diminui o gasto, e nunca parece renda.
    if group is Group.estorno or (group is Group.devolucao and amount_cents > 0):
        return TransactionKind.estorno
    return TransactionKind.despesa if amount_cents < 0 else TransactionKind.receita


def _hint(group: Group, text: str) -> str | None:
    if group is Group.fatura:
        return UNDETAILED_INVOICE
    if group is Group.taxa:
        return "IOF" if key_of(text).startswith("iof") else "Taxas"
    return None


def read_statement(content: bytes, config: StatementConfig) -> ParsedDocument:
    layout = LAYOUTS[config.layout]
    rows = layout.read(content)
    return ParsedDocument(
        list(_with_kind(rows, classify_rows(rows, config))), layout.namespace, layout.parser_version
    )


def _with_kind(rows: Sequence[NormalizedRow], groups: Sequence[Group]) -> Iterable[NormalizedRow]:
    for row, group in zip(rows, groups, strict=True):
        yield replace(
            row,
            kind=kind_of(group, row.amount_cents),
            category_hint=_hint(group, row.description_original),
        )
