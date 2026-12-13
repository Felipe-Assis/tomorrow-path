"""Extratos de conta corrente de layout conhecido: reconhecimento, leitura e grupo de cada linha.

Contrato: docs/superpowers/specs/2026-12-12-extrato-conta-inter.md. Tudo aqui é determinístico e sem
I/O. A classificação parte do texto gravado ("Histórico: Contraparte"), para a prévia, a importação
e as transferências chegarem ao mesmo grupo. O que a tabela do banco não reconhece fica à vista.
"""

import hashlib
import re
from collections import defaultdict
from collections.abc import Callable, Hashable, Iterable, Mapping, Sequence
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
    return classify_returns(rows, config)[0]


def classify_returns(
    rows: Sequence[NormalizedRow], config: StatementConfig
) -> tuple[list[Group], dict[int, int]]:
    """Os grupos e, por devolução resolvida, a posição do Pix que ela anula."""
    groups = [classify(row.description_original, row.amount_cents, config) for row in rows]
    _credited_pix(rows, groups)
    pairs = _returned_pix(rows, groups)
    for index in (*pairs, *pairs.values()):
        groups[index] = Group.devolvido
    return groups, pairs


def forced_pairs(
    options: Mapping[int, Sequence[int]], same: Callable[[int], Hashable]
) -> dict[int, int]:
    """Liga cada chave a uma opção quando não há dúvida.

    Opções com o mesmo `same` são equivalentes: qualquer uma serve, desde que bastem para todos
    que só têm aquelas. O que elas consomem sai das opções dos demais.
    """
    left = {key: list(found) for key, found in options.items()}
    result: dict[int, int] = {}
    while True:
        sure: dict[Hashable, list[int]] = defaultdict(list)
        for key, found in left.items():
            kinds = {same(item) for item in found}
            if len(kinds) == 1:
                sure[kinds.pop()].append(key)
        used: set[int] = set()
        for keys in sure.values():
            found = left[keys[0]]
            if len(keys) > len(found):
                continue
            for key, item in zip(keys, found, strict=False):
                result[key] = item
                used.add(item)
                del left[key]
        if not used:
            return result
        left = {key: [i for i in found if i not in used] for key, found in left.items()}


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


def _returned_pix(rows: Sequence[NormalizedRow], groups: Sequence[Group]) -> dict[int, int]:
    """Pix devolvido anula o original de mesmo valor e contraparte, até 3 dias antes."""
    texts = [[key_of(part) for part in split_text(row.description_original)] for row in rows]
    originals: dict[int, list[int]] = defaultdict(list)
    for index, (row, group) in enumerate(zip(rows, groups, strict=True)):
        if group not in (Group.devolucao, Group.desconhecido) and texts[index][0].startswith("pix"):
            originals[-row.amount_cents].append(index)

    def fits(index: int, item: int) -> bool:
        history, party = texts[index]
        # No rejeitado, o banco escreve o motivo no lugar do nome.
        name = "" if history.startswith("pix - rejeitado") else party
        days = rows[index].posted_on - rows[item].posted_on
        return timedelta(0) <= days <= RETURN_WINDOW and (
            not name or not texts[item][1] or name == texts[item][1]
        )

    options = {
        index: [item for item in originals[row.amount_cents] if fits(index, item)]
        for index, (row, group) in enumerate(zip(rows, groups, strict=True))
        if group is Group.devolucao
    }
    return forced_pairs(
        options,
        lambda item: (
            rows[item].posted_on,
            rows[item].amount_cents,
            texts[item][1],
            groups[item],
        ),
    )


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
        return "IOF" if re.match(r"(debito )?iof\b", key_of(text)) else "Taxas"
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
