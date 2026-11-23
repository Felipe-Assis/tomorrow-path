from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.db import get_conn, init_db
from app.main import create_app
from app.settings import Settings

HEADERS = {"X-TomorrowPath": "1"}
CORRENTE = {"name": "Inter", "kind": "corrente", "opening_date": "2026-01-01"}
CARTAO = {
    "name": "Nubank",
    "kind": "cartao",
    "opening_date": "2026-01-01",
    "closing_day": 24,
    "due_day": 1,
}
STEAM = {
    "account_id": 1,
    "posted_on": "2026-10-20",
    "amount_cents": -10915,
    "kind": "despesa",
    "description": "STEAMGAMES.COM",
    "original_currency": "USD",
    "original_minor_units": 1999,
    "original_scale": 2,
}
IOF = {
    "account_id": 1,
    "posted_on": "2026-10-20",
    "amount_cents": -437,
    "kind": "despesa",
    "description": "IOF COMPRA INTERNACIONAL",
}


@pytest.fixture
def db_path(tmp_path):
    path = tmp_path / "money.db"
    init_db(path)
    return path


@pytest.fixture
def client(tmp_path, db_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    app = create_app(Settings(app_db_path=db_path, frontend_dist_path=dist))
    with TestClient(app, base_url="http://127.0.0.1:8792") as client:
        yield client


def post(client, path, body, status=201):
    response = client.post(path, json=body, headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json()


def patch(client, path, body, status=200):
    response = client.patch(path, json=body, headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json()


# Contas


def test_account_create_list_and_balance_includes_transfers(client, db_path):
    account = post(client, "/api/money/accounts", {**CORRENTE, "opening_balance_cents": 100000})
    assert account["id"] == 1
    assert account["balance_cents"] == 100000
    assert account["balance_as_of"] == "2026-01-01"
    post(client, "/api/money/accounts", CARTAO)
    post(client, "/api/money/transactions", STEAM)
    # A ponta da transferência nasce no fluxo de transferências (WP 1.6); aqui entra por SQL.
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
            " description_original, description_normalized, review_state, source, content_key)"
            " VALUES (1, '2026-11-01', '2026-11', -431280, 'transferencia', 'PAGAMENTO DE FATURA',"
            " 'PAGAMENTO DE FATURA', 'revisado', 'manual', 'k')"
        )
        con.commit()
    accounts = client.get("/api/money/accounts").json()
    assert [a["name"] for a in accounts] == ["Inter", "Nubank"]
    assert accounts[0]["balance_cents"] == 100000 - 10915 - 431280
    assert accounts[0]["balance_as_of"] == "2026-11-01"
    assert accounts[1]["balance_cents"] == 0


def test_account_investment_in_usd_with_custodian(client):
    account = post(
        client,
        "/api/money/accounts",
        {
            "name": "Inter EUA",
            "kind": "investimento",
            "currency": "USD",
            "custodian": "DriveWealth",
            "opening_date": "2026-01-01",
        },
    )
    assert (account["kind"], account["currency"], account["custodian"]) == (
        "investimento",
        "USD",
        "DriveWealth",
    )


def test_account_patch_requires_matching_revision_and_archives(client):
    post(client, "/api/money/accounts", CORRENTE)
    updated = patch(client, "/api/money/accounts/1", {"expected_revision": 1, "name": "Inter PJ"})
    assert (updated["name"], updated["revision"]) == ("Inter PJ", 2)
    stale = client.patch(
        "/api/money/accounts/1", json={"expected_revision": 1, "name": "x"}, headers=HEADERS
    )
    assert stale.status_code == 409
    assert stale.json()["code"] == "revision_conflict"
    archived = patch(client, "/api/money/accounts/1", {"expected_revision": 2, "archived": True})
    assert archived["archived_at"] is not None
    assert client.get("/api/money/accounts").json()[0]["archived_at"] is not None
    missing = client.patch("/api/money/accounts/99", json={"expected_revision": 1}, headers=HEADERS)
    assert missing.status_code == 404
    assert set(missing.json()) == {"code", "message"}


def test_account_refuses_float_cents_with_flat_error(client):
    response = client.post(
        "/api/money/accounts", json={**CORRENTE, "opening_balance_cents": 10.5}, headers=HEADERS
    )
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}


def test_patch_with_null_on_a_required_column_is_422_not_500(client):
    post(client, "/api/money/accounts", CORRENTE)
    for body in (
        {"expected_revision": 1, "name": None},
        {"expected_revision": 1, "opening_balance_cents": None},
        {"expected_revision": 1, "kind": None},
    ):
        response = client.patch("/api/money/accounts/1", json=body, headers=HEADERS)
        assert response.status_code == 422, response.text
        assert set(response.json()) == {"code", "message"}
    cleared = patch(client, "/api/money/accounts/1", {"expected_revision": 1, "institution": None})
    assert cleared["institution"] is None
    names = {c["name"]: c for c in client.get("/api/money/categories").json()}
    category = client.patch(
        f"/api/money/categories/{names['Lazer']['id']}",
        json={"expected_revision": 1, "name": None},
        headers=HEADERS,
    )
    assert category.status_code == 422
    row = post(client, "/api/money/transactions", STEAM)["transaction"]
    review = client.patch(
        f"/api/money/transactions/{row['id']}",
        json={"expected_revision": 1, "review_state": None},
        headers=HEADERS,
    )
    assert review.status_code == 422
    assert set(review.json()) == {"code", "message"}


# Categorias


def test_categories_seeded_and_limited_to_two_levels(client):
    categories = client.get("/api/money/categories").json()
    names = {c["name"]: c for c in categories}
    assert names["IOF"]["parent_id"] == names["Taxas"]["id"]
    child = post(
        client,
        "/api/money/categories",
        {"name": "Feira", "type": "despesa", "parent_id": names["Mercado"]["id"]},
    )
    assert child["parent_id"] == names["Mercado"]["id"]
    too_deep = client.post(
        "/api/money/categories",
        json={"name": "Orgânicos", "type": "despesa", "parent_id": child["id"]},
        headers=HEADERS,
    )
    assert too_deep.status_code == 422
    assert too_deep.json()["code"] == "category_depth"
    wrong_type = client.post(
        "/api/money/categories",
        json={"name": "Bônus", "type": "receita", "parent_id": names["Mercado"]["id"]},
        headers=HEADERS,
    )
    assert wrong_type.status_code == 422
    assert wrong_type.json()["code"] == "category_type"


def test_category_patch_renames_reparents_and_archives(client):
    names = {c["name"]: c for c in client.get("/api/money/categories").json()}
    lazer, taxas, iof = names["Lazer"], names["Taxas"], names["IOF"]
    renamed = patch(
        client,
        f"/api/money/categories/{lazer['id']}",
        {"expected_revision": 1, "name": "Lazer e cultura"},
    )
    assert renamed["name"] == "Lazer e cultura"
    # Taxas tem filho: não pode virar filho de outra (dois níveis, sem ciclo).
    cycle = client.patch(
        f"/api/money/categories/{taxas['id']}",
        json={"expected_revision": 1, "parent_id": lazer["id"]},
        headers=HEADERS,
    )
    assert cycle.status_code == 422
    assert cycle.json()["code"] == "category_depth"
    own = client.patch(
        f"/api/money/categories/{taxas['id']}",
        json={"expected_revision": 1, "parent_id": taxas["id"]},
        headers=HEADERS,
    )
    assert own.status_code == 422
    moved = patch(
        client, f"/api/money/categories/{iof['id']}", {"expected_revision": 1, "parent_id": None}
    )
    assert moved["parent_id"] is None
    archived = patch(
        client, f"/api/money/categories/{iof['id']}", {"expected_revision": 2, "archived": True}
    )
    assert archived["archived_at"] is not None
    listed = {c["name"]: c for c in client.get("/api/money/categories").json()}
    assert listed["IOF"]["archived_at"] is not None


# Lançamentos


def test_manual_transaction_keeps_foreign_values_and_infers_the_rate(client):
    post(client, "/api/money/accounts", CORRENTE)
    created = post(client, "/api/money/transactions", STEAM)
    row = created["transaction"]
    assert created["possible_duplicate_ids"] == []
    assert (row["amount_cents"], row["original_minor_units"], row["original_scale"]) == (
        -10915,
        1999,
        2,
    )
    assert row["original_currency"] == "USD"
    assert (row["exchange_rate_decimal"], row["exchange_rate_source"]) == (
        "5.460230115",
        "inferida",
    )
    assert row["competence_month"] == "2026-10"
    assert row["review_state"] == "pendente"
    assert row["source"] == "manual"
    assert row["description_normalized"] == "STEAMGAMES.COM"
    assert row["content_key"].startswith("v1:")
    informed = post(
        client,
        "/api/money/transactions",
        {**STEAM, "posted_on": "2026-10-21", "exchange_rate_decimal": "5.46"},
    )["transaction"]
    assert (informed["exchange_rate_decimal"], informed["exchange_rate_source"]) == (
        "5.46",
        "informada",
    )


def test_separate_iof_is_linked_to_the_purchase_and_stays_one_transaction(client):
    post(client, "/api/money/accounts", CORRENTE)
    purchase = post(client, "/api/money/transactions", STEAM)["transaction"]
    iof = post(client, "/api/money/transactions", IOF)["transaction"]
    linked = patch(
        client,
        f"/api/money/transactions/{iof['id']}",
        {"expected_revision": 1, "iof_of_id": purchase["id"]},
    )
    assert linked["iof_of_id"] == purchase["id"]
    purchase_after = next(
        t
        for t in client.get("/api/money/transactions").json()["items"]
        if t["id"] == purchase["id"]
    )
    assert (purchase_after["iof_cents"], purchase_after["iof_mode"]) == (437, "separate")
    page = client.get("/api/money/transactions", params={"month": "2026-10"}).json()
    assert page["total"] == 2
    assert sum(t["amount_cents"] for t in page["items"]) == -11352


def test_duplicate_preview_lists_same_content_key(client):
    post(client, "/api/money/accounts", CORRENTE)
    first = post(client, "/api/money/transactions", STEAM)["transaction"]
    second = post(client, "/api/money/transactions", STEAM)
    assert second["possible_duplicate_ids"] == [first["id"]]
    assert second["transaction"]["id"] != first["id"]


def test_transaction_list_filters_and_pages(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    names = {c["name"]: c for c in client.get("/api/money/categories").json()}
    post(client, "/api/money/transactions", STEAM)
    post(client, "/api/money/transactions", {**IOF, "account_id": 2})
    post(
        client,
        "/api/money/transactions",
        {
            "account_id": 1,
            "posted_on": "2026-09-30",
            "amount_cents": 1240000,
            "kind": "receita",
            "description": "SALARIO",
            "category_id": names["Salário"]["id"],
        },
    )
    get = lambda **params: client.get("/api/money/transactions", params=params).json()  # noqa: E731
    assert get()["total"] == 3
    assert get(month="2026-10")["total"] == 2
    assert get(account_id=2)["total"] == 1
    assert get(category_id=names["Salário"]["id"])["total"] == 1
    assert get(review_state="revisado")["total"] == 0
    page = get(limit=1, offset=1)
    assert (page["total"], len(page["items"]), page["limit"], page["offset"]) == (3, 1, 1, 1)
    assert client.get("/api/money/transactions", params={"month": "2026-13"}).status_code == 422
    assert client.get("/api/money/transactions", params={"limit": 0}).status_code == 422


def test_oldest_competence_month_ignores_posting_order_and_voided_entries(client, db_path):
    url = "/api/money/transactions"
    post(client, "/api/money/accounts", CARTAO)
    post(client, url, {**IOF, "posted_on": "2026-06-01", "competence_month": "2026-10"})
    post(client, url, {**IOF, "posted_on": "2026-09-05", "competence_month": "2026-09"})
    voided = post(client, url, {**IOF, "posted_on": "2026-01-02"})["transaction"]["id"]
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE [transaction] SET voided_at='2026-10-01' WHERE id=?", (voided,))
    page = client.get(url, params={"limit": 1}).json()
    assert page["items"][0]["competence_month"] == "2026-10"
    assert page["oldest_competence_month"] == "2026-09"
    assert client.get(url, params={"month": "2026-01"}).json()["oldest_competence_month"] is None


def test_transaction_review_and_category_are_manual(client):
    post(client, "/api/money/accounts", CORRENTE)
    names = {c["name"]: c for c in client.get("/api/money/categories").json()}
    row = post(client, "/api/money/transactions", STEAM)["transaction"]
    reviewed = patch(
        client,
        f"/api/money/transactions/{row['id']}",
        {"expected_revision": 1, "review_state": "revisado", "category_id": names["Lazer"]["id"]},
    )
    assert (reviewed["review_state"], reviewed["category_source"], reviewed["revision"]) == (
        "revisado",
        "manual",
        2,
    )
    stale = client.patch(
        f"/api/money/transactions/{row['id']}",
        json={"expected_revision": 1, "review_state": "pendente"},
        headers=HEADERS,
    )
    assert stale.status_code == 409
    unknown_category = client.patch(
        f"/api/money/transactions/{row['id']}",
        json={"expected_revision": 2, "category_id": 999},
        headers=HEADERS,
    )
    assert unknown_category.status_code == 422
    assert unknown_category.json()["code"] == "category_unknown"


def test_reversal_links_only_to_a_purchase_of_the_same_account(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    purchase = post(client, "/api/money/transactions", STEAM)["transaction"]
    reversal = post(
        client,
        "/api/money/transactions",
        {**STEAM, "amount_cents": 10915, "kind": "estorno", "description": "ESTORNO STEAM"},
    )["transaction"]
    linked = patch(
        client,
        f"/api/money/transactions/{reversal['id']}",
        {"expected_revision": 1, "reversal_of_id": purchase["id"]},
    )
    assert linked["reversal_of_id"] == purchase["id"]
    not_reversal = client.patch(
        f"/api/money/transactions/{purchase['id']}",
        json={"expected_revision": 1, "reversal_of_id": reversal["id"]},
        headers=HEADERS,
    )
    assert not_reversal.status_code == 422
    assert not_reversal.json()["code"] == "reversal_kind"
    other = post(client, "/api/money/transactions", {**IOF, "account_id": 2})["transaction"]
    other_account = client.patch(
        f"/api/money/transactions/{reversal['id']}",
        json={"expected_revision": 2, "reversal_of_id": other["id"]},
        headers=HEADERS,
    )
    assert other_account.status_code == 422
    assert other_account.json()["code"] == "link_account"


def test_card_transaction_takes_competence_from_the_invoice(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO invoice(account_id, competence_month, closes_on, due_on, statement_status)"
            " VALUES (2, '2026-11', '2026-10-24', '2026-11-01', 'aberta')"
        )
        con.commit()
    row = post(
        client,
        "/api/money/transactions",
        {**STEAM, "account_id": 2, "posted_on": "2026-10-25", "invoice_id": 1},
    )["transaction"]
    assert row["competence_month"] == "2026-11"
    wrong_account = client.post(
        "/api/money/transactions",
        json={**STEAM, "account_id": 1, "invoice_id": 1},
        headers=HEADERS,
    )
    assert wrong_account.status_code == 422
    assert wrong_account.json()["code"] == "invoice_account"
    unknown_account = client.post(
        "/api/money/transactions", json={**STEAM, "account_id": 9}, headers=HEADERS
    )
    assert unknown_account.status_code == 422
    assert unknown_account.json()["code"] == "account_unknown"


def test_manual_card_purchase_after_closing_day_takes_next_invoice_month(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    on_closing = post(
        client, "/api/money/transactions", {**STEAM, "account_id": 2, "posted_on": "2026-10-24"}
    )["transaction"]
    after = post(
        client, "/api/money/transactions", {**STEAM, "account_id": 2, "posted_on": "2026-10-27"}
    )["transaction"]
    current = post(client, "/api/money/transactions", {**STEAM, "posted_on": "2026-10-27"})
    assert on_closing["competence_month"] == "2026-10"
    assert after["competence_month"] == "2026-11"
    assert current["transaction"]["competence_month"] == "2026-10"


def test_current_account_competence_is_the_month_of_posting(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    other_month = client.post(
        "/api/money/transactions",
        json={**STEAM, "competence_month": "2026-11"},
        headers=HEADERS,
    )
    assert other_month.status_code == 422
    assert other_month.json()["code"] == "competence_month"
    same_month = post(client, "/api/money/transactions", {**STEAM, "competence_month": "2026-10"})
    assert same_month["transaction"]["competence_month"] == "2026-10"
    # Cartão sem fatura cadastrada mantém a regra documentada: vale o mês informado.
    card = post(
        client,
        "/api/money/transactions",
        {**STEAM, "account_id": 2, "competence_month": "2026-11"},
    )
    assert card["transaction"]["competence_month"] == "2026-11"


def test_iof_link_refuses_included_purchase_and_non_expense_lines(client):
    post(client, "/api/money/accounts", CORRENTE)
    included = post(
        client, "/api/money/transactions", {**STEAM, "iof_cents": 437, "iof_mode": "included"}
    )["transaction"]
    iof = post(client, "/api/money/transactions", IOF)["transaction"]
    conflict = client.patch(
        f"/api/money/transactions/{iof['id']}",
        json={"expected_revision": 1, "iof_of_id": included["id"]},
        headers=HEADERS,
    )
    assert conflict.status_code == 422
    assert conflict.json()["code"] == "iof_mode_conflict"
    items = {t["id"]: t for t in client.get("/api/money/transactions").json()["items"]}
    assert (items[included["id"]]["iof_mode"], items[included["id"]]["revision"]) == ("included", 1)
    assert items[iof["id"]]["iof_of_id"] is None
    credit = post(
        client,
        "/api/money/transactions",
        {**IOF, "amount_cents": 437, "kind": "receita", "description": "CREDITO"},
    )["transaction"]
    purchase = post(client, "/api/money/transactions", {**STEAM, "posted_on": "2026-10-21"})
    wrong_kind = client.patch(
        f"/api/money/transactions/{credit['id']}",
        json={"expected_revision": 1, "iof_of_id": purchase["transaction"]["id"]},
        headers=HEADERS,
    )
    assert wrong_kind.status_code == 422
    assert wrong_kind.json()["code"] == "iof_kind"


def test_installment_is_posted_at_most_once(client, db_path):
    post(client, "/api/money/accounts", CARTAO)
    with closing(get_conn(db_path)) as con:
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count, quality)"
            " VALUES (1, 'AMAZON MARKETPLACE', 3, 'informado')"
        )
        con.execute(
            "INSERT INTO installment(purchase_id, number, expected_month, expected_amount_cents,"
            " quality, state) VALUES (1, 1, '2026-10', -15790, 'informado', 'prevista')"
        )
        con.commit()
    body = {
        "account_id": 1,
        "posted_on": "2026-10-20",
        "amount_cents": -15790,
        "kind": "despesa",
        "description": "AMAZON MARKETPLACE PARC 01/03",
        "installment_id": 1,
    }
    post(client, "/api/money/transactions", body)
    second = client.post("/api/money/transactions", json=body, headers=HEADERS)
    assert second.status_code == 409
    assert second.json()["code"] == "installment_taken"


def test_manual_transfer_leg_is_refused_until_the_transfer_flow(client):
    post(client, "/api/money/accounts", CORRENTE)
    response = client.post(
        "/api/money/transactions",
        json={
            "account_id": 1,
            "posted_on": "2026-11-01",
            "amount_cents": -431280,
            "kind": "transferencia",
            "description": "PAGAMENTO DE FATURA",
        },
        headers=HEADERS,
    )
    assert response.status_code == 422
    assert response.json()["code"] == "transfer_manual"
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_exchange_rate_must_be_positive_finite_and_come_with_a_currency(client):
    post(client, "/api/money/accounts", CORRENTE)
    for rate in ("NaN", "Infinity", "-5", "0", "5e0", "5_46"):
        response = client.post(
            "/api/money/transactions",
            json={**STEAM, "exchange_rate_decimal": rate},
            headers=HEADERS,
        )
        assert response.status_code == 422, rate
        assert set(response.json()) == {"code", "message"}
    domestic = client.post(
        "/api/money/transactions", json={**IOF, "exchange_rate_decimal": "5.46"}, headers=HEADERS
    )
    assert domestic.status_code == 422
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_responses_and_logs_never_carry_descriptions_or_payloads(client, caplog):
    post(client, "/api/money/accounts", CORRENTE)
    marker = "payload-sintetico-confidencial"
    post(client, "/api/money/transactions", {**STEAM, "description": marker})
    bad = client.post(
        "/api/money/transactions",
        json={**STEAM, "description": marker, "amount_cents": 1.5},
        headers=HEADERS,
    )
    assert bad.status_code == 422
    assert marker not in bad.text
    missing = client.patch(
        "/api/money/transactions/999",
        json={"expected_revision": 1, "review_state": "revisado"},
        headers=HEADERS,
    )
    assert missing.status_code == 404
    assert marker not in caplog.text
    assert "10915" not in caplog.text


def snapshot(db_path):
    with closing(get_conn(db_path)) as con:
        return [
            tuple(row)
            for row in con.execute(
                "SELECT 't', id, revision, updated_at FROM [transaction] UNION ALL"
                " SELECT 'a', id, revision, updated_at FROM account UNION ALL"
                " SELECT 'c', id, revision, updated_at FROM category"
            )
        ]


def test_get_never_writes(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/transactions", STEAM)
    before = snapshot(db_path)
    assert len(before) == 1 + 1 + 14
    for path in ("/api/money/accounts", "/api/money/categories", "/api/money/transactions"):
        assert client.get(path).status_code == 200
    assert snapshot(db_path) == before
