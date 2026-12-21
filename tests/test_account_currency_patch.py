import sqlite3
from contextlib import closing
from pathlib import Path

import pytest

from app.db import get_conn
from app.services.money import accounts
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, STEAM, patch, post
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path

ACCOUNTS = "/api/money/accounts"
TRANSACTIONS = "/api/money/transactions"
INVESTMENT = {**CORRENTE, "name": "Corretora sintética", "kind": "investimento"}
IMPORT_BATCH = (
    "INSERT INTO import_batch(account_id,file_sha256,display_name,format,parser_version,"
    "namespace,state) VALUES (1,printf('%064d',0),'sintetico.ofx','ofx','1','teste',?)"
)


def reject_currency_change(client, account_id, currency, revision=1):
    before = next(a for a in client.get(ACCOUNTS).json() if a["id"] == account_id)
    error = patch(
        client,
        f"{ACCOUNTS}/{account_id}",
        {"expected_revision": revision, "currency": currency, "name": "Não deve salvar"},
        422,
    )
    assert error["code"] == "account_currency_has_history"
    assert "crie outra conta na moeda desejada" in error["message"]
    assert next(a for a in client.get(ACCOUNTS).json() if a["id"] == account_id) == before


def test_currency_correction_with_failed_import_before_financial_history(client, db_path):
    post(client, ACCOUNTS, {**INVESTMENT, "opening_balance_cents": 12500})
    post(client, ACCOUNTS, CARTAO)
    post(client, TRANSACTIONS, {**STEAM, "account_id": 2})
    with closing(get_conn(db_path)) as con, con:
        con.execute(IMPORT_BATCH, ("failed",))
        con.execute(
            "INSERT INTO category_rule(account_id,description,match_mode,category_id,origin)"
            " VALUES (1,'SINTETICO','contains',1,'manual')"
        )
    saved = patch(client, f"{ACCOUNTS}/1", {"expected_revision": 1, "currency": "USD"})
    assert (saved["currency"], saved["balance_cents"], saved["revision"]) == ("USD", 12500, 2)


def test_currency_change_requires_discarding_real_ofx_preview(client):
    before = post(client, ACCOUNTS, CORRENTE)
    statement = Path(__file__).parent / "fixtures" / "ofx" / "conta-xml-utf8.ofx"
    upload = client.post(
        "/api/imports/preview",
        params={"account_id": before["id"], "format": "ofx", "filename": statement.name},
        content=statement.read_bytes(),
        headers=HEADERS,
    )
    assert upload.status_code == 202, upload.text
    client.app.state.jobs.join()
    batch_url = f"/api/imports/{upload.json()['batch_id']}"
    preview = client.get(batch_url).json()
    assert preview["batch"]["state"] == "preview"
    assert sorted(row["amount_cents"] for row in preview["rows"]) == [-1000, -50, 2550]

    account_url = f"{ACCOUNTS}/{before['id']}"
    change = {"expected_revision": before["revision"], "currency": "USD"}
    error = patch(client, account_url, change, 422)
    assert error["code"] == "account_currency_has_open_preview"
    assert "Últimas importações" in error["message"] and "Descartar prévia" in error["message"]
    assert client.get(ACCOUNTS).json() == [before]
    assert client.get(batch_url).json() == preview

    saved = patch(client, account_url, {**change, "currency": "BRL", "name": "Outro nome"})
    assert saved["name"] == "Outro nome"
    assert client.delete(f"{batch_url}/preview", headers=HEADERS).status_code == 204
    saved = patch(client, account_url, {**change, "expected_revision": saved["revision"]})
    assert saved["currency"] == "USD"

    post(client, f"{batch_url}/commit", {"expected_revision": preview["batch"]["revision"]}, 404)
    assert client.get(TRANSACTIONS).json()["total"] == 0


def test_currency_check_reserves_write_before_reading_history(client, db_path, monkeypatch):
    post(client, ACCOUNTS, CORRENTE)
    check_history = accounts._has_financial_history

    def check_with_competing_writer(con, account_id):
        has_history = check_history(con, account_id)
        with closing(get_conn(db_path)) as other:
            other.execute("PRAGMA busy_timeout=0")
            with pytest.raises(sqlite3.OperationalError) as busy:
                other.execute("BEGIN IMMEDIATE")
            assert busy.value.sqlite_errorcode == sqlite3.SQLITE_BUSY
        return has_history

    monkeypatch.setattr(accounts, "_has_financial_history", check_with_competing_writer)
    saved = patch(client, f"{ACCOUNTS}/1", {"expected_revision": 1, "currency": "USD"})
    assert saved["currency"] == "USD"


@pytest.mark.parametrize(
    ("account", "transaction", "new_currency", "voided"),
    [
        pytest.param(CARTAO, STEAM, "USD", False, id="cartao-brl-original-usd"),
        pytest.param(
            {**CORRENTE, "currency": "USD"},
            {
                "account_id": 1,
                "posted_on": "2026-02-02",
                "description": "Dólares sintéticos",
                "amount_cents": -2000,
                "kind": "despesa",
            },
            "BRL",
            False,
            id="conta-usd",
        ),
        pytest.param(
            {**CARTAO, "opening_date": "2026-11-01"}, STEAM, "USD", True, id="anulado-pre-abertura"
        ),
        pytest.param(
            {**CARTAO, "opening_date": "2026-11-01"}, STEAM, "USD", False, id="pre-abertura"
        ),
    ],
)
def test_account_with_transaction_keeps_its_currency(
    client, db_path, account, transaction, new_currency, voided
):
    created = post(client, ACCOUNTS, account)
    row = post(client, TRANSACTIONS, transaction)["transaction"]
    if voided:
        with closing(get_conn(db_path)) as con, con:
            con.execute("UPDATE [transaction] SET voided_at='2026-11-02' WHERE id=?", (row["id"],))

    reject_currency_change(client, 1, new_currency)
    saved = patch(
        client,
        f"{ACCOUNTS}/1",
        {"expected_revision": 1, "currency": created["currency"], "name": "Novo nome"},
    )
    assert (saved["name"], saved["revision"]) == ("Novo nome", 2)


@pytest.mark.parametrize(
    ("account", "sql", "params"),
    [
        pytest.param(
            CARTAO,
            "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,"
            "informed_total_cents,statement_status)"
            " VALUES (1,'2026-10','2026-10-24','2026-11-01',1200,'fechada')",
            (),
            id="fatura-sem-lancamento",
        ),
        pytest.param(
            CARTAO,
            "INSERT INTO installment_purchase(account_id,description,total_count,total_cents,"
            "quality) VALUES (1,'Sintética',3,1200,'informado')",
            (),
            id="compra-parcelada",
        ),
        pytest.param(
            INVESTMENT,
            "INSERT INTO position(account_id,asset_id,as_of,value_native,origin,quality)"
            " VALUES (1,1,'2026-10-31','100.00','manual','medida')",
            (),
            id="posicao-sem-movimento",
        ),
        pytest.param(
            INVESTMENT,
            "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
            " VALUES (1,'2026-10-31','entrada_de_dinheiro',1200,'medido')",
            (),
            id="movimento-sem-posicao",
        ),
        pytest.param(CORRENTE, IMPORT_BATCH, ("committed",), id="importacao-confirmada"),
        pytest.param(CORRENTE, IMPORT_BATCH, ("undone",), id="importacao-desfeita"),
        pytest.param(
            {**INVESTMENT, "custodian": "B3"},
            "INSERT INTO b3_annual_import(account_id,source,year) VALUES (1,'b3-negociacao',2026)",
            (),
            id="historico-anual-b3",
        ),
        pytest.param(
            {**INVESTMENT, "custodian": "OKX"},
            "INSERT INTO okx_import_record(account_id,source,external_id,payload_json)"
            " VALUES (1,'funding','sintetico','{}')",
            (),
            id="historico-csv-okx",
        ),
        pytest.param(
            {**INVESTMENT, "custodian": "OKX"},
            "INSERT INTO okx_api_event(account_id,source,external_id,ts,kind)"
            " VALUES (1,'funding','sintetico','2026-10-31T00:00:00Z','entrada_de_dinheiro')",
            (),
            id="historico-api-okx",
        ),
    ],
)
def test_other_financial_history_blocks_currency_change(client, db_path, account, sql, params):
    post(client, ACCOUNTS, account)
    with closing(get_conn(db_path)) as con, con:
        con.execute(sql, params)
    reject_currency_change(client, 1, "USD")


@pytest.mark.parametrize("from_account", [1, 2])
def test_transfer_without_local_leg_blocks_currency_change(client, db_path, from_account):
    post(client, ACCOUNTS, CORRENTE)
    post(client, ACCOUNTS, {**CORRENTE, "name": "Outra conta sintética"})
    entry = post(
        client,
        TRANSACTIONS,
        {**STEAM, "account_id": 2, "amount_cents": 10915, "kind": "receita"}
        if from_account == 1
        else {**STEAM, "account_id": 2},
    )["transaction"]
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE [transaction] SET kind='transferencia' WHERE id=?", (entry["id"],))
        con.execute(
            "INSERT INTO transfer(from_account_id,to_account_id,amount_cents,out_transaction_id,"
            "in_transaction_id,kind,state) VALUES (?,?,10915,?,?,'propria','confirmada')",
            (
                from_account,
                3 - from_account,
                entry["id"] if from_account == 2 else None,
                entry["id"] if from_account == 1 else None,
            ),
        )
    reject_currency_change(client, 1, "USD")


def test_closed_coverage_keeps_currency_after_reopen_and_reclose(client):
    post(client, ACCOUNTS, {**CORRENTE, "opening_date": "2021-01-01"})
    month = "/api/rituals/months/2021-10"
    reviewed = post(
        client,
        f"{month}/review",
        {"expected_revision": 0, "account_ids": [1], "invoice_ids": []},
        200,
    )
    closed = post(client, f"{month}/close", {"expected_revision": reviewed["revision"]}, 200)
    assert closed["account_ids"] == [1]
    reopened = post(
        client, f"{month}/reopen", {"expected_revision": closed["revision"], "reason": "Teste"}, 200
    )
    archived = patch(client, f"{ACCOUNTS}/1", {"expected_revision": 1, "archived": True})
    reviewed = post(
        client,
        f"{month}/review",
        {"expected_revision": reopened["revision"], "account_ids": [], "invoice_ids": []},
        200,
    )
    closed = post(client, f"{month}/close", {"expected_revision": reviewed["revision"]}, 200)
    assert closed["account_ids"] == []
    reject_currency_change(client, 1, "USD", revision=archived["revision"])
