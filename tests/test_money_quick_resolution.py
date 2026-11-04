"""Resolver rápido usa apenas bancos e importações sintéticos."""

from contextlib import closing

import pytest

from app.db import get_conn
from tests import test_money_api as money_api
from tests.test_money_api import CORRENTE, patch, post
from tests.test_money_rules import commit_import, imported, transaction

client = money_api.client
db_path = money_api.db_path
URL = "/api/money/transactions/resolve-quick"
RULES = "/api/money/category-rules"


@pytest.fixture
def categories(client):
    post(client, "/api/money/accounts", CORRENTE)
    cats = client.get("/api/money/categories").json()
    return {c["name"]: c["id"] for c in cats}


def item(tx, category):
    return {
        "transaction_id": tx["id"],
        "expected_revision": tx["revision"],
        "category_id": category,
    }


def snapshot(db_path):
    with closing(get_conn(db_path)) as con:
        return list(con.iterdump())


def rows(db_path):
    with closing(get_conn(db_path)) as con:
        return {r["id"]: dict(r) for r in con.execute("SELECT * FROM [transaction]")}


def test_resolves_mixed_categories_preserving_source_and_unselected(client, db_path, categories):
    cat, other = categories["Lazer"], categories["Mercado"]
    one = transaction(client, category_id=cat)
    two = transaction(client, description="MERCADO")
    untouched = transaction(client, category_id=other)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET category_source = 'regra', category_automatic = 1"
            " WHERE id = ?",
            (one["id"],),
        )
    before = rows(db_path)
    assert post(client, URL, {"items": [item(one, cat), item(two, other)]}, 200) == {
        "resolved_count": 2,
        "saved_rule_count": 0,
    }
    after = rows(db_path)
    for tx, category, source in ((one, cat, "regra"), (two, other, "manual")):
        current = after[tx["id"]]
        assert current["review_state"] == "revisado"
        assert current["revision"] == 2
        assert (current["category_id"], current["category_source"]) == (category, source)
        for key in (
            "amount_cents",
            "posted_on",
            "competence_month",
            "account_id",
            "description_original",
            "content_key",
            "reversal_of_id",
            "iof_of_id",
        ):
            assert current[key] == before[tx["id"]][key]
    assert after[one["id"]]["category_automatic"] == 1
    assert after[untouched["id"]] == before[untouched["id"]]


@pytest.mark.parametrize(
    "change",
    [
        {"items": []},
        {"items": [{}]},
        {"extra": True},
        {"transaction_id": True},
        {"expected_revision": "1"},
        {"category_id": None},
        {"category_id": 0},
        {"expected_revision": 0},
        {"extra_item": True},
        {"duplicates": True},
        {"too_many": True},
        {"rules": [None]},
    ],
)
def test_strict_contract(client, db_path, categories, change):
    tx = transaction(client)
    chosen = item(tx, categories["Lazer"])
    body = {"items": [chosen]}
    if any(k in change for k in ("transaction_id", "expected_revision", "category_id")):
        chosen.update(change)
    elif "extra_item" in change:
        chosen.update(change)
    elif "duplicates" in change:
        body["items"] *= 2
    elif "too_many" in change:
        body["items"] = [dict(chosen, transaction_id=n + 1) for n in range(501)]
    else:
        body.update(change)
    before = snapshot(db_path)
    assert post(client, URL, body, 422)["code"] == "validation_error"
    assert snapshot(db_path) == before


def test_income_and_unlinked_reversal_use_matching_category_types(client, db_path, categories):
    income_cat = next(
        c["id"] for c in client.get("/api/money/categories").json() if c["type"] == "receita"
    )
    income = transaction(client, kind="receita", amount_cents=900, description="RECEITA")
    reversal = transaction(client, kind="estorno", amount_cents=500, description="ESTORNO")
    assert post(
        client, URL, {"items": [item(income, income_cat), item(reversal, categories["Lazer"])]}, 200
    ) == {
        "resolved_count": 2,
        "saved_rule_count": 0,
    }
    assert rows(db_path)[income["id"]]["category_id"] == income_cat
    assert rows(db_path)[reversal["id"]]["category_id"] == categories["Lazer"]


def test_confirmed_transfer_with_expense_kind_is_rejected(client, db_path, categories):
    tx = transaction(client)
    post(client, "/api/money/accounts", dict(CORRENTE, name="Outra conta"))
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO transfer(from_account_id, to_account_id, amount_cents,"
            " out_transaction_id, kind, state) VALUES (1, 2, 10915, ?, 'propria', 'confirmada')",
            (tx["id"],),
        )
    before = snapshot(db_path)
    assert (
        post(client, URL, {"items": [item(tx, categories["Lazer"])]}, 409)["code"]
        == "quick_resolve_ineligible"
    )
    assert snapshot(db_path) == before


def test_rule_never_replaces_other_active_or_reactivates_inactive_rule(
    client,
    categories,
):
    cat = categories["Lazer"]
    tx = transaction(client)
    proposal = {"account_id": 1, "description": "STEAM", "category_id": cat}
    inactive = post(client, RULES, dict(proposal, active=False))
    other = post(client, RULES, dict(proposal, category_id=categories["Mercado"], priority=0))
    assert post(client, URL, {"items": [item(tx, cat)], "rules": [proposal]}, 200) == {
        "resolved_count": 1,
        "saved_rule_count": 1,
    }
    saved = {r["id"]: r for r in client.get(RULES).json()}
    assert len(saved) == 3
    assert saved[inactive["id"]] == inactive
    assert saved[other["id"]] == other


def test_rules_require_selected_active_account_and_limit_count(client, db_path, categories):
    cat = categories["Lazer"]
    tx = transaction(client)
    account = post(client, "/api/money/accounts", dict(CORRENTE, name="Outra conta"))
    proposal = {"account_id": account["id"], "description": "STEAM", "category_id": cat}
    before = snapshot(db_path)
    assert (
        post(client, URL, {"items": [item(tx, cat)], "rules": [proposal]}, 422)["code"]
        == "quick_resolve_rule_scope"
    )
    assert snapshot(db_path) == before
    patch(
        client, f"/api/money/accounts/{account['id']}", {"expected_revision": 1, "archived": True}
    )
    before = snapshot(db_path)
    assert (
        post(client, URL, {"items": [item(tx, cat)], "rules": [proposal]}, 422)["code"]
        == "account_unknown"
    )
    assert snapshot(db_path) == before
    assert (
        post(client, URL, {"items": [item(tx, cat)], "rules": [proposal] * 501}, 422)["code"]
        == "validation_error"
    )
    assert snapshot(db_path) == before


@pytest.mark.parametrize(
    "state,code,status",
    [
        ("stale", "revision_conflict", 409),
        ("reviewed", "quick_resolve_ineligible", 409),
        ("void", "quick_resolve_ineligible", 409),
        ("closed", "month_closed", 409),
        ("transfer", "quick_resolve_ineligible", 409),
        ("missing", "not_found", 404),
        ("unknown_category", "category_unknown", 422),
        ("archived", "category_unknown", 422),
        ("wrong_type", "category_type", 422),
    ],
)
def test_rejects_entire_selection(client, db_path, categories, state, code, status):
    cat = categories["Lazer"]
    one, two = transaction(client), transaction(client)
    chosen = item(two, cat)
    with closing(get_conn(db_path)) as con, con:
        if state == "stale":
            chosen["expected_revision"] = 2
        elif state == "reviewed":
            con.execute(
                "UPDATE [transaction] SET review_state = 'revisado' WHERE id = ?", (two["id"],)
            )
        elif state == "void":
            con.execute(
                "UPDATE [transaction] SET voided_at = '2026-11-01' WHERE id = ?", (two["id"],)
            )
        elif state == "closed":
            con.execute("INSERT INTO month_close(month,state) VALUES ('2026-10', 'fechado')")
        elif state == "transfer":
            con.execute(
                "UPDATE [transaction] SET kind = 'transferencia' WHERE id = ?", (two["id"],)
            )
        elif state == "missing":
            chosen["transaction_id"] = 999999
        elif state == "unknown_category":
            chosen["category_id"] = 999999
        elif state == "archived":
            con.execute("UPDATE category SET archived_at = '2026-11-01' WHERE id = ?", (cat,))
        elif state == "wrong_type":
            chosen["category_id"] = next(
                c["id"]
                for c in client.get("/api/money/categories").json()
                if c["type"] == "receita"
            )
    before = snapshot(db_path)
    proposal = {"account_id": 1, "description": "STEAM", "category_id": cat}
    assert (
        post(client, URL, {"items": [item(one, cat), chosen], "rules": [proposal]}, status)["code"]
        == code
    )
    assert snapshot(db_path) == before


def test_rule_is_future_only_reused_and_stale_retry_cannot_duplicate(
    client,
    db_path,
    categories,
    monkeypatch,
):
    cat = categories["Lazer"]
    tx = transaction(client)
    manual = transaction(client, category_id=categories["Mercado"])
    reviewed = transaction(client, category_id=cat)
    patch(
        client,
        f"/api/money/transactions/{reviewed['id']}",
        {"expected_revision": 1, "review_state": "revisado"},
    )
    before = rows(db_path)
    proposal = {"account_id": 1, "description": "STEAM", "category_id": cat}
    body = {"items": [item(tx, cat)], "rules": [proposal, proposal]}
    assert post(client, URL, body, 200) == {"resolved_count": 1, "saved_rule_count": 1}
    after = rows(db_path)
    assert after[manual["id"]] == before[manual["id"]]
    assert after[reviewed["id"]] == before[reviewed["id"]]
    assert post(client, URL, body, 409)["code"] == "revision_conflict"
    body["items"] = [item(manual, cat)]
    assert post(client, URL, body, 200)["saved_rule_count"] == 0
    assert len(client.get(RULES).json()) == 1
    data = imported(client, db_path, monkeypatch, b"2026-11-02;-700;STEAM FUTURO;FUTURE\n")
    assert data["rows"][0]["category_id"] == cat
    commit_import(db_path, data["batch"]["id"])
    future = client.get("/api/money/transactions?month=2026-11").json()["items"][0]
    assert (future["category_id"], future["category_source"], future["review_state"]) == (
        cat,
        "regra",
        "pendente",
    )


@pytest.mark.parametrize(
    "changes,code",
    [
        ({"account_id": None}, "quick_resolve_rule_scope"),
        ({"account_id": 999999}, "account_unknown"),
        ({"category_id": 999999}, "category_unknown"),
        ({"description": "OUTRA LOJA"}, "quick_resolve_rule_scope"),
        ({"active": False}, "quick_resolve_rule_scope"),
        ({"max_amount_cents": -20000}, "quick_resolve_rule_scope"),
        ({"other_category": True}, "quick_resolve_rule_scope"),
    ],
)
def test_rule_scope_validated_before_any_write(client, db_path, categories, changes, code):
    cat = categories["Lazer"]
    tx = transaction(client)
    proposal = {"account_id": 1, "description": "STEAM", "category_id": cat}
    if changes == {"other_category": True}:
        changes = {"category_id": categories["Mercado"]}
    proposal.update(changes)
    before = snapshot(db_path)
    assert post(client, URL, {"items": [item(tx, cat)], "rules": [proposal]}, 422)["code"] == code
    assert snapshot(db_path) == before


def test_rollback_on_rule_write_failure(client, db_path, categories, monkeypatch):
    from app.errors import api_error
    from app.services.money import rules

    cat = categories["Lazer"]
    one, two = transaction(client), transaction(client, description="MERCADO")
    create = rules.create_rule
    calls = []

    def fail_second(con, body):
        calls.append(body.description)
        if len(calls) == 2:
            raise api_error(409, "synthetic_failure", "Falha sintética.")
        return create(con, body)

    monkeypatch.setattr(rules, "create_rule", fail_second)
    before = snapshot(db_path)
    proposals = [
        {"account_id": 1, "description": desc, "category_id": cat} for desc in ("STEAM", "MERCADO")
    ]
    assert (
        post(client, URL, {"items": [item(one, cat), item(two, cat)], "rules": proposals}, 409)[
            "code"
        ]
        == "synthetic_failure"
    )
    assert len(calls) == 2
    assert snapshot(db_path) == before


def test_requires_same_origin_header(client, categories):
    tx = transaction(client)
    assert client.post(URL, json={"items": [item(tx, categories["Lazer"])]}).status_code == 403


def linked_reversal(client, purchase):
    reversal = transaction(client, kind="estorno", amount_cents=1000, description="ESTORNO")
    return patch(
        client,
        f"/api/money/transactions/{reversal['id']}",
        {"expected_revision": 1, "reversal_of_id": purchase["id"]},
    )


@pytest.mark.parametrize("linked_state", ["pending", "reviewed", "closed"])
def test_purchase_category_change_never_synchronizes_unselected_reversals(
    client,
    db_path,
    categories,
    linked_state,
):
    purchase = transaction(client, category_id=categories["Mercado"])
    reversal = linked_reversal(client, purchase)
    if linked_state == "reviewed":
        patch(
            client,
            f"/api/money/transactions/{reversal['id']}",
            {"expected_revision": reversal["revision"], "review_state": "revisado"},
        )
    if linked_state == "closed":
        with closing(get_conn(db_path)) as con, con:
            con.execute(
                "UPDATE [transaction] SET competence_month = '2026-09' WHERE id = ?",
                (reversal["id"],),
            )
            con.execute("INSERT INTO month_close(month,state) VALUES ('2026-09', 'fechado')")
    before = snapshot(db_path)
    assert (
        post(client, URL, {"items": [item(purchase, categories["Lazer"])]}, 409)["code"]
        == "quick_resolve_linked"
    )
    assert snapshot(db_path) == before


def test_same_category_only_reviews_purchase_and_leaves_reversal_unchanged(
    client,
    db_path,
    categories,
):
    cat = categories["Lazer"]
    purchase = transaction(client, category_id=cat)
    reversal = linked_reversal(client, purchase)
    before = rows(db_path)[reversal["id"]]
    assert post(client, URL, {"items": [item(purchase, cat)]}, 200)["resolved_count"] == 1
    assert rows(db_path)[reversal["id"]] == before


def test_linked_reversal_and_iof_require_individual_review(client, db_path, categories):
    cat = categories["Lazer"]
    purchase = transaction(client, category_id=cat)
    reversal = linked_reversal(client, purchase)
    iof = transaction(client, description="IOF", amount_cents=-437)
    iof = patch(
        client,
        f"/api/money/transactions/{iof['id']}",
        {"expected_revision": 1, "iof_of_id": purchase["id"]},
    )
    before = snapshot(db_path)
    for tx in (reversal, iof):
        assert post(client, URL, {"items": [item(tx, cat)]}, 409)["code"] == "quick_resolve_linked"
        assert snapshot(db_path) == before
    purchase = next(
        t
        for t in client.get("/api/money/transactions").json()["items"]
        if t["id"] == purchase["id"]
    )
    assert post(client, URL, {"items": [item(purchase, cat)]}, 200)["resolved_count"] == 1
    current = rows(db_path)[purchase["id"]]
    assert (current["iof_cents"], current["iof_mode"]) == (437, "separate")
    assert rows(db_path)[iof["id"]]["iof_of_id"] == purchase["id"]
