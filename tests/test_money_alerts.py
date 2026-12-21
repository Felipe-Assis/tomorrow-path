"""F-45: alertas pontuais do fechamento, com fixture sintética (01 F-45; R01 §4.2)."""

import sqlite3
from contextlib import closing

import pytest

from core.money.alerts import month_alerts

SCHEMA = """CREATE TABLE account(id INTEGER PRIMARY KEY, currency TEXT NOT NULL);
INSERT INTO account VALUES (1,'BRL'), (2,'USD');
CREATE TABLE [transaction](id INTEGER PRIMARY KEY, account_id INTEGER, posted_on TEXT,
competence_month TEXT, amount_cents INTEGER, kind TEXT, description_normalized TEXT,
installment_id INTEGER, voided_at TEXT);"""


@pytest.fixture
def con():
    with closing(sqlite3.connect(":memory:")) as connection:
        connection.row_factory = sqlite3.Row
        connection.executescript(SCHEMA)
        yield connection


def add(con, month, day, cents, name="NETFLIX", *, account=1, kind="despesa", **extra):
    con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_normalized,installment_id,voided_at) VALUES(?,?,?,?,?,?,?,?)",
        (
            account,
            f"{month}-{day:02d}",
            month,
            -cents,
            kind,
            name,
            extra.get("installment_id"),
            extra.get("voided_at"),
        ),
    )


def test_sem_lancamentos_nao_ha_alerta(con):
    assert month_alerts(con, "2026-10") == []


def test_cobranca_duplicada_dentro_de_tres_dias(con):
    add(con, "2026-10", 5, 4490)
    add(con, "2026-10", 7, 4490)
    [alert] = month_alerts(con, "2026-10")
    assert alert.kind == "cobranca_duplicada"
    assert alert.message == "Netflix cobrou duas vezes R$ 44,90, em 05/10 e 07/10."


@pytest.mark.parametrize("account,symbol", [(1, "R$"), (2, "US$")], ids=["brl", "usd"])
def test_par_respondido_como_diferente_nao_vira_alerta(con, account, symbol):
    for day in (5, 6, 7):
        add(con, "2026-10", day, 4490, account=account)
    [alert] = month_alerts(con, "2026-10", frozenset({(1, 2)}))
    assert alert.message == f"Netflix cobrou duas vezes {symbol} 44,90, em 06/10 e 07/10."


@pytest.mark.parametrize(
    "second",
    [
        dict(day=9, cents=4490),  # 4 dias depois
        dict(day=6, cents=4491),  # valor diferente
        dict(day=6, cents=4490, account=2),  # outra conta
        dict(day=6, cents=4490, installment_id=7),  # parcela
        dict(day=6, cents=4490, voided_at="2026-10-06"),  # anulado
        dict(day=6, cents=4490, kind="transferencia"),
    ],
    ids=["longe", "valor", "conta", "parcela", "anulado", "transferencia"],
)
def test_nao_e_duplicada(con, second):
    add(con, "2026-10", 5, 4490)
    add(con, "2026-10", **second)
    assert month_alerts(con, "2026-10") == []


@pytest.mark.parametrize("account,symbol", [(1, "R$"), (2, "US$")], ids=["brl", "usd"])
def test_assinatura_que_subiu(con, account, symbol):
    add(con, "2026-08", 5, 3990, account=account)
    add(con, "2026-09", 5, 3990, account=account)
    add(con, "2026-10", 5, 4490, account=account)
    [alert] = month_alerts(con, "2026-10")
    assert alert.kind == "assinatura_subiu"
    assert alert.message == f"Netflix subiu de {symbol} 39,90 para {symbol} 44,90."


def test_virada_de_ano_e_milhar(con):
    add(con, "2025-11", 5, 100000, "SPOTIFY")
    add(con, "2025-12", 5, 100000, "SPOTIFY")
    add(con, "2026-01", 5, 123456, "SPOTIFY")
    [alert] = month_alerts(con, "2026-01")
    assert alert.message == "Spotify subiu de R$ 1.000,00 para R$ 1.234,56."


@pytest.mark.parametrize(
    "history",
    [
        [(9, 3990), (10, 4490)],  # só um mês anterior
        [(8, 3990), (9, 4190)],  # histórico instável (e mês atual igual ao anterior)
        [(8, 3990), (9, 3990), (10, 3990)],  # sem aumento
        [(8, 3990), (9, 3990), (10, 3500)],  # caiu
    ],
    ids=["um-mes", "instavel", "igual", "caiu"],
)
def test_nao_e_assinatura_que_subiu(con, history):
    for month, cents in history:
        add(con, f"2026-{month:02d}", 5, cents)
    assert month_alerts(con, "2026-10") == []


def test_dois_valores_no_mes_nao_vira_aumento(con):
    add(con, "2026-08", 5, 3990)
    add(con, "2026-09", 5, 3990)
    add(con, "2026-10", 5, 4490)
    add(con, "2026-10", 20, 1000)
    assert month_alerts(con, "2026-10") == []


def test_parcela_nao_e_assinatura(con):
    add(con, "2026-08", 5, 3990, installment_id=1)
    add(con, "2026-09", 5, 3990, installment_id=1)
    add(con, "2026-10", 5, 4490, installment_id=1)
    assert month_alerts(con, "2026-10") == []
