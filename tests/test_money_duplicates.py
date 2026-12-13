"""Possíveis repetidos na API: só sugere, anula com decisão e desfaz. Dados fictícios."""

import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.services.imports.readers import READERS
from core.money.types import Source
from tests.test_imports_service import commit, error, parse_lines, preview, undo
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, patch, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
URL = "/api/money/duplicates"
BAKERY = b"2026-10-21;-4590;PAG*PADARIA EXEMPLO;F1\n"


@pytest.fixture(autouse=True)
def accounts(client, monkeypatch):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    monkeypatch.setitem(READERS, Source.ofx, lambda data: parse_lines(data, "ofx:077"))


def manual(client, day=20, account_id=1, **extra):
    body = {
        "account_id": account_id,
        "posted_on": f"2026-10-{day}",
        "amount_cents": -4590,
        "kind": "despesa",
        "description": "Padaria Exemplo",
        **extra,
    }
    return post(client, "/api/money/transactions", body)["transaction"]


def pairs(client):
    response = client.get(URL)
    assert response.status_code == 200, response.text
    return response.json()


def decide(client, pair, keep_id, status=201):
    sides = [pair["first"]["transaction"], pair["second"]["transaction"]]
    return post(
        client,
        f"{URL}/decisions",
        {
            "items": [
                {"transaction_id": t["id"], "expected_revision": t["revision"]} for t in sides
            ],
            "keep_id": keep_id,
        },
        status,
    )


def undo_decision(client, decision_id, status=204):
    response = client.delete(f"{URL}/decisions/{decision_id}", headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json() if status != 204 else None


def table(db_path, name):
    with closing(get_conn(db_path)) as con:
        return [dict(row) for row in con.execute(f"SELECT * FROM [{name}] ORDER BY 1")]


def execute(db_path, sql, *params):
    with closing(get_conn(db_path)) as con, con:
        con.execute(sql, params)


def same_purchase(client, db_path, account_id=1):
    """A mesma compra à mão (1) e pelo OFX (2)."""
    manual(client, account_id=account_id)
    batch = preview(db_path, BAKERY, account_id=account_id)
    commit(db_path, batch)
    (pair,) = pairs(client)["items"]
    return pair, batch


def test_lists_the_pair_without_changing_anything(client, db_path):
    pair, _ = same_purchase(client, db_path)
    before = table(db_path, "transaction")
    result = pairs(client)
    assert (result["total"], result["decided"]) == (1, [])
    assert (pair["level"], pair["reason"]) == (
        "provavel",
        "Mesmo valor, um dia de diferença, mesmo nome",
    )
    assert table(db_path, "transaction") == before


def test_suggests_keeping_the_most_complete(client, db_path):
    pair, _ = same_purchase(client, db_path)
    assert pair["suggested_keep_id"] == 1
    patch(
        client,
        "/api/money/transactions/2",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    assert pairs(client)["items"][0]["suggested_keep_id"] == 2


@pytest.mark.parametrize("keep", [1, 2])
def test_same_voids_only_the_other_and_undo_restores_everything(client, db_path, keep):
    pair, batch = same_purchase(client, db_path)
    before = table(db_path, "transaction")
    decision = decide(client, pair, keep)
    assert (decision["same"], decision["first"]["id"], decision["second"]["id"]) == (
        True,
        keep,
        3 - keep,
    )
    rows = {t["id"]: t for t in table(db_path, "transaction")}
    assert rows[keep] == next(t for t in before if t["id"] == keep)
    assert rows[3 - keep]["voided_at"] is not None
    assert client.get("/api/money/accounts").json()[0]["balance_cents"] == -4590
    after = pairs(client)
    assert after["total"] == 0
    assert [d["id"] for d in after["decided"]] == [decision["id"]]

    undo_decision(client, decision["id"])
    restored = table(db_path, "transaction")
    for old, new in zip(before, restored, strict=True):
        assert {**new, "updated_at": None} == {**old, "updated_at": None}
    assert pairs(client)["total"] == 1
    # A revisão volta junto, então a importação ainda pode ser desfeita.
    assert undo(db_path, batch).state == "undone"


def test_different_is_remembered_and_can_be_undone(client, db_path):
    pair, _ = same_purchase(client, db_path)
    before = table(db_path, "transaction")
    decision = decide(client, pair, None)
    assert decision["same"] is False
    assert pairs(client)["total"] == 0
    assert table(db_path, "transaction") == before
    assert decide(client, pair, None, 409)["code"] == "duplicate_decided"
    undo_decision(client, decision["id"])
    assert pairs(client)["total"] == 1
    undo_decision(client, decision["id"], 404)


def test_answer_given_in_the_import_preview_is_respected(client, db_path, monkeypatch):
    from app.services.imports import batches

    manual(client, day=21, description="PAG*PADARIA EXEMPLO")
    batch = preview(db_path, BAKERY)
    with closing(get_conn(db_path)) as con, con:
        revision = batches.get_batch(con, batch).revision
        batches.decide_row(con, batch, 1, decision="distinta", expected_revision=revision)
    commit(db_path, batch)
    assert len(table(db_path, "transaction")) == 2
    assert pairs(client)["total"] == 0


def test_stale_revision_is_refused(client, db_path):
    pair, _ = same_purchase(client, db_path)
    patch(client, "/api/money/transactions/1", {"expected_revision": 1, "review_state": "revisado"})
    assert decide(client, pair, 1, 409)["code"] == "revision_conflict"
    assert all(t["voided_at"] is None for t in table(db_path, "transaction"))


def test_invalid_pairs(client):
    manual(client)
    manual(client, amount_cents=-100)
    sides = [{"transaction_id": i, "expected_revision": 1} for i in (1, 2)]
    url = f"{URL}/decisions"
    assert post(client, url, {"items": sides, "keep_id": 1}, 422)["code"] == "duplicate_pair"
    post(client, url, {"items": sides, "keep_id": 9}, 422)
    post(client, url, {"items": [sides[0], sides[0]], "keep_id": 1}, 422)


TX = "UPDATE [transaction] SET {} WHERE id = 2"
EXTRA = (
    "INSERT INTO [transaction](id, account_id, posted_on, competence_month, amount_cents, kind,"
    " description_original, description_normalized, review_state, source, content_key, {0})"
    " VALUES (9, 2, '2026-10-22', '2026-10', {1}, '{2}', 'OUTRO', 'OUTRO', 'revisado', 'manual',"
    " 'x', {3})"
)
INVOICE = (
    "INSERT INTO invoice(id, account_id, competence_month, closes_on, due_on,"
    " statement_status, reconciled_at)"
    " VALUES (1, 2, '2026-10', '2026-10-24', '2026-11-01', 'aberta', {})"
)
BLOCKED = {
    "mês fechado": ["INSERT INTO month_close(month, state) VALUES ('2026-10', 'fechado')"],
    "transferência": [
        "INSERT INTO transfer(from_account_id, to_account_id, amount_cents, out_transaction_id,"
        " kind, state) VALUES (2, 1, 4590, 2, 'propria', 'confirmada')"
    ],
    "parcela": [
        "INSERT INTO installment_purchase(id, account_id, description, total_count, quality)"
        " VALUES (1, 2, 'COMPRA', 3, 'informado')",
        "INSERT INTO installment(id, purchase_id, number, expected_month, expected_amount_cents,"
        " quality, state) VALUES (1, 1, 1, '2026-10', 4590, 'informado', 'lancada')",
        TX.format("installment_id = 1"),
    ],
    "estorno da compra": [EXTRA.format("reversal_of_id", 100, "estorno", 2)],
    "IOF da compra": [EXTRA.format("iof_of_id", -100, "despesa", 2)],
    "é o IOF": [EXTRA.format("iof_of_id", -100, "despesa", "NULL"), TX.format("iof_of_id = 9")],
    "conta fixa": [
        "INSERT INTO fixed_bill(id, name, day_of_month, amount_cents, created_on)"
        " VALUES (1, 'Conta', 1, 4590, '2026-01-01')",
        "INSERT INTO fixed_bill_link(fixed_bill_id, month, transaction_id)"
        " VALUES (1, '2026-10', 2)",
    ],
    "só ele na fatura": [INVOICE.format("NULL"), TX.format("invoice_id = 1")],
    "fatura conciliada": [
        INVOICE.format("NULL"),
        "UPDATE [transaction] SET invoice_id = 1",
        # O gatilho da fatura desfaz a conciliação quando um item muda: concilia por último.
        "UPDATE invoice SET reconciled_at = '2026-11-01'",
    ],
}


@pytest.mark.parametrize("reason", BLOCKED)
def test_links_that_would_break_block_the_void(client, db_path, reason):
    # 12/10 e 13/10: antes do dia 24, a competência do cartão é outubro.
    manual(client, 12, 2)
    commit(db_path, preview(db_path, BAKERY.replace(b"10-21", b"10-13"), account_id=2))
    execute(db_path, "UPDATE [transaction] SET competence_month = '2026-10'")
    for sql in BLOCKED[reason]:
        execute(db_path, sql)
    (pair,) = pairs(client)["items"]
    message = pair["second"]["void_blocked"]
    assert message
    before = table(db_path, "transaction")
    refused = decide(client, pair, 1, 409)
    assert (refused["code"], refused["message"]) == ("duplicate_blocked", message)
    assert table(db_path, "transaction") == before
    if reason not in ("mês fechado", "fatura conciliada"):
        assert pair["first"]["void_blocked"] is None
        assert pair["suggested_keep_id"] == 2
        decide(client, pair, 2)


def test_undo_respects_closed_month_and_reconciled_invoice(client, db_path):
    same_purchase(client, db_path, account_id=2)
    execute(db_path, INVOICE.format("NULL"))
    execute(db_path, "UPDATE [transaction] SET invoice_id = 1, competence_month = '2026-10'")
    decision = decide(client, pairs(client)["items"][0], 1)
    execute(db_path, "INSERT INTO month_close(month, state) VALUES ('2026-10', 'fechado')")
    assert undo_decision(client, decision["id"], 409)["code"] == "month_closed"
    execute(db_path, "DELETE FROM month_close")
    execute(db_path, "UPDATE invoice SET reconciled_at = '2026-11-01'")
    assert undo_decision(client, decision["id"], 409)["code"] == "duplicate_blocked"
    execute(db_path, "UPDATE invoice SET reconciled_at = NULL")
    undo_decision(client, decision["id"])
    assert table(db_path, "transaction")[1]["invoice_id"] == 1


def test_undo_joins_the_invoice_created_after_the_decision(client, db_path):
    pair, _ = same_purchase(client, db_path, account_id=2)
    decision = decide(client, pair, 1)
    body = {"account_id": 2, "competence_month": pair["second"]["transaction"]["competence_month"]}
    invoice = post(client, "/api/money/invoices", {**body, "informed_total_cents": 4590})
    execute(db_path, "UPDATE invoice SET reconciled_at = '2026-11-01'")
    refused = undo_decision(client, decision["id"], 409)
    assert refused["code"] == "duplicate_blocked"
    assert "fatura" in refused["message"]
    execute(db_path, "UPDATE invoice SET reconciled_at = NULL")
    undo_decision(client, decision["id"])
    assert [t["invoice_id"] for t in table(db_path, "transaction")] == [invoice["id"]] * 2


def test_undo_keeps_out_of_the_invoice_what_was_already_out(client, db_path):
    same_purchase(client, db_path, account_id=2)
    execute(db_path, INVOICE.format("NULL"))
    execute(db_path, "UPDATE [transaction] SET competence_month = '2026-10'")
    before = table(db_path, "transaction")[1]
    decision = decide(client, pairs(client)["items"][0], 1)
    undo_decision(client, decision["id"])
    assert {**table(db_path, "transaction")[1], "updated_at": 0} == {**before, "updated_at": 0}


def test_month_alert_respects_the_answer(client, db_path):
    for day in (20, 21):
        manual(client, day=day)
    url = "/api/rituals/months/2026-10"

    def alerts():
        response = client.get(url)
        assert response.status_code == 200, response.text
        return [a["kind"] for a in response.json()["alerts"]]

    assert alerts() == ["cobranca_duplicada"]
    decision = decide(client, pairs(client)["items"][0], None)
    assert alerts() == []
    undo_decision(client, decision["id"])
    assert alerts() == ["cobranca_duplicada"]


def test_three_copies_resolve_onto_the_same_one(client, db_path):
    same_purchase(client, db_path)
    other = BAKERY.replace(b";F1", b"").replace(b"PAG*PADARIA EXEMPLO", b"PADARIA EXEMPLO SP")
    commit(db_path, preview(db_path, other.replace(b"10-21", b"10-22") + b"2026-10-20;-1;OUTRA\n"))
    assert pairs(client)["total"] == 3
    decide(
        client, next(p for p in pairs(client)["items"] if p["first"]["transaction"]["id"] == 1), 1
    )
    (pair,) = pairs(client)["items"]
    assert pair["first"]["void_blocked"] == "Já ficou no lugar de outro repetido."
    assert pair["suggested_keep_id"] == 1
    decide(client, pair, 1)
    assert pairs(client)["total"] == 0
    assert client.get("/api/money/transactions").json()["total"] == 2


# Importações depois da decisão


def test_next_overlapping_file_does_not_bring_the_voided_one_back(client, db_path):
    pair, _ = same_purchase(client, db_path)
    decision = decide(client, pair, 1)
    batch = commit(db_path, preview(db_path, BAKERY + b"2026-10-25;-100;OUTRA LOJA;F2\n"))
    assert (batch.created_count, batch.linked_count) == (1, 1)
    assert table(db_path, "import_row")[-1]["transaction_id"] is not None
    undo_decision(client, decision["id"])
    assert pairs(client)["total"] == 1


def test_undoing_the_import_of_the_kept_one_waits_for_the_decision(client, db_path):
    pair, batch = same_purchase(client, db_path)
    decision = decide(client, pair, 2)
    assert error(lambda: undo(db_path, batch))[:2] == (409, "undo_dependency")
    undo_decision(client, decision["id"])
    assert undo(db_path, batch).state == "undone"


def test_undoing_the_import_of_the_voided_one_ends_the_decision_in_sight(client, db_path):
    pair, batch = same_purchase(client, db_path)
    assert decide(client, pair, 1)["ended"] is False
    assert undo(db_path, batch).state == "undone"
    (decision,) = pairs(client)["decided"]
    assert (decision["same"], decision["ended"]) == (True, True)
    assert undo_decision(client, decision["id"], 409)["code"] == "duplicate_blocked"
    # Importar de novo volta a perguntar, em vez de ligar sozinho ao que ficou.
    again = commit(db_path, preview(db_path, BAKERY))
    assert (again.created_count, again.linked_count) == (1, 0)
    assert pairs(client)["total"] == 1


def test_decision_lasts_while_another_import_lists_the_voided_one(client, db_path):
    pair, first = same_purchase(client, db_path)
    second = preview(db_path, BAKERY + b"2026-10-25;-100;OUTRA LOJA;F2\n")
    commit(db_path, second)
    decision = decide(client, pairs(client)["items"][0], 1)
    undo(db_path, first)
    assert pairs(client)["decided"][0]["ended"] is False
    undo_decision(client, decision["id"])
    assert pairs(client)["total"] == 1


def test_import_of_both_does_not_take_a_purchase_another_import_still_lists(client, db_path):
    line = b"2026-10-21;-4590;PADARIA EXEMPLO\n"
    both = preview(db_path, line + line.replace(b"EXEMPLO", b"EXEMPLO SP"))
    commit(db_path, both)
    commit(
        db_path,
        preview(db_path, line.replace(b"EXEMPLO", b"EXEMPLO SP") + b"2026-10-25;-1;OUTRA\n"),
    )
    (pair,) = pairs(client)["items"]
    decide(client, pair, 1)
    assert error(lambda: undo(db_path, both))[:2] == (409, "undo_dependency")


def test_replacing_the_month_file_asks_again(client, db_path, monkeypatch):
    monkeypatch.setitem(
        READERS, Source.ofx, lambda data: parse_lines(data, "ofx:077", period_key="2026-10")
    )
    pair, _ = same_purchase(client, db_path)
    decide(client, pair, 1)
    batch = commit(db_path, preview(db_path, BAKERY + b"2026-10-25;-100;OUTRA LOJA;F2\n"))
    assert (batch.created_count, batch.linked_count) == (2, 0)
    result = pairs(client)
    assert (result["total"], result["decided"][0]["ended"]) == (1, True)


def test_kept_one_with_the_exact_bank_id_wins_on_the_next_file(client, db_path):
    commit(db_path, preview(db_path, BAKERY))
    manual(client, description="PAG*PADARIA EXEMPLO")
    decide(client, pairs(client)["items"][0], 1)
    batch = preview(db_path, BAKERY + b"2026-10-25;-100;OUTRA LOJA;F2\n")
    assert [
        row["decision"] for row in table(db_path, "import_row") if row["batch_id"] == batch
    ] == [
        "duplicata",
        "nova",
    ]
    assert commit(db_path, batch).linked_count == 1


def test_two_bank_ids_are_not_suggested_nor_voided(client, db_path):
    line = b"2026-10-21;-4590;PADARIA EXEMPLO;F1\n"
    commit(db_path, preview(db_path, line + line.replace(b"F1", b"F2")))
    assert pairs(client)["total"] == 0
    both = {"first": {"transaction": {"id": 1, "revision": 1}}}
    both["second"] = {"transaction": {"id": 2, "revision": 1}}
    assert decide(client, both, 1, 409)["code"] == "duplicate_blocked"
    # Nem por intermédio de um terceiro, que já representa o outro identificador.
    manual(client)
    decide(client, {**both, "second": {"transaction": {"id": 3, "revision": 1}}}, 3)
    assert pairs(client)["total"] == 0


def test_two_coffees_in_csv_and_ofx_take_two_answers(client, db_path):
    csv = b"2026-10-21;-900;CAFE EXEMPLO\n" * 2
    ofx = b"2026-10-21;-900;PAG*CAFE EXEMPLO;F1\n2026-10-21;-900;PAG*CAFE EXEMPLO;F2\n"
    commit(db_path, preview(db_path, csv))
    commit(db_path, preview(db_path, ofx))
    for _ in range(2):
        pair = pairs(client)["items"][0]
        assert pair["level"] == "provavel"
        decide(client, pair, pair["first"]["transaction"]["id"])
    assert pairs(client)["total"] == 0
    assert client.get("/api/money/transactions").json()["total"] == 2


def test_equal_lines_of_one_file_can_be_answered_again_on_the_next_file(client, db_path):
    from app.services.imports import batches

    line = b"2026-10-21;-900;CAFE EXEMPLO\n"
    commit(db_path, preview(db_path, line * 2))
    (pair,) = pairs(client)["items"]
    decide(client, pair, 1)
    batch = preview(db_path, line * 2 + b"2026-10-25;-100;OUTRA LOJA\n")
    with closing(get_conn(db_path)) as con, con:
        revision = batches.get_batch(con, batch).revision
        batches.decide_row(con, batch, 2, decision="duplicata", expected_revision=revision)
    assert commit(db_path, batch).created_count == 1
    assert client.get("/api/money/transactions").json()["total"] == 2


def test_frequent_charge_across_consecutive_files_is_not_a_pair(client, db_path):
    commit(db_path, preview(db_path, b"2026-10-05;-1;X\n2026-10-31;-900;CAFE EXEMPLO;F1\n"))
    commit(db_path, preview(db_path, b"2026-11-01;-900;CAFE EXEMPLO SP;F2\n2026-11-30;-1;Y\n"))
    assert pairs(client)["total"] == 0


def test_old_installments_do_not_stretch_the_period_of_a_statement(client, db_path):
    commit(db_path, preview(db_path, b"2026-10-05;-1;X\n2026-10-31;-900;CAFE EXEMPLO\n"))
    commit(
        db_path,
        preview(db_path, b"2026-08-10;-5000;LOJA MODELO\n2026-11-01;-900;CAFE EXEMPLO SP\n"),
    )
    assert pairs(client)["total"] == 1
    execute(
        db_path,
        "UPDATE import_row SET installment_number = 3, installment_total = 5"
        " WHERE description_original = 'LOJA MODELO'",
    )
    assert pairs(client)["total"] == 0


def test_pluggy_link_follows_the_kept_one(client, db_path):
    pair, _ = same_purchase(client, db_path)
    execute(
        db_path,
        "INSERT INTO pluggy_link(transaction_id, account_id, external_id) VALUES (2, 1, 'P1')",
    )
    before = table(db_path, "pluggy_link")
    decision = decide(client, pair, 1)
    assert [row["transaction_id"] for row in table(db_path, "pluggy_link")] == [1]
    undo_decision(client, decision["id"])
    assert table(db_path, "pluggy_link") == before
    execute(
        db_path,
        "INSERT INTO pluggy_link(transaction_id, account_id, external_id) VALUES (1, 1, 'P2')",
    )
    assert decide(client, pair, 1, 409)["code"] == "duplicate_blocked"


def test_upgrade_from_51_keeps_the_data_and_backs_up(tmp_path):
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n <= 51])
    execute(
        path,
        "INSERT INTO account(name, kind, currency, opening_balance_cents, opening_date)"
        " VALUES ('Conta', 'corrente', 'BRL', 0, '2026-01-01')",
    )
    for number in (1, 2):
        execute(
            path,
            "INSERT INTO [transaction](id, account_id, posted_on, competence_month, amount_cents,"
            " kind, description_original, description_normalized, review_state, source,"
            " content_key) VALUES (?, 1, '2026-10-20', '2026-10', -100, 'despesa', 'X', 'X',"
            " 'pendente', 'manual', 'k')",
            number,
        )
    before = table(path, "transaction")
    init_db(path)
    assert table(path, "transaction") == before
    assert table(path, "duplicate_decision") == []
    with closing(sqlite3.connect(path.with_suffix(".bak-v51"))) as backup:
        assert backup.execute("PRAGMA user_version").fetchone()[0] == 51
    execute(path, "INSERT INTO duplicate_decision(first_id, second_id) VALUES (1, 2)")
    for values in ("(2, 1, NULL)", "(1, 2, NULL)", "(1, 3, NULL)", "(1, 2, 1)"):
        with pytest.raises(sqlite3.IntegrityError):
            execute(
                path,
                f"INSERT INTO duplicate_decision(first_id, second_id, kept_id) VALUES {values}",
            )
