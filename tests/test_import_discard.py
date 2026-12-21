from contextlib import closing
from pathlib import Path
from threading import Event

import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db, write_tx
from app.main import create_app
from app.services.imports import batches
from app.services.imports.readers import READERS, read_ofx
from app.settings import Settings
from core.money.types import Source
from tests.test_imports_api import upload
from tests.test_imports_migration import SQL_ACCOUNT
from tests.test_money_api import CORRENTE, HEADERS, patch, post
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path

OFX = (Path(__file__).parent / "fixtures/ofx/conta-xml-utf8.ofx").read_bytes()


@pytest.mark.parametrize("with_job", [False, True])
def test_discarded_pluggy_before_upgrade_cannot_commit_new_ofx(tmp_path, with_job):
    path = tmp_path / "legacy.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n <= 52])
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute(SQL_ACCOUNT)
        con.execute(
            "INSERT INTO import_batch(account_id,file_sha256,display_name,format,"
            "parser_version,namespace,state) VALUES(1,?,'Pluggy','api','pluggy-1',"
            "'pluggy','preview')",
            ("a" * 64,),
        )
        if with_job:
            con.execute(
                "INSERT INTO job(kind,dedup_key,status,result_id)"
                " VALUES('pluggy_sync','pluggy','succeeded',1)"
            )
        old = batches.get_batch(con, 1)
    with closing(get_conn(path)) as con, write_tx(con):
        batches.discard_preview(con, old.id)

    settings = Settings(app_db_path=path, frontend_dist_path=tmp_path)
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8792") as api:
        accepted = upload(api, OFX)
        api.app.state.jobs.join()
        current = api.get(f"/api/imports/{accepted['batch_id']}").json()["batch"]
        old_url = f"/api/imports/{old.id}"
        post(api, f"{old_url}/commit", {"expected_revision": old.revision}, 404)
        assert api.delete(f"{old_url}/preview", headers=HEADERS).status_code == 404
        assert api.get("/api/money/transactions").json()["total"] == 0
        assert current["id"] == (-2 if with_job else -1)
        saved = post(
            api,
            f"/api/imports/{current['id']}/commit",
            {"expected_revision": current["revision"]},
            200,
        )
        assert saved["created_count"] == 3


def test_discard_before_submit_leaves_no_job(client, db_path, monkeypatch):
    post(client, "/api/money/accounts", CORRENTE)
    jobs = client.app.state.jobs
    submit = jobs.submit

    def discard_first(kind, key, work, **kwargs):
        with closing(get_conn(db_path)) as con, write_tx(con):
            batches.discard_preview(con, int(key))
        return submit(kind, key, work, **kwargs)

    with monkeypatch.context() as patcher:
        patcher.setattr(jobs, "submit", discard_first)
        assert upload(client, OFX, status=404)["code"] == "not_found"
    jobs.join()
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT 1 FROM job WHERE kind='import_parse'").fetchone() is None
        assert con.execute("SELECT 1 FROM import_upload").fetchone() is None
    again = upload(client, OFX)
    jobs.join()
    assert client.get(f"/api/imports/{again['batch_id']}").json()["total"] == 3


@pytest.mark.parametrize("late_error", [False, True])
def test_discard_during_ofx_read_is_final(client, db_path, monkeypatch, late_error):
    post(client, "/api/money/accounts", CORRENTE)
    read, release = Event(), Event()
    unsupported = OFX.replace(b"BRL", b"USD")
    old, new = (unsupported, OFX) if late_error else (OFX, unsupported)

    def delayed_reader(content):
        try:
            return read_ofx(content)
        finally:
            if content == old:
                read.set()
                assert release.wait(10)

    monkeypatch.setitem(READERS, Source.ofx, delayed_reader)
    try:
        first = upload(client, old)
        assert read.wait(10)
        url = f"/api/imports/{first['batch_id']}"
        assert client.delete(f"{url}/preview", headers=HEADERS).status_code == 204
        with closing(get_conn(db_path)) as con:
            assert con.execute("SELECT 1 FROM import_upload").fetchone() is None
        if not late_error:
            patch(client, "/api/money/accounts/1", {"expected_revision": 1, "currency": "USD"})
        second = upload(client, new)
    finally:
        release.set()
    client.app.state.jobs.join()
    preview = client.get(f"/api/imports/{second['batch_id']}").json()
    if late_error:
        assert sorted(r["amount_cents"] for r in preview["rows"]) == [-1000, -50, 2550]
    else:
        assert preview["batch"]["error_code"] == "ofx_currency_unsupported"
        assert preview["rows"] == []
    assert client.get(url).status_code == 404
    discarded = client.get(f"/api/jobs/{first['job_id']}").json()
    assert (discarded["status"], discarded["result_id"]) == ("cancelled", None)
    assert second["job_id"] != first["job_id"]
    assert client.get(f"/api/jobs/{second['job_id']}").json()["result_id"] == second["batch_id"]


def test_old_preview_cannot_change_or_commit_same_file_after_restart(db_path, tmp_path):
    settings = Settings(app_db_path=db_path, frontend_dist_path=tmp_path)
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8792") as app:
        post(app, "/api/money/accounts", CORRENTE)
        old_url = f"/api/imports/{upload(app, OFX)['batch_id']}"
        app.app.state.jobs.join()
        revision = app.get(old_url).json()["batch"]["revision"]
        assert app.delete(f"{old_url}/preview", headers=HEADERS).status_code == 204

    with TestClient(create_app(settings), base_url="http://127.0.0.1:8792") as app:
        new_url = f"/api/imports/{upload(app, OFX)['batch_id']}"
        app.app.state.jobs.join()
        current = app.get(new_url).json()
        assert current["batch"]["revision"] == revision
        stale = {"expected_revision": revision}
        patch(app, f"{old_url}/rows/1", {**stale, "decision": "distinta"}, 404)
        post(app, f"{old_url}/commit", stale, 404)
        assert app.delete(f"{old_url}/preview", headers=HEADERS).status_code == 404
        assert app.get(new_url).json() == current
        assert app.get("/api/money/transactions").json()["total"] == 0
        assert post(app, f"{new_url}/commit", stale, 200)["created_count"] == 3
