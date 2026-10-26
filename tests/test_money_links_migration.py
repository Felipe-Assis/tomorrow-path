"""Upgrade a partir da migração anterior, sem depender da numeração definitiva."""

import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db


def test_upgrade_preserves_rows_and_protects_purchase_and_iof(tmp_path):
    index = next(i for i, (_, file) in enumerate(_MIGRATIONS) if file.name == "money_links.sql")
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=[(v, f.read_text(encoding="utf-8")) for v, f in _MIGRATIONS[:index]])
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO account(name, kind, opening_date)"
            " VALUES('Sintético', 'cartao', '2026-01-01')"
        )
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count, quality)"
            " VALUES(1, 'Sintético', 3, 'estimado')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id, number, expected_month, expected_amount_cents,"
            " quality, state) VALUES(1, 3, '2026-12', 100, 'estimado', 'prevista')"
        )
        for value in (-1000, -43, -55):
            con.execute(
                "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents,"
                " kind, description_original, description_normalized, review_state,"
                " source, content_key)"
                " VALUES(1, '2026-10-20', '2026-10', ?, 'despesa',"
                " 'Sintético', 'SINTÉTICO', 'pendente', 'manual', 'k')",
                (value,),
            )
        con.execute("UPDATE [transaction] SET iof_of_id = 1 WHERE id = 2")
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 3
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE installment_purchase SET total_count = 2 WHERE id = 1")
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE [transaction] SET iof_of_id = 1 WHERE id = 3")
