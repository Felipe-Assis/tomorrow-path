import importlib
import sqlite3
from contextlib import closing
from datetime import date

import pytest
from fastapi import HTTPException

from app.db import _MIGRATIONS, get_conn, init_db
from app.services.investments import apply_batch, valuation
from tests.test_okx_csv import csv_rows, encode_rows, sample


@pytest.fixture
def con(tmp_path):
    path = tmp_path / "okx.db"
    init_db(path)
    with closing(get_conn(path)) as connection:
        connection.execute(
            "INSERT INTO account(name, kind, currency, custodian, opening_date)"
            " VALUES ('OKX', 'investimento', 'BRL', 'OKX', '2026-01-01')"
        )
        connection.commit()
        yield connection


def import_file(con, data, account_id=1):
    service = importlib.import_module("app.services.imports.okx")
    return service.import_okx(con, account_id=account_id, content=data)


def test_imports_both_files_idempotently_and_staking_never_changes_guardado(con, caplog):
    for _ in range(2):
        for source in ("funding", "trading"):
            data = sample(source).replace(
                b"UID:000000000000000000", b"UID:uid-sintetico-descartado"
            )
            import_file(con, data)
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == 12
    assert con.execute("SELECT COUNT(*) FROM position").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM okx_import_record").fetchone()[0] == 16
    summary = valuation.summary(con, on=date(2026, 10, 1))
    assert summary.total.guardado_cents == 40000
    assert "UID" not in str(list(con.iterdump()))
    assert "uid-sintetico-descartado" not in str(list(con.iterdump()))
    assert caplog.text == ""


def test_overlapping_yield_files_merge_ids_before_daily_aggregation(con):
    rows = csv_rows("funding")
    first = rows[2].copy()
    second = first.copy()
    second[0], second[3], second[7] = "9000000000000000003", "0.000000000000000001", "0.02"
    import_file(con, encode_rows(rows[:2] + [first]))
    import_file(con, encode_rows(rows[:2] + [second, first]))
    import_file(con, encode_rows(rows[:2] + [first]))
    movements = con.execute("SELECT quantity, amount_cents FROM investment_movement").fetchall()
    assert [tuple(row) for row in movements] == [("0.000012345678901235", 23)]
    assert con.execute("SELECT COUNT(*) FROM okx_import_record").fetchone()[0] == 2


def test_overlapping_partial_fills_do_not_duplicate_order_or_drop_old_fills(con):
    rows = csv_rows("trading")
    extra = [row.copy() for row in rows[2:4]]
    extra[0][0], extra[1][0] = "90000000000000000003", "90000000000000000004"
    import_file(con, encode_rows(rows[:4]))
    import_file(con, encode_rows(rows[:4] + extra))
    import_file(con, encode_rows(rows[:4]))
    actual = con.execute(
        "SELECT external_id, quantity, amount_cents, fee_cents FROM investment_movement"
    ).fetchall()
    assert [tuple(row) for row in actual] == [("9000000000000000002", "0.001998", 119880, -120)]


def test_conflicting_id_rolls_back_new_records_and_leaves_previous_movements(con):
    rows = csv_rows("funding")
    import_file(con, encode_rows(rows[:3]))
    before = list(con.iterdump())
    rows[2][3] = "100"
    with pytest.raises(ValueError) as error:
        import_file(con, encode_rows(rows[:2] + rows[3:] + [rows[2]]))
    assert error.value.code == "okx_id_conflict"
    assert list(con.iterdump()) == before


def test_failure_during_movement_insert_rolls_back_ledger_and_movements(con):
    con.execute(
        "CREATE TRIGGER fail_okx BEFORE INSERT ON investment_movement"
        " WHEN NEW.kind = 'entrada_de_dinheiro'"
        " BEGIN SELECT RAISE(ABORT, 'synthetic failure'); END"
    )
    con.commit()
    with pytest.raises(sqlite3.IntegrityError):
        import_file(con, sample("funding"))
    assert con.execute("SELECT COUNT(*) FROM okx_import_record").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == 0
    assert con.execute("SELECT COUNT(*) FROM asset").fetchone()[0] == 2


def test_records_are_scoped_by_account_and_source(con):
    con.execute(
        "INSERT INTO account(name, kind, currency, custodian, opening_date)"
        " VALUES ('Outra OKX', 'investimento', 'BRL', 'OKX', '2026-01-01')"
    )
    con.commit()
    for account_id in (1, 2):
        import_file(con, sample("funding"), account_id)
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == 20


def test_received_is_stored_as_airdrop_outside_yield_and_guardado(con, caplog):
    import_file(con, sample("funding"))
    rows = con.execute(
        "SELECT kind, quantity, amount_cents, external_id FROM investment_movement"
        " WHERE kind IN ('airdrop', 'rendimento') ORDER BY kind, external_id"
    ).fetchall()
    assert [tuple(row) for row in rows] == [
        ("airdrop", "10", 0, "90000000002"),
        ("rendimento", "0.000012345678901234", 21, "yield:2026-09-30:ETH"),
        ("rendimento", "0.42", None, "yield:2026-09-30:XYZ"),
    ]
    assert valuation.summary(con, on=date(2026, 10, 1)).total.guardado_cents == 40000
    assert caplog.text == ""


def test_crypto_deposit_is_event_without_contribution_or_invented_position(con):
    rows = csv_rows("funding")
    rows[2][2] = "Deposit"
    result = import_file(con, encode_rows(rows[:3]))
    assert "entrada sem valor em reais" in result.warnings
    total = valuation.summary(con, on=date(2026, 10, 1)).total
    assert total.guardado_cents is None
    assert total.guardado_reason == "sem_movimentacao"
    assert total.rendeu_cents is None
    assert con.execute("SELECT kind FROM investment_movement").fetchone()[0] == "evento"
    assert con.execute("SELECT COUNT(*) FROM position").fetchone()[0] == 0


def test_okx_migration_upgrades_previous_version_and_preserves_data(tmp_path):
    okx = next(n for n, file in _MIGRATIONS if file.name == "okx_imports.sql")
    previous = [(n, file.read_text(encoding="utf-8")) for n, file in _MIGRATIONS if n < okx]
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO account(name, kind, opening_date)"
            " VALUES ('OKX', 'investimento', '2026-01-01')"
        )
        con.commit()
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("SELECT COUNT(*) FROM account").fetchone()[0] == 1
        assert con.execute("SELECT COUNT(*) FROM okx_import_record").fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM asset").fetchone()[0] == 2


def test_external_transaction_option_requires_active_transaction(con):
    with pytest.raises(ValueError):
        apply_batch(con, account_id=1, batch_key="test", rows=[], manage_transaction=False)
    assert not con.in_transaction


def test_non_okx_account_is_rejected_without_changes(con):
    con.execute("UPDATE account SET custodian = 'B3' WHERE id = 1")
    con.commit()
    with pytest.raises(HTTPException) as error:
        import_file(con, sample("funding"))
    assert error.value.detail["code"] == "okx_account_required"
    assert con.execute("SELECT COUNT(*) FROM okx_import_record").fetchone()[0] == 0


def test_same_line_id_in_funding_and_trading_does_not_collide(con):
    funding = csv_rows("funding")
    trading = csv_rows("trading")
    trading[2][0] = funding[2][0]
    import_file(con, encode_rows(funding))
    import_file(con, encode_rows(trading))
    assert con.execute("SELECT COUNT(*) FROM okx_import_record").fetchone()[0] == 16
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == 12
