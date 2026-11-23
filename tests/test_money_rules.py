"""F-16: dados sintéticos do brief; sem arquivo ou banco do dono."""

import logging
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db, write_tx
from app.services.imports import batches
from app.services.imports.readers import READERS
from core.money.types import Source
from tests import test_money_api as money_api
from tests.test_imports_service import parse_lines
from tests.test_money_api import (
    CORRENTE,
    STEAM,
    patch,
    post,
)

client = money_api.client
db_path = money_api.db_path

URL = "/api/money/category-rules"


def setup_money(client):
    post(client, "/api/money/accounts", CORRENTE)
    cats = client.get("/api/money/categories").json()
    return next(c["id"] for c in cats if c["name"] == "Lazer")


def rule(client, category, **changes):
    return post(client, URL, {"description": "STEAM", "category_id": category, **changes})


def transaction(client, **changes):
    return post(client, "/api/money/transactions", {**STEAM, **changes})["transaction"]


def test_correction_offers_contains_rule_without_saving(client):
    category = setup_money(client)
    tx = transaction(client)
    updated = patch(
        client,
        f"/api/money/transactions/{tx['id']}",
        {
            "expected_revision": tx["revision"],
            "category_id": category,
            "review_state": "revisado",
        },
    )
    suggestion = updated["rule_suggestion"]
    assert suggestion["description"] == "STEAMGAMES.COM"
    assert suggestion["match_mode"] == "contains"
    assert suggestion["origin"] == "correcao"
    assert suggestion["category_id"] == category
    assert client.get(URL).json() == []
    saved = post(client, URL, suggestion)
    assert saved["origin"] == "correcao"
    assert client.get("/api/money/transactions").json()["items"][0]["rule_suggestion"] is None


def test_rules_order_patch_disable_and_revision(client):
    cat = setup_money(client)
    later = rule(client, cat, priority=20)
    first = rule(client, cat, priority=5)
    tie = rule(client, cat, priority=5)
    assert [r["id"] for r in client.get(URL).json()] == [first["id"], tie["id"], later["id"]]
    changed = patch(client, f"{URL}/{first['id']}", {"expected_revision": 1, "active": False})
    assert changed["revision"] == 2 and not changed["active"]
    assert (
        patch(client, f"{URL}/{first['id']}", {"expected_revision": 1, "priority": 0}, 409)["code"]
        == "revision_conflict"
    )


@pytest.mark.parametrize(
    "changes",
    [
        {"match_mode": "regex"},
        {"description": "   "},
        {"description": "x" * 501},
        {"min_amount_cents": -100, "max_amount_cents": -101},
        {"min_amount_cents": 1.2},
        {"max_amount_cents": True},
        {"min_amount_cents": 9007199254740992},
        {"priority": True},
        {"category_id": 999999},
        {"account_id": 999999},
        {"regex": ".*"},
    ],
)
def test_rule_rejects_invalid_input_without_echo(client, changes):
    cat = setup_money(client)
    response = post(client, URL, {"category_id": cat, "description": "STEAM", **changes}, 422)
    assert set(response) == {"code", "message"}
    assert "STEAM" not in str(response)


def test_preview_is_read_only_and_first_rule_wins(client, db_path):
    cat = setup_money(client)
    tx = transaction(client)
    winner = rule(client, cat, priority=1)
    rule(client, cat, priority=5)
    with closing(get_conn(db_path)) as con:
        before = list(con.iterdump())
    preview = post(client, f"{URL}/preview", {"rule_id": winner["id"]}, 200)
    assert preview["total"] == 1
    assert preview["items"] == [{"transaction_id": tx["id"], "expected_revision": 1}]
    with closing(get_conn(db_path)) as con:
        assert list(con.iterdump()) == before
    losing = post(client, f"{URL}/preview", {"rule_id": winner["id"] + 1}, 200)
    assert losing["total"] == 0
    draft = post(
        client,
        f"{URL}/preview",
        {"rule": {"description": "STEAM", "category_id": cat, "priority": 0}},
        200,
    )
    assert draft["total"] == 1
    assert len(client.get(URL).json()) == 2


def test_apply_only_approved_pending_ids_and_is_atomic(client, db_path):
    cat = setup_money(client)
    one, two, three = [transaction(client) for _ in range(3)]
    saved = rule(client, cat)
    body = {
        "rule_id": saved["id"],
        "expected_revision": 1,
        "transactions": [{"transaction_id": t["id"], "expected_revision": 1} for t in (one, two)],
    }
    patch(
        client,
        f"/api/money/transactions/{two['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    assert post(client, f"{URL}/apply", body, 409)["code"] == "preview_stale"
    with closing(get_conn(db_path)) as con:
        assert (
            con.execute(
                "SELECT category_id FROM [transaction] WHERE id = ?", (one["id"],)
            ).fetchone()[0]
            is None
        )
    body["transactions"] = [body["transactions"][0]]
    assert post(client, f"{URL}/apply", body, 200) == {"applied_count": 1}
    items = client.get("/api/money/transactions").json()["items"]
    assert items[0]["category_id"] == cat and items[0]["category_source"] == "regra"
    assert items[0]["review_state"] == "pendente"
    assert items[2]["id"] == three["id"] and items[2]["category_id"] is None
    assert client.get(f"{URL}/coverage?month=2026-10").json()["automatic_count"] == 0


def test_manual_reviewed_voided_transfer_and_closed_month_are_not_applied(client, db_path):
    cat = setup_money(client)
    manual = transaction(client, category_id=cat)
    patch(
        client,
        f"/api/money/transactions/{manual['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    voided = transaction(client)
    transfer = transaction(client)
    closed = transaction(client, posted_on="2026-09-20")
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET voided_at = '2026-10-26' WHERE id = ?", (voided["id"],)
        )
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia' WHERE id = ?", (transfer["id"],)
        )
        con.execute("INSERT INTO month_close(month,state) VALUES ('2026-09', 'fechado')")
    saved = rule(client, cat)
    assert post(client, f"{URL}/preview", {"rule_id": saved["id"]}, 200)["total"] == 0
    for tx in (manual, voided, transfer, closed):
        body = {
            "rule_id": saved["id"],
            "expected_revision": 1,
            "transactions": [{"transaction_id": tx["id"], "expected_revision": 1}],
        }
        post(client, f"{URL}/apply", body, 409)


def imported(client, db_path, monkeypatch, content=b"2026-10-20;-10915;STEAMGAMES.COM;F1\n"):
    monkeypatch.setitem(READERS, Source.ofx, lambda data: parse_lines(data, "ofx:fake"))
    with closing(get_conn(db_path)) as con, write_tx(con):
        created = batches.create_preview(
            con, account_id=1, fmt=Source.ofx, display_name="exemplo.ofx", content=content
        )
    batches.parse_batch(db_path, created.batch_id)
    response = client.get(f"/api/imports/{created.batch_id}")
    assert response.status_code == 200, response.text
    return response.json()


def commit_import(db_path, batch_id):
    with closing(get_conn(db_path)) as con, write_tx(con):
        batch = batches.get_batch(con, batch_id)
        return batches.commit_batch(con, batch_id, expected_revision=batch.revision)


def test_import_preview_commit_coverage_and_correction(client, db_path, monkeypatch):
    cat = setup_money(client)
    saved = rule(client, cat)
    data = imported(client, db_path, monkeypatch)
    assert data["rows"][0]["category_id"] == cat
    assert data["rows"][0]["category_rule_id"] == saved["id"]
    assert data["rows"][0]["category_source"] == "regra"
    assert client.get("/api/money/transactions").json()["total"] == 0
    commit_import(db_path, data["batch"]["id"])
    assert client.get(f"{URL}/coverage?month=2026-10").json() == {
        "month": "2026-10",
        "total_count": 1,
        "automatic_count": 1,
        "percentage": "100.00",
    }
    tx = client.get("/api/money/transactions").json()["items"][0]
    patch(
        client, f"/api/money/transactions/{tx['id']}", {"expected_revision": 1, "category_id": cat}
    )
    assert client.get(f"{URL}/coverage?month=2026-10").json()["automatic_count"] == 0
    assert client.get(f"{URL}/coverage?month=2026-11").json()["percentage"] is None


def test_changed_rules_require_new_import_preview(client, db_path, monkeypatch):
    from fastapi import HTTPException

    cat = setup_money(client)
    saved = rule(client, cat)
    data = imported(client, db_path, monkeypatch)
    patch(client, f"{URL}/{saved['id']}", {"expected_revision": 1, "active": False})
    with pytest.raises(HTTPException) as error:
        commit_import(db_path, data["batch"]["id"])
    assert error.value.status_code == 409
    assert error.value.detail["code"] == "preview_stale"
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_distinct_decision_replaces_linked_manual_category_with_rule(client, db_path, monkeypatch):
    cat = setup_money(client)
    original = transaction(client, category_id=cat)
    saved = rule(client, cat)
    data = imported(client, db_path, monkeypatch, b"2026-10-20;-10915;STEAMGAMES.COM\n")
    patch(
        client,
        f"/api/imports/{data['batch']['id']}/rows/1",
        {
            "expected_revision": data["batch"]["revision"],
            "decision": "duplicata",
            "transaction_id": original["id"],
        },
    )
    data = client.get(f"/api/imports/{data['batch']['id']}").json()
    assert data["rows"][0]["category_source"] == "manual"
    decision = patch(
        client,
        f"/api/imports/{data['batch']['id']}/rows/1",
        {
            "expected_revision": data["batch"]["revision"],
            "decision": "distinta",
        },
    )
    assert decision["category_rule_id"] == saved["id"]
    commit_import(db_path, data["batch"]["id"])
    items = client.get("/api/money/transactions").json()["items"]
    assert len(items) == 2
    assert items[0]["id"] == original["id"] and items[0]["category_source"] == "manual"
    assert items[1]["category_source"] == "regra"


def test_rule_logs_and_validation_do_not_leak(client, caplog):
    cat = setup_money(client)
    with caplog.at_level(logging.DEBUG):
        saved = rule(client, cat, description="LOJA SINTETICA RESERVADA", min_amount_cents=-10915)
        post(client, f"{URL}/preview", {"rule_id": saved["id"]}, 200)
        error = patch(
            client,
            f"{URL}/{saved['id']}",
            {
                "expected_revision": 1,
                "description": "LOJA SINTETICA RESERVADA",
                "match_mode": "regex",
            },
            422,
        )
    assert "LOJA SINTETICA RESERVADA" not in caplog.text + str(error)
    assert "10915" not in caplog.text + str(error)
    assert client.post(URL, json={"description": "STEAM", "category_id": cat}).status_code == 403


def test_category_rules_migration_upgrades_previous_version(tmp_path):
    migration = next((item for item in _MIGRATIONS if item[1].name == "category_rules.sql"), None)
    assert migration is not None
    previous = [
        (version, file.read_text(encoding="utf-8"))
        for version, file in _MIGRATIONS
        if version < migration[0]
    ]
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con:
        before = [tuple(row) for row in con.execute("SELECT * FROM category")]
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert [tuple(row) for row in con.execute("SELECT * FROM category")] == before
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("SELECT COUNT(*) FROM category_rule").fetchone()[0] == 0


def test_coverage_uses_competence_excludes_voided_transfers_and_counts_once(
    client, db_path, monkeypatch
):
    cat = setup_money(client)
    rule(client, cat)
    data = imported(client, db_path, monkeypatch)
    commit_import(db_path, data["batch"]["id"])
    transaction(client, posted_on="2026-10-21", description="PADARIA")
    transaction(client, posted_on="2026-10-22", category_id=cat)
    transaction(client, posted_on="2026-11-01", category_id=cat)
    voided = transaction(client)
    transfer = transaction(client)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET voided_at = '2026-10-26' WHERE id = ?", (voided["id"],)
        )
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia' WHERE id = ?", (transfer["id"],)
        )
    coverage = client.get(f"{URL}/coverage?month=2026-10").json()
    assert coverage == {
        "month": "2026-10",
        "total_count": 3,
        "automatic_count": 1,
        "percentage": "33.33",
    }
    # A confirmação repetida e outra observação não criam outra categoria automática.
    commit_import(db_path, data["batch"]["id"])
    duplicate = imported(client, db_path, monkeypatch, b"2026-10-20;-10915;STEAMGAMES.COM;F1\n\n")
    commit_import(db_path, duplicate["batch"]["id"])
    assert client.get(f"{URL}/coverage?month=2026-10").json() == coverage


def test_import_undo_removes_automatic_count_and_reimport_restores_it(client, db_path, monkeypatch):
    cat = setup_money(client)
    rule(client, cat)
    data = imported(client, db_path, monkeypatch)
    batch = commit_import(db_path, data["batch"]["id"])
    post(client, f"/api/imports/{batch.id}/undo", {"expected_revision": batch.revision}, 200)
    assert client.get(f"{URL}/coverage?month=2026-10").json()["percentage"] is None
    again = imported(client, db_path, monkeypatch)
    assert again["batch"]["id"] != batch.id
    commit_import(db_path, again["batch"]["id"])
    assert client.get(f"{URL}/coverage?month=2026-10").json()["automatic_count"] == 1


def test_archived_category_disables_matching_but_rule_can_be_disabled(client):
    cat = setup_money(client)
    tx = transaction(client)
    saved = rule(client, cat)
    patch(client, f"/api/money/categories/{cat}", {"expected_revision": 1, "archived": True})
    assert post(client, f"{URL}/preview", {"rule_id": saved["id"]}, 200)["total"] == 0
    post(
        client,
        f"{URL}/apply",
        {
            "rule_id": saved["id"],
            "expected_revision": 1,
            "transactions": [{"transaction_id": tx["id"], "expected_revision": 1}],
        },
        409,
    )
    assert not patch(client, f"{URL}/{saved['id']}", {"expected_revision": 1, "active": False})[
        "active"
    ]


def test_rule_apply_revalidates_priority_rule_revision_and_selection(client):
    cat = setup_money(client)
    tx = transaction(client)
    saved = rule(client, cat)
    selection = [{"transaction_id": tx["id"], "expected_revision": 1}]
    body = {"rule_id": saved["id"], "expected_revision": 1, "transactions": selection}
    post(client, f"{URL}/apply", {**body, "transactions": selection * 2}, 422)
    post(client, f"{URL}/apply", {**body, "transactions": []}, 422)
    rule(client, cat, priority=0)
    assert post(client, f"{URL}/apply", body, 409)["code"] == "preview_stale"
    patch(client, f"{URL}/{saved['id']}", {"expected_revision": 1, "active": False})
    assert post(client, f"{URL}/apply", body, 409)["code"] == "revision_conflict"


def test_rule_patch_revalidates_merged_range_and_allows_removing_scope(client):
    cat = setup_money(client)
    saved = rule(client, cat, min_amount_cents=-10915, max_amount_cents=-437, account_id=1)
    patch(client, f"{URL}/{saved['id']}", {"expected_revision": 1, "min_amount_cents": -436}, 422)
    changed = patch(
        client,
        f"{URL}/{saved['id']}",
        {
            "expected_revision": 1,
            "min_amount_cents": None,
            "max_amount_cents": None,
            "account_id": None,
        },
    )
    assert changed["min_amount_cents"] is None and changed["account_id"] is None


def test_correction_of_long_imported_description_still_succeeds(client, db_path, monkeypatch):
    cat = setup_money(client)
    data = imported(client, db_path, monkeypatch, b"2026-10-20;-10915;" + b"X" * 501 + b"\n")
    commit_import(db_path, data["batch"]["id"])
    tx = client.get("/api/money/transactions").json()["items"][0]
    updated = patch(
        client, f"/api/money/transactions/{tx['id']}", {"expected_revision": 1, "category_id": cat}
    )
    assert updated["category_id"] == cat
    assert updated["rule_suggestion"] is None


def test_rule_id_outside_sqlite_range_is_safe_validation_error(client):
    response = client.patch(
        f"{URL}/999999999999999999999",
        headers=money_api.HEADERS,
        json={"expected_revision": 1, "active": False},
    )
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}


def test_deciding_one_row_does_not_approve_changed_categories_on_other_rows(
    client, db_path, monkeypatch
):
    cat = setup_money(client)
    saved = rule(client, cat, priority=100)
    original = transaction(client, description="PADARIA")
    data = imported(
        client,
        db_path,
        monkeypatch,
        b"2026-10-21;-10915;STEAMGAMES.COM;F9\n2026-10-20;-10915;PADARIA\n",
    )
    assert data["rows"][0]["category_id"] == cat
    patch(client, f"{URL}/{saved['id']}", {"expected_revision": 1, "category_id": 1})
    batch_id = data["batch"]["id"]
    decision = patch(
        client,
        f"/api/imports/{batch_id}/rows/2",
        {"expected_revision": data["batch"]["revision"], "decision": "distinta"},
    )
    assert decision["row_number"] == 2
    # Confirmar sem reler a prévia não aprova a mudança da primeira linha.
    error = post(
        client,
        f"/api/imports/{batch_id}/commit",
        {"expected_revision": data["batch"]["revision"] + 1},
        409,
    )
    assert error["code"] == "preview_stale"
    assert client.get("/api/money/transactions").json()["items"] == [original]
    assert client.get(f"/api/imports/{batch_id}").json()["rows"][0] == data["rows"][0]
    with closing(get_conn(db_path)) as con:
        assert (
            con.execute(
                "SELECT category_rule_revision FROM import_row"
                " WHERE batch_id = ? AND row_number = 1",
                (batch_id,),
            ).fetchone()[0]
            == 1
        )


@pytest.mark.parametrize("leg", ["out", "in"])
@pytest.mark.parametrize("state", ["confirmada", "proposta"])
def test_correction_of_confirmed_transfer_leg_does_not_offer_rule(client, db_path, leg, state):
    cat = setup_money(client)
    other = post(client, "/api/money/accounts", {**CORRENTE, "name": "Outra conta"})
    tx = transaction(
        client,
        account_id=1 if leg == "out" else other["id"],
        description="PIX ENTRE CONTAS",
        amount_cents=-10915 if leg == "out" else 10915,
        kind="despesa" if leg == "out" else "receita",
    )
    if leg == "in":
        cat = next(
            c["id"] for c in client.get("/api/money/categories").json() if c["type"] == "receita"
        )
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO transfer(from_account_id, to_account_id, amount_cents,"
            " out_transaction_id, in_transaction_id, kind, state)"
            " VALUES (1, ?, 10915, ?, ?, 'propria', ?)",
            (
                other["id"],
                tx["id"] if leg == "out" else None,
                tx["id"] if leg == "in" else None,
                state,
            ),
        )
    updated = patch(
        client, f"/api/money/transactions/{tx['id']}", {"expected_revision": 1, "category_id": cat}
    )
    assert updated["category_id"] == cat
    assert (updated["rule_suggestion"] is None) == (state == "confirmada")
    assert client.get(URL).json() == []


@pytest.mark.parametrize("priority", [100, 1, 0])
def test_saved_correction_suggestion_precedes_matching_rule_when_possible(
    client, db_path, monkeypatch, priority
):
    cat = setup_money(client)
    previous = rule(client, cat, priority=priority)
    data = imported(client, db_path, monkeypatch)
    commit_import(db_path, data["batch"]["id"])
    tx = client.get("/api/money/transactions").json()["items"][0]
    corrected = patch(
        client, f"/api/money/transactions/{tx['id']}", {"expected_revision": 1, "category_id": 1}
    )
    assert len(client.get(URL).json()) == 1
    saved = post(client, URL, corrected["rule_suggestion"])
    future = imported(client, db_path, monkeypatch, b"2026-10-21;-10915;STEAMGAMES.COM;F2\n")
    if priority > 0:
        assert future["rows"][0]["category_id"] == 1
        assert future["rows"][0]["category_rule_id"] == saved["id"]
    else:
        # No limite zero, o desempate por ID exige editar a regra anterior explicitamente.
        assert future["rows"][0]["category_rule_id"] == previous["id"]


def put_order(client, items, status=200):
    response = client.put(f"{URL}/order", json={"rules": items}, headers=money_api.HEADERS)
    assert response.status_code == status, response.text
    return response.json()


def test_rules_reorder_is_atomic_and_stable(client):
    cat = setup_money(client)
    a, b, c = (rule(client, cat, description=name) for name in ("ALFA", "BETA", "GAMA"))
    # As três empatam em 100: a ordem nasce do id. Subir GAMA para o topo regrava as três.
    saved = put_order(
        client,
        [{"id": r["id"], "expected_revision": r["revision"]} for r in (c, a, b)],
    )
    assert [r["id"] for r in saved] == [c["id"], a["id"], b["id"]]
    assert [r["priority"] for r in saved] == [100, 101, 102]
    assert [r["id"] for r in client.get(URL).json()] == [c["id"], a["id"], b["id"]]
    assert all(r["revision"] == 2 for r in saved)
    # Repetir a mesma ordem não muda prioridade nem revisão.
    again = put_order(client, [{"id": r["id"], "expected_revision": r["revision"]} for r in saved])
    assert [r["revision"] for r in again] == [2, 2, 2]


def test_rules_reorder_refuses_stale_or_partial_list(client):
    cat = setup_money(client)
    a, b = rule(client, cat, description="ALFA"), rule(client, cat, description="BETA")
    stale = [{"id": b["id"], "expected_revision": 1}, {"id": a["id"], "expected_revision": 1}]
    patch(client, f"{URL}/{a['id']}", {"expected_revision": 1, "active": False})
    assert put_order(client, stale, 409)["code"] == "revision_conflict"
    assert [r["priority"] for r in client.get(URL).json()] == [100, 101]
    partial = [{"id": b["id"], "expected_revision": 1}]
    assert put_order(client, partial, 409)["code"] == "rules_changed"
    repeated = [{"id": b["id"], "expected_revision": 1}] * 2
    assert put_order(client, repeated, 422)["code"] == "validation_error"


def order_of(rules):
    return [{"id": r["id"], "expected_revision": r["revision"]} for r in rules]


def test_rule_created_after_reorder_goes_last(client):
    cat = setup_money(client)
    a, b = rule(client, cat, description="ALFA"), rule(client, cat, description="BETA")
    put_order(client, order_of([b, a]))
    created = rule(client, cat, description="GAMA")
    assert [r["id"] for r in client.get(URL).json()] == [b["id"], a["id"], created["id"]]
    # Com mais de cem regras reordenadas, a nova continua no fim (antes nascia com 100, no meio).
    for index in range(100):
        rule(client, cat, description=f"LOJA {index}")
    put_order(client, order_of(list(reversed(client.get(URL).json()))))
    last = rule(client, cat, description="DELTA")
    assert client.get(URL).json()[-1]["id"] == last["id"]


def test_correction_suggestion_beats_top_rule_after_reorder(client, db_path, monkeypatch):
    cat = setup_money(client)
    other = rule(client, cat, description="OUTRA")
    top = rule(client, cat)
    put_order(client, order_of([top, other]))
    data = imported(client, db_path, monkeypatch)
    commit_import(db_path, data["batch"]["id"])
    tx = client.get("/api/money/transactions").json()["items"][0]
    corrected = patch(
        client, f"/api/money/transactions/{tx['id']}", {"expected_revision": 1, "category_id": 1}
    )
    saved = post(client, URL, corrected["rule_suggestion"])
    assert client.get(URL).json()[0]["id"] == saved["id"]
    future = imported(client, db_path, monkeypatch, b"2026-10-21;-10915;STEAMGAMES.COM;F2\n")
    assert future["rows"][0]["category_rule_id"] == saved["id"]


def test_proposed_rule_preview_uses_priority_it_will_get(client):
    cat = setup_money(client)
    transaction(client)
    rule(client, cat, description="OUTRA")
    later = rule(client, 1, description="STEAMGAMES", priority=150)
    assert post(client, f"{URL}/preview", {"rule_id": later["id"]}, 200)["total"] == 1
    # A proposta com o padrão 100 entra no fim, depois da regra de 150, e não alcança nada.
    proposal = {"description": "STEAM", "category_id": cat}
    assert post(client, f"{URL}/preview", {"rule": proposal}, 200)["total"] == 0
    assert post(client, URL, proposal)["priority"] == 151


def test_reorder_keeps_disabled_and_archived_rules_and_refuses_unknown_id(client):
    cat = setup_money(client)
    on, off = rule(client, cat, description="ALFA"), rule(client, cat, description="BETA")
    other = rule(client, cat, description="GAMA", category_id=1)
    off = patch(client, f"{URL}/{off['id']}", {"expected_revision": 1, "active": False})
    patch(client, f"/api/money/categories/{cat}", {"expected_revision": 1, "archived": True})
    saved = put_order(client, order_of([off, other, on]))
    assert [r["id"] for r in saved] == [off["id"], other["id"], on["id"]]
    assert not saved[0]["active"]
    unknown = order_of(saved) + [{"id": 999, "expected_revision": 1}]
    assert put_order(client, unknown, 409)["code"] == "rules_changed"
    swapped = order_of(saved)[:-1] + [{"id": 999, "expected_revision": 1}]
    assert put_order(client, swapped, 409)["code"] == "rules_changed"


def test_order_changes_winner_on_import(client, db_path, monkeypatch):
    cat = setup_money(client)
    broad = rule(client, cat, description="STEAM")
    narrow = rule(client, cat, description="STEAMGAMES", category_id=1)
    assert imported(client, db_path, monkeypatch)["rows"][0]["category_rule_id"] == broad["id"]
    put_order(client, order_of([narrow, broad]))
    again = imported(client, db_path, monkeypatch, b"2026-10-21;-10915;STEAMGAMES.COM;F2\n")
    assert again["rows"][0]["category_rule_id"] == narrow["id"]
    assert again["rows"][0]["category_id"] == 1
