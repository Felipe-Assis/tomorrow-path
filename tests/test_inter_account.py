"""Leitor e classificação do extrato da conta do Inter. Nomes e valores são inventados."""

from datetime import date

import pytest

from core.imports.account_statement import classify, classify_rows
from core.imports.account_statement import read_statement as read_inter_account
from core.imports.inter_account import is_inter_account
from core.imports.statement_groups import Choice, Group, StatementConfig
from core.imports.tabular import TabularError

HOLDER = "Fulano de Tal Exemplo"
CONFIG = StatementConfig(holder_name=HOLDER)


def brl(cents):
    sign, cents = "-" if cents < 0 else "", abs(cents)
    return f"{sign}{cents // 100:,}".replace(",", ".") + f",{cents % 100:02d}"


def statement(rows, *, final=100_000, balances=None):
    """Linhas (data, histórico, descrição, centavos), da mais nova para a mais antiga."""
    lines = [
        " Extrato Conta Corrente ",
        "Conta ;000000000",
        "Período ;01/01/2026 a 31/12/2026",
        f"Saldo ;{brl(final)}",
        "",
        "Data Lançamento;Histórico;Descrição;Valor;Saldo",
    ]
    balance = final
    for index, (day, history, description, cents) in enumerate(rows):
        shown = balances[index] if balances else balance
        lines.append(f"{day};{history};{description};{brl(cents)};{brl(shown)}")
        balance -= cents
    return ("\r\n".join(lines) + "\r\n").encode()


BASE = [
    ("10/10/2026", "Pix enviado ", "Loja Exemplo", -1_234_56),
    ("10/10/2026", "Pix enviado ", "Loja Exemplo", -1_234_56),
    ("09/10/2026", "Pix recebido", "FULANO DE  TAL EXEMPLO", 500_000),
    ("08/10/2026", "Juros", "", -100),
]


def test_reads_layout_and_keeps_identical_lines():
    content = statement(BASE)
    assert is_inter_account(content) and is_inter_account(b"\xef\xbb\xbf" + content)
    document = read_inter_account(content, CONFIG)
    assert document.namespace == "csv:inter:conta"
    assert [
        (r.posted_on, r.amount_cents, r.description_original, r.kind, r.category_hint)
        for r in document.rows
    ] == [
        (date(2026, 10, 10), -123456, "Pix enviado: Loja Exemplo", "despesa", None),
        (date(2026, 10, 10), -123456, "Pix enviado: Loja Exemplo", "despesa", None),
        (date(2026, 10, 9), 500000, "Pix recebido: FULANO DE  TAL EXEMPLO", "transferencia", None),
        (date(2026, 10, 8), -100, "Juros", "despesa", "Taxas"),
    ]


def test_other_spreadsheets_are_not_this_statement():
    assert not is_inter_account(b"Data;Descri\xc3\xa7\xc3\xa3o;Valor\n01/10/2026;Loja;-1,00\n")
    assert not is_inter_account(b"PK\x03\x04")
    without_title = statement(BASE).split(b"\r\n", 5)[5]
    assert not is_inter_account(without_title)


@pytest.mark.parametrize(
    "balances,lines",
    [([99_999, 0, 0, 0], [4, 7]), ([100_000, 223_456, 1, 0], [8, 9])],
)
def test_broken_balance_is_refused_with_the_lines(balances, lines):
    with pytest.raises(TabularError) as error:
        read_inter_account(statement(BASE, balances=balances), CONFIG)
    assert (error.value.code, error.value.line_numbers) == ("saldo_quebrado", lines)


def test_unreadable_line_is_refused_with_its_number():
    content = statement(BASE).replace(b"08/10/2026", b"32/10/2026")
    with pytest.raises(TabularError) as error:
        read_inter_account(content, CONFIG)
    assert (error.value.code, error.value.line_numbers) == ("linhas_invalidas", [10])


@pytest.mark.parametrize(
    "text,amount,group",
    [
        ("Pix enviado: fulano de tal exemplo", -1, Group.propria),
        ("Pix recebido: FULANO DE TAL EXEMPLO", 1, Group.propria),
        ("Pagamento efetuado: Fatura cartão Inter", -1, Group.fatura),
        ("Pagamento efetuado: Fatura Cartão Banco Fictício", -1, Group.fatura),
        ("Aplicação: CDB FICTICIO", -1, Group.investimento),
        ("Resgate: CDB FICTICIO", 1, Group.investimento),
        ("Débito B3: COMPRA", -1, Group.investimento),
        ("Credito B3: VENDA", 1, Group.investimento),
        ("Debito Online Td: TESOURO", -1, Group.investimento),
        ("Crédito Tesouro Direto: TESOURO", 1, Group.investimento),
        ("Renda Fixa: LCI", -1, Group.investimento),
        ("Vencimento: LCI", 1, Group.investimento),
        ("Conta Global de Investimento: REMESSA", -1, Group.investimento),
        ("Crédito Evento B3: DIVIDENDOS", 1, Group.rendimento),
        ("Credito B3 Btb: ALUGUEL", 1, Group.rendimento),
        ("Debito B3 Btb: TAXA", -1, Group.taxa),
        ("Juros", -1, Group.taxa),
        ("Imposto: IR", -1, Group.taxa),
        ("IOF", -1, Group.taxa),
        ("Crédito liberado: Pix No Crédito", 1, Group.pix_credito),
        ("Cashback: LOJA", 1, Group.estorno),
        ("Estorno: LOJA", 1, Group.estorno),
        ("Pix enviado: Pessoa Exemplo", -1, Group.gasto),
        ("Pix recebido: Pessoa Exemplo", 1, Group.entrada),
        ("Débito automático: ENERGIA", -1, Group.gasto),
        ("Pagamento efetuado: Fatura Internet", -1, Group.gasto),
        ("Boleto: CONDOMINIO", -1, Group.gasto),
        ("Compra no débito: MERCADO", -1, Group.gasto),
        ("Histórico novo: X", -1, Group.desconhecido),
        ("Histórico novo: X", 1, Group.desconhecido),
        # Sinal contrário ao da tabela não vira renda nem transferência em silêncio.
        ("Juros: SOBRE CAPITAL", 1, Group.desconhecido),
        ("Crédito liberado: EMPRESTIMO", 1, Group.desconhecido),
        ("Débito B3 Outro: X", -1, Group.desconhecido),
    ],
)
def test_classification_table(text, amount, group):
    assert classify(text, amount, CONFIG) is group


@pytest.mark.parametrize(
    "name",
    ["Beltrano de Tal Exemplo", "Fulano de Tal", "Fulano de Tal Exemplo Junior", "Tal Exemplo"],
)
def test_similar_name_is_another_person(name):
    assert classify(f"Pix enviado: {name}", -1, CONFIG) is Group.gasto


def test_without_holder_no_pix_is_own_account():
    assert classify(f"Pix enviado: {HOLDER}", -1, StatementConfig()) is Group.gasto


def test_choice_by_counterparty():
    config = StatementConfig(
        holder_name=HOLDER,
        choices={
            "previdencia ficticia": Choice.transferencia,
            "banco ficticio": Choice.fatura,
            "cdb ficticio": Choice.despesa,
        },
    )
    assert classify("Débito automático: Previdência Fictícia", -1, config) is Group.escolha
    assert classify("Pagamento efetuado: BANCO FICTICIO", -1, config) is Group.fatura
    assert classify("Aplicação: CDB Fictício", -1, config) is Group.gasto
    # A escolha não muda o que tem regra própria.
    assert classify("Estorno: Previdência Fictícia", 1, config) is Group.estorno
    assert classify("Débito automático: Previdência Fictícia II", -1, config) is Group.gasto


def test_pix_paid_with_card_credit_is_not_counted_again():
    rows = [
        ("10/10/2026", "Pix enviado", "Loja Exemplo", -5_000),
        ("10/10/2026", "Crédito liberado", "Pix no Crédito", 5_000),
        ("10/10/2026", "Pix enviado", "Outra Loja", -5_000),
        ("09/10/2026", "Pix enviado", "Loja Exemplo", -5_000),
    ]
    parsed = read_inter_account(statement(rows), CONFIG).rows
    groups = classify_rows(parsed, CONFIG)
    assert groups == [Group.pix_credito, Group.pix_credito, Group.gasto, Group.gasto]


@pytest.mark.parametrize(
    "text,amount,group",
    [
        (f"Pagamento efetuado: Pagamento Fatura - {HOLDER.upper()}", -1, Group.fatura),
        ("Pagamento efetuado: Empresa Exemplo", -1, Group.gasto),
        ("Debito Conta Global De Inv: 00001", -1, Group.investimento),
        ("Debito Conta Global De Inv", -1, Group.investimento),
        ("Credito Conta Global De Inv: 00002", 1, Group.investimento),
        ("Debito Iof Conta Global De Inv", -1, Group.taxa),
        ("Débito Evento B3: * Prov * Subscrição 10   ABCD13", -1, Group.investimento),
        ("Débito Evento B3: Abcd13", -1, Group.investimento),
        ("Crédito Evento B3: ABCD11", 1, Group.rendimento),
        ("Pix enviado devolvido: Loja", 1, Group.devolucao),
        ("Pix recebido devolvido: Loja", -1, Group.devolucao),
        ("Pix enviado devolvido: Loja", -1, Group.desconhecido),
    ],
)
def test_texts_seen_in_real_files(text, amount, group):
    assert classify(text, amount, CONFIG) is group


def test_returned_pix_and_iof_of_the_global_account():
    rows = [
        ("11/10/2026", "Pix enviado devolvido", "Loja", 500),
        ("10/10/2026", "Pix enviado", "Loja", -500),
        ("09/10/2026", "Debito Iof Conta Global De Inv", "", -30),
    ]
    document = read_inter_account(statement(rows), CONFIG)
    assert classify_rows(document.rows, CONFIG)[:2] == [Group.devolvido] * 2
    assert document.rows[2].category_hint == "IOF"
