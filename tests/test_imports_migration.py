"""Migração de importação (WP 1.2): `import_batch`, `import_row` e `import_upload` (03 §4.1)."""

import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db, write_tx
from app.services.imports import batches
from core.money.types import Source

SQL_ACCOUNT = (
    "INSERT INTO account(name, kind, currency, opening_balance_cents, opening_date)"
    " VALUES ('Inter', 'corrente', 'BRL', 0, '2026-01-01')"
)
SQL_BATCH = (
    "INSERT INTO import_batch(account_id, file_sha256, display_name, format, parser_version,"
    " namespace, state) VALUES (1, ?, 'extrato.ofx', 'ofx', 'v1', 'ofx:077', ?)"
)
SQL_ROW = (
    "INSERT INTO import_row(batch_id, row_number, posted_on, amount_cents, description_original,"
    " description_normalized, content_key, decision)"
    " VALUES (?, ?, '2026-10-20', -10915, 'STEAMGAMES.COM', 'STEAMGAMES.COM', 'k', ?)"
)


@pytest.fixture
def con(tmp_path):
    path = tmp_path / "imports.db"
    init_db(path)
    with closing(get_conn(path)) as connection:
        connection.execute(SQL_ACCOUNT)
        yield connection


def test_migration_follows_money_and_keeps_foreign_keys_clean(tmp_path):
    # Versão relativa: a numeração definitiva é do orquestrador no merge.
    versions = [version for version, _ in _MIGRATIONS]
    assert versions == list(range(1, len(versions) + 1))
    money_version = next(v for v, file in _MIGRATIONS if file.name == "money.sql")
    imports_version = next(v for v, file in _MIGRATIONS if file.name == "imports.sql")
    assert imports_version > money_version
    path = tmp_path / "imports.db"
    init_db(
        path,
        migrations=[
            (n, f.read_text(encoding="utf-8")) for n, f in _MIGRATIONS[: imports_version - 1]
        ],
    )
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        names = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
        assert {"import_batch", "import_row", "import_upload"} <= names
    init_db(path)


def test_upgrade_from_52_reserves_discarded_batch_ids_and_keeps_backup(tmp_path):
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n <= 52])
    with closing(get_conn(path)) as con, con:
        con.execute(SQL_ACCOUNT)
        con.execute(SQL_BATCH, ("a" * 64, "preview"))
        con.execute("INSERT INTO import_upload VALUES (1, X'00', 1)")
        con.execute("INSERT INTO job(kind,dedup_key,status) VALUES('import_parse','9','failed')")
    init_db(path)
    with closing(get_conn(path)) as con, write_tx(con):
        created = batches.create_preview(
            con, account_id=1, fmt=Source.ofx, display_name="novo.ofx", content=b"novo"
        )
        assert created.batch_id == -10
        assert [batch.id for batch in batches.list_batches(con)] == [-10, 1]
        assert batches.get_batch(con, 1).revision == 1
        upload = con.execute("SELECT content FROM import_upload WHERE batch_id=1").fetchone()
        assert upload[0] == b"\0"
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
    with closing(sqlite3.connect(path.with_suffix(".bak-v52"))) as backup:
        assert backup.execute("PRAGMA user_version").fetchone()[0] == 52
        assert backup.execute("SELECT count(*) FROM import_batch").fetchone()[0] == 1


def test_job_and_batch_ids_cannot_exceed_javascript_precision(con):
    maximum = 2**53 - 1
    con.execute("INSERT INTO job(id,kind,dedup_key,status) VALUES(?,'x','x','failed')", (maximum,))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("INSERT INTO job(kind,dedup_key,status) VALUES('x','y','failed')")
    con.execute(
        "INSERT INTO import_batch(id, account_id, file_sha256, display_name, format,"
        " parser_version, namespace, state) VALUES (?, 1, ?, 'a.ofx', 'ofx', 'v1', 'n', 'preview')",
        (maximum, "a" * 64),
    )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_BATCH, ("b" * 64, "preview"))


def test_batch_state_and_format_are_closed_sets(con):
    con.execute(SQL_BATCH, ("a" * 64, "preview"))
    for state in ("committed", "undone", "failed"):
        con.execute(SQL_BATCH, ("b" * 64, state))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_BATCH, ("c" * 64, "aplicado"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "INSERT INTO import_batch(account_id, file_sha256, display_name, format,"
            " parser_version, namespace, state)"
            " VALUES (1, 'd', 'x', 'txt', 'v1', 'n', 'preview')"
        )


def test_card_statement_columns_are_additive_and_validate_json(con):
    con.execute(SQL_BATCH, ("e" * 64, "preview"))
    row = con.execute(
        "SELECT card_statement_json, card_statement_undo_json FROM import_batch"
    ).fetchone()
    assert tuple(row) == (None, None)
    for column in ("card_statement_json", "card_statement_undo_json"):
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(f"UPDATE import_batch SET {column}='invalid json'")
    assert con.execute("PRAGMA foreign_key_check").fetchall() == []


def test_row_is_unique_per_batch_and_number_with_closed_decisions(con):
    con.execute(SQL_BATCH, ("a" * 64, "preview"))
    con.execute(SQL_ROW, (1, 1, "nova"))
    con.execute(SQL_ROW, (1, 2, "duplicata"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_ROW, (1, 1, "nova"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_ROW, (1, 3, "talvez"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_ROW, (99, 1, "nova"))


def test_row_money_is_integer_cents_and_effect_is_closed(con):
    con.execute(SQL_BATCH, ("a" * 64, "preview"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "INSERT INTO import_row(batch_id, row_number, posted_on, amount_cents,"
            " description_original, description_normalized, content_key, decision)"
            " VALUES (1, 1, '2026-10-20', -109.15, 'x', 'X', 'k', 'nova')"
        )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(
            "INSERT INTO import_row(batch_id, row_number, posted_on, amount_cents,"
            " description_original, description_normalized, content_key, decision, effect)"
            " VALUES (1, 1, '2026-10-20', -10915, 'x', 'X', 'k', 'nova', 'apagar')"
        )


def test_upload_belongs_to_one_batch_and_batch_cannot_be_deleted_with_rows(con):
    con.execute(SQL_BATCH, ("a" * 64, "preview"))
    con.execute("INSERT INTO import_upload(batch_id, content, size_bytes) VALUES (1, X'00', 1)")
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("INSERT INTO import_upload(batch_id, content, size_bytes) VALUES (1, X'00', 1)")
    con.execute(SQL_ROW, (1, 1, "nova"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("DELETE FROM import_batch WHERE id = 1")
