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


def upload_card_pdf(client, tmp_path, *, lines=None, content=None):
    from tests.fixtures.pdf.gerador import gerar_pdf, linhas_inter

    client.app.state.settings.import_max_bytes = 100_000
    account = client.post(
        "/api/money/accounts",
        headers=HEADERS,
        json={"name": "Cartão PDF", "kind": "cartao", "opening_date": "2025-01-01"},
    )
    assert account.status_code == 201
    if content is None:
        content = gerar_pdf(
            linhas_inter() if lines is None else lines, tmp_path / "card.pdf"
        ).read_bytes()
    response = client.post(
        "/api/imports/preview",
        headers=HEADERS,
        content=content,
        params={"account_id": account.json()["id"], "format": "pdf", "filename": "fatura.pdf"},
    )
    assert response.status_code == 202, response.text
    wait_jobs(client)
    return client.get(f"/api/imports/{response.json()['batch_id']}").json()


def test_inter_pdf_http_confirm_commit_invoice_and_undo(client, tmp_path):
    result = upload_card_pdf(client, tmp_path)
    batch_id = result["batch"]["id"]
    assert result["total"] == 116
    statement = result["batch"]["card_statement"]
    assert statement == {
        "bank": "inter",
        "competence_month": None,
        "closes_on": None,
        "due_on": "2026-11-10",
        "informed_total_cents": 16880,
        "parsed_total_cents": 16880,
        "difference_cents": 0,
        "previous_payments": [{"posted_on": "2026-10-10", "amount_cents": 8000}],
        "invoice_id": None,
        "invoice_revision": None,
        "confirmed": False,
    }
    checked = client.patch(
        f"/api/imports/{batch_id}/card-statement",
        headers=HEADERS,
        json={
            "expected_revision": result["batch"]["revision"],
            "competence_month": "2026-10",
            "closes_on": "2026-10-30",
        },
    )
    assert checked.status_code == 200, checked.text
    assert checked.json()["card_statement"]["confirmed"] is True
    assert client.get("/api/money/invoices").json() == []
    applied = client.post(
        f"/api/imports/{batch_id}/commit",
        headers=HEADERS,
        json={"expected_revision": checked.json()["revision"]},
    )
    assert applied.status_code == 200, applied.text
    invoice_id = applied.json()["card_statement"]["invoice_id"]
    invoice = client.get(f"/api/money/invoices/{invoice_id}").json()
    assert len(invoice["items"]) == 116
    assert invoice["items_total_cents"] == 16880
    assert invoice["paid_cents"] == 0 and invoice["payments"] == []
    assert invoice["reconciled_at"] is None
    assert all(item["competence_month"] == "2026-10" for item in invoice["items"])
    assert client.get("/api/money/transactions").json()["total"] == 116
    undone = client.post(
        f"/api/imports/{batch_id}/undo",
        headers=HEADERS,
        json={"expected_revision": applied.json()["revision"]},
    )
    assert undone.status_code == 200, undone.text
    assert client.get("/api/money/invoices").json() == []


@pytest.mark.parametrize(
    "extra",
    [
        {"due_on": "2026-12-01"},
        {"informed_total_cents": 10},
        {"expected_revision": True},
        {"closes_on": None},
    ],
)
def test_card_statement_patch_is_strict(client, tmp_path, extra):
    result = upload_card_pdf(client, tmp_path)
    response = client.patch(
        f"/api/imports/{result['batch']['id']}/card-statement",
        headers=HEADERS,
        json={
            "expected_revision": result["batch"]["revision"],
            "competence_month": "2026-10",
            "closes_on": "2026-10-30",
            **extra,
        },
    )
    assert response.status_code == 422


def test_card_statement_patch_checks_batch_revision(client, tmp_path):
    result = upload_card_pdf(client, tmp_path)
    payload = {
        "expected_revision": result["batch"]["revision"],
        "competence_month": "2026-10",
        "closes_on": "2026-10-30",
    }
    route = f"/api/imports/{result['batch']['id']}/card-statement"
    assert client.patch(route, headers=HEADERS, json=payload).status_code == 200
    stale = client.patch(route, headers=HEADERS, json=payload)
    assert stale.status_code == 409 and stale.json()["code"] == "revision_conflict"


def test_inter_pdf_divergence_fails_without_confirmable_summary(client, tmp_path):
    from tests.fixtures.pdf.gerador import linhas_inter

    lines = [line.replace("R$ 168,80", "R$ 168,81") for line in linhas_inter()]
    result = upload_card_pdf(client, tmp_path, lines=lines)
    assert result["batch"]["state"] == "failed"
    assert result["batch"]["error_code"] == "total_divergente"
    assert result["batch"]["card_statement"] is None
    assert result["rows"] == []
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_drivewealth_pdf_cannot_enter_card_pipeline(client, tmp_path):
    from tests.test_drivewealth_pdf import TEXT

    result = upload_card_pdf(client, tmp_path, lines=TEXT.splitlines())
    assert result["batch"]["state"] == "failed"
    assert result["batch"]["error_code"] == "pdf_layout_unknown"


def test_protected_pdf_returns_safe_recoverable_error(client, tmp_path, caplog):
    from reportlab.lib.pdfencrypt import StandardEncryption
    from reportlab.pdfgen.canvas import Canvas

    path = tmp_path / "protected.pdf"
    pdf = Canvas(str(path), encrypt=StandardEncryption("synthetic-password"))
    pdf.drawString(10, 10, "SYNTHETIC-PRIVATE-CONTENT")
    pdf.save()
    result = upload_card_pdf(client, tmp_path, content=path.read_bytes())
    assert result["batch"]["state"] == "failed"
    assert result["batch"]["error_code"] == "pdf_password_required"
    assert result["batch"]["card_statement"] is None
    assert "synthetic-password" not in caplog.text
    assert "SYNTHETIC-PRIVATE-CONTENT" not in caplog.text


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


def test_reupload_after_interrupted_parse_reads_the_file_again(client):
    from contextlib import closing

    from app.db import get_conn

    first = upload(client)
    wait_jobs(client)
    # Reinício no meio da leitura: o job vira interrupted e o lote fica pendente, com o upload.
    with closing(get_conn(client.app.state.settings.app_db_path)) as con, con:
        con.execute("UPDATE job SET status='failed', error_code='interrupted'")
        con.execute("DELETE FROM import_row")
        con.execute("UPDATE import_batch SET parser_version='pendente', row_count=0")
    again = upload(client)
    assert (again["batch_id"], again["reused"]) == (first["batch_id"], True)
    assert again["job_id"] != first["job_id"]
    wait_jobs(client)
    batch = client.get(f"/api/imports/{first['batch_id']}").json()["batch"]
    assert (batch["state"], batch["parser_version"], batch["row_count"]) == (
        "preview",
        "fake-1",
        2,
    )
    assert batch["job_id"] == again["job_id"]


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


def test_empty_upload_wrong_pdf_destination_and_unknown_format_are_refused(client):
    assert upload(client, b"", status=400)["code"] == "upload_empty"
    assert upload(client, fmt="pdf", filename="f.pdf", status=422)["code"] == "invoice_account"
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
