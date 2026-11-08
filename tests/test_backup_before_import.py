"""Backup automático antes de uma carga histórica e a leitura do último backup (B-1)."""

import sqlite3
from contextlib import closing

import pytest
from fastapi import HTTPException

import app.services.imports.batches as batches
from app.db import get_conn, write_tx
from tests.test_import_history import commit, history_profile, preview
from tests.test_import_profiles import HEADERS
from tests.test_import_profiles import client as client

client = client


def backup_files(client):
    return list((client.app.state.settings.app_db_path.parent / "backups").glob("*.sqlite3"))


def test_historical_commit_backs_up_before_writing(client, monkeypatch):
    detail = preview(client, history_profile(client))
    real = batches.create_backup
    seen = {}

    def spy(path):
        # Na hora do backup nada foi gravado: o lote ainda é prévia e não há lançamento.
        with closing(sqlite3.connect(path)) as other:
            seen["state"] = other.execute("SELECT state FROM import_batch").fetchone()[0]
            seen["rows"] = other.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0]
        return real(path)

    monkeypatch.setattr(batches, "create_backup", spy)
    assert commit(client, detail, historical=True).status_code == 200
    assert seen == {"state": "preview", "rows": 0}
    (file,) = backup_files(client)
    with closing(sqlite3.connect(file)) as copy:
        assert copy.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 0


def test_historical_commit_stops_when_backup_fails(client, monkeypatch):
    detail = preview(client, history_profile(client))

    def broken(path):
        raise OSError("disco cheio")

    monkeypatch.setattr(batches, "create_backup", broken)
    response = commit(client, detail, historical=True)
    assert response.status_code == 503
    assert response.json()["code"] == "backup_before_import_failed"
    assert client.get("/api/money/transactions").json()["total"] == 0
    assert client.get(f"/api/imports/{detail['batch']['id']}").json()["batch"]["state"] == "preview"


def test_normal_commit_does_not_back_up(client):
    detail = preview(client, history_profile(client))
    assert commit(client, detail).status_code == 200
    assert backup_files(client) == []


def test_historical_service_commit_without_backup_path_writes_nothing(client):
    detail = preview(client, history_profile(client))
    batch = detail["batch"]
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        with pytest.raises(HTTPException) as failure, write_tx(con):
            batches.commit_batch(
                con, batch["id"], expected_revision=batch["revision"], historical=True
            )
    assert failure.value.status_code == 503
    assert failure.value.detail["code"] == "backup_before_import_failed"
    assert client.get("/api/money/transactions").json()["total"] == 0
    assert client.get(f"/api/imports/{batch['id']}").json()["batch"]["state"] == "preview"
    assert backup_files(client) == []


def test_repeating_historical_commit_does_not_make_another_backup(client):
    detail = preview(client, history_profile(client))
    first = commit(client, detail, historical=True)
    assert first.status_code == 200, first.text
    files = backup_files(client)
    assert len(files) == 1
    repeated = commit(client, detail, historical=True)
    assert repeated.status_code == 200, repeated.text
    assert repeated.json() == first.json()
    assert backup_files(client) == files


def test_latest_backup_is_empty_then_reports_the_newest(client):
    empty = client.get("/api/backups/latest", headers=HEADERS)
    assert empty.status_code == 200
    assert empty.json()["latest"] is None
    assert empty.json()["folder"].endswith("backups")
    created = client.post("/api/backups", headers=HEADERS).json()
    latest = client.get("/api/backups/latest", headers=HEADERS).json()["latest"]
    assert latest["backup_id"] == created["backup_id"]
    assert latest["size_bytes"] > 0
    assert latest["created_at"]
