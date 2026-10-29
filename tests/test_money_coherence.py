"""Decisões 60 e 61: regressões com lançamentos e posições sintéticos."""

import json
from contextlib import closing
from datetime import date

import pytest

from app.db import get_conn
from tests.test_investments_api import ABCD4, B3, OKX, put
from tests.test_money_api import CORRENTE, patch, post
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path
from tests.test_money_rules import rule, transaction


def linked_reversal(client, purchase, *, day="2026-11-20"):
    reversal = transaction(client, kind="estorno", amount_cents=250, posted_on=day)
    return patch(
        client,
        f"/api/money/transactions/{reversal['id']}",
        {"expected_revision": 1, "reversal_of_id": purchase["id"]},
    )


def rows(client):
    return {t["id"]: t for t in client.get("/api/money/transactions").json()["items"]}


@pytest.mark.parametrize("category", [3, None], ids=["trocar", "limpar"])
def test_purchase_category_follows_into_all_active_reversals(client, db_path, category):
    post(client, "/api/money/accounts", CORRENTE)
    purchase = transaction(client, category_id=2)
    reversals = [linked_reversal(client, purchase) for _ in range(3)]
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET voided_at='2026-11-21' WHERE id=?", (reversals[2]["id"],)
        )
    patch(
        client,
        f"/api/money/transactions/{purchase['id']}",
        {"expected_revision": 1, "category_id": category},
    )
    current = rows(client)
    for reversal in reversals[:2]:
        updated = current[reversal["id"]]
        assert updated["category_id"] == category
        assert updated["category_source"] == ("manual" if category else None)
        assert updated["revision"] == reversal["revision"] + 1
    with closing(get_conn(db_path)) as con:
        voided = con.execute(
            "SELECT category_id,revision FROM [transaction] WHERE id=?", (reversals[2]["id"],)
        ).fetchone()
        assert tuple(voided) == (2, reversals[2]["revision"])


@pytest.mark.parametrize("category", [3, None], ids=["trocar", "limpar"])
def test_linked_reversal_rejects_own_category(client, category):
    post(client, "/api/money/accounts", CORRENTE)
    purchase = transaction(client, category_id=2)
    reversal = linked_reversal(client, purchase)
    before = rows(client)
    error = patch(
        client,
        f"/api/money/transactions/{reversal['id']}",
        {"expected_revision": reversal["revision"], "category_id": category},
        422,
    )
    assert error == {
        "code": "reversal_category",
        "message": "O estorno segue a categoria da compra.",
    }
    assert rows(client) == before


@pytest.mark.parametrize("path", ["patch", "rule"], ids=["manual", "lote"])
def test_closed_reversal_blocks_purchase_change_atomically(client, db_path, path):
    post(client, "/api/money/accounts", CORRENTE)
    other = transaction(client, category_id=2)
    purchase = transaction(client, category_id=2)
    linked_reversal(client, purchase)
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES ('2026-11','fechado')")
    before = rows(client)
    if path == "patch":
        error = patch(
            client,
            f"/api/money/transactions/{purchase['id']}",
            {"expected_revision": 1, "category_id": 3},
            409,
        )
    else:
        saved = rule(client, 3)
        error = post(
            client,
            "/api/money/category-rules/apply",
            {
                "rule_id": saved["id"],
                "expected_revision": 1,
                "transactions": [
                    {"transaction_id": t["id"], "expected_revision": 1} for t in (other, purchase)
                ],
            },
            409,
        )
    assert error["code"] == "month_closed"
    assert rows(client) == before


def test_rule_batch_updates_reversals_and_excludes_them_from_preview(client):
    post(client, "/api/money/accounts", CORRENTE)
    purchase = transaction(client, category_id=2)
    reversal = linked_reversal(client, purchase)
    saved = rule(client, 3)
    preview = post(client, "/api/money/category-rules/preview", {"rule_id": saved["id"]}, 200)
    assert preview["items"] == [{"transaction_id": purchase["id"], "expected_revision": 1}]
    post(
        client,
        "/api/money/category-rules/apply",
        {"rule_id": saved["id"], "expected_revision": 1, "transactions": preview["items"]},
        200,
    )
    updated = rows(client)[reversal["id"]]
    assert (updated["category_id"], updated["category_source"], updated["revision"]) == (
        3,
        "regra",
        reversal["revision"] + 1,
    )


def position_only(client, account_body=B3):
    account = post(client, "/api/money/accounts", account_body)
    asset = post(client, "/api/investments/assets", ABCD4)
    put(
        client,
        "/api/investments/positions/manual",
        {
            "account_id": account["id"],
            "asset_id": asset["id"],
            "as_of": "2026-10-20",
            "value_cents": 15000,
        },
    )
    return account


@pytest.mark.parametrize("account_body", [B3, OKX], ids=["negociacao", "fluxo"])
def test_summary_position_without_eligible_movement_is_unknown(client, account_body):
    account = position_only(client, account_body)
    # Rendimento não é aporte, e um movimento futuro não cobre o dia consultado.
    for day, kind in [
        ("2026-10-20", "rendimento"),
        ("2026-11-01", "compra" if account_body == B3 else "entrada_de_dinheiro"),
    ]:
        post(
            client,
            "/api/investments/movements",
            {
                "account_id": account["id"],
                "posted_on": day,
                "kind": kind,
                "amount_cents": 10000,
                "brl_quality": "medido",
            },
        )
    summary = client.get("/api/investments/summary?as_of=2026-10-31").json()
    for item in [summary["total"], *summary["accounts"]]:
        assert item["guardado_cents"] is None
        assert item["rendeu_cents"] is None
        assert item["guardado_reason"] == "sem_movimentacao"
        assert item["guardado_unknown_count"] == 0
        assert item["vale_hoje_cents"] == 15000
    assert client.get("/api/investments/overview?as_of=2026-10-31").json()["summary"] == summary


def test_new_month_close_freezes_unknown_saved_value(client, db_path, monkeypatch):
    from app.services.rituals import month

    monkeypatch.setattr(month, "_today", lambda: date(2026, 11, 1))
    account = position_only(client)
    url = "/api/rituals/months/2026-10"
    post(
        client,
        url + "/review",
        {"expected_revision": 0, "account_ids": [account["id"]], "invoice_ids": []},
        200,
    )
    closed = post(client, url + "/close", {"expected_revision": 1}, 200)
    assert closed["investments"]["total"]["guardado_cents"] is None
    with closing(get_conn(db_path)) as con:
        snapshot = json.loads(
            con.execute("SELECT snapshot_json FROM month_close WHERE month='2026-10'").fetchone()[0]
        )
    assert snapshot["investments"]["total"]["guardado_reason"] == "sem_movimentacao"
    assert snapshot["investments"]["total"]["rendeu_cents"] is None


def test_mixed_summary_does_not_sum_unknown_as_zero(client):
    position_only(client)
    account = post(client, "/api/money/accounts", OKX)
    post(
        client,
        "/api/investments/movements",
        {
            "account_id": account["id"],
            "posted_on": "2026-10-20",
            "kind": "entrada_de_dinheiro",
            "amount_cents": 10000,
            "brl_quality": "medido",
        },
    )
    summary = client.get("/api/investments/summary?as_of=2026-10-31").json()
    assert summary["accounts"][1]["guardado_cents"] == 10000
    assert summary["total"]["guardado_cents"] is None
    assert summary["total"]["guardado_reason"] == "sem_movimentacao"


@pytest.mark.parametrize("closed", [False, True], ids=["aberto", "fechado"])
def test_claude_category_proposal_follows_purchase_atomically(client, db_path, closed):
    from tests.mcp.test_proposals import call, decide, enable, proposals

    post(client, "/api/money/accounts", CORRENTE)
    purchase = transaction(client)
    reversal = linked_reversal(client, purchase, day="2026-10-21")
    # Mesma descrição e ambos sem categoria: o estorno não é um alvo independente.
    if closed:
        with closing(get_conn(db_path)) as con, con:
            con.execute(
                "UPDATE [transaction] SET competence_month='2026-11' WHERE id=?", (reversal["id"],)
            )
            con.execute("INSERT INTO month_close(month,state) VALUES ('2026-11','fechado')")
    enable(db_path)
    result = call(
        db_path,
        "propor_categoria",
        {"mes": "2026-10", "categoria_id": 3, "descricao": "STEAMGAMES.COM"},
    )
    assert not result.is_error
    item = proposals(client, "categoria", month="2026-10")[0]
    assert item["quantidade"] == 1
    before = rows(client)
    response = decide(client, item)
    if closed:
        assert response.status_code == 409
        assert response.json()["code"] == "month_closed"
        assert rows(client) == before
    else:
        assert response.status_code == 200, response.text
        updated = rows(client)[reversal["id"]]
        assert (updated["category_id"], updated["category_source"], updated["revision"]) == (
            3,
            "manual",
            reversal["revision"] + 1,
        )


def test_imported_purchase_keeps_rule_category_on_reversal_after_recategorizing(
    client, db_path, monkeypatch
):
    from tests.test_money_rules import commit_import, imported

    post(client, "/api/money/accounts", CORRENTE)
    rule(client, 2)
    batch = imported(client, db_path, monkeypatch)
    commit_import(db_path, batch["batch"]["id"])
    purchase = next(iter(rows(client).values()))
    reversal = linked_reversal(client, purchase)
    assert reversal["category_source"] == "regra"
    patch(
        client,
        f"/api/money/transactions/{purchase['id']}",
        {"expected_revision": 1, "category_id": 2},
    )
    updated = rows(client)[reversal["id"]]
    assert (updated["category_id"], updated["category_source"], updated["revision"]) == (
        2,
        "manual",
        reversal["revision"] + 1,
    )


def test_empty_summary_is_unknown_and_zero_net_movement_is_known(client):
    empty = client.get("/api/investments/summary?as_of=2026-10-31").json()["total"]
    assert empty["guardado_cents"] is None
    assert empty["guardado_reason"] == "sem_movimentacao"
    account = post(client, "/api/money/accounts", B3)
    for kind, amount in [("compra", 10000), ("venda", -10000)]:
        post(
            client,
            "/api/investments/movements",
            {
                "account_id": account["id"],
                "posted_on": "2026-10-20",
                "kind": kind,
                "amount_cents": amount,
                "brl_quality": "medido",
            },
        )
    total = client.get("/api/investments/summary?as_of=2026-10-31").json()["total"]
    assert total["guardado_cents"] == 0
    assert total["guardado_reason"] is None
