"""PDF só em memória, importação atômica e etiquetas confirmadas pelo dono."""

from contextlib import closing
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.db import get_conn, init_db
from app.main import create_app
from app.settings import Settings
from tests.fixtures.pdf.gerador import gerar_pdf
from tests.test_drivewealth_pdf import TEXT
from tests.test_investments_api import XAAA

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


@pytest.mark.parametrize("import_first", [False, True], ids=["manual-first", "import-first"])
@pytest.mark.parametrize("balance_form", [False, True], ids=["position", "balance"])
def test_import_reconciles_manual_snapshot(client, content, import_first, balance_form):
    response = client.post("/api/investments/assets", json=XAAA, headers={"X-TomorrowPath": "1"})
    assert response.status_code == 201
    asset_id = response.json()["id"]
    manual = {
        "account_id": 1,
        "asset_id": asset_id,
        "as_of": "2026-09-30",
        "quantity": "3.25000",
        "value_native": "683.80",
    }
    if import_first:
        assert confirm(client, content, upload(client, content).json()).status_code == 200
    for body in [dict(manual, as_of="2026-08-31"), manual]:
        response = client.put(
            "/api/investments/positions/manual", json=body, headers={"X-TomorrowPath": "1"}
        )
        assert response.status_code == 200
    if balance_form:
        overview = client.get("/api/investments/overview?as_of=2026-09-30").json()
        revision = next(
            row["revision"] for row in overview["manual_balances"] if row["asset_id"] == asset_id
        )
        response = client.put(
            "/api/investments/balance/manual",
            json={
                "account_id": 1,
                "asset_id": asset_id,
                "as_of": "2026-09-30",
                "value_native": "683.80",
                "fx_rate": "5",
                "fx_date": "2026-09-30",
                "expected_revision": revision,
            },
            headers={"X-TomorrowPath": "1"},
        )
        assert response.status_code == 200
    for _ in range(2):
        assert confirm(client, content, upload(client, content).json()).status_code == 200
        rows = client.get("/api/investments/positions?as_of=2026-09-30&account_id=1").json()
        position = next(row for row in rows if row["asset_id"] == asset_id)
        assert (position["quantity"], position["value_native"]) == ("3.25000", "683.80")
        assert len(position["parts"]) == 1
    history = client.get(
        f"/api/investments/positions/history?account_id=1&asset_id={asset_id}"
    ).json()
    assert history[0]["as_of"] == "2026-08-31"
    assert history[0]["origin"] == "manual"


def test_import_preserves_manual_position_in_another_situation(client, content):
    assert confirm(client, content, upload(client, content).json()).status_code == 200
    asset_id = sql(client, "SELECT id FROM asset WHERE symbol='XAAA'")[0]["id"]
    response = client.put(
        "/api/investments/positions/manual",
        json={
            "account_id": 1,
            "asset_id": asset_id,
            "as_of": "2026-09-30",
            "quantity": "1",
            "value_native": "210.40",
            "situation": "emprestada",
        },
        headers={"X-TomorrowPath": "1"},
    )
    assert response.status_code == 200
    assert confirm(client, content, upload(client, content).json()).status_code == 200
    rows = client.get("/api/investments/positions?as_of=2026-09-30&account_id=1").json()
    position = next(row for row in rows if row["asset_id"] == asset_id)
    assert (position["quantity"], position["value_native"]) == ("4.25000", "894.20")


def test_closed_month_snapshot_survives_drivewealth_import(client, content, monkeypatch):
    from app.services.rituals import month

    monkeypatch.setattr(month, "_today", lambda: date(2026, 10, 1))
    url = "/api/rituals/months/2026-09"
    headers = {"X-TomorrowPath": "1"}
    response = client.post(
        f"{url}/review",
        json={"expected_revision": 0, "account_ids": [1], "invoice_ids": []},
        headers=headers,
    )
    assert response.status_code == 200
    response = client.post(f"{url}/close", json={"expected_revision": 1}, headers=headers)
    assert response.status_code == 200
    closed = response.json()
    frozen_close = sql(client, "SELECT snapshot_json FROM month_close WHERE month='2026-09'")
    frozen_event = sql(client, "SELECT snapshot_json FROM month_event WHERE to_state='fechado'")
    assert closed["investment_positions"] == []
    for _ in range(2):
        preview = upload(client, content).json()
        assert confirm(client, content, preview).status_code == 200
        assert client.get(url).json() == closed
        assert (
            sql(client, "SELECT snapshot_json FROM month_close WHERE month='2026-09'")
            == frozen_close
        )
        assert (
            sql(client, "SELECT snapshot_json FROM month_event WHERE to_state='fechado'")
            == frozen_event
        )
    response = client.post(
        f"{url}/reopen", json={"expected_revision": 2, "reason": ""}, headers=headers
    )
    assert response.status_code == 422
    assert client.get(url).json() == closed
    response = client.post(
        f"{url}/reopen",
        json={"expected_revision": 2, "reason": "Conferir extrato DriveWealth"},
        headers=headers,
    )
    assert response.status_code == 200
    assert len(response.json()["investment_positions"]) == 7
    assert (
        sql(client, "SELECT snapshot_json FROM month_event WHERE to_state='fechado'")
        == frozen_event
    )


@pytest.mark.parametrize("existing", [False, True], ids=["new", "existing"])
def test_dividend_without_holding_resolves_asset_and_classification(client, tmp_path, existing):
    if existing:
        response = client.post(
            "/api/investments/assets",
            json={
                **XAAA,
                "name": "REIT vendido",
                "symbol": "XDDD",
                "kind": "reit",
            },
            headers={"X-TomorrowPath": "1"},
        )
        assert response.status_code == 201
    text = "\n".join(
        line for line in TEXT.splitlines() if not line.startswith("EXEMPLO DELTA CORP COM XDDD")
    )
    content = gerar_pdf(text.splitlines(), tmp_path / "sem-posicao.pdf").read_bytes()
    response = upload(client, content)
    assert response.status_code == 200
    preview = response.json()
    assert ("XDDD" in preview["classifications_required"]) is not existing
    assert preview["classifications_required"].count("XDDD") == (0 if existing else 1)
    assert len(preview["positions"]) == 6
    assert len(preview["movements"]) == 4
    if not existing:
        before = snapshot(client)
        labels_without_xddd = LABELS.replace(',"XDDD":"acao"', "")
        assert (
            confirm(client, content, preview, classifications=labels_without_xddd).status_code
            == 409
        )
        assert snapshot(client) == before
    for _ in range(2):
        assert (
            confirm(
                client,
                content,
                preview,
                classifications=LABELS.replace('"XDDD":"acao"', '"XDDD":"reit"'),
            ).status_code
            == 200
        )
    assert sql(client, "SELECT kind FROM asset WHERE symbol='XDDD'") == [{"kind": "reit"}]
    assert sql(
        client,
        "SELECT count(*) n FROM position JOIN asset ON asset.id=position.asset_id"
        " WHERE symbol='XDDD'",
    ) == [{"n": 0}]
    assert sql(
        client,
        "SELECT count(*) n FROM price JOIN asset ON asset.id=price.asset_id WHERE symbol='XDDD'",
    ) == [{"n": 0}]
    assert sql(
        client, "SELECT count(*) n FROM investment_movement WHERE linked_movement_id IS NOT NULL"
    ) == [{"n": 2}]
    assert sql(
        client,
        "SELECT count(*) n FROM investment_movement t"
        " JOIN investment_movement d ON d.id=t.linked_movement_id"
        " JOIN asset a ON a.id=t.asset_id WHERE a.symbol='XDDD'"
        " AND d.asset_id=t.asset_id AND d.posted_on=t.posted_on",
    ) == [{"n": 1}]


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
    response = client.post("/api/investments/assets", json=XAAA, headers={"X-TomorrowPath": "1"})
    assert response.status_code == 201
    response = client.put(
        "/api/investments/positions/manual",
        json={
            "account_id": 1,
            "asset_id": response.json()["id"],
            "as_of": "2026-09-30",
            "value_native": "683.80",
        },
        headers={"X-TomorrowPath": "1"},
    )
    assert response.status_code == 200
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
