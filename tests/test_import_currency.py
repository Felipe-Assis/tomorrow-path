import hashlib
from contextlib import closing
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db, write_tx
from app.main import create_app
from app.models.import_profiles import ProfileIn
from app.services.imports import batches, pluggy
from app.services.imports.profiles import create_profile
from app.services.imports.readers import READERS, read_ofx
from app.settings import Settings
from core.imports.statement_groups import StatementConfig
from core.money.types import Source
from tests.fixtures.pdf.gerador import gerar_pdf, linhas_inter
from tests.test_bb_account import bb_statement
from tests.test_inter_account import statement
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, patch, post
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path
from tests.test_pluggy_api import api as api
from tests.test_pluggy_api import commit as commit_pluggy
from tests.test_pluggy_api import inject, setup, sync
from tests.test_tabular import mapping

OFX = (Path(__file__).parent / "fixtures/ofx/conta-xml-utf8.ofx").read_bytes()
CSV = "Data;Descrição;Valor\n01/10/2026;Loja sintética;{}\n"
INTER = statement([("01/10/2026", "Pix enviado", "Loja sintética", -512)])
BB = bb_statement([("01/10/2026", "Pix - Enviado", "Loja sintética", -513)])


def add_profile(client, columns):
    return post(
        client,
        "/api/imports/profiles",
        {
            "name": "Sintético",
            "header_fingerprint": "a" * 64,
            "origin": "manual",
            "mapping": columns,
        },
    )["id"]


def submit(client, content, *, fmt="csv", profile_id=None):
    params = {"format": fmt, "filename": f"sintetico.{fmt}", "account_id": 1}
    if profile_id is not None:
        params["profile_id"] = profile_id
    response = client.post("/api/imports/preview", params=params, content=content, headers=HEADERS)
    client.app.state.jobs.join()
    return response


@pytest.mark.parametrize("account", [CORRENTE, CARTAO], ids=["corrente", "cartao"])
def test_ofx_in_reais_cannot_create_a_preview_for_usd(client, account):
    post(client, "/api/money/accounts", {**account, "currency": "USD"})
    response = submit(client, OFX, fmt="ofx")
    assert (response.status_code, response.json().get("code")) == (422, "currency_mismatch")
    assert client.get("/api/imports").json() == []


def test_inter_pdf_requires_brl_before_reading_the_upload(client):
    post(client, "/api/money/accounts", {**CARTAO, "currency": "USD"})
    response = submit(client, b"%PDF-sintetico", fmt="pdf")
    assert (response.status_code, response.json().get("code")) == (422, "currency_mismatch")
    assert client.get("/api/imports").json() == []


def test_inter_pdf_keeps_the_brl_charge_original_usd_and_separate_iof(client, tmp_path):
    post(client, "/api/money/accounts", CARTAO)
    pdf = gerar_pdf(linhas_inter(), tmp_path / "sintetico.pdf")
    response = submit(client, pdf.read_bytes(), fmt="pdf")
    assert response.status_code == 202, response.text
    preview = client.get(f"/api/imports/{response.json()['batch_id']}").json()
    assert preview["batch"]["state"] == "preview"
    (foreign,) = [row for row in preview["rows"] if row["original_currency"] == "USD"]
    assert (foreign["amount_cents"], foreign["original_minor_units"]) == (-200, -100)
    assert foreign["exchange_rate_decimal"] == "2.0000"
    iof = [row for row in preview["rows"] if row["description_original"].startswith("IOF")]
    assert len(iof) == 6 and all(row["original_currency"] is None for row in iof)


@pytest.mark.parametrize(
    ("fmt", "content", "layout", "profile"),
    [
        ("csv", INTER, "inter_conta", "auto"),
        ("csv", BB, "bb_conta", "statement"),
        ("xlsx", INTER, "inter_conta", "generic"),
        ("csv", CSV.format("-5,13").encode(), "bb_conta", "statement"),
    ],
    ids=["inter-auto", "bb-explicit", "inter-remapped", "statement-profile"],
)
def test_statement_requires_brl_with_or_without_its_own_profile(
    client, fmt, content, layout, profile
):
    post(client, "/api/money/accounts", {**CORRENTE, "currency": "USD"})
    profile_id = None
    if profile == "statement":
        profile_id = add_profile(client, StatementConfig(layout=layout).model_dump(mode="json"))
    elif profile == "generic":
        remapped = mapping()
        remapped["file"]["header_row"] = 5
        remapped["columns"]["date"] = "Data Lançamento"
        profile_id = add_profile(client, remapped)
    response = submit(client, content, fmt=fmt, profile_id=profile_id)
    assert (response.status_code, response.json().get("code")) == (422, "currency_mismatch")
    assert client.get("/api/imports").json() == []


@pytest.mark.parametrize(
    ("currency", "amount", "state"),
    [
        ("USD", "R$ 5,17", "failed"),
        ("BRL", "USD 5,17", "failed"),
        ("USD", "US$ 5,17", "preview"),
        ("USD", "5,17", "preview"),
    ],
)
def test_generic_csv_matches_the_destination_currency(client, db_path, currency, amount, state):
    post(client, "/api/money/accounts", {**CORRENTE, "currency": currency})
    profile_id = add_profile(client, mapping())
    response = submit(client, CSV.format(amount).encode(), profile_id=profile_id)
    assert response.status_code == 202, response.text
    batch_id = response.json()["batch_id"]
    preview = client.get(f"/api/imports/{batch_id}").json()
    batch = preview["batch"]
    assert batch["state"] == state
    if state == "failed":
        assert batch["error_code"] == "currency_mismatch"
        assert preview["rows"] == []
        with closing(get_conn(db_path)) as con:
            assert con.execute("SELECT 1 FROM import_upload").fetchone() is None
        return
    assert batch["parser_version"] == "tabular-2"
    post(client, f"/api/imports/{batch_id}/commit", {"expected_revision": batch["revision"]}, 200)
    with closing(get_conn(db_path)) as con:
        saved = con.execute(
            "SELECT a.currency,t.amount_cents FROM [transaction] t"
            " JOIN account a ON a.id=t.account_id"
        ).fetchone()
        assert tuple(saved) == (currency, 517)


def test_async_check_runs_again_before_writing_rows(client, db_path, monkeypatch):
    post(client, "/api/money/accounts", CORRENTE)

    def change_destination_during_read(content):
        document = read_ofx(content)
        with closing(get_conn(db_path)) as con, write_tx(con):
            con.execute("UPDATE account SET currency='USD' WHERE id=1")
        return document

    monkeypatch.setitem(READERS, Source.ofx, change_destination_during_read)
    batch_id = submit(client, OFX, fmt="ofx").json()["batch_id"]
    preview = client.get(f"/api/imports/{batch_id}").json()
    assert (preview["batch"]["state"], preview["batch"]["error_code"]) == (
        "failed",
        "currency_mismatch",
    )
    assert preview["rows"] == []


def seed_batch(con, content, *, fmt, version, namespace, state="preview", profile_id=None):
    pending = version == "pendente"
    batch_id = con.execute(
        "INSERT INTO import_batch(account_id,profile_id,profile_revision,file_sha256,display_name,"
        "format,parser_version,namespace,state,row_count) VALUES(1,?,?,?,'Sintético',?,?,?,?,?)",
        (
            profile_id,
            1 if profile_id else None,
            hashlib.sha256(content).hexdigest(),
            fmt,
            version,
            namespace,
            state,
            int(not pending),
        ),
    ).lastrowid
    if state == "preview":
        con.execute("INSERT INTO import_upload VALUES(?,?,?)", (batch_id, content, len(content)))
    if state == "preview" and not pending:
        con.execute(
            "INSERT INTO import_row(batch_id,row_number,posted_on,amount_cents,"
            "description_original,description_normalized,content_key,decision,effect)"
            " VALUES(?,1,'2026-10-01',-517,'Sintético','SINTETICO','seed','nova','criar')",
            (batch_id,),
        )
    return batch_id


def test_v52_previews_cannot_be_reused_or_committed_after_upgrade(tmp_path):
    path = tmp_path / "old.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n <= 52])
    content = CSV.format("R$ -5,17").encode()
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute(
            "INSERT INTO account(name,kind,currency,opening_date) VALUES('Sintética','corrente',"
            "'USD','2026-01-01')"
        )
        profile = create_profile(
            con,
            ProfileIn(
                name="Sintético", header_fingerprint="a" * 64, mapping=mapping(), origin="manual"
            ),
        ).id
        old_csv = seed_batch(
            con, content, fmt="csv", version="tabular-1", namespace="tabular:a", profile_id=profile
        )
        old_ofx = seed_batch(con, OFX, fmt="ofx", version="ofx-1", namespace="ofx:077")
        confirmed = seed_batch(
            con, OFX + b"\n", fmt="ofx", version="ofx-1", namespace="ofx:077", state="committed"
        )
        pending = seed_batch(con, OFX + b"\n\n", fmt="ofx", version="pendente", namespace="ofx")
    with TestClient(
        create_app(Settings(app_db_path=path, frontend_dist_path=tmp_path / "dist")),
        base_url="http://127.0.0.1:8792",
    ) as client:
        for upload, fmt, selected, code, status in (
            (content, "csv", profile, "preview_stale", 409),
            (OFX, "ofx", None, "currency_mismatch", 422),
        ):
            response = submit(client, upload, fmt=fmt, profile_id=selected)
            assert (response.status_code, response.json().get("code")) == (status, code)
        for batch_id, code, status in (
            (old_csv, "preview_stale", 409),
            (old_ofx, "currency_mismatch", 422),
        ):
            response = post(
                client,
                f"/api/imports/{batch_id}/commit",
                {"expected_revision": 1, "historical": batch_id == old_csv},
                status,
            )
            assert response["code"] == code
            discarded = client.delete(f"/api/imports/{batch_id}/preview", headers=HEADERS)
            assert discarded.status_code == 204
        assert not (tmp_path / "backups").exists()
        body = post(client, f"/api/imports/{confirmed}/commit", {"expected_revision": 10}, 200)
        assert (body["state"], body["revision"]) == ("committed", 1)
        assert client.get("/api/money/transactions").json()["total"] == 0
        batches.parse_batch(path, pending)
        failed = client.get(f"/api/imports/{pending}").json()["batch"]
        assert (failed["state"], failed["error_code"]) == ("failed", "currency_mismatch")
        replay = submit(client, content, profile_id=profile).json()["batch_id"]
        assert replay < 0
        failed = client.get(f"/api/imports/{replay}").json()["batch"]
        assert failed["error_code"] == "currency_mismatch"


def test_existing_usd_statement_cannot_be_reclassified(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    batch_id = submit(client, INTER).json()["batch_id"]
    before = client.get(f"/api/imports/{batch_id}").json()
    with closing(get_conn(db_path)) as con, write_tx(con):
        con.execute("UPDATE account SET currency='USD' WHERE id=1")
    response = client.patch(
        f"/api/imports/{batch_id}/account-statement",
        json={"expected_revision": before["batch"]["revision"], "holder_name": "Pessoa sintética"},
        headers=HEADERS,
    )
    assert (response.status_code, response.json().get("code")) == (422, "currency_mismatch")
    assert client.get(f"/api/imports/{batch_id}").json() == before


@pytest.mark.parametrize("change_source", [False, True], ids=["local", "local-and-source"])
def test_pluggy_rejects_card_type_changed_during_fetch(api, monkeypatch, change_source):
    client, app, path = api
    setup(api, account_type="CREDIT")
    inject(app, page="tx_credit_installments", account_type="CREDIT")
    normalize = pluggy.normalize_transactions

    def change_mapping_during_fetch(data, account_type):
        rows = normalize(data, account_type)
        with closing(get_conn(path)) as con, write_tx(con):
            con.execute("UPDATE account SET kind='corrente' WHERE id=1")
            if change_source:
                con.execute("UPDATE pluggy_account SET type='BANK' WHERE external_id='fake-bank'")
        return rows

    monkeypatch.setattr(pluggy, "normalize_transactions", change_mapping_during_fetch)
    response = client.post("/api/pluggy/sync", json={"force": True})
    expected = (409, "pluggy_mapping") if change_source else (422, "pluggy_account_type")
    assert (response.status_code, response.json().get("code")) == expected
    assert client.get("/api/imports").json() == []


@pytest.mark.parametrize("change_source", [False, True], ids=["local", "local-and-source"])
def test_pluggy_checks_card_preview_again_at_commit(api, change_source):
    client, app, path = api
    setup(api, account_type="CREDIT")
    inject(app, page="tx_credit_installments", account_type="CREDIT")
    batch_id = sync(client)
    url = f"/api/imports/{batch_id}"
    before = client.get(url).json()
    assert before["batch"]["sum_cents"] == -15_790
    account = patch(client, "/api/money/accounts/1", {"expected_revision": 1, "kind": "corrente"})
    if change_source:
        with closing(get_conn(path)) as con, write_tx(con):
            con.execute("UPDATE pluggy_batch SET before_json='{}' WHERE batch_id=?", (batch_id,))
            con.execute("UPDATE pluggy_account SET type='BANK' WHERE external_id='fake-bank'")
    body = {"expected_revision": before["batch"]["revision"]}
    expected = (409, "pluggy_mapping") if change_source else (422, "pluggy_account_type")
    response = client.post(f"{url}/commit", json=body)
    assert (response.status_code, response.json().get("code")) == expected
    assert client.get(url).json() == before
    with closing(get_conn(path)) as con:
        for table in ("invoice", "[transaction]", "pluggy_link"):
            assert con.execute(f"SELECT count(*) FROM {table}").fetchone()[0] == 0
    if change_source:
        assert client.delete(f"{url}/preview").status_code == 204
        return
    account = patch(
        client,
        "/api/money/accounts/1",
        {"expected_revision": account["revision"], "kind": "cartao"},
    )
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute("UPDATE pluggy_batch SET before_json='{}' WHERE batch_id=?", (batch_id,))
    first = post(client, f"{url}/commit", body, 200)
    patch(
        client,
        "/api/money/accounts/1",
        {"expected_revision": account["revision"], "kind": "corrente"},
    )
    assert post(client, f"{url}/commit", body, 200) == first


def test_pluggy_reuses_empty_batch_only_for_the_same_account_type(api):
    client, app, path = api
    setup(api, account_type="CREDIT")
    inject(app, account_type="CREDIT", transactions=[])
    commit_pluggy(client, sync(client))
    card_batch = sync(client)
    commit_pluggy(client, card_batch)
    assert sync(client) == card_batch
    patch(client, "/api/money/accounts/1", {"expected_revision": 1, "kind": "corrente"})
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute("UPDATE pluggy_account SET type='BANK' WHERE external_id='fake-bank'")
    inject(app, account_type="BANK", transactions=[])
    checking_batch = sync(client)
    assert checking_batch != card_batch
    assert client.get(f"/api/imports/{card_batch}").json()["batch"]["state"] == "committed"
    assert client.get(f"/api/imports/{checking_batch}").json()["batch"]["state"] == "preview"


def test_legacy_empty_preview_needs_a_reread_before_marking_missing_transactions(api):
    client, app, path = api
    setup(api)
    commit_pluggy(client, sync(client))
    inject(app, page="tx_disappeared")
    batch_id = sync(client)
    url = f"/api/imports/{batch_id}"
    preview = client.get(url).json()
    assert preview["rows"] == []
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute("UPDATE pluggy_batch SET before_json='{}' WHERE batch_id=?", (batch_id,))
    result = post(client, f"{url}/commit", {"expected_revision": preview["batch"]["revision"]}, 409)
    assert result["code"] == "preview_stale"
    assert client.get("/api/pluggy").json()["missing"] == []
    assert client.delete(f"{url}/preview").status_code == 204
    commit_pluggy(client, sync(client))
    assert len(client.get("/api/pluggy").json()["missing"]) == 1
