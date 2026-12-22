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


def fill(rows, ids, day, received="0.000999", fee="-0.000001", fee_brl="-0.6"):
    """Outra execução da ordem de BTC da fixture: recebimento em BTC e débito em reais."""
    btc, brl = rows[2].copy(), rows[3].copy()
    (btc[0], brl[0]), btc[2], brl[2] = ids, f"{day} 10:00:00", f"{day} 10:00:00"
    btc[10], btc[14], btc[19] = fee, received, fee_brl
    return btc, brl


def service():
    return importlib.import_module("app.services.imports.okx")


def preview(con, data, account_id=1):
    """A prévia não abre transação nem grava; devolve o documento e o hash para confirmar."""
    before = list(con.iterdump())
    document = service().preview_import(con, account_id=account_id, content=data)
    assert not con.in_transaction
    assert list(con.iterdump()) == before
    return document, service().preview_hash(data, account_id, document)


def confirm(con, data, sha256, account_id=1):
    return service().import_okx(con, account_id=account_id, content=data, expected_sha256=sha256)


def saved(con, order="9000000000000000002"):
    return tuple(
        con.execute(
            "SELECT posted_on, quantity, amount_cents, fee_cents FROM investment_movement"
            " WHERE external_namespace = 'okx:csv:trading' AND external_id = ?",
            (order,),
        ).fetchone()
    )


@pytest.fixture
def legacy(con):
    """Movimento gravado quando uma linha sem recebimento ainda datava a conversão."""
    import_file(con, encode_rows(csv_rows("trading")[:4]))
    con.execute(
        "UPDATE investment_movement SET posted_on = '2026-10-01'"
        " WHERE external_id = '9000000000000000002'"
    )
    con.commit()
    return con


def test_preview_and_result_join_saved_fills_and_show_only_the_file_groups(con):
    rows = csv_rows("trading")
    import_file(con, encode_rows(rows))
    second = fill(rows, ("90000000000000000003", "90000000000000000004"), "2026-09-21")
    data = encode_rows([*rows[:2], *second])
    shown, sha256 = preview(con, data)
    assert [(r.external_id, r.quantity, r.amount_cents, r.fee_cents) for r in shown.rows] == [
        ("9000000000000000002", "0.001998", 119880, -120)
    ]
    assert [order.order_id for order in shown.orders] == ["9000000000000000002"]
    result = confirm(con, data, sha256)
    assert result.rows == shown.rows and len(result.rows) == 1
    assert saved(con) == ("2026-09-21", "0.001998", 119880, -120)
    # A ordem de ETH ficou fora do arquivo, mas continua no histórico.
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == 2


def test_resending_or_adding_another_order_keeps_the_saved_date(legacy):
    con, rows = legacy, csv_rows("trading")
    cutoffs = importlib.import_module("app.services.investments.okx_sync")._cutoffs
    before, cutoff = saved(con), cutoffs(con, 1)
    assert before == ("2026-10-01", "0.000999", 59940, -60)
    same = encode_rows(rows[:4])
    shown, sha256 = preview(con, same)
    assert shown.rows[0].posted_on == date(2026, 10, 1)
    confirm(con, same, sha256)
    assert (saved(con), cutoffs(con, 1)) == (before, cutoff)
    eth = encode_rows(rows[:2] + rows[4:])
    shown, sha256 = preview(con, eth)
    assert [row.asset.symbol for row in shown.rows] == ["ETH"]
    assert len(confirm(con, eth, sha256).rows) == 1
    assert (saved(con), cutoffs(con, 1)) == (before, cutoff)
    assert saved(con, "900000000000000004")[0] == "2026-09-10"


@pytest.mark.parametrize(
    "day, received, expected",
    [
        ("2026-09-29", "0.000999", ("2026-10-01", "0.001998", 119880, -120)),
        ("2026-10-02", "0.000999", ("2026-10-02", "0.001998", 119880, -120)),
        ("2026-10-05", "0", ("2026-10-01", "0.000999", 59940, -120)),
        ("2026-10-05", "-0.000001", ("2026-10-01", "0.000998", 59880, -120)),
    ],
    ids=["positivo-anterior", "positivo-posterior", "zerado", "debito"],
)
def test_only_an_unseen_receipt_moves_the_saved_date_forward(legacy, day, received, expected):
    rows = csv_rows("trading")
    btc, _ = fill(rows, ("90000000000000000003", ""), day, received)
    btc[21] = {"0.000999": "599.4", "0": "0", "-0.000001": "-0.6"}[received]
    data = encode_rows([*rows[:4], btc])
    shown, sha256 = preview(legacy, data)
    confirm(legacy, data, sha256)
    assert saved(legacy) == expected
    row = shown.rows[0]
    actual = (row.posted_on.isoformat(), row.quantity, row.amount_cents, row.fee_cents)
    assert actual == expected


def test_known_records_without_movement_use_the_last_receipt_of_the_union(con):
    rows = csv_rows("trading")
    later = fill(rows, ("90000000000000000003", "90000000000000000004"), "2026-09-22")
    import_file(con, encode_rows([*rows[:2], *later]))
    con.execute("DELETE FROM investment_movement")
    con.commit()
    data = encode_rows(rows[:4])
    shown, sha256 = preview(con, data)
    assert shown.rows[0].posted_on == date(2026, 9, 22)
    confirm(con, data, sha256)
    assert saved(con)[0] == "2026-09-22"


def test_saved_date_of_another_account_does_not_leak(legacy):
    con, data = legacy, encode_rows(csv_rows("trading")[:4])
    con.execute(
        "INSERT INTO account(name, kind, currency, custodian, opening_date)"
        " VALUES ('Outra OKX', 'investimento', 'BRL', 'OKX', '2026-01-01')"
    )
    con.commit()
    first, second = preview(con, data)[1], preview(con, data, 2)
    assert second[0].rows[0].posted_on == date(2026, 9, 20)
    assert first != second[1]
    before = list(con.iterdump())
    with pytest.raises(HTTPException) as error:
        confirm(con, data, first, 2)
    assert error.value.detail["code"] == "investment_preview_changed"
    assert list(con.iterdump()) == before


def test_order_changed_after_preview_is_refused_without_new_records(con):
    rows = csv_rows("trading")
    data = encode_rows(rows[:4])
    _, sha256 = preview(con, data)
    other = fill(rows, ("90000000000000000003", "90000000000000000004"), "2026-09-21")
    import_file(con, encode_rows([*rows[:2], *other]))
    before = list(con.iterdump())
    with pytest.raises(HTTPException) as error:
        confirm(con, data, sha256)
    assert error.value.status_code == 409
    assert error.value.detail["code"] == "investment_preview_changed"
    assert not con.in_transaction
    assert list(con.iterdump()) == before


@pytest.mark.parametrize("source", ["funding", "trading"])
def test_same_preview_can_be_confirmed_twice(con, source):
    data = sample(source)
    _, sha256 = preview(con, data)
    first = confirm(con, data, sha256)
    movements = con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0]
    assert confirm(con, data, sha256).rows == first.rows
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == movements
    assert movements == len(first.rows)


def test_funding_confirmed_after_the_trading_preview_does_not_invalidate_it(con):
    trading = sample("trading")
    _, sha256 = preview(con, trading)
    import_file(con, sample("funding"))
    query = "SELECT * FROM investment_movement WHERE batch_key = 'okx:csv:funding' ORDER BY id"
    funding = [tuple(row) for row in con.execute(query)]
    assert len(confirm(con, trading, sha256).rows) == 2
    assert len(funding) == 10
    assert [tuple(row) for row in con.execute(query)] == funding


def test_funding_preview_joins_the_saved_day_and_hides_other_groups(con):
    rows = csv_rows("funding")
    import_file(con, encode_rows(rows))
    extra = rows[2].copy()
    extra[0], extra[3], extra[7] = "9000000000099", "0.000000000000000001", "0.02"
    data = encode_rows([*rows[:2], extra])
    shown, sha256 = preview(con, data)
    assert [(r.external_id, r.quantity, r.amount_cents) for r in shown.rows] == [
        ("yield:2026-09-30:ETH", "0.000012345678901235", 23)
    ]
    # O rendimento sem valor em reais está no histórico, fora deste arquivo.
    assert shown.warnings == () and shown.internal_transfer_count == 0
    assert len(confirm(con, data, sha256).rows) == 1
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == 10


def test_file_with_only_transfers_shows_nothing_and_keeps_the_history(con):
    rows = csv_rows("funding")
    import_file(con, encode_rows(rows))
    transfer = next(row for row in rows if row[2] == "To unified trading account").copy()
    transfer[0] = "9000000000099"
    data = encode_rows([*rows[:2], transfer])
    shown, sha256 = preview(con, data)
    assert (shown.rows, shown.warnings, shown.internal_transfer_count) == ((), (), 1)
    assert confirm(con, data, sha256).rows == ()
    assert con.execute("SELECT COUNT(*) FROM investment_movement").fetchone()[0] == 10


def test_preview_reports_the_same_conflict_with_saved_records(con):
    rows = csv_rows("trading")
    import_file(con, encode_rows(rows[:4]))
    before = list(con.iterdump())
    # Horário e saldos não são guardados: outra exportação só diverge no registro normalizado.
    rows[2][2], rows[2][15] = "2026-09-20 10:00:01", "7"
    assert preview(con, encode_rows(rows[:4]))[0].rows[0].quantity == "0.000999"
    rows[2][14] = "0.000998"
    data = encode_rows(rows[:4])
    for action in (service().preview_import, service().import_okx):
        with pytest.raises(ValueError) as error:
            action(con, account_id=1, content=data)
        assert error.value.code == str(error.value) == "okx_id_conflict"
    assert list(con.iterdump()) == before
