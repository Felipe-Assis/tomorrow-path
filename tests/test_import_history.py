"""Carga histórica com dados sintéticos; nenhuma descrição sai na consulta de categorias."""

import csv
import io
import json
import logging
from contextlib import closing
from zipfile import ZipFile

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.services.imports.readers import READERS
from app.services.money.exports import export_data
from app.services.rituals.month import get_month
from core.money.types import Source
from tests.test_import_profiles import HEADERS, profile
from tests.test_import_profiles import client as client
from tests.test_imports_api import fake_reader
from tests.test_tabular import mapping

CONTENT = (
    "Data;Descrição;Valor;Categoria\n"
    "01/09/2026;Pessoa Sintética Alfa;-10,15;MERCÁDO\n"
    "02/09/2026;Pessoa Sintética Beta;-2,00; mercado \n"
    "03/09/2026;Pessoa Sintética Gama;-3,00;Ignorar\n"
    "04/10/2026;Pessoa Sintética Delta;-4,00;\n"
).encode()


def category(client, name="Alimentação", kind="despesa"):
    response = client.post(
        "/api/money/categories", json={"name": name, "type": kind}, headers=HEADERS
    )
    assert response.status_code == 201, response.text
    return response.json()


def history_profile(client):
    m = mapping()
    m["columns"]["category"] = "Categoria"
    return profile(client, m)


def set_map(client, p, values):
    return client.patch(
        f"/api/imports/profiles/{p['id']}",
        json={"expected_revision": p["revision"], "category_map": values},
        headers=HEADERS,
    )


def preview(client, p, content=CONTENT, cutoff=None):
    params = {"filename": "historico.csv", "format": "csv", "account_id": 1, "profile_id": p["id"]}
    if cutoff is not None:
        params["cutoff_on"] = cutoff
    response = client.post("/api/imports/preview", params=params, content=content, headers=HEADERS)
    assert response.status_code == 202, response.text
    client.app.state.jobs.join()
    return client.get(f"/api/imports/{response.json()['batch_id']}").json()


def commit(client, detail, **extra):
    b = detail["batch"]
    return client.post(
        f"/api/imports/{b['id']}/commit",
        json={"expected_revision": b["revision"], **extra},
        headers=HEADERS,
    )


def test_saved_map_wins_over_name_and_rule_and_null_stays_empty(client):
    chosen, named, ruled = category(client), category(client, "Mercado"), category(client, "Outros")
    p = history_profile(client)
    response = set_map(client, p, {" MERCÁDO ": chosen["id"], "Ignorar": None})
    assert response.status_code == 200, response.text
    p = response.json()
    assert p["revision"] == 2
    assert p["category_map"] == {"mercado": chosen["id"], "ignorar": None}
    assert (
        client.post(
            "/api/money/category-rules",
            json={
                "description": "Pessoa",
                "match_mode": "contains",
                "category_id": ruled["id"],
                "origin": "manual",
            },
            headers=HEADERS,
        ).status_code
        == 201
    )
    first = preview(client, p)
    assert [r["category_id"] for r in first["rows"]] == [
        chosen["id"],
        chosen["id"],
        None,
        ruled["id"],
    ]
    assert first["rows"][0]["category_id"] != named["id"]
    # Decidir uma linha reaplica as regras apenas nela; a correspondência continua vencendo.
    b = first["batch"]
    assert (
        client.patch(
            f"/api/imports/{b['id']}/rows/1",
            json={"expected_revision": b["revision"], "decision": "distinta"},
            headers=HEADERS,
        ).status_code
        == 200
    )
    updated = client.get(f"/api/imports/{b['id']}").json()
    assert updated["rows"][0]["category_id"] == chosen["id"]
    assert commit(client, updated).status_code == 200
    next_file = preview(client, p, CONTENT.replace(b"09/2026", b"08/2026"))
    assert next_file["rows"][0]["category_id"] == chosen["id"]
    assert next_file["rows"][2]["category_id"] is None
    assert set_map(client, {**p, "revision": 1}, {}).status_code == 409


def test_category_hints_only_expose_category_text_counts_and_current_map(client, caplog):
    p = history_profile(client)
    detail = preview(client, p)
    c = category(client)
    response = set_map(client, p, {"Mercado": c["id"], "Ignorar": None})
    assert response.status_code == 200, response.text
    with caplog.at_level(logging.INFO):
        response = client.get(f"/api/imports/batches/{detail['batch']['id']}/category-hints")
    assert response.status_code == 200, response.text
    assert response.json() == [
        {
            "text": "Ignorar",
            "normalized_text": "ignorar",
            "count": 1,
            "mapped": True,
            "category_id": None,
        },
        {
            "text": "MERCÁDO",
            "normalized_text": "mercado",
            "count": 2,
            "mapped": True,
            "category_id": c["id"],
        },
    ]
    for secret in ["Pessoa Sintética", "10,15", "1015", "description", "amount"]:
        assert secret not in response.text and secret not in caplog.text
    assert client.get("/api/imports/batches/999/category-hints").status_code == 404


def test_map_changes_invalidate_preview_and_archived_target_blocks_commit(client):
    c = category(client)
    p = history_profile(client)
    first = preview(client, p)
    response = set_map(client, p, {"Mercado": c["id"]})
    assert response.status_code == 200, response.text
    assert commit(client, first).json()["code"] == "preview_stale"
    fresh = preview(client, response.json())
    assert fresh["batch"]["id"] != first["batch"]["id"]
    assert (
        client.patch(
            f"/api/money/categories/{c['id']}",
            json={"expected_revision": c["revision"], "archived": True},
            headers=HEADERS,
        ).status_code
        == 200
    )
    assert commit(client, fresh).json()["code"] == "preview_stale"
    assert client.get("/api/money/transactions").json()["total"] == 0


@pytest.mark.parametrize("value", [999, True, "1", 0], ids=["unknown", "bool", "text", "zero"])
def test_map_rejects_invalid_category_ids_without_echo(client, value):
    p = history_profile(client)
    response = set_map(client, p, {"Categoria sintética": value})
    assert response.status_code == 422
    assert "Categoria sintética" not in response.text


def test_overlap_cutoff_and_opening_date_with_existing_ofx(client, monkeypatch):
    monkeypatch.setitem(READERS, Source.ofx, fake_reader)
    response = client.post(
        "/api/imports/preview",
        params={"filename": "ofx.ofx", "format": "ofx", "account_id": 1},
        content=b"2026-09-15;-100;Origem OFX;F1\n2026-10-02;-200;Origem OFX;F2\n",
        headers=HEADERS,
    )
    client.app.state.jobs.join()
    existing = client.get(f"/api/imports/{response.json()['batch_id']}").json()
    assert commit(client, existing).status_code == 200
    # Um anulado e uma outra conta não entram nas contagens da conta escolhida.
    with closing(get_conn(client.app.state.settings.app_db_path)) as con, con:
        con.execute("UPDATE account SET opening_date='2026-09-02' WHERE id=1")
        con.execute(
            "INSERT INTO account(name,kind,opening_date)"
            " VALUES ('Outra conta','corrente','2026-01-01')"
        )
        con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
            "description_original,description_normalized,review_state,source,content_key)"
            " SELECT 2,posted_on,competence_month,amount_cents,kind,description_original,"
            "description_normalized,review_state,source,content_key FROM [transaction] WHERE id=1"
        )
        con.execute("UPDATE [transaction] SET voided_at='2026-11-01' WHERE posted_on='2026-10-02'")
    p = history_profile(client)
    detail = preview(client, p, cutoff="2026-09-03")
    b = detail["batch"]
    assert b["first_row_on"] == "2026-09-01" and b["last_row_on"] == "2026-10-04"
    assert b["overlap_by_month"] == [
        {"month": "2026-09", "active_count": 1},
        {"month": "2026-10", "active_count": 0},
    ]
    assert b["before_opening_count"] == 1
    assert [r["before_opening"] for r in detail["rows"]] == [True, False, False]
    assert b["cutoff_on"] == "2026-09-03" and b["cutoff_excluded_count"] == 1
    assert b["row_count"] == 3 and len(detail["rows"]) == 3
    assert commit(client, detail).json()["cutoff_excluded_count"] == 1


def test_cutoff_changes_preview_but_committed_file_remains_idempotent(client):
    p = history_profile(client)
    full = preview(client, p)
    short = preview(client, p, cutoff="2026-09-02")
    assert full["batch"]["id"] != short["batch"]["id"]
    assert short["batch"]["row_count"] == 2
    assert preview(client, p, cutoff="2026-09-02")["batch"]["id"] == short["batch"]["id"]
    assert commit(client, short).status_code == 200
    assert preview(client, p)["batch"]["id"] == short["batch"]["id"]


def test_sibling_cutoff_preview_cannot_commit_same_file_twice(client):
    p = history_profile(client)
    full = preview(client, p)
    short = preview(client, p, cutoff="2026-09-02")
    assert commit(client, full).status_code == 200
    # A prévia mais nova foi lida antes do primeiro commit e ainda não tem candidatos.
    response = commit(client, short, historical=True)
    assert response.status_code == 409
    assert response.json()["code"] == "preview_stale"
    assert client.get("/api/money/transactions").json()["total"] == 4
    assert preview(client, p, cutoff="2026-09-02")["batch"]["id"] == full["batch"]["id"]


def test_historical_review_counts_month_pending_and_undo(client):
    c = category(client)
    p = history_profile(client)
    response = set_map(client, p, {"Mercado": c["id"], "Ignorar": None})
    assert response.status_code == 200, response.text
    detail = preview(client, response.json(), cutoff="2026-09-03")
    response = commit(client, detail, historical=True)
    assert response.status_code == 200, response.text
    b = response.json()
    assert b["historical"] is True
    assert (
        b["created_count"],
        b["reviewed_count"],
        b["unreviewed_count"],
        b["cutoff_excluded_count"],
        b["skipped_duplicate_count"],
    ) == (3, 2, 1, 1, 0)
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert [
            r[0] for r in con.execute("SELECT review_state FROM [transaction] ORDER BY id")
        ] == ["revisado", "revisado", "pendente"]
        pending = get_month(con, "2026-09").pending
        assert len(pending) == 1 and pending[0].kind == "sem_categoria"
    # Repetir commit devolve a marca/contagens já gravadas.
    assert commit(client, detail, historical=False).json() == b
    response = client.post(
        f"/api/imports/{b['id']}/undo",
        json={"expected_revision": b["revision"]},
        headers=HEADERS,
    )
    assert response.status_code == 200 and response.json()["historical"] is True
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_normal_import_stays_pending_and_duplicate_count_is_separate(client):
    c = category(client)
    p = history_profile(client)
    response = set_map(client, p, {"Mercado": c["id"]})
    assert response.status_code == 200, response.text
    p = response.json()
    first = preview(client, p, cutoff="2026-09-02")
    b = commit(client, first).json()
    assert b["historical"] is False and (b["reviewed_count"], b["unreviewed_count"]) == (0, 2)
    second = preview(client, p, CONTENT + b"05/10/2026;Nova;-1,00;\n")
    # Conteúdo idêntico exige decisão humana e continua sem descarte automático.
    for row in second["rows"][:2]:
        b = client.get(f"/api/imports/{second['batch']['id']}").json()["batch"]
        response = client.patch(
            f"/api/imports/{b['id']}/rows/{row['row_number']}",
            json={
                "expected_revision": b["revision"],
                "decision": "duplicata",
                "transaction_id": row["candidates"][0]["transaction_id"],
            },
            headers=HEADERS,
        )
        assert response.status_code == 200, response.text
    second = client.get(f"/api/imports/{second['batch']['id']}").json()
    response = commit(client, second, historical=True)
    assert response.status_code == 200, response.text
    assert response.json()["skipped_duplicate_count"] == 2
    assert response.json()["created_count"] == 3


def test_historical_closed_month_rolls_back_every_row(client):
    c = category(client)
    p = history_profile(client)
    response = set_map(client, p, {"Mercado": c["id"]})
    assert response.status_code == 200, response.text
    detail = preview(client, response.json())
    with closing(get_conn(client.app.state.settings.app_db_path)) as con, con:
        con.execute(
            "INSERT INTO month_close(month,state,snapshot_json) VALUES ('2026-10','fechado','{}')"
        )
    response = commit(client, detail, historical=True)
    assert response.status_code == 409
    assert client.get("/api/money/transactions").json()["total"] == 0
    assert (
        client.get(f"/api/imports/{detail['batch']['id']}").json()["batch"]["historical"] is False
    )


def test_history_upgrade_preserves_profiles_and_batches(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "import_history.sql")
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n < version])
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO import_profile(name,header_fingerprint,mapping_json,origin,"
            "created_at,updated_at) VALUES ('Perfil',?,'{}','manual','now','now')",
            ("a" * 64,),
        )
        con.execute(
            "INSERT INTO account(name,kind,opening_date) VALUES ('Conta','corrente','2026-01-01')"
        )
        con.execute(
            "INSERT INTO import_batch(account_id,profile_id,file_sha256,display_name,format,"
            "parser_version,namespace,state) VALUES (1,1,?,'arquivo','csv','v1','csv','preview')",
            ("b" * 64,),
        )
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT category_map_json FROM import_profile").fetchone()[0] == "{}"
        row = con.execute("SELECT * FROM import_batch").fetchone()
        assert row["profile_id"] == 1 and row["historical"] == 0 and row["cutoff_on"] is None
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []


def test_profile_creation_map_validation_and_export_preserve_history(client):
    c = category(client)
    p = history_profile(client)
    body = {key: p[key] for key in ["name", "header_fingerprint", "mapping", "origin"]}
    body["category_map"] = {" MERCÁDO ": c["id"], "Ignorar": None}
    response = client.post("/api/imports/profiles", json=body, headers=HEADERS)
    assert response.status_code == 201, response.text
    p = response.json()
    assert p["category_map"] == {"mercado": c["id"], "ignorar": None}
    detail = preview(client, p)
    assert commit(client, detail, historical=True).status_code == 200
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        content = export_data(con, "csv")
    with ZipFile(io.BytesIO(content)) as archive:
        profiles = list(
            csv.DictReader(io.StringIO(archive.read("import_profile.csv").decode("utf-8-sig")))
        )
        exported = next(row for row in profiles if int(row["id"]) == p["id"])
        assert json.loads(exported["category_map_json"]) == p["category_map"]
        batches = list(
            csv.DictReader(io.StringIO(archive.read("import_batch.csv").decode("utf-8-sig")))
        )
        assert batches[0]["historical"] == "1" and batches[0]["reviewed_count"] == "2"
    for invalid in [{"mercado": c["id"], "MERCÁDO": None}, {" ": None}, None]:
        assert set_map(client, p, invalid).status_code == 422
    assert (
        client.patch(
            f"/api/money/categories/{c['id']}",
            json={"expected_revision": c["revision"], "archived": True},
            headers=HEADERS,
        ).status_code
        == 200
    )
    assert set_map(client, p, {"Mercado": c["id"]}).status_code == 422


def test_historical_preserves_transfer_review_and_reports_actual_counts(client):
    c = category(client)
    p = history_profile(client)
    response = set_map(client, p, {"Mercado": c["id"]})
    assert response.status_code == 200, response.text
    detail = preview(
        client,
        response.json(),
        "Data;Descrição;Valor;Categoria\n01/09/2026;APLICAÇÃO CDB;-1,00;Mercado\n".encode(),
    )
    response = commit(client, detail, historical=True)
    assert response.status_code == 200, response.text
    assert (response.json()["reviewed_count"], response.json()["unreviewed_count"]) == (0, 1)
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        row = con.execute("SELECT kind,review_state FROM [transaction]").fetchone()
        assert tuple(row) == ("transferencia", "pendente")


def test_cutoff_before_first_line_has_zero_committed_rows(client):
    p = history_profile(client)
    detail = preview(client, p, cutoff="2026-08-31")
    assert detail["rows"] == []
    response = commit(client, detail, historical=True)
    assert response.status_code == 200, response.text
    b = response.json()
    assert (b["row_count"], b["created_count"], b["cutoff_excluded_count"]) == (0, 0, 4)
    assert (b["reviewed_count"], b["unreviewed_count"], b["skipped_duplicate_count"]) == (0, 0, 0)
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_opening_warning_refreshes_after_account_date_is_moved(client):
    p = history_profile(client)
    account = client.get("/api/money/accounts").json()[0]
    response = client.patch(
        "/api/money/accounts/1",
        json={
            "expected_revision": account["revision"],
            **client.get(
                "/api/money/accounts/1/opening-preview", params={"opening_date": "2026-09-03"}
            ).json(),
        },
        headers=HEADERS,
    )
    assert response.status_code == 200, response.text
    detail = preview(client, p)
    assert detail["batch"]["before_opening_count"] == 2
    decided = client.patch(
        f"/api/imports/{detail['batch']['id']}/rows/1",
        json={"expected_revision": detail["batch"]["revision"], "decision": "distinta"},
        headers=HEADERS,
    )
    assert decided.status_code == 200, decided.text
    assert decided.json()["before_opening"] is True
    response = client.patch(
        "/api/money/accounts/1",
        json={
            "expected_revision": response.json()["revision"],
            **client.get(
                "/api/money/accounts/1/opening-preview", params={"opening_date": "2026-09-01"}
            ).json(),
        },
        headers=HEADERS,
    )
    assert response.status_code == 200, response.text
    refreshed = client.get(f"/api/imports/{detail['batch']['id']}").json()
    assert refreshed["batch"]["before_opening_count"] == 0
    assert not any(row["before_opening"] for row in refreshed["rows"])


def test_importing_history_before_opening_does_not_change_balance(client):
    p = history_profile(client)
    account = client.get("/api/money/accounts").json()[0]
    response = client.patch(
        "/api/money/accounts/1",
        json={
            "expected_revision": account["revision"],
            **client.get(
                "/api/money/accounts/1/opening-preview", params={"opening_date": "2026-10-01"}
            ).json(),
            "opening_balance_cents": 100000,
        },
        headers=HEADERS,
    )
    assert response.status_code == 200
    before = response.json()["balance_cents"]
    detail = preview(client, p, cutoff="2026-09-30")
    response = commit(client, detail, historical=True)
    assert response.status_code == 200, response.text
    assert response.json()["created_count"] == 3
    assert client.get("/api/money/accounts").json()[0]["balance_cents"] == before
