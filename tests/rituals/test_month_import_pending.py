"""Pendência de importação no fechamento: cartão entra pelo ciclo da fatura, corrente pelo mês."""

from contextlib import closing
from datetime import date

import pytest

from app.db import _MIGRATIONS, get_conn, init_db, write_tx
from app.services.imports import batches
from app.services.rituals.month import get_month
from core.money.types import Source
from tests.test_imports_migration import SQL_ACCOUNT
from tests.test_money_api import CARTAO, CORRENTE, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


@pytest.fixture(autouse=True)
def clock(monkeypatch):
    from app.services.rituals import month

    monkeypatch.setattr(month, "_today", lambda: date(2026, 12, 1), raising=False)


def preview_sem_periodo(con, posted_on):
    # Lote em prévia sem competence_month nem period_key: só as linhas dizem o período.
    batch = con.execute(
        "INSERT INTO import_batch(account_id,file_sha256,display_name,format,parser_version,"
        "namespace,state) VALUES(1,?,'Sintético','ofx','1','ofx','preview')",
        ("c" * 64,),
    ).lastrowid
    con.execute(
        "INSERT INTO import_row(batch_id,row_number,posted_on,amount_cents,description_original,"
        "description_normalized,content_key,decision) VALUES(?,1,?,-100,'SINTETICO','SINTETICO',"
        "'sintetico','nova')",
        (batch, posted_on),
    )
    return batch


def pending(client, month):
    return client.get(f"/api/rituals/months/{month}").json()["pending"]


def test_card_preview_counts_in_invoice_cycle_month(client, db_path):
    post(client, "/api/money/accounts", CARTAO)
    assert CARTAO["closing_day"] == 24
    with closing(get_conn(db_path)) as con, con:
        batch = preview_sem_periodo(con, "2026-10-27")
    found = pending(client, "2026-11")
    assert [(p["kind"], p["batch_id"]) for p in found] == [("importacao_aberta", batch)]
    assert pending(client, "2026-10") == []


def test_checking_preview_counts_in_calendar_month(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        batch = preview_sem_periodo(con, "2026-10-27")
    found = pending(client, "2026-10")
    assert [(p["kind"], p["batch_id"]) for p in found] == [("importacao_aberta", batch)]
    assert pending(client, "2026-11") == []


def test_month_pending_imports_follow_creation_order_after_upgrade(tmp_path):
    path = tmp_path / "month.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n <= 52])
    with closing(get_conn(path)) as con, con:
        con.execute(SQL_ACCOUNT)
        legacy = preview_sem_periodo(con, "2026-10-27")
    init_db(path)
    with closing(get_conn(path)) as con:
        with write_tx(con):
            first = batches.create_preview(
                con, account_id=1, fmt=Source.ofx, display_name="primeiro.ofx", content=b"primeiro"
            ).batch_id
            second = batches.create_preview(
                con, account_id=1, fmt=Source.ofx, display_name="segundo.ofx", content=b"segundo"
            ).batch_id
        found = get_month(con, "2026-10").pending
    assert second < first < 0 < legacy
    assert [item.batch_id for item in found if item.kind == "importacao_aberta"] == [
        legacy,
        first,
        second,
    ]
