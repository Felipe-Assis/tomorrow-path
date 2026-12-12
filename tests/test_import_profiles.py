import logging
import sqlite3
from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.imports import batches
from app.settings import Settings
from tests.test_tabular import mapping

HEADERS = {"X-TomorrowPath": "1"}
CONTENT = "Data;Descrição;Valor\n01/10/2026;Loja sintética;-10,15\n".encode()


@pytest.fixture
def client(tmp_path):
    path = tmp_path / "api.db"
    init_db(path)
    with TestClient(
        create_app(Settings(app_db_path=path, frontend_dist_path=tmp_path / "dist")),
        base_url="http://127.0.0.1:8792",
    ) as client:
        assert (
            client.post(
                "/api/money/accounts",
                json={"name": "Conta sintética", "kind": "corrente", "opening_date": "2026-01-01"},
                headers=HEADERS,
            ).status_code
            == 201
        )
        yield client


def inspect_file(client, content=CONTENT):
    return client.post(
        "/api/imports/inspect", params={"filename": "extrato.csv"}, content=content, headers=HEADERS
    )


def profile(client, m=None):
    inspection = inspect_file(client).json()["inspection"]
    response = client.post(
        "/api/imports/profiles",
        json={
            "name": "Perfil sintético",
            "header_fingerprint": inspection["header_fingerprint"],
            "mapping": m or mapping(),
            "origin": "manual",
        },
        headers=HEADERS,
    )
    assert response.status_code == 201, response.text
    return response.json()


def preview(client, profile_id=None, content=CONTENT):
    params = {"filename": "extrato.csv", "format": "csv", "account_id": 1}
    if profile_id:
        params["profile_id"] = profile_id
    response = client.post("/api/imports/preview", params=params, content=content, headers=HEADERS)
    client.app.state.jobs.join()
    return response


def test_inspection_is_read_only_and_matches_profile(client):
    p = profile(client)
    second = profile(client)
    content = CONTENT.replace("Descrição".encode(), b" DESCRICAO ").replace(b"Data", b"DATA")
    response = inspect_file(client, content)
    assert response.status_code == 200
    assert {r["id"] for r in response.json()["profiles"]} == {p["id"], second["id"]}
    assert client.get("/api/imports").json() == []
    assert all(r["last_used_at"] is None for r in client.get("/api/imports/profiles").json())
    assert inspect_file(client).json()["guess_mapping"]["columns"]["amount"] == "Valor"


def test_profile_revision_requires_new_preview_and_delete_checks_use(client):
    response = preview(client)
    assert response.status_code == 400 and response.json()["code"] == "perfil_obrigatorio"
    p = profile(client)
    batch_id = preview(client, p["id"]).json()["batch_id"]
    batch = client.get(f"/api/imports/{batch_id}").json()["batch"]
    assert batch["profile_revision"] == 1
    assert (
        client.delete(
            f"/api/imports/profiles/{p['id']}", params={"expected_revision": 1}, headers=HEADERS
        ).json()["code"]
        == "perfil_em_uso"
    )
    changed = mapping(sign="invertido")
    response = client.patch(
        f"/api/imports/profiles/{p['id']}",
        json={"expected_revision": 1, "mapping": changed},
        headers=HEADERS,
    )
    assert response.status_code == 200 and response.json()["revision"] == 2
    assert (
        client.patch(
            f"/api/imports/profiles/{p['id']}",
            json={"expected_revision": 1, "name": "Novo"},
            headers=HEADERS,
        ).status_code
        == 409
    )
    response = client.post(
        f"/api/imports/{batch_id}/commit",
        json={"expected_revision": batch["revision"]},
        headers=HEADERS,
    )
    assert response.status_code == 409 and response.json()["code"] == "preview_stale"
    fresh = preview(client, p["id"]).json()
    assert fresh["batch_id"] != batch_id
    assert client.get(f"/api/imports/{fresh['batch_id']}").json()["batch"]["sum_cents"] == 1015
    assert client.get("/api/imports/profiles").json()[0]["last_used_at"] is not None


def test_tabular_commit_and_undo_and_logs(client, caplog):
    p = profile(client)
    with caplog.at_level(logging.INFO):
        batch_id = preview(client, p["id"]).json()["batch_id"]
        batch = client.get(f"/api/imports/{batch_id}").json()["batch"]
        response = client.post(
            f"/api/imports/{batch_id}/commit",
            json={"expected_revision": batch["revision"]},
            headers=HEADERS,
        )
        assert response.status_code == 200, response.text
        committed = response.json()
        assert committed["created_count"] == 1
        response = client.post(
            f"/api/imports/{batch_id}/undo",
            json={"expected_revision": committed["revision"]},
            headers=HEADERS,
        )
        assert response.status_code == 200 and response.json()["state"] == "undone"
        assert client.get("/api/money/transactions").json()["total"] == 0
        response = preview(client, p["id"], CONTENT.replace(b"01/10/2026", b"invalid"))
        failed = client.get(f"/api/imports/{response.json()['batch_id']}").json()["batch"]
        assert failed["error_code"] == "linhas_invalidas"
    assert "Loja sintética" not in caplog.text and "10,15" not in caplog.text
    assert "invalid" not in caplog.text


def test_overlapping_csv_previews_require_a_fresh_preview_after_first_commit(client):
    p = profile(client)
    header, shared = CONTENT.splitlines(keepends=True)
    second_content = header + b"05/10/2026;Outra loja;-5,00\n" + shared
    first = preview(client, p["id"]).json()["batch_id"]
    second = preview(client, p["id"], second_content).json()["batch_id"]
    second_url = f"/api/imports/{second}"
    before = client.get(second_url).json()
    assert [row["decision"] for row in before["rows"]] == ["nova", "nova"]

    def commit_batch(batch_url, revision):
        return client.post(
            f"{batch_url}/commit", json={"expected_revision": revision}, headers=HEADERS
        )

    assert commit_batch(f"/api/imports/{first}", 1).status_code == 200
    response = commit_batch(second_url, before["batch"]["revision"])
    assert (response.status_code, response.json().get("code")) == (409, "preview_stale")
    assert client.get(second_url).json() == before
    assert client.get("/api/money/transactions").json()["total"] == 1

    assert client.delete(f"{second_url}/preview", headers=HEADERS).status_code == 204
    fresh = preview(client, p["id"], second_content).json()["batch_id"]
    fresh_url = f"/api/imports/{fresh}"
    detail = client.get(fresh_url).json()
    assert [row["decision"] for row in detail["rows"]] == ["nova", "duplicata"]
    response = commit_batch(fresh_url, detail["batch"]["revision"])
    assert response.status_code == 200, response.text
    assert (response.json()["created_count"], response.json()["linked_count"]) == (1, 1)
    assert client.get("/api/money/transactions").json()["total"] == 2


@pytest.mark.parametrize(
    "decimal,amount",
    [(",", "1.234,5.6"), (".", "1,234.5,6"), (",", "1.234,00.000")],
    ids=["comma", "dot", "zeros"],
)
def test_malformed_money_fails_entire_preview_and_blocks_commit(client, decimal, amount, caplog):
    p = profile(client, mapping(decimal=decimal))
    content = (
        "Data;Descrição;Valor\n01/10/2026;Antes;10\n"
        f"02/10/2026;Inválida;{amount}\n03/10/2026;Depois;20\n"
    ).encode()
    with caplog.at_level(logging.INFO):
        batch_id = preview(client, p["id"], content).json()["batch_id"]
        detail = client.get(f"/api/imports/{batch_id}").json()
        batch = detail["batch"]
        assert (batch["state"], batch["error_code"]) == ("failed", "linhas_invalidas")
        assert detail["rows"] == []
        response = client.post(
            f"/api/imports/{batch_id}/commit",
            json={"expected_revision": batch["revision"]},
            headers=HEADERS,
        )
        assert response.status_code == 409 and response.json()["code"] == "batch_state"
    assert client.get("/api/money/transactions").json()["total"] == 0
    assert all(cell not in caplog.text for cell in ["Antes", "Inválida", "Depois", amount])


def test_invalid_mapping_and_inspection_filename(client):
    p = profile(client)
    response = client.patch(
        f"/api/imports/profiles/{p['id']}",
        json={"expected_revision": 1, "mapping": {"secret": "conteudo sintetico"}},
        headers=HEADERS,
    )
    assert response.status_code == 422 and response.json()["code"] == "mapeamento_invalido"
    assert "conteudo sintetico" not in response.text
    assert (
        client.post(
            "/api/imports/inspect",
            params={"filename": "../arquivo.csv"},
            content=CONTENT,
            headers=HEADERS,
        ).status_code
        == 400
    )


@pytest.mark.parametrize(
    "bad", [[], None, "texto", {"version": 1}], ids=["array", "null", "text", "partial"]
)
def test_mapping_shape_is_always_a_safe_contract_error(client, bad):
    response = client.post(
        "/api/imports/profiles",
        json={"name": "Perfil", "header_fingerprint": "a" * 64, "mapping": bad, "origin": "manual"},
        headers=HEADERS,
    )
    assert response.status_code == 422
    assert response.json()["code"] == "mapeamento_invalido"


def test_unused_profile_deletion_and_revision(client):
    p = profile(client)
    url = f"/api/imports/profiles/{p['id']}"
    assert client.delete(url, params={"expected_revision": 2}, headers=HEADERS).status_code == 409
    assert client.delete(url, params={"expected_revision": 1}, headers=HEADERS).status_code == 204
    assert client.get("/api/imports/profiles").json() == []


def test_reused_preview_updates_last_used_at(client, monkeypatch):
    p = profile(client)
    monkeypatch.setattr(batches, "now_iso", lambda: "2026-11-02T12:00:00Z")
    first = preview(client, p["id"]).json()
    monkeypatch.setattr(batches, "now_iso", lambda: "2026-11-02T13:00:00Z")
    again = preview(client, p["id"]).json()
    assert again["reused"] and again["batch_id"] == first["batch_id"]
    assert client.get("/api/imports/profiles").json()[0]["last_used_at"] == "2026-11-02T13:00:00Z"


def test_row_decision_does_not_refresh_other_hint_categories(client):
    category = client.post(
        "/api/money/categories",
        json={"name": "Categoria sintética", "type": "despesa"},
        headers=HEADERS,
    ).json()
    m = mapping()
    m["columns"]["category"] = "Categoria"
    p = profile(client, m)
    content = (
        "Data;Descrição;Valor;Categoria\n"
        "01/10/2026;Loja A;-1,00;Categoria sintética\n"
        "02/10/2026;Loja B;-2,00;Categoria sintética\n"
    ).encode()
    batch_id = preview(client, p["id"], content).json()["batch_id"]
    before = client.get(f"/api/imports/{batch_id}").json()
    assert before["rows"][1]["category_id"] == category["id"]
    assert (
        client.patch(
            f"/api/money/categories/{category['id']}",
            json={"expected_revision": category["revision"], "archived": True},
            headers=HEADERS,
        ).status_code
        == 200
    )
    response = client.patch(
        f"/api/imports/{batch_id}/rows/1",
        json={"expected_revision": before["batch"]["revision"], "decision": "distinta"},
        headers=HEADERS,
    )
    assert response.status_code == 200
    after = client.get(f"/api/imports/{batch_id}").json()
    assert after["rows"][1] == before["rows"][1]


def test_category_hint_precedes_rule_and_counts_unmatched(client):
    category = client.post(
        "/api/money/categories", json={"name": "Alimentação", "type": "despesa"}, headers=HEADERS
    ).json()
    other = client.post(
        "/api/money/categories", json={"name": "Outros", "type": "despesa"}, headers=HEADERS
    ).json()
    assert (
        client.post(
            "/api/money/category-rules",
            json={
                "description": "Loja",
                "match_mode": "contains",
                "category_id": other["id"],
                "origin": "manual",
            },
            headers=HEADERS,
        ).status_code
        == 201
    )
    m = mapping()
    m["columns"]["category"] = "Categoria"
    p = profile(client, m)
    content = (
        "Data;Descrição;Valor;Categoria\n01/10/2026;Loja sintética;-10,15; ALIMENTACAO "
        "\n02/10/2026;Loja outra;-2,00;Inexistente\n"
    ).encode()
    batch_id = preview(client, p["id"], content).json()["batch_id"]
    result = client.get(f"/api/imports/{batch_id}").json()
    assert result["rows"][0]["category_id"] == category["id"]
    assert result["rows"][0]["category_source"] == "manual"
    assert result["rows"][1]["category_id"] is None
    assert result["batch"]["uncategorized_count"] == 1
    response = client.post(
        f"/api/imports/{batch_id}/commit",
        json={"expected_revision": result["batch"]["revision"]},
        headers=HEADERS,
    )
    assert response.status_code == 200, response.text


def test_upgrade_preserves_batches_and_adds_real_fk(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "import_profiles.sql")
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n < version])
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date) VALUES "
            "('Sintética','corrente','2026-01-01')"
        )
        con.execute(
            (
                "INSERT INTO import_batch(account_id,file_sha256,display_name,format,pars"
                "er_version,namespace,state) VALUES (1,?,'arquivo','ofx','v1','ofx:1','pr"
                "eview')"
            ),
            ("a" * 64,),
        )
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT display_name FROM import_batch").fetchone()[0] == "arquivo"
        assert any(
            row["from"] == "profile_id" and row["table"] == "import_profile"
            for row in con.execute("PRAGMA foreign_key_list(import_batch)")
        )
        with pytest.raises(sqlite3.IntegrityError):
            con.execute("UPDATE import_batch SET profile_id=999")
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
