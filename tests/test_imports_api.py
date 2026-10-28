"""Rotas `/api/imports` e `/api/jobs` (03 §6, §8 "Arquivos"; GC §6): upload por corpo bruto."""

import logging
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.db import init_db
from app.main import create_app
from app.services.imports.readers import READERS, ParsedDocument, ReaderError
from app.settings import Settings
from core.imports.normalized import NormalizedRow, normalize_description
from core.money.types import Source

HEADERS = {"X-TomorrowPath": "1"}
OUTUBRO = b"2026-10-20;-10915;STEAMGAMES.COM;F1\n2026-10-21;-4599;PADARIA DO BAIRRO;F2\n"


def fake_reader(data):
    rows = []
    for line in data.decode("utf-8").splitlines():
        parts = line.split(";")
        if len(parts) < 3:
            raise ReaderError("corrompido", line)
        rows.append(
            NormalizedRow(
                posted_on=date.fromisoformat(parts[0]),
                amount_cents=int(parts[1]),
                description_original=parts[2],
                description_normalized=normalize_description(parts[2]),
                fitid=parts[3] if len(parts) > 3 else None,
            )
        )
    return ParsedDocument(rows=rows, namespace="ofx:077", parser_version="fake-1")


@pytest.fixture
def client(tmp_path, monkeypatch):
    monkeypatch.setitem(READERS, Source.ofx, fake_reader)
    db_path = tmp_path / "api.db"
    init_db(db_path)
    dist = tmp_path / "dist"
    dist.mkdir()
    app = create_app(Settings(app_db_path=db_path, frontend_dist_path=dist, import_max_bytes=512))
    with TestClient(app, base_url="http://127.0.0.1:8792") as client:
        response = client.post(
            "/api/money/accounts",
            json={"name": "Inter", "kind": "corrente", "opening_date": "2026-01-01"},
            headers=HEADERS,
        )
        assert response.status_code == 201
        yield client


def upload(client, content=OUTUBRO, *, filename="extrato.ofx", fmt="ofx", status=202, **extra):
    response = client.post(
        "/api/imports/preview",
        params={"account_id": 1, "format": fmt, "filename": filename},
        content=content,
        headers={**HEADERS, "Content-Type": "application/octet-stream", **extra},
    )
    assert response.status_code == status, response.text
    return response.json()


def wait_jobs(client):
    client.app.state.jobs.join()


def test_settings_have_one_new_key_with_default(monkeypatch):
    assert Settings().import_max_bytes == 20 * 1024 * 1024
    monkeypatch.setenv("TOMORROW_PATH_IMPORT_MAX_BYTES", "1024")
    assert Settings().import_max_bytes == 1024


def test_preview_returns_job_and_rows_appear_when_the_job_finishes(client):
    accepted = upload(client)
    assert accepted["reused"] is False
    assert accepted["batch_id"] == 1
    wait_jobs(client)
    job = client.get(f"/api/jobs/{accepted['job_id']}").json()
    assert (job["status"], job["kind"], job["result_id"]) == ("succeeded", "import_parse", 1)
    preview = client.get("/api/imports/1", params={"limit": 1}).json()
    assert preview["batch"]["state"] == "preview"
    assert preview["batch"]["row_count"] == 2
    assert preview["batch"]["sum_cents"] == -15514
    assert preview["total"] == 2 and len(preview["rows"]) == 1
    row = preview["rows"][0]
    assert (row["row_number"], row["decision"], row["effect"]) == (1, "nova", "criar")
    assert row["candidates"] == []
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_same_file_is_represented_with_the_existing_batch(client):
    first = upload(client)
    wait_jobs(client)
    again = upload(client)
    assert again == {"batch_id": first["batch_id"], "job_id": first["job_id"], "reused": True}


def test_commit_row_decisions_and_undo_through_the_api(client):
    upload(client)
    wait_jobs(client)
    committed = client.post(
        "/api/imports/1/commit", json={"expected_revision": 1}, headers=HEADERS
    ).json()
    assert (committed["state"], committed["created_count"], committed["can_undo"]) == (
        "committed",
        2,
        True,
    )
    assert client.get("/api/money/transactions").json()["total"] == 2
    history = client.get("/api/imports").json()
    assert [b["id"] for b in history] == [1]
    # Segundo arquivo: uma linha igual (liga), uma próxima (revisar).
    upload(
        client,
        b"2026-10-20;-10915;STEAMGAMES.COM\n2026-10-23;-4599;PADARIA DO BAIRRO\n",
        filename="b.ofx",
    )
    wait_jobs(client)
    rows = client.get("/api/imports/2").json()["rows"]
    assert [r["decision"] for r in rows] == ["duplicata", "revisar"]
    # O candidato traz o que a tela mostra ao lado da linha para decidir (1.9b, "Para conferir").
    candidate = {
        "transaction_id": 2,
        "match": "data",
        "posted_on": "2026-10-21",
        "description_original": "PADARIA DO BAIRRO",
        "amount_cents": -4599,
        "kind": "despesa",
    }
    assert rows[1]["candidates"] == [candidate]
    blocked = client.post("/api/imports/2/commit", json={"expected_revision": 1}, headers=HEADERS)
    assert (blocked.status_code, blocked.json()["code"]) == (409, "rows_pending")
    decided = client.patch(
        "/api/imports/2/rows/2",
        json={"expected_revision": 1, "decision": "distinta"},
        headers=HEADERS,
    ).json()
    assert (decided["decision"], decided["effect"], decided["decided_by"]) == (
        "distinta",
        "criar",
        "usuario",
    )
    assert decided["candidates"] == [candidate]
    stale = client.post("/api/imports/2/commit", json={"expected_revision": 1}, headers=HEADERS)
    assert (stale.status_code, stale.json()["code"]) == (409, "revision_conflict")
    client.post("/api/imports/2/commit", json={"expected_revision": 2}, headers=HEADERS)
    assert client.get("/api/money/transactions").json()["total"] == 3
    simulated = client.post("/api/imports/1/undo-preview", headers=HEADERS).json()
    assert simulated["can_undo"] is True
    assert (simulated["void_count"], simulated["keep_shared_count"]) == (1, 1)
    undone = client.post(
        "/api/imports/1/undo", json={"expected_revision": 2}, headers=HEADERS
    ).json()
    assert (undone["state"], undone["can_undo"]) == ("undone", False)
    assert client.get("/api/money/transactions").json()["total"] == 2
    refused = client.post("/api/imports/1/undo", json={"expected_revision": 3}, headers=HEADERS)
    assert (refused.status_code, refused.json()["code"]) == (409, "batch_state")


def test_choosing_one_of_two_candidates_links_it_and_creates_nothing(client):
    """Revisão da 1.9b (I2): com dois parecidos, a linha escolhe um e o commit não cria outro."""
    upload(client, b"2026-10-19;-12990;ACADEMIA\n2026-10-25;-12990;ACADEMIA\n")
    wait_jobs(client)
    client.post("/api/imports/1/commit", json={"expected_revision": 1}, headers=HEADERS)
    upload(client, b"2026-10-22;-12990;ACADEMIA\n", filename="b.ofx")
    wait_jobs(client)
    row = client.get("/api/imports/2").json()["rows"][0]
    assert row["decision"] == "revisar"
    assert [(c["transaction_id"], c["posted_on"]) for c in row["candidates"]] == [
        (1, "2026-10-19"),
        (2, "2026-10-25"),
    ]
    blind = client.patch(
        "/api/imports/2/rows/1",
        json={"expected_revision": 1, "decision": "duplicata"},
        headers=HEADERS,
    )
    assert (blind.status_code, blind.json()["code"]) == (422, "candidate_required")
    chosen = client.patch(
        "/api/imports/2/rows/1",
        json={"expected_revision": 1, "decision": "duplicata", "transaction_id": 2},
        headers=HEADERS,
    ).json()
    assert (chosen["decision"], chosen["transaction_id"]) == ("duplicata", 2)
    committed = client.post(
        "/api/imports/2/commit", json={"expected_revision": 2}, headers=HEADERS
    ).json()
    assert (committed["created_count"], committed["linked_count"]) == (0, 1)
    assert client.get("/api/money/transactions").json()["total"] == 2


def test_discard_preview_removes_the_batch(client):
    upload(client)
    wait_jobs(client)
    response = client.delete("/api/imports/1/preview", headers=HEADERS)
    assert response.status_code == 204
    assert client.get("/api/imports/1").status_code == 404
    assert client.get("/api/imports").json() == []


@pytest.mark.parametrize(
    "filename",
    [
        "\\\\servidor\\pasta\\extrato.ofx",
        "//servidor/pasta/extrato.ofx",
        "C:\\extratos\\x.ofx",
        "../x.ofx",
        "pasta/x.ofx",
        " ",
        "x\x00.ofx",
    ],
)
def test_unc_and_path_like_filenames_are_refused(client, filename):
    body = upload(client, filename=filename, status=400)
    assert body["code"] == "invalid_filename"
    assert client.get("/api/imports").json() == []


def test_upload_above_the_limit_is_refused_by_header_and_by_stream(client):
    body = upload(client, b"x" * 600, status=413)
    assert body["code"] == "upload_too_large"
    # Sem Content-Length confiável, o limite vale durante a leitura.
    response = client.post(
        "/api/imports/preview",
        params={"account_id": 1, "format": "ofx", "filename": "x.ofx"},
        content=iter([b"y" * 300, b"y" * 300]),
        headers={**HEADERS, "Content-Type": "application/octet-stream"},
    )
    assert (response.status_code, response.json()["code"]) == (413, "upload_too_large")
    assert client.get("/api/imports").json() == []


def test_empty_upload_and_unsupported_format_are_refused(client):
    assert upload(client, b"", status=400)["code"] == "upload_empty"
    assert upload(client, fmt="pdf", filename="f.pdf", status=400)["code"] == "format_unsupported"
    assert upload(client, fmt="txt", filename="f.txt", status=422)["code"] == "validation_error"


def test_mutations_need_the_local_header(client):
    response = client.post(
        "/api/imports/preview",
        params={"account_id": 1, "format": "ofx", "filename": "x.ofx"},
        content=OUTUBRO,
    )
    assert response.status_code == 403
    assert client.post("/api/imports/1/commit", json={"expected_revision": 1}).status_code == 403


def test_reader_failure_is_a_failed_batch_and_job_without_payload_in_log(client, caplog):
    with caplog.at_level(logging.INFO):
        accepted = upload(client, b"linha-sintetica-confidencial\n", filename="ruim.ofx")
        wait_jobs(client)
    job = client.get(f"/api/jobs/{accepted['job_id']}").json()
    assert job["status"] == "succeeded"
    batch = client.get("/api/imports/1").json()["batch"]
    assert (batch["state"], batch["error_code"]) == ("failed", "corrompido")
    assert "linha-sintetica-confidencial" not in caplog.text
    assert client.get("/api/jobs/999").status_code == 404
