"""Uploads reais pelos leitores existentes, só com fixtures sintéticas e SQLite temporário."""

from contextlib import closing
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import get_conn, init_db
from app.main import create_app
from app.services import investments
from app.settings import Settings
from tests.test_okx_csv import csv_rows, encode_rows
from tests.test_okx_imports import fill

ROOT = Path(__file__).parent / "fixtures" / "investimentos"
PREFIX = "/api/investments/imports"
HEADERS = {"X-TomorrowPath": "1", "Content-Type": "application/octet-stream"}


@pytest.fixture
def client(tmp_path):
    path = tmp_path / "imports.db"
    init_db(path)
    app = create_app(Settings(app_db_path=path, frontend_dist_path=tmp_path / "dist"))
    with TestClient(app, base_url="http://127.0.0.1:8792", raise_server_exceptions=False) as client:
        for custodian in ("B3", "OKX"):
            response = client.post(
                "/api/money/accounts",
                json={
                    "name": custodian,
                    "kind": "investimento",
                    "custodian": custodian,
                    "opening_date": "2026-01-01",
                },
                headers={"X-TomorrowPath": "1"},
            )
            assert response.status_code == 201
        yield client


def sample(source):
    if source == "b3":
        return (
            ROOT / "b3/consolidado-mensal/b3-relatorio-consolidado-mensal.sintetico.xlsx"
        ).read_bytes()
    return (ROOT / f"okx/{source}-history/okx-{source}-history.sintetico.csv").read_bytes()


def upload(client, source="b3", action="preview", content=None, **params):
    query = {
        "account_id": 1 if source == "b3" else 2,
        "filename": "sintetico.xlsx" if source == "b3" else "sintetico.csv",
    }
    if source == "b3":
        query["month"] = "2026-09"
    query.update(params)
    return client.post(
        f"{PREFIX}/{'b3' if source == 'b3' else 'okx'}/{action}",
        params=query,
        content=sample(source) if content is None else content,
        headers=HEADERS,
    )


def snapshot(client):
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        return list(con.iterdump())


def sql(client, query):
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        return [dict(row) for row in con.execute(query)]


def confirm(client, source, preview, **params):
    query = {"preview_sha256": preview["preview_sha256"]}
    if source == "b3":
        query["month_confirmed"] = True
    query.update(params)
    return upload(client, source, "confirm", **query)


def test_b3_preview_is_read_only_and_confirm_replaces_month(client):
    before = snapshot(client)
    response = upload(client)
    assert response.status_code == 200
    preview = response.json()
    assert snapshot(client) == before
    assert preview["month"] == "2026-09"
    assert preview["requires_confirmation"] is True
    assert len(preview["positions"]) == 5
    assert sum(row["value_cents"] for row in preview["positions"]) == 499150
    assert len(preview["movements"]) == 2
    assert sum(row["amount_cents"] for row in preview["movements"]) == 8125
    assert len(preview["prices"]) == 3
    assert all(row["as_of"] == "2026-09-30" for row in preview["positions"])
    for _ in range(2):
        response = confirm(client, "b3", preview)
        assert response.status_code == 200, response.text
        assert response.json()["positions"] == 5
    assert sql(client, "SELECT count(*) AS n, sum(value_cents) AS total FROM position") == [
        {"n": 5, "total": 499150}
    ]
    state = sql(client, "SELECT * FROM integration_state WHERE name='b3'")[0]
    assert state["status"] == "ok" and state["detail"] == "arquivo"
    assert state["last_success_at"] and state["last_error_code"] is None


@pytest.mark.parametrize(
    "source,count,transfers",
    [("funding", 10, 2), ("trading", 2, 0)],
    ids=["funding", "trading"],
)
def test_okx_preview_and_confirm_keep_existing_deduplication(client, source, count, transfers):
    before = snapshot(client)
    response = upload(client, source)
    assert response.status_code == 200
    preview = response.json()
    assert snapshot(client) == before
    assert preview["source"] == source and len(preview["movements"]) == count
    assert preview["positions"] == [] and preview["prices"] == []
    assert "records" not in preview and "orders" not in preview
    assert preview["internal_transfer_count"] == transfers
    for row in preview["movements"]:
        assert "external_id" not in row
    for _ in range(2):
        response = confirm(client, source, preview)
        assert response.status_code == 200, response.text
        assert response.json()["movements"] == count
    assert sql(client, "SELECT count(*) AS n FROM investment_movement") == [{"n": count}]
    state = sql(client, "SELECT * FROM integration_state WHERE name='okx'")[0]
    assert state["status"] == "ok" and state["detail"] == "arquivo"
    assert state["last_success_at"] and state["last_error_code"] is None


def test_okx_preview_explains_a_file_with_only_internal_transfers(client):
    lines = sample("funding").splitlines(keepends=True)
    content = b"".join(lines[:2] + [line for line in lines if b"unified trading account" in line])
    preview = upload(client, "funding", content=content).json()
    assert preview["movements"] == [] and preview["warnings"] == []
    assert preview["internal_transfer_count"] == 2
    response = confirm(client, "funding", preview, content=content)
    assert response.status_code == 200 and response.json()["movements"] == 0
    assert sql(client, "SELECT count(*) AS n FROM okx_import_record") == [{"n": 2}]
    assert sql(client, "SELECT count(*) AS n FROM investment_movement") == [{"n": 0}]


def test_okx_preview_names_the_airdrop_apart_from_the_yield(client):
    preview = upload(client, "funding").json()
    kinds = [(row["kind"], row["asset"]["symbol"]) for row in preview["movements"]]
    assert ("airdrop", "ABC") in kinds
    assert sorted(symbol for kind, symbol in kinds if kind == "rendimento") == ["ETH", "XYZ"]
    assert confirm(client, "funding", preview).status_code == 200
    assert sql(client, "SELECT kind, count(*) AS n FROM investment_movement GROUP BY kind") == [
        {"kind": "airdrop", "n": 1},
        {"kind": "aplicacao_interna", "n": 3},
        {"kind": "conversao", "n": 2},
        {"kind": "entrada_de_dinheiro", "n": 1},
        {"kind": "rendimento", "n": 2},
        {"kind": "retirada", "n": 1},
    ]


def test_b3_requires_explicit_month_confirmation_and_keeps_mismatch_warning(client):
    preview = upload(client, month="2026-08").json()
    assert "b3_month_mismatch" in preview["warnings"]
    before = snapshot(client)
    response = confirm(client, "b3", preview, month="2026-08", month_confirmed=False)
    assert response.status_code == 409
    assert response.json()["code"] == "b3_month_confirmation_required"
    assert snapshot(client) == before
    assert confirm(client, "b3", preview, month="2026-08").status_code == 200
    assert sql(client, "SELECT DISTINCT as_of FROM position") == [{"as_of": "2026-08-31"}]


@pytest.mark.parametrize(
    "change", ["content", "month", "account"], ids=["content", "month", "account"]
)
def test_confirmation_hash_binds_file_month_and_account(client, change):
    preview = upload(client).json()
    before = snapshot(client)
    params = (
        {"content": sample("b3") + b"changed"}
        if change == "content"
        else {change if change == "month" else "account_id": "2026-08" if change == "month" else 2}
    )
    response = confirm(client, "b3", preview, **params)
    assert response.status_code == 409
    assert response.json()["code"] == "investment_preview_changed"
    assert snapshot(client) == before


@pytest.mark.parametrize("source", ["b3", "funding"], ids=["b3", "okx"])
def test_confirm_without_preview_hash_is_rejected(client, source):
    before = snapshot(client)
    assert upload(client, source, "confirm").status_code == 422
    assert snapshot(client) == before


@pytest.mark.parametrize("source", ["b3", "funding"], ids=["b3", "okx"])
@pytest.mark.parametrize("action", ["preview", "confirm"])
def test_upload_errors_are_safe_and_do_not_write(client, source, action, caplog):
    before = snapshot(client)
    params = {"preview_sha256": "0" * 64, "month_confirmed": True}
    for content, filename, status, code in [
        (b"", "sintetico.csv", 400, "upload_empty"),
        (b"private-content", r"\\private-server\share\file", 400, "invalid_filename"),
        (b"x" * 65, "sintetico.csv", 413, "upload_too_large"),
    ]:
        client.app.state.settings.import_max_bytes = 64
        response = upload(client, source, action, content=content, filename=filename, **params)
        assert response.status_code == status
        assert response.json()["code"] == code
        assert set(response.json()) == {"code", "message"}
        assert "private" not in response.text + caplog.text
    assert snapshot(client) == before


@pytest.mark.parametrize("source", ["b3", "funding"], ids=["b3", "okx"])
def test_stream_limit_without_content_length(client, source):
    client.app.state.settings.import_max_bytes = 64
    before = snapshot(client)
    response = upload(client, source, content=iter([b"x" * 32, b"x" * 33]))
    assert response.status_code == 413
    assert response.json()["code"] == "upload_too_large"
    assert snapshot(client) == before


@pytest.mark.parametrize("source", ["b3", "funding"], ids=["b3", "okx"])
def test_reader_errors_do_not_echo_file_or_payload(client, source, caplog):
    before = snapshot(client)
    response = upload(client, source, content=b"private-payload", filename="private-name.xlsx")
    assert response.status_code == 400
    assert set(response.json()) == {"code", "message"}
    assert response.json()["code"].startswith("b3_" if source == "b3" else "okx_")
    assert "private" not in response.text + caplog.text
    assert snapshot(client) == before


@pytest.mark.parametrize(
    "month",
    [None, "2026-13", "0000-01", "private-month"],
    ids=["missing", "invalid", "zero-year", "text"],
)
def test_b3_month_validation_is_safe(client, month):
    response = upload(client, month=month)
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}
    assert "private" not in response.text


@pytest.mark.parametrize("source", ["b3", "funding"], ids=["b3", "okx"])
def test_wrong_custodian_cannot_be_imported(client, source):
    before = snapshot(client)
    response = upload(client, source, account_id=2 if source == "b3" else 1)
    assert response.status_code == 422
    assert response.json()["code"] == (
        "b3_account_required" if source == "b3" else "okx_account_required"
    )
    assert snapshot(client) == before


def test_okx_conflicting_id_returns_409_and_preserves_state(client):
    preview = upload(client, "funding").json()
    assert confirm(client, "funding", preview).status_code == 200
    before = snapshot(client)
    changed = sample("funding").replace(b"0.000012345678901234", b"0.000012345678901235")
    assert changed != sample("funding")
    for response in (
        upload(client, "funding", content=changed),
        confirm(client, "funding", preview, content=changed),
    ):
        assert response.status_code == 409
        assert response.json()["code"] == "okx_id_conflict"
        assert set(response.json()) == {"code", "message"}
        assert "0.0000123" not in response.text
    assert snapshot(client) == before


def test_okx_conflict_inside_the_file_does_not_claim_a_previous_import(client):
    before = snapshot(client)
    rows = csv_rows("funding")
    rows.append([*rows[2][:4], "0.6", *rows[2][5:]])
    content = encode_rows(rows)
    for response in (
        upload(client, "funding", content=content),
        confirm(client, "funding", {"preview_sha256": "0" * 64}, content=content),
    ):
        assert response.status_code == 409
        assert response.json() == {
            "code": "okx_id_conflict",
            "message": "O mesmo registro da OKX aparece com dados diferentes,"
            " no arquivo ou em uma importação anterior.",
        }
    assert snapshot(client) == before


def okx_account(client):
    body = {"name": "Outra OKX", "kind": "investimento", "custodian": "OKX"}
    response = client.post(
        "/api/money/accounts",
        json={**body, "opening_date": "2026-01-01"},
        headers={"X-TomorrowPath": "1"},
    )
    assert response.status_code == 201
    return response.json()["id"]


def btc_fill(number, day, **changes):
    """Arquivo só com mais uma execução da ordem de BTC da fixture."""
    rows = csv_rows("trading")
    ids = (f"9{number:018}1", f"9{number:018}2")
    return encode_rows([*rows[:2], *fill(rows, ids, day, **changes)])


def shown(rows):
    fields = ("kind", "posted_on", "quantity", "amount_cents", "fee_cents")
    return [tuple(row[field] for field in fields) for row in rows]


def saved(client, account_id=2, batch="okx:csv:trading"):
    response = client.get("/api/investments/movements", params={"account_id": account_id})
    return shown(row for row in response.json()["items"] if row["batch_key"] == batch)


def test_okx_preview_shows_the_order_as_it_will_be_saved_in_that_account(client):
    other = okx_account(client)
    assert confirm(client, "trading", upload(client, "trading").json()).status_code == 200
    btc = ("conversao", "2026-09-20", "0.000999", 59940, -60)
    eth = ("conversao", "2026-09-10", "0.05", 100000, 0)
    assert sorted(saved(client)) == sorted([btc, eth])
    before = snapshot(client)
    content = btc_fill(3, "2026-10-02")
    preview = upload(client, "trading", content=content).json()
    isolated = upload(client, "trading", content=content, account_id=other).json()
    assert snapshot(client) == before
    total = ("conversao", "2026-10-02", "0.001998", 119880, -120)
    assert shown(preview["movements"]) == [total]
    assert shown(isolated["movements"]) == [("conversao", "2026-10-02", *btc[2:])]
    for _ in range(2):
        response = confirm(client, "trading", preview, content=content)
        assert response.status_code == 200, response.text
        assert response.json()["movements"] == 1
        assert sorted(saved(client)) == sorted([total, eth])
    assert saved(client, other) == []


@pytest.mark.parametrize(
    "rival, status, code",
    [
        ("same_order", 409, "investment_preview_changed"),
        ("conflicting_id", 409, "okx_id_conflict"),
        ("same_file", 200, None),
        ("other_order", 200, None),
        ("funding", 200, None),
        ("other_account", 200, None),
    ],
)
def test_okx_confirmation_in_transit_rechecks_what_another_one_saved(
    client, monkeypatch, rival, status, code
):
    rows = csv_rows("trading")
    base = encode_rows(rows[:4])
    assert (
        confirm(
            client, "trading", upload(client, "trading", content=base).json(), content=base
        ).status_code
        == 200
    )
    content = btc_fill(3, "2026-09-21")
    preview = upload(client, "trading", content=content).json()
    source, rival_content, account_id = {
        "same_order": ("trading", btc_fill(4, "2026-09-21"), 2),
        "conflicting_id": ("trading", btc_fill(3, "2026-09-21", fee="-0.000002"), 2),
        "same_file": ("trading", content, 2),
        "other_order": ("trading", encode_rows(rows[:2] + rows[4:]), 2),
        "funding": ("funding", sample("funding"), 2),
        "other_account": ("trading", btc_fill(4, "2026-09-21"), None),
    }[rival]
    account_id = account_id or okx_account(client)
    params = {"content": rival_content, "account_id": account_id}
    rival_preview = upload(client, source, **params).json()
    write_tx, after_rival = investments.write_tx, []

    def delayed_write(con):
        # A outra confirmação termina depois da leitura desta e antes de seu BEGIN IMMEDIATE.
        monkeypatch.setattr(investments, "write_tx", write_tx)
        second = TestClient(client.app, base_url="http://127.0.0.1:8792")
        assert confirm(second, source, rival_preview, **params).status_code == 200
        after_rival.append(snapshot(client))
        return write_tx(con)

    monkeypatch.setattr(investments, "write_tx", delayed_write)
    response = confirm(client, "trading", preview, content=content)
    assert len(after_rival) == 1
    assert response.status_code == status, response.text
    if code:
        assert response.json()["code"] == code
        assert snapshot(client) == after_rival[0]
        return
    total = shown(preview["movements"])
    assert total == [("conversao", "2026-09-21", "0.001998", 119880, -120)]
    expected = shown(rival_preview["movements"])
    if rival == "other_order":
        assert sorted(saved(client)) == sorted(total + expected)
    else:
        assert saved(client) == total
        assert sorted(saved(client, account_id, f"okx:csv:{source}")) == sorted(expected)
    records = "SELECT count(*) AS n FROM okx_import_record WHERE account_id=2 AND source='trading'"
    assert sql(client, records) == [{"n": 6 if rival == "other_order" else 4}]


def test_okx_private_metadata_is_absent_from_preview_database_and_logs(client, caplog):
    content = sample("funding").replace(b"UID:000000000000000000", b"UID:private-uid-marker")
    preview_response = upload(client, "funding", content=content)
    assert preview_response.status_code == 200
    response = confirm(client, "funding", preview_response.json(), content=content)
    assert response.status_code == 200
    assert (
        "private-uid-marker"
        not in preview_response.text + response.text + str(snapshot(client)) + caplog.text
    )


def test_mutations_require_local_header(client):
    before = snapshot(client)
    response = client.post(f"{PREFIX}/okx/confirm", content=sample("funding"))
    assert response.status_code == 403
    assert snapshot(client) == before


@pytest.mark.parametrize("source", ["b3", "funding"], ids=["b3", "okx"])
def test_database_failure_has_safe_error_and_rolls_back_integration_state(client, source, caplog):
    preview = upload(client, source).json()
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        con.execute(
            "CREATE TRIGGER fail_import BEFORE INSERT ON investment_movement "
            "BEGIN SELECT RAISE(ABORT, 'private-database-marker'); END"
        )
        con.commit()
    before = snapshot(client)
    response = confirm(client, source, preview)
    assert response.status_code == 500
    assert response.json() == {
        "code": "internal_error",
        "message": "Não foi possível concluir a operação.",
    }
    assert "private-database-marker" not in response.text + caplog.text
    assert snapshot(client) == before
