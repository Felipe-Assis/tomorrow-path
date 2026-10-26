import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from app.db import _MIGRATIONS, get_conn, init_db

SQL_ACCOUNT = (
    "INSERT INTO account(name, kind, currency, custodian, opening_balance_cents, opening_date)"
    " VALUES (?, ?, ?, ?, ?, ?)"
)


@pytest.fixture
def con(tmp_path):
    path = tmp_path / "money.db"
    init_db(path)
    with closing(get_conn(path)) as connection:
        yield connection


def table_names(con):
    rows = con.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()
    return {row[0] for row in rows}


def test_migration_applies_after_foundation_with_clean_foreign_keys(tmp_path):
    path = tmp_path / "money.db"
    migrations = [
        (1, Path("app/migrations/pending/foundation.sql").read_text(encoding="utf-8")),
        (2, Path("app/migrations/pending/money.sql").read_text(encoding="utf-8")),
    ]
    init_db(path, migrations=migrations)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert {
            "account",
            "category",
            "transaction",
            "transfer",
            "invoice",
            "installment_purchase",
            "installment",
        } <= table_names(con)
    # Rodar de novo não reaplica nada.
    init_db(path, migrations=migrations)


def test_no_investment_tables_yet(con):
    assert not {"asset", "position", "price", "investment_movement"} & table_names(con)


def test_initial_categories_are_seeded_in_portuguese(con):
    rows = con.execute(
        "SELECT id, name, type, parent_id FROM category WHERE archived_at IS NULL ORDER BY id"
    ).fetchall()
    names = {row["name"] for row in rows}
    assert {
        "Moradia",
        "Mercado",
        "Restaurantes",
        "Transporte",
        "Assinaturas",
        "Lazer",
        "Saúde",
        "Casa e manutenção",
        "Educação",
        "Presentes",
        "Taxas",
        "IOF",
    } <= names
    assert any(row["type"] == "receita" for row in rows)
    taxas = next(row for row in rows if row["name"] == "Taxas")
    iof = next(row for row in rows if row["name"] == "IOF")
    assert iof["parent_id"] == taxas["id"]
    assert iof["type"] == "despesa"


def test_account_accepts_investment_kind_usd_and_custodian(con):
    con.execute(SQL_ACCOUNT, ("Inter EUA", "investimento", "USD", "DriveWealth", 0, "2026-01-01"))
    con.execute(SQL_ACCOUNT, ("Carteira", "carteira", "BRL", None, 1000, "2026-01-01"))
    row = con.execute("SELECT kind, currency, custodian FROM account WHERE name = 'Inter EUA'")
    assert tuple(row.fetchone()) == ("investimento", "USD", "DriveWealth")
    for bad in [
        ("Euro", "corrente", "EUR", None, 0, "2026-01-01"),
        ("Tipo", "poupanca", "BRL", None, 0, "2026-01-01"),
    ]:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(SQL_ACCOUNT, bad)


def test_cents_columns_refuse_non_integers(con):
    con.execute(SQL_ACCOUNT, ("Conta", "corrente", "BRL", None, 0, "2026-01-01"))
    insert = (
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, review_state, source, content_key)"
        " VALUES (1, '2026-10-24', '2026-10', ?, 'despesa', 'x', 'X', 'pendente', 'manual', 'k')"
    )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (-109.15,))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_ACCOUNT, ("Meio", "corrente", "BRL", None, 0.5, "2026-01-01"))
    con.execute(insert, (-10915,))


def test_transaction_sign_follows_kind(con):
    con.execute(SQL_ACCOUNT, ("Conta", "corrente", "BRL", None, 0, "2026-01-01"))
    insert = (
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, review_state, source, content_key)"
        " VALUES (1, '2026-10-24', '2026-10', ?, ?, 'x', 'X', 'pendente', 'manual', 'k')"
    )
    for amount, kind in [(-100, "despesa"), (100, "receita"), (100, "estorno")]:
        con.execute(insert, (amount, kind))
    con.execute(insert, (-431280, "transferencia"))
    con.execute(insert, (431280, "transferencia"))
    for amount, kind in [(100, "despesa"), (-100, "receita"), (-100, "estorno"), (0, "despesa")]:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(insert, (amount, kind))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (-100, "gasto"))


def test_fitid_is_unique_per_account_and_namespace_only_while_active(con):
    con.execute(SQL_ACCOUNT, ("Conta", "corrente", "BRL", None, 0, "2026-01-01"))
    con.execute(SQL_ACCOUNT, ("Outra", "corrente", "BRL", None, 0, "2026-01-01"))
    insert = (
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, review_state, source, content_key,"
        " external_namespace, fitid, voided_at)"
        " VALUES (?, '2026-10-24', '2026-10', -100, 'despesa', 'x', 'X', 'pendente', 'ofx', 'k',"
        " ?, ?, ?)"
    )
    con.execute(insert, (1, "ofx:banco", "F1", None))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (1, "ofx:banco", "F1", None))
    con.execute(insert, (2, "ofx:banco", "F1", None))
    con.execute(insert, (1, "ofx:outro", "F1", None))
    con.execute(insert, (1, "ofx:banco", "F2", "2026-10-25T00:00:00Z"))
    con.execute(insert, (1, "ofx:banco", "F2", None))
    con.execute(insert, (1, None, None, None))
    con.execute(insert, (1, None, None, None))
    # FITID sem namespace nunca seria único (NULL é distinto no índice): o banco recusa.
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (1, None, "F3", None))


def test_invoice_is_unique_per_account_and_competence_month(con):
    con.execute(SQL_ACCOUNT, ("Nubank", "cartao", "BRL", None, 0, "2026-01-01"))
    insert = (
        "INSERT INTO invoice(account_id, competence_month, closes_on, due_on, statement_status)"
        " VALUES (1, ?, '2026-10-24', '2026-11-01', 'fechada')"
    )
    con.execute(insert, ("2026-10",))
    con.execute(insert, ("2026-11",))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, ("2026-10",))


def test_installment_is_unique_per_purchase_and_number(con):
    con.execute(SQL_ACCOUNT, ("Nubank", "cartao", "BRL", None, 0, "2026-01-01"))
    con.execute(
        "INSERT INTO installment_purchase(account_id, description, total_count, quality)"
        " VALUES (1, 'AMAZON MARKETPLACE', 3, 'informado')"
    )
    insert = (
        "INSERT INTO installment(purchase_id, number, expected_month, expected_amount_cents,"
        " quality, state) VALUES (1, ?, '2026-10', 15790, 'informado', 'prevista')"
    )
    con.execute(insert, (2,))
    con.execute(insert, (3,))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (2,))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (0,))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (4,))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("UPDATE installment SET number = 7 WHERE number = 3")
    con.execute(insert, (1,))


def test_transfer_needs_distinct_accounts_positive_amount_and_one_leg(con):
    con.execute(SQL_ACCOUNT, ("Conta", "corrente", "BRL", None, 0, "2026-01-01"))
    con.execute(SQL_ACCOUNT, ("Nubank", "cartao", "BRL", None, 0, "2026-01-01"))
    con.execute(
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, review_state, source, content_key)"
        " VALUES (1, '2026-11-01', '2026-11', -431280, 'transferencia', 'PAGAMENTO DE FATURA',"
        " 'PAGAMENTO DE FATURA', 'revisado', 'manual', 'k')"
    )
    insert = (
        "INSERT INTO transfer(from_account_id, to_account_id, amount_cents, out_transaction_id,"
        " in_transaction_id, kind, state) VALUES (?, ?, ?, ?, ?, 'pagamento_fatura', 'proposta')"
    )
    con.execute(insert, (1, 2, 431280, 1, None))
    for bad in [(1, 1, 431280, 1, None), (1, 2, -431280, 1, None), (1, 2, 431280, None, None)]:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(insert, bad)
    # Uma transação participa de no máximo uma transferência, em qualquer das pontas.
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (1, 2, 431280, 1, None))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(insert, (2, 1, 431280, None, 1))
    con.execute(
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, review_state, source, content_key)"
        " VALUES (2, '2026-11-01', '2026-11', 431280, 'transferencia', 'PAGAMENTO RECEBIDO',"
        " 'PAGAMENTO RECEBIDO', 'revisado', 'manual', 'k2')"
    )
    con.execute(insert, (2, 1, 431280, None, 2))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("UPDATE transfer SET out_transaction_id = 2 WHERE in_transaction_id = 2")
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("UPDATE transfer SET in_transaction_id = 1 WHERE out_transaction_id IS NULL")


def test_referenced_records_cannot_be_deleted(con):
    con.execute(SQL_ACCOUNT, ("Conta", "corrente", "BRL", None, 0, "2026-01-01"))
    con.execute(
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, review_state, source, content_key)"
        " VALUES (1, '2026-10-24', '2026-10', -100, 'despesa', 'x', 'X', 'pendente', 'manual', 'k')"
    )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("DELETE FROM account WHERE id = 1")
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("INSERT INTO category(name, type, parent_id) VALUES ('Órfã', 'despesa', 999)")


@pytest.mark.parametrize("month", ["2026-13", "2026-00", "2026-1", "202610"])
def test_month_columns_refuse_months_outside_01_to_12(con, month):
    con.execute(SQL_ACCOUNT, ("Nubank", "cartao", "BRL", None, 0, "2026-01-01"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
            " description_original, description_normalized, review_state, source, content_key)"
            " VALUES (1, '2026-10-24', ?, -100, 'despesa', 'x', 'X', 'pendente', 'manual', 'k')",
            (month,),
        )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "INSERT INTO invoice(account_id, competence_month, closes_on, due_on, statement_status)"
            " VALUES (1, ?, '2026-10-24', '2026-11-01', 'aberta')",
            (month,),
        )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count, quality,"
            " first_month) VALUES (1, 'AMAZON', 3, 'informado', ?)",
            (month,),
        )
    con.execute(
        "INSERT INTO installment_purchase(account_id, description, total_count, quality)"
        " VALUES (1, 'AMAZON', 3, 'informado')"
    )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "INSERT INTO installment(purchase_id, number, expected_month, expected_amount_cents,"
            " quality, state) VALUES (1, 1, ?, 15790, 'informado', 'prevista')",
            (month,),
        )
