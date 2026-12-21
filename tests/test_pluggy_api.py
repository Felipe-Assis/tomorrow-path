"""Prévia, revisão, dinheiro e cofre do Meu Pluggy em banco descartável."""

import json
import logging
from contextlib import closing
from datetime import timedelta
from io import BytesIO
from zipfile import ZipFile

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.money.exports import export_data
from app.settings import Settings
from tests.test_pluggy_client import FIXTURES, NOW

HEADERS = {"X-TomorrowPath": "1"}
SECRET = "fake-vault-secret-pluggy"


@pytest.fixture
def api(tmp_path):
    config = Settings(app_db_path=tmp_path / "app.db", frontend_dist_path=tmp_path)
    app = create_app(config)
    with TestClient(app, base_url="http://127.0.0.1:8792", headers=HEADERS) as client:
        yield client, app, config.app_db_path


def inject(
    app,
    *,
    page="tx_v2_p1",
    account_type="BANK",
    item=None,
    fail=None,
    transactions=None,
    external_account="fake-bank",
):
    from app.routers.pluggy import get_clock, get_http_client, get_sleep

    calls = []

    def handler(request):
        calls.append(request)
        if fail:
            raise httpx.ConnectError("fake-sensitive-body", request=request)
        path = request.url.path
        if path == "/auth":
            return httpx.Response(200, json={"apiKey": "fake-memory-key"})
        if path.startswith("/items/"):
            return httpx.Response(
                200,
                json=item
                or {
                    "id": "fake-item",
                    "status": "UPDATED",
                    "lastUpdatedAt": NOW.isoformat(),
                    "consentExpiresAt": (NOW + timedelta(days=30)).isoformat(),
                },
            )
        if path == "/accounts":
            return httpx.Response(
                200,
                json={
                    "results": [
                        {
                            "id": external_account,
                            "name": "Conta exemplo",
                            "type": account_type,
                            "currencyCode": "BRL",
                            "owner": "fake-owner-not-persisted",
                        }
                    ],
                    "totalPages": 1,
                },
            )
        if path == "/bills":
            return httpx.Response(200, text=(FIXTURES / "bills.json").read_text())
        assert path == "/v2/transactions"
        if transactions is not None:
            return httpx.Response(200, json={"results": transactions, "next": None})
        return httpx.Response(
            200,
            text=(FIXTURES / f"{page}.json").read_text().replace("fake-card", "fake-bank")
            if page != "tx_v2_p1"
            else (FIXTURES / "tx_v2_p1.json")
            .read_text()
            .replace('"?accountId=fake-bank&after=fake-cursor"', "null"),
        )

    def http_client():
        with httpx.Client(transport=httpx.MockTransport(handler), trust_env=False) as client:
            yield client

    app.dependency_overrides[get_http_client] = http_client
    app.dependency_overrides[get_clock] = lambda: lambda: NOW
    app.dependency_overrides[get_sleep] = lambda: lambda _: None
    return calls


def setup(api, *, account_type="BANK"):
    client, app, _ = api
    calls = inject(app, account_type=account_type)
    credentials = client.put(
        "/api/pluggy/credentials",
        json={
            "client_id": "fake-client",
            "client_secret": SECRET,
            "expected_revision": 1,
        },
    )
    assert credentials.status_code == 200, credentials.text
    response = client.post(
        "/api/money/accounts",
        json={
            "name": "Conta exemplo",
            "kind": "cartao" if account_type == "CREDIT" else "corrente",
            "currency": "BRL",
            "opening_date": "2026-01-01",
        },
    )
    account = response.json()["id"]
    response = client.post(
        "/api/pluggy/items",
        json={
            "item_id": "fake-item",
            "label": "Banco do Brasil",
        },
    )
    assert response.status_code == 200, response.text
    response = client.put("/api/pluggy/accounts/fake-bank", json={"account_id": account})
    assert response.status_code == 200, response.text
    return calls, account


def sync(client):
    result = client.post("/api/pluggy/sync", json={"force": True})
    assert result.status_code == 200, result.text
    return result.json()["batch_ids"][0]


def commit(client, batch_id):
    preview = client.get(f"/api/imports/{batch_id}").json()
    response = client.post(
        f"/api/imports/{batch_id}/commit",
        json={
            "expected_revision": preview["batch"]["revision"],
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def active(path):
    with closing(get_conn(path)) as con:
        return [
            dict(r)
            for r in con.execute("SELECT * FROM [transaction] WHERE voided_at IS NULL ORDER BY id")
        ]


def test_default_get_is_off_and_never_uses_network_or_vault(api, monkeypatch):
    client, _, path = api
    with closing(get_conn(path)) as con:
        before = list(con.iterdump())
    monkeypatch.setattr("core.integrations.secrets.Secrets.get", lambda *_: pytest.fail("cofre"))
    result = client.get("/api/pluggy")
    assert result.status_code == 200
    assert result.headers["cache-control"] == "no-store"
    assert result.json()["enabled"] is False
    assert result.json()["items"] == []
    with closing(get_conn(path)) as con:
        assert list(con.iterdump()) == before


def test_sync_is_preview_until_common_commit_id_swap_keeps_user_edits_and_undo(api):
    client, app, path = api
    _, account = setup(api)
    first = sync(client)
    assert active(path) == []
    committed = commit(client, first)
    assert committed["created_count"] == 1
    row = active(path)[0]
    category = client.get("/api/money/categories").json()[0]["id"]
    with closing(get_conn(path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET category_id=?,category_source='manual',"
            "description_original='Edição da pessoa', revision=revision+1 WHERE id=?",
            (category, row["id"]),
        )
    inject(app, page="tx_id_swap")
    second = sync(client)
    assert len(active(path)) == 1
    commit(client, second)
    kept = active(path)[0]
    assert kept["category_id"] == category
    assert kept["description_original"] == "Edição da pessoa"
    assert kept["amount_cents"] == -15790
    with closing(get_conn(path)) as con:
        link = dict(con.execute("SELECT * FROM pluggy_link").fetchone())
    assert link["external_id"] == "fake-new"
    assert json.loads(link["external_id_history"]) == ["fake-old"]
    preview = client.post(f"/api/imports/{second}/undo-preview")
    assert preview.json()["can_undo"] is True
    current = client.get(f"/api/imports/{second}").json()["batch"]
    result = client.post(
        f"/api/imports/{second}/undo", json={"expected_revision": current["revision"]}
    )
    assert result.status_code == 200, result.text
    assert len(active(path)) == 1
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT external_id FROM pluggy_link").fetchone()[0] == "fake-old"
    assert account == kept["account_id"]


def test_seen_ids_are_reserved_and_two_identical_transactions_remain_two(api):
    client, app, path = api
    setup(api)
    commit(client, sync(client))
    inject(app, page="tx_seen_ids")
    batch = sync(client)
    commit(client, batch)
    assert len(active(path)) == 2
    with closing(get_conn(path)) as con:
        assert {r[0] for r in con.execute("SELECT external_id FROM pluggy_link")} == {
            "fake-old",
            "fake-identical",
        }


def test_disappearance_is_flagged_without_deleting_and_can_be_kept(api):
    client, app, path = api
    setup(api)
    commit(client, sync(client))
    inject(app, page="tx_disappeared")
    second = sync(client)
    assert client.get("/api/pluggy").json()["missing"] == []
    commit(client, second)
    assert len(active(path)) == 1
    missing = client.get("/api/pluggy").json()["missing"]
    assert len(missing) == 1
    assert missing[0]["description"] == active(path)[0]["description_original"]
    assert missing[0]["amount_cents"] == -15790
    response = client.post(
        f"/api/pluggy/missing/{missing[0]['transaction_id']}",
        json={
            "action": "keep",
            "expected_revision": missing[0]["revision"],
        },
    )
    assert response.status_code == 200, response.text
    assert client.get("/api/pluggy").json()["missing"] == []
    assert len(active(path)) == 1


def test_off_keeps_imports_and_deletes_only_own_secret(api, memory_keyring):
    client, _, path = api
    setup(api)
    commit(client, sync(client))
    memory_keyring.set_password("tomorrowpath", "google.refresh_token", "fake-google")
    assert client.post("/api/pluggy/disconnect").status_code == 200
    assert client.get("/api/pluggy").json()["enabled"] is False
    assert len(active(path)) == 1
    assert memory_keyring.get_password("tomorrowpath", "pluggy.client_secret") is None
    assert memory_keyring.get_password("tomorrowpath", "google.refresh_token") == "fake-google"
    assert client.post("/api/pluggy/sync", json={"force": True}).status_code == 409


def test_secret_never_leaks_to_response_db_export_or_logs(api, caplog):
    client, app, path = api
    caplog.set_level(logging.INFO)
    setup(api)
    commit(client, sync(client))
    with closing(get_conn(path)) as con:
        assert SECRET not in "\n".join(con.iterdump())
        assert "fake-memory-key" not in "\n".join(con.iterdump())
        archive = export_data(con, "csv")
    with ZipFile(BytesIO(archive)) as zipped:
        serialized = b"\n".join(zipped.read(n) for n in zipped.namelist()).decode("utf-8-sig")
    for sensitive in (SECRET, "fake-memory-key", "fake-owner-not-persisted"):
        assert sensitive not in serialized
        assert sensitive not in caplog.text
        assert sensitive not in client.get("/api/pluggy").text
    inject(app, fail=True)
    response = client.post("/api/pluggy/sync", json={"force": True})
    assert response.status_code == 503
    assert "fake-sensitive-body" not in response.text + caplog.text
    assert client.get("/api/health").status_code == 200
    assert len(active(path)) == 1


def test_keyring_failure_has_no_plaintext_fallback(api, monkeypatch):
    client, _, path = api

    def fail(*_):
        raise RuntimeError(SECRET)

    monkeypatch.setattr("core.integrations.secrets.Secrets.set", fail)
    response = client.put(
        "/api/pluggy/credentials",
        json={
            "client_id": "fake-client",
            "client_secret": SECRET,
            "expected_revision": 1,
        },
    )
    assert response.status_code == 503
    assert response.json()["code"] == "pluggy_vault"
    assert SECRET not in response.text
    with closing(get_conn(path)) as con:
        assert SECRET not in "\n".join(con.iterdump())
    assert client.get("/api/pluggy").json()["enabled"] is False


def test_card_bill_competence_and_installment_use_common_import_path(api):
    client, app, path = api
    setup(api, account_type="CREDIT")
    inject(app, page="tx_credit_installments", account_type="CREDIT")
    # A conta externa da fixture do cartão é substituída pelo ID mapeado na conexão sintética.
    data = (FIXTURES / "tx_credit_installments.json").read_text()
    assert "fake-card" in data
    batch = sync(client)
    commit(client, batch)
    transaction = active(path)[0]
    assert transaction["amount_cents"] == -15790
    assert transaction["competence_month"] == "2026-10"
    assert transaction["invoice_id"] is not None
    assert transaction["installment_id"] is not None
    with closing(get_conn(path)) as con:
        invoice = con.execute("SELECT * FROM invoice").fetchone()
        assert invoice["closes_on"] == "2026-10-24"
        assert invoice["due_on"] == "2026-11-01"
        assert invoice["informed_total_cents"] == 15790


def test_upgrade_keeps_previous_import_and_foreign_keys(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, f in _MIGRATIONS if f.name == "pluggy.sql")
    previous = [(n, f.read_text(encoding="utf-8")) for n, f in _MIGRATIONS if n < version]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date) VALUES('Exemplo','corrente','2026-01-01')"
        )
        con.execute(
            "INSERT INTO import_batch(account_id,file_sha256,display_name,format,"
            "parser_version,namespace,state) VALUES(1,?,'Exemplo','ofx','1','ofx:fake','preview')",
            ("a" * 64,),
        )
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM import_batch").fetchone()[0] == 1
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("SELECT enabled FROM pluggy_config").fetchone()[0] == 0
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


def test_client_id_setting_defaults_and_prefix(monkeypatch):
    assert Settings(_env_file=None).pluggy_client_id == ""
    monkeypatch.setenv("TOMORROW_PATH_PLUGGY_CLIENT_ID", "fake-client")
    assert Settings(_env_file=None).pluggy_client_id == "fake-client"


def test_discard_preview_cleans_only_preview_and_can_sync_again(api):
    client, _, path = api
    setup(api)
    first = sync(client)
    assert client.delete(f"/api/imports/{first}/preview").status_code == 204
    assert active(path) == []
    assert sync(client) > first


def test_preview_stale_after_user_edit_never_applies_partially(api):
    client, app, path = api
    setup(api)
    commit(client, sync(client))
    inject(app, page="tx_id_swap")
    second = sync(client)
    current = client.get(f"/api/imports/{second}").json()["batch"]
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET revision=revision+1")
        before = list(con.iterdump())
    response = client.post(
        f"/api/imports/{second}/commit", json={"expected_revision": current["revision"]}
    )
    assert response.status_code == 409
    assert response.json()["code"] == "preview_stale"
    with closing(get_conn(path)) as con:
        assert list(con.iterdump()) == before


def test_startup_only_enqueues_when_enabled_and_older_than_12_hours(api):
    from app.services.imports.pluggy import enqueue_if_due

    client, app, path = api
    queued = []

    class Queue:
        def submit(self, kind, key, work):
            queued.append((kind, key, work))
            return len(queued)

    enqueue_if_due(app.state.settings, Queue(), clock=lambda: NOW)
    assert queued == []
    setup(api)
    enqueue_if_due(app.state.settings, Queue(), clock=lambda: NOW)
    assert [q[0] for q in queued] == ["pluggy_sync"]
    commit(client, sync(client))
    queued.clear()
    enqueue_if_due(app.state.settings, Queue(), clock=lambda: NOW + timedelta(hours=11))
    assert queued == []
    enqueue_if_due(app.state.settings, Queue(), clock=lambda: NOW + timedelta(hours=12, seconds=1))
    assert len(queued) == 1
    assert active(path)


@pytest.mark.parametrize("offset,expected", [(7, 1), (8, 2)], ids=["seven-days", "eight-days"])
def test_id_swap_date_window_boundary(api, offset, expected):
    client, app, path = api
    setup(api)
    commit(client, sync(client))
    record = json.loads((FIXTURES / "tx_id_swap.json").read_text())["results"][0]
    record["date"] = f"2026-10-{18 + offset:02}T03:00:00Z"
    inject(app, transactions=[record])
    commit(client, sync(client))
    assert len(active(path)) == expected


def test_foreign_currency_is_refused_without_partial_preview(api):
    client, app, path = api
    setup(api)
    data = json.loads((FIXTURES / "tx_foreign_currency.json").read_text())["results"]
    data[0]["accountId"] = "fake-bank"
    inject(app, transactions=data)
    response = client.post("/api/pluggy/sync", json={"force": True})
    assert response.status_code == 503
    assert response.json()["code"] == "pluggy_currency"
    assert active(path) == []
    assert client.get("/api/pluggy").json()["batch_ids"] == []


def test_item_login_error_does_not_create_batch_and_keeps_bank_timestamp(api):
    client, app, path = api
    setup(api)
    timestamp = "2026-10-20T12:00:00Z"
    inject(app, item={"id": "fake-item", "status": "LOGIN_ERROR", "lastUpdatedAt": timestamp})
    response = client.post("/api/pluggy/sync", json={"force": True})
    assert response.status_code == 200
    assert response.json()["batch_ids"] == []
    state = response.json()["state"]["items"][0]
    assert state["status"] == "precisa_entrar"
    assert state["bank_updated_at"] == timestamp
    assert active(path) == []


def test_manual_duplicate_decision_rejects_edit_after_decision(api):
    client, app, path = api
    setup(api)
    commit(client, sync(client))
    record = json.loads((FIXTURES / "tx_id_swap.json").read_text())["results"][0]
    record["amount"] = "-158.00"
    record["id"] = "fake-old"
    inject(app, transactions=[record])
    batch_id = sync(client)
    preview = client.get(f"/api/imports/{batch_id}").json()
    assert preview["rows"][0]["decision"] == "revisar"
    response = client.patch(
        f"/api/imports/{batch_id}/rows/1",
        json={
            "decision": "duplicata",
            "expected_revision": preview["batch"]["revision"],
            "transaction_id": active(path)[0]["id"],
        },
    )
    assert response.status_code == 200, response.text
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET revision=revision+1")
    preview = client.get(f"/api/imports/{batch_id}").json()
    response = client.post(
        f"/api/imports/{batch_id}/commit", json={"expected_revision": preview["batch"]["revision"]}
    )
    assert response.status_code == 409
    assert response.json()["code"] == "preview_stale"


def test_archive_connection_preserves_transactions_and_batches_and_allows_new_item(api):
    client, app, path = api
    _, account_id = setup(api)
    first = sync(client)
    commit(client, first)
    before = active(path)
    response = client.delete("/api/pluggy/items/fake-item")
    assert response.status_code == 200, response.text
    assert response.json()["items"] == []
    assert active(path) == before
    assert (
        client.put("/api/pluggy/accounts/fake-bank", json={"account_id": account_id}).status_code
        == 404
    )
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM import_batch").fetchone()[0] == 1
        assert con.execute("SELECT COUNT(*) FROM pluggy_link").fetchone()[0] == 1
    inject(app, external_account="fake-new-account")
    response = client.post(
        "/api/pluggy/items", json={"item_id": "fake-new-item", "label": "Banco do Brasil"}
    )
    assert response.status_code == 200, response.text
    response = client.put("/api/pluggy/accounts/fake-new-account", json={"account_id": account_id})
    assert response.status_code == 200, response.text
    assert response.json()["items"][0]["accounts"][0]["account_id"] == account_id


def test_sixth_active_connection_is_refused_without_fetching(api):
    client, app, path = api
    setup(api)
    with closing(get_conn(path)) as con, con:
        for number in range(4):
            con.execute(
                "INSERT INTO pluggy_item(item_id,label) VALUES(?,?)",
                (f"fake-{number}", f"Banco {number}"),
            )
    calls = inject(app)
    response = client.post(
        "/api/pluggy/items", json={"item_id": "fake-sixth", "label": "Banco exemplo"}
    )
    assert response.status_code == 422
    assert response.json()["code"] == "pluggy_limit"
    assert calls == []


def test_ofx_identity_is_kept_and_missing_rows_of_same_month_require_review(api, monkeypatch):
    from app.db import write_tx
    from app.services.imports import batches
    from app.services.imports.readers import READERS, ParsedDocument
    from core.imports.normalized import NormalizedRow, normalize_description
    from core.money.types import Source

    client, app, path = api
    _, account_id = setup(api)
    row = NormalizedRow(
        posted_on=NOW.date().replace(day=18),
        amount_cents=-15790,
        description_original="LOJA EXEMPLO",
        description_normalized=normalize_description("LOJA EXEMPLO"),
        fitid="fake-ofx-id",
    )
    monkeypatch.setitem(
        READERS,
        Source.ofx,
        lambda _: ParsedDocument(
            rows=[row],
            namespace="ofx:fake",
            parser_version="fake-1",
        ),
    )
    with closing(get_conn(path)) as con, write_tx(con):
        batch_id = batches.create_preview(
            con, account_id=account_id, fmt=Source.ofx, display_name="Exemplo", content=b"fake-ofx"
        ).batch_id
    batches.parse_batch(path, batch_id)
    commit(client, batch_id)
    result = commit(client, sync(client))
    assert result["created_count"] == 0
    assert len(active(path)) == 1
    assert active(path)[0]["fitid"] == "fake-ofx-id"
    assert active(path)[0]["external_namespace"] == "ofx:fake"
    record = json.loads((FIXTURES / "tx_id_swap.json").read_text())["results"][0]
    record["amount"] = "-200.00"
    inject(app, transactions=[record])
    new_batch = sync(client)
    preview = client.get(f"/api/imports/{new_batch}").json()
    assert preview["rows"][0]["decision"] == "revisar"
    response = client.post(
        f"/api/imports/{new_batch}/commit", json={"expected_revision": preview["batch"]["revision"]}
    )
    assert response.status_code == 409
    assert len(active(path)) == 1


def test_card_preview_uses_statement_competence_for_closed_month_guard(api, monkeypatch):
    from app.services.imports import batches

    client, app, _ = api
    setup(api, account_type="CREDIT")
    record = {
        "id": "fake-earlier-purchase",
        "accountId": "fake-bank",
        "date": "2026-09-30T03:00:00Z",
        "description": "Loja exemplo",
        "amount": "157.90",
        "currencyCode": "BRL",
        "status": "POSTED",
        "type": "DEBIT",
        "creditCardMetadata": {"billId": "fake-bill"},
    }
    inject(app, account_type="CREDIT", transactions=[record])
    # A dependência de fechamento é simulada sem inventar a tabela da WP 1.9a.
    monkeypatch.setattr(batches, "closed_months", lambda con, months: sorted(months & {"2026-09"}))
    batch_id = sync(client)
    preview = client.get(f"/api/imports/{batch_id}").json()
    assert preview["batch"]["competence_month"] == "2026-10"
    assert preview["rows"][0]["decision"] == "nova"
    assert preview["rows"][0]["error_code"] is None


def test_disconnect_during_fetch_does_not_persist_new_preview(api):
    from app.routers.pluggy import get_http_client

    client, app, path = api
    setup(api)

    def handler(request):
        if request.url.path == "/auth":
            return httpx.Response(200, json={"apiKey": "fake-key"})
        if request.url.path.startswith("/items/"):
            return httpx.Response(200, json={"status": "UPDATED", "lastUpdatedAt": NOW.isoformat()})
        assert request.url.path == "/v2/transactions"
        assert client.post("/api/pluggy/disconnect").status_code == 200
        return httpx.Response(200, json={"results": [], "next": None})

    def http_client():
        with httpx.Client(transport=httpx.MockTransport(handler)) as http:
            yield http

    app.dependency_overrides[get_http_client] = http_client
    response = client.post("/api/pluggy/sync", json={"force": True})
    assert response.status_code == 409
    assert response.json()["code"] == "pluggy_disabled"
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM import_batch").fetchone()[0] == 0


def test_destination_changed_to_usd_during_fetch_creates_no_preview(api, monkeypatch):
    from app.services.imports import pluggy

    client, _, path = api
    _, account_id = setup(api)
    normalize = pluggy.normalize_transactions

    def change_currency(data, account_type):
        rows = normalize(data, account_type)
        with closing(get_conn(path)) as con, con:
            con.execute("UPDATE account SET currency='USD' WHERE id=?", (account_id,))
        return rows

    monkeypatch.setattr(pluggy, "normalize_transactions", change_currency)
    response = client.post("/api/pluggy/sync", json={"force": True})
    assert (response.status_code, response.json().get("code")) == (422, "pluggy_account_type")
    assert client.get("/api/imports").json() == []
