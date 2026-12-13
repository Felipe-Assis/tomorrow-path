"""Leitor e classificação do extrato do Banco do Brasil. Nomes e valores são inventados."""

from datetime import date

import pytest

from core.imports.account_statement import classify, classify_rows, detect, read_statement
from core.imports.statement_groups import Group, StatementConfig
from core.imports.tabular import TabularError
from tests.test_inter_account import brl

HOLDER = "Fulano Ficticio de Tal Exemplo"
CONFIG = StatementConfig(layout="bb_conta", holder_name=HOLDER)
CUT = HOLDER[:25]


def bb_statement(rows, *, opening=100_000, final=None, daily=True):
    """Linhas (data, lançamento, detalhes, centavos), da mais antiga para a mais nova."""
    lines = [["Data", "Lançamento", "Detalhes", "N° documento", "Valor", "Tipo Lançamento"]]
    lines.append(["31/12/2025", "Saldo Anterior", "", "", brl(opening), ""])
    balance = opening
    for index, (day, history, details, cents) in enumerate(rows):
        kind = "Saída" if cents < 0 else "Entrada"
        lines.append([day, history, details, str(10801 + index), brl(cents), kind])
        balance += cents
        if daily and (index + 1 == len(rows) or rows[index + 1][0] != day):
            lines.append([day, "Saldo do dia", "", "", brl(balance), ""])
    lines.append(["31/01/2026", "S A L D O", "", "", brl(balance if final is None else final), ""])
    text = "\r\n".join(",".join(f'"{cell}"' for cell in line) for line in lines)
    return (text + "\r\n").encode("cp1252")


ROWS = [
    ("08/01/2026", "Pix - Enviado", f"08/01 07:51 {CUT}", -250_000),
    ("08/01/2026", "BB Rende Fácil", "Rende Facil", 250_000),
    ("09/01/2026", "Pix - Recebido", "09/01 10:00 00000000000000 EMPRESA FICTICIA", 7_000),
    ("09/01/2026", "Pix - Enviado", "", -300),
]


def test_reads_cp1252_without_balance_lines():
    content = bb_statement(ROWS)
    layout = detect(content)
    assert layout is not None and layout.key == "bb_conta"
    document = read_statement(content, CONFIG)
    assert document.namespace == "csv:bb:conta"
    assert [
        (r.posted_on, r.amount_cents, r.description_original, r.kind) for r in document.rows
    ] == [
        (date(2026, 1, 8), -250_000, f"Pix - Enviado: {CUT}", "transferencia"),
        (date(2026, 1, 8), 250_000, "BB Rende Fácil: Rende Facil", "transferencia"),
        (date(2026, 1, 9), 7_000, "Pix - Recebido: EMPRESA FICTICIA", "receita"),
        (date(2026, 1, 9), -300, "Pix - Enviado", "despesa"),
    ]


@pytest.mark.parametrize(
    "content,code,lines",
    [
        (bb_statement(ROWS, final=1), "saldo_quebrado", [8, 9]),
        (bb_statement(ROWS, final=1, daily=False), "saldo_quebrado", [2, 7]),
        (bb_statement(ROWS).replace(b'"08/01/2026"', b'"08/13/2026"', 1), "linhas_invalidas", [3]),
        # Sem a linha final, o arquivo pode ter sido cortado.
        (bb_statement(ROWS).rsplit(b'"31/01/2026"', 1)[0], "linhas_invalidas", [8]),
    ],
)
def test_file_that_does_not_close_is_refused(content, code, lines):
    with pytest.raises(TabularError) as error:
        read_statement(content, CONFIG)
    assert (error.value.code, error.value.line_numbers) == (code, lines)


@pytest.mark.parametrize(
    "holder,party,own",
    [
        (HOLDER, HOLDER, True),
        (HOLDER, CUT.upper(), True),
        # Abaixo do limite de corte, só o nome inteiro.
        (HOLDER, HOLDER[:20], False),
        (HOLDER, "Beltrano Ficticio de Tal Ex", False),
        ("Fulano Curto", "Fulano Curto", True),
        ("Fulano Curto", "Fulano", False),
        # O corte caiu num espaço, que some.
        ("Fulano Ficticia de Talles Exemplo", "Fulano Ficticia de Talles", True),
        ("Fulano Ficticio de Tales Exemplo", "Fulano Ficticio de Tales", True),
        (HOLDER, "", False),
    ],
)
def test_holder_name_cut_by_the_bank(holder, party, own):
    config = StatementConfig(layout="bb_conta", holder_name=holder)
    text = f"Pix - Enviado: {party}" if party else "Pix - Enviado"
    assert classify(text, -1, config) is (Group.propria if own else Group.gasto)


@pytest.mark.parametrize(
    "text,amount,group",
    [
        ("Pix - Agendamento: PESSOA EXEMPLO", -1, Group.gasto),
        (f"Pix - Agendamento: {CUT}", -1, Group.propria),
        ("BB Rende Fácil", -1, Group.automatica),
        ("Pix - Rejeitado", 1, Group.devolucao),
        ("Pix-Recebimento devolvido", -1, Group.devolucao),
        ("Pix - Rejeitado", -1, Group.desconhecido),
        ("Pagto cartão crédito", -1, Group.fatura),
        ("Compra com Cartão: LOJA", -1, Group.gasto),
        ("Tarifa Pacote de Serviços", -1, Group.taxa),
        ("Lançamento novo", 1, Group.desconhecido),
        ("Recebimentos Diversos: ORGAO EXEMPLO", 1, Group.entrada),
        ("Ordem Bancária: ORGAO EXEMPLO", 1, Group.entrada),
        ("Ordem Bancária: ORGAO EXEMPLO", -1, Group.desconhecido),
    ],
)
def test_classification_table(text, amount, group):
    assert classify(text, amount, CONFIG) is group


def groups_of(rows):
    return classify_rows(read_statement(bb_statement(rows), CONFIG).rows, CONFIG)


def test_returned_pix_cancels_the_original():
    assert (
        groups_of(
            [
                ("05/01/2026", "Pix - Enviado", "05/01 10:00 PESSOA A", -1_000),
                ("08/01/2026", "Pix - Rejeitado", "", 1_000),
                ("08/01/2026", "Pix - Recebido", "08/01 10:00 PESSOA B", 2_000),
                ("08/01/2026", "Pix-Recebimento devolvido", "", -2_000),
            ]
        )
        == [Group.devolvido] * 4
    )


def test_equivalent_originals_are_cancelled_by_quantity():
    own = ("05/01/2026", "Pix - Enviado", f"05/01 10:00 {CUT}", -4_500)
    # O banco mostra a rejeição antes dos envios, com o motivo no lugar do nome.
    rejected = ("05/01/2026", "Pix - Rejeitado", "TEMPO EXCEDIDO NA INSTITUI", 4_500)
    found = groups_of([rejected] * 4 + [own] * 5)
    assert found == [Group.devolvido] * 8 + [Group.propria]
    # Mais devoluções do que envios: não dá para saber qual sobra.
    assert Group.devolvido not in groups_of([rejected] * 2 + [own])


def test_returned_pix_without_single_match_goes_to_review():
    sent = ("05/01/2026", "Pix - Enviado", "05/01 10:00 PESSOA A", -1_000)
    other = ("05/01/2026", "Pix - Enviado", "05/01 11:00 PESSOA B", -1_000)
    returned = ("06/01/2026", "Pix-Envio devolvido", "", 1_000)
    assert groups_of([sent, other, returned]) == [Group.gasto, Group.gasto, Group.devolucao]
    late = ("09/01/2026", *returned[1:])
    assert groups_of([sent, late]) == [Group.gasto, Group.devolucao]


def test_returned_pix_with_a_name_only_cancels_that_person():
    first = ("05/01/2026", "Pix - Enviado", "05/01 10:00 PESSOA A", -1_000)
    second = ("05/01/2026", "Pix - Enviado", "05/01 11:00 PESSOA B", -1_000)
    named = ("06/01/2026", "Pix-Envio devolvido", "06/01 10:00 PESSOA B", 1_000)
    assert groups_of([first, named]) == [Group.gasto, Group.devolucao]
    assert groups_of([first, second, named]) == [Group.gasto, Group.devolvido, Group.devolvido]
    # A devolução com nome leva o Pix dela, e a outra fica com o único que sobrou.
    unnamed = ("06/01/2026", "Pix-Envio devolvido", "", 1_000)
    assert groups_of([first, second, unnamed, named]) == [Group.devolvido] * 4
