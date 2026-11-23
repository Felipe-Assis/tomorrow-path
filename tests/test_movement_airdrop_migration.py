"""Upgrade do tipo `airdrop`: a tabela é reconstruída; só banco descartável e dados sintéticos."""

import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db

NAME = "movement_airdrop.sql"
INSERT = (
    "INSERT INTO investment_movement(id, account_id, asset_id, posted_on, kind, quantity,"
    " amount_cents, brl_quality, linked_movement_id, external_namespace, external_id, batch_key)"
    " VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
)
# id, ativo, data, tipo, quantidade, centavos, qualidade, ligação, fonte, id externo, lote
ROWS = [
    (1, 1, "2026-09-30", "rendimento", "0.000012345678901234", 21, "medido", None)
    + ("okx:csv:funding", "yield:2026-09-30:ETH", "okx-funding"),
    (2, 1, "2026-08-02", "rendimento", "10", 0, "medido", None)
    + ("okx:csv:funding", "90000000002", "okx-funding"),
    (3, 1, "2026-08-03", "rendimento", "2.5", None, None, None)
    + ("okx:csv:funding", "90000000003", "okx-funding"),
    # Rendimento de outras fontes não é airdrop, mesmo sem o prefixo `yield:`.
    (4, 1, "2026-10-01", "rendimento", "0.03", None, None, None)
    + ("okx:api:funding", "2026-10-01:ETH:rendimento:daily", "okx:api:funding"),
    (5, 1, "2026-10-02", "rendimento", None, 4210, "medido", None)
    + ("b3-consolidado", "provento-1", "b3-consolidado:2026-10"),
    (6, 1, "2026-10-02", "imposto_retido", None, -631, "medido", 5) + (None, None, None),
    (7, None, "2026-09-01", "entrada_de_dinheiro", None, 50000, "medido", None)
    + ("okx:csv:funding", "90000000004", "okx-funding"),
]
AFTER = {1: "rendimento", 2: "airdrop", 3: "airdrop", 4: "rendimento", 5: "rendimento"}


@pytest.fixture
def upgraded(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == NAME)
    previous = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    path = tmp_path / "airdrop.db"
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO account(name, kind, currency, custodian, opening_date)"
            " VALUES ('OKX', 'investimento', 'BRL', 'OKX', '2026-01-01')"
        )
        con.execute(
            "INSERT INTO asset(name, kind, market, symbol, quote_currency, price_source)"
            " VALUES ('ETH', 'cripto', 'okx', 'ETH', 'USDT', 'okx')"
        )
        asset = con.execute("SELECT id FROM asset WHERE symbol = 'ETH'").fetchone()[0]
        con.executemany(INSERT, [(r[0], asset if r[1] else None, *r[2:]) for r in ROWS])
        before = [tuple(r) for r in con.execute("SELECT * FROM investment_movement ORDER BY id")]
        schema = {
            row["name"]
            for row in con.execute(
                "SELECT name FROM sqlite_master WHERE tbl_name = 'investment_movement'"
            )
        }
    init_db(path)
    init_db(path)
    return path, version, before, schema


def test_airdrop_upgrade_converts_only_received_from_the_okx_file(upgraded):
    path, version, before, schema = upgraded
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        rows = [tuple(r) for r in con.execute("SELECT * FROM investment_movement ORDER BY id")]
        kind = [d[0] for d in con.execute("SELECT * FROM investment_movement").description].index(
            "kind"
        )
        assert {row[0]: row[kind] for row in rows if row[0] in AFTER} == AFTER
        # Fora o tipo, nenhuma coluna de nenhuma linha muda: nem valor, nem ID, nem data.
        for old, new in zip(before, rows, strict=True):
            assert old[:kind] + old[kind + 1 :] == new[:kind] + new[kind + 1 :]
            assert new[kind] == AFTER.get(old[0], old[kind])
        assert {
            row["name"]
            for row in con.execute(
                "SELECT name FROM sqlite_master WHERE tbl_name = 'investment_movement'"
            )
        } == schema
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert con.execute("PRAGMA foreign_keys").fetchone()[0] == 1


def test_airdrop_upgrade_keeps_constraints_and_backs_up_first(upgraded):
    path, version, before, _ = upgraded
    with closing(sqlite3.connect(path.with_suffix(f".bak-v{version - 1}"))) as backup:
        # A cópia de antes da reconstrução guarda as linhas com o tipo antigo.
        assert backup.execute(
            "SELECT count(*) FROM investment_movement WHERE kind = 'rendimento'"
        ).fetchone()[0] == sum(row[4] == "rendimento" for row in before)
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO investment_movement(account_id, posted_on, kind, quantity)"
            " VALUES (1, '2026-11-01', 'airdrop', '1')"
        )
        for sql in (
            "INSERT INTO investment_movement(account_id, posted_on, kind)"
            " VALUES (1, '2026-11-01', 'brinde')",
            # ID externo repetido na mesma conta e fonte continua recusado.
            "INSERT INTO investment_movement(account_id, posted_on, kind, external_namespace,"
            " external_id) VALUES (1, '2026-11-01', 'airdrop', 'okx:csv:funding', '90000000002')",
            "INSERT INTO investment_movement(account_id, posted_on, kind, amount_cents)"
            " VALUES (1, '2026-11-01', 'airdrop', 100)",
            "INSERT INTO investment_movement(account_id, posted_on, kind, linked_movement_id)"
            " VALUES (1, '2026-11-01', 'imposto_retido', 999)",
        ):
            with pytest.raises(sqlite3.IntegrityError):
                con.execute(sql)
