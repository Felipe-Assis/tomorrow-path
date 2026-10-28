"""PDF só em memória, importação atômica e etiquetas confirmadas pelo dono."""

from contextlib import closing

import pytest
from fastapi.testclient import TestClient

from app.db import get_conn, init_db
from app.main import create_app
from app.settings import Settings
from tests.fixtures.pdf.gerador import gerar_pdf
from tests.test_drivewealth_pdf import TEXT

PREFIX = "/api/investments/imports/drivewealth"
HEADERS = {"X-TomorrowPath": "1", "Content-Type": "application/octet-stream"}
LABELS = '{"XAAA":"acao","XBBB.B":"acao","XCCCY":"acao","XRIT":"reit","XETF":"etf","XDDD":"acao"}'


@pytest.fixture
def client(tmp_path):
    path = tmp_path / "drivewealth.db"
    init_db(path)
    app = create_app(Settings(app_db_path=path, frontend_dist_path=tmp_path / "dist"))
    with TestClient(
        app, base_url="http://127.0.0.1:8792", raise_server_exceptions=False
    ) as test_client:
        result = test_client.post(
            "/api/money/accounts",
            json={
                "name": "Inter EUA",
                "kind": "investimento",
                "custodian": "DriveWealth",
                "currency": "USD",
                "opening_date": "2025-01-01",
            },
            headers={"X-TomorrowPath": "1"},
        )
        assert result.status_code == 201
        yield test_client


@pytest.fixture
def content(tmp_path):
    return gerar_pdf(TEXT.splitlines(), tmp_path / "sintetico.pdf").read_bytes()


def upload(client, content, action="preview", **params):
    return client.post(
        f"{PREFIX}/{action}", params={"account_id": 1, **params}, content=content, headers=HEADERS
    )


def confirm(client, content, preview, **params):
    return upload(
        client,
        content,
        "confirm",
        preview_sha256=preview["preview_sha256"],
        **{"classifications": LABELS, "difference_confirmed": True, **params},
    )


def sql(client, query):
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        return [dict(row) for row in con.execute(query)]


def snapshot(client):
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        return list(con.iterdump())


def test_preview_then_confirm_replaces_month_and_links_tax(client, content):
    before = snapshot(client)
    response = upload(client, content)
    assert response.status_code == 200
    preview = response.json()
    assert snapshot(client) == before
    assert preview["source"] == "drivewealth" and preview["month"] == "2026-09"
    assert (
        preview["ending_value_cents"],
        preview["holdings_value_cents"],
        preview["difference_cents"],
    ) == (1056916, 711583, 345333)
    assert len(preview["classifications_required"]) == 6
    assert preview["net_dividends_native"] == "8.61"
    for _ in range(2):
        result = confirm(client, content, preview)
        assert result.status_code == 200, result.text
        assert result.json()["positions"] == 7
    assert sql(client, "SELECT count(*) n FROM position") == [{"n": 7}]
    assert sql(client, "SELECT count(*) n FROM investment_movement") == [{"n": 4}]
    assert sql(client, "SELECT kind FROM asset WHERE symbol='XRIT'") == [{"kind": "reit"}]
    assert sql(
        client,
        "SELECT count(*) n FROM investment_movement WHERE kind='imposto_retido'"
        " AND linked_movement_id IS NOT NULL",
    ) == [{"n": 2}]
    assert sql(client, "SELECT count(*) n FROM price WHERE source='drivewealth-extrato'") == [
        {"n": 7}
    ]
    assert sql(client, "SELECT count(*) n FROM position WHERE applied_cents IS NOT NULL") == [
        {"n": 0}
    ]
    assert upload(client, content).json()["classifications_required"] == []
    assert (
        confirm(client, content, upload(client, content).json(), classifications="{}").status_code
        == 200
    )
    assert sql(client, "SELECT kind FROM asset WHERE symbol='XRIT'") == [{"kind": "reit"}]
    assert sql(client, "PRAGMA foreign_key_check") == []


@pytest.mark.parametrize("case", ["labels", "difference", "hash", "account"], ids=str)
def test_confirmation_missing_or_changed_data_never_writes(client, content, case):
    preview = upload(client, content).json()
    before = snapshot(client)
    if case == "labels":
        response = confirm(client, content, preview, classifications="{}")
    elif case == "difference":
        response = confirm(client, content, preview, difference_confirmed=False)
    elif case == "hash":
        response = confirm(client, content + b"changed", preview)
    else:
        response = confirm(client, content, preview, account_id=2)
    assert response.status_code in (409, 422)
    assert snapshot(client) == before


def test_private_headers_do_not_reach_db_response_or_logs(client, tmp_path, caplog):
    text = TEXT.replace("EXEMPLO0000-000", "private-account-marker").replace(
        "FULANO DE TAL EXEMPLO", "private-holder-marker"
    )
    content = gerar_pdf(text.splitlines(), tmp_path / "sintetico.pdf").read_bytes()
    response = upload(client, content)
    assert response.status_code == 200
    result = confirm(client, content, response.json())
    assert result.status_code == 200
    assert "private-" not in response.text + result.text + caplog.text + str(snapshot(client))


def test_unknown_activity_is_visible_and_excluded(client, tmp_path):
    text = TEXT.replace(
        "Page 8 of 11", "09/03/2026 09/03/2026 USD BUY XDDD 1 40.00 (40.00)\nPage 8 of 11"
    )
    content = gerar_pdf(text.splitlines(), tmp_path / "sintetico.pdf").read_bytes()
    preview = upload(client, content).json()
    assert preview["unknown_activities"][0]["activity_type"] == "BUY"
    assert confirm(client, content, preview).status_code == 200
    assert sql(client, "SELECT count(*) n FROM investment_movement") == [{"n": 4}]


def test_sql_failure_rolls_back_everything(client, content, caplog):
    preview = upload(client, content).json()
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        con.execute(
            "CREATE TRIGGER fail_import BEFORE INSERT ON investment_movement "
            "BEGIN SELECT RAISE(ABORT, 'private-db-marker'); END"
        )
    before = snapshot(client)
    response = confirm(client, content, preview)
    assert response.status_code == 500
    assert "private-" not in response.text + caplog.text
    assert snapshot(client) == before


def test_initial_cost_is_estimated_once_and_survives_reimport(client, content):
    preview = upload(client, content).json()
    assert confirm(client, content, preview).status_code == 200
    asset_id = sql(client, "SELECT id FROM asset WHERE symbol='XAAA'")[0]["id"]
    body = {
        "account_id": 1,
        "asset_id": asset_id,
        "posted_on": "2025-07-15",
        "native_amount": "1000.01",
        "fx_rate": "5.0377",
        "fx_date": "2025-07-15",
    }
    response = client.post(f"{PREFIX}/initial-cost", json=body, headers={"X-TomorrowPath": "1"})
    assert response.status_code == 201, response.text
    movement = response.json()
    assert movement["kind"] == "entrada_de_dinheiro" and movement["brl_quality"] == "estimado"
    assert movement["amount_cents"] == 503775 and movement["fx_source"] == "ptax"
    before = snapshot(client)
    assert (
        client.post(
            f"{PREFIX}/initial-cost", json=body, headers={"X-TomorrowPath": "1"}
        ).status_code
        == 409
    )
    assert snapshot(client) == before
    assert confirm(client, content, preview).status_code == 200
    assert sql(
        client, "SELECT count(*) n FROM investment_movement WHERE kind='entrada_de_dinheiro'"
    ) == [{"n": 1}]


@pytest.mark.parametrize(
    "value", [0, 1.5, "-1", "NaN", "0"], ids=["int", "float", "negative", "nan", "zero"]
)
def test_initial_cost_rejects_invalid_money(client, value):
    before = snapshot(client)
    response = client.post(
        f"{PREFIX}/initial-cost",
        json={
            "account_id": 1,
            "asset_id": 1,
            "posted_on": "2025-07-15",
            "native_amount": value,
            "fx_rate": "5.0",
            "fx_date": "2025-07-15",
        },
        headers={"X-TomorrowPath": "1"},
    )
    assert response.status_code == 422
    assert snapshot(client) == before


def test_pdf_invalid_size_limit_and_header_are_safe(client, content, caplog):
    before = snapshot(client)
    response = upload(client, b"private-payload")
    assert response.status_code == 400 and response.json()["code"] == "pdf_invalid"
    assert "private" not in response.text + caplog.text
    client.app.state.settings.import_max_bytes = 64
    assert upload(client, content).status_code == 413
    assert client.post(f"{PREFIX}/preview?account_id=1", content=content).status_code == 403
    assert snapshot(client) == before


def test_settings_shows_date_of_imported_statement(client, content):
    preview = upload(client, content).json()
    assert confirm(client, content, preview).status_code == 200
    state = next(
        item
        for item in client.get("/api/settings").json()["integrations"]
        if item["name"] == "inter"
    )
    assert state["position_as_of"] == "2026-09-30"
    assert state["detail"] == "arquivo" and state["status"] == "ok"
