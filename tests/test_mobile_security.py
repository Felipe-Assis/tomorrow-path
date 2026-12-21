"""Fronteira do Serve: banco descartável, identidade e uploads sintéticos."""

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

HOST = "casa-01.exemplo.ts.net"
OWNER = "dono@example.test"
LOCAL = {"X-TomorrowPath": "1"}
MOBILE = {"Host": HOST, "Tailscale-User-Login": OWNER}
WRITE = {**MOBILE, **LOCAL, "Origin": f"https://{HOST}"}


@pytest.fixture
def mobile_client(tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<main>TomorrowPath</main>", encoding="utf-8")
    (dist / "assets").mkdir()
    (dist / "assets" / "app-test.js").write_text("// estático", encoding="utf-8")
    settings = Settings(
        app_db_path=tmp_path / "mobile.db",
        frontend_dist_path=dist,
        allowed_hosts=(HOST,),
        tailscale_owner=OWNER,
    )
    with TestClient(create_app(settings), base_url="http://127.0.0.1:8794") as client:
        yield client


@pytest.fixture
def local_client(mobile_client):
    # Mesmo app e lifespan; só muda o socket de entrada simulado pelo TestClient.
    client = TestClient(mobile_client.app, base_url="http://127.0.0.1:8792")
    try:
        yield client
    finally:
        client.close()


def test_settings_are_opt_in_and_bind_stays_local(monkeypatch, tmp_path):
    monkeypatch.delenv("TOMORROW_PATH_ALLOWED_HOSTS", raising=False)
    monkeypatch.delenv("TOMORROW_PATH_TAILSCALE_OWNER", raising=False)
    monkeypatch.delenv("TOMORROW_PATH_MOBILE_PORT", raising=False)
    settings = Settings(app_db_path=tmp_path / "settings.db")
    assert settings.allowed_hosts == ()
    assert settings.tailscale_owner == ""
    assert (settings.host, settings.port) == ("127.0.0.1", 8792)
    assert settings.mobile_port == 8794
    monkeypatch.setenv("TOMORROW_PATH_ALLOWED_HOSTS", f'["{HOST}"]')
    monkeypatch.setenv("TOMORROW_PATH_TAILSCALE_OWNER", OWNER)
    monkeypatch.setenv("TOMORROW_PATH_MOBILE_PORT", "8804")
    settings = Settings(app_db_path=tmp_path / "settings.db")
    assert settings.allowed_hosts == (HOST,)
    assert settings.tailscale_owner == OWNER
    assert settings.mobile_port == 8804
    with pytest.raises(ValueError):
        Settings(host="0.0.0.0")


@pytest.mark.parametrize(
    "host",
    [
        "*",
        "*.ts.net",
        "evil.test",
        "https://casa.ts.net",
        "casa.ts.net/path",
        "casa.ts.net@evil.test",
        "casa.ts.net:80",
        "casa.ts.net.",
        "casa.ts.net,evil.test",
    ],
    ids=["wild", "subwild", "foreign", "scheme", "path", "userinfo", "port", "dot", "comma"],
)
def test_invalid_config_host_is_rejected(host):
    with pytest.raises(ValueError):
        Settings(allowed_hosts=(host,))


@pytest.mark.parametrize(
    "login",
    [None, "", "outro@example.test", OWNER.upper(), OWNER + ",x"],
    ids=["missing", "empty", "other", "case", "joined"],
)
def test_remote_requires_exact_owner(mobile_client, login, caplog):
    headers = {"Host": HOST}
    if login is not None:
        headers["Tailscale-User-Login"] = login
    response = mobile_client.get("/api/rituals/today", headers=headers)
    assert response.status_code == 403
    assert response.json()["code"] == "not_owner"
    assert OWNER not in response.text + caplog.text
    assert not any(key.startswith("access-control-") for key in response.headers)


def test_direct_local_socket_ignores_identity_and_forwarded_headers(local_client):
    response = local_client.get(
        "/api/health",
        headers={
            "Tailscale-User-Login": "outro@example.test",
            "X-Forwarded-Host": HOST,
            "X-Forwarded-Proto": "https",
        },
    )
    assert response.status_code == 200
    assert local_client.get("/api/money/accounts", headers=LOCAL).status_code == 200


def test_loopback_mobile_health_marks_product_without_granting_access(mobile_client):
    response = mobile_client.get("/api/health")
    assert response.status_code == 403
    assert response.headers["x-room-identity"] == "hub"
    remote = mobile_client.get("/api/health", headers={"Host": HOST})
    assert remote.status_code == 403
    assert "x-room-identity" not in remote.headers


@pytest.mark.parametrize(
    "login", [None, "outro@example.test", OWNER], ids=["none", "other", "owner"]
)
@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/money/accounts"),
        ("POST", "/api/money/accounts"),
        ("GET", "/api/rituals/today"),
        ("POST", "/api/time/tasks"),
    ],
    ids=["accounts", "create-account", "today", "task"],
)
def test_mobile_socket_rejects_preserved_local_host(mobile_client, method, path, login):
    headers = {
        **LOCAL,
        "Host": "127.0.0.1:8792",
        "X-Forwarded-Host": "127.0.0.1:8792",
        "X-Forwarded-Proto": "https",
        "X-Forwarded-For": "100.101.102.103",
    }
    if login is not None:
        headers["Tailscale-User-Login"] = login
    payload = (
        {"name": "Conta sintética", "kind": "corrente", "opening_date": "2025-01-01"}
        if path == "/api/money/accounts"
        else {"title": "Tarefa sintética"}
    )
    response = mobile_client.request(method, path, headers=headers, json=payload)
    assert response.status_code == 403
    assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize("host", [HOST, "outro.exemplo.ts.net"], ids=["allowed", "other"])
def test_local_socket_rejects_ts_net_host(local_client, host):
    response = local_client.get("/api/rituals/today", headers={**MOBILE, "Host": host})
    assert response.status_code == 403


@pytest.mark.parametrize("port", [0, 65536, 8792], ids=["zero", "large", "same"])
def test_mobile_port_must_be_valid_and_distinct(port):
    with pytest.raises(ValueError):
        Settings(mobile_port=port)


@pytest.mark.parametrize("port", [8794, 8804], ids=["default", "custom"])
def test_unconfigured_mobile_socket_fails_closed(tmp_path, port):
    config = Settings(
        app_db_path=tmp_path / "db", mobile_port=port, allowed_hosts=(), tailscale_owner=""
    )
    with TestClient(create_app(config), base_url=f"http://127.0.0.1:{port}") as client:
        for host in ("127.0.0.1:8792", "localhost:8792", f"127.0.0.1:{port}", HOST):
            response = client.get("/api/money/accounts", headers={"Host": host})
            assert response.status_code == 403
            assert response.headers["cache-control"] == "no-store"


@pytest.mark.parametrize(
    "host",
    ["outro.exemplo.ts.net", HOST + ".evil.test", HOST + ":443"],
    ids=["other", "suffix", "unconfigured-port"],
)
def test_remote_host_is_exact_not_suffix(mobile_client, host):
    response = mobile_client.get("/api/rituals/today", headers={**MOBILE, "Host": host})
    assert response.status_code == 403
    assert response.json()["code"] == "invalid_host"


@pytest.mark.parametrize(
    "name,value", [("host", HOST), ("tailscale-user-login", OWNER)], ids=["host", "identity"]
)
def test_duplicate_identity_headers_are_rejected(mobile_client, name, value):
    headers = [(key.lower(), val) for key, val in MOBILE.items()] + [(name, value)]
    response = mobile_client.get("/api/rituals/today", headers=headers)
    assert response.status_code in (400, 403)


@pytest.mark.parametrize(
    "method,path",
    [
        ("GET", "/api/money/accounts"),
        ("GET", "/api/imports"),
        ("POST", "/api/imports/1/commit"),
        ("POST", "/api/imports/1/undo"),
        ("PATCH", "/api/imports/1/rows/1"),
        ("GET", "/api/settings"),
        ("POST", "/api/investments/imports/drivewealth/confirm"),
        ("POST", "/api/investments/imports/b3/confirm"),
        ("POST", "/api/investments/imports/okx/confirm"),
        ("GET", "/api/time/tasks"),
        ("POST", "/api/time/habits"),
        ("DELETE", "/api/time/habits/1/records/2026-10-29"),
        ("POST", "/api/rituals/today/visit"),
        ("POST", "/api/rituals/today/tasks"),
        ("GET", "/api/jobs/1"),
        ("GET", "/api/openapi.json"),
        ("GET", "/api/money/transactions.png"),
        ("GET", "/assets/private.json"),
        ("GET", "/mes/2026-10"),
        ("POST", "/m/test"),
        ("GET", "/api/time/tasks/"),
        ("GET", "/api/imports/1/rows"),
        ("POST", "/api/imports/preview/"),
        ("PUT", "/api/mobile/sync"),
    ],
    ids=[
        "accounts",
        "batches",
        "commit",
        "undo",
        "row",
        "settings",
        "dw-confirm",
        "b3-confirm",
        "okx-confirm",
        "tasks",
        "habits",
        "delete-check",
        "visit",
        "plan",
        "jobs",
        "openapi",
        "api-image",
        "asset-json",
        "desktop",
        "mobile-write",
        "slash",
        "rows",
        "preview-slash",
        "sync-method",
    ],
)
def test_routes_outside_mobile_list_fail_closed(mobile_client, method, path):
    response = mobile_client.request(method, path, headers=WRITE)
    assert response.status_code == 403
    assert response.json()["code"] == "not_on_mobile"


@pytest.mark.parametrize(
    "extra",
    [
        {},
        {"X-TomorrowPath": "1"},
        {"Origin": f"https://{HOST}"},
        {"X-TomorrowPath": "0", "Origin": f"https://{HOST}"},
        {"X-TomorrowPath": "1", "Origin": f"http://{HOST}"},
        {"X-TomorrowPath": "1", "Origin": "http://127.0.0.1:8792"},
        {"X-TomorrowPath": "1", "Origin": "null"},
        {"X-TomorrowPath": "1", "Origin": f"https://{HOST}", "Referer": "https://evil.test/"},
    ],
    ids=["none", "no-origin", "no-marker", "bad-marker", "http", "loopback", "null", "referer"],
)
def test_mobile_mutation_keeps_csrf_boundary(mobile_client, extra):
    response = mobile_client.post(
        "/api/time/tasks", json={"title": "Teste"}, headers={**MOBILE, **extra}
    )
    assert response.status_code == 403
    assert response.json()["code"] == "csrf"


def test_today_task_static_and_reserved_sync(mobile_client):
    assert mobile_client.get("/api/rituals/today", headers=MOBILE).status_code == 200
    assert mobile_client.get("/m/hoje", headers=MOBILE).status_code == 200
    assert mobile_client.get("/assets/app-test.js", headers=MOBILE).status_code == 200
    for extra in ({"Origin": f"https://{HOST}"}, {"Referer": f"https://{HOST}/m/hoje"}):
        response = mobile_client.post(
            "/api/time/tasks",
            json={"title": "Tarefa sintética"},
            headers={**MOBILE, **LOCAL, **extra},
        )
        assert response.status_code == 201
        assert response.json()["title"] == "Tarefa sintética"
    response = mobile_client.post("/api/mobile/sync", headers=WRITE, json={"items": []})
    assert response.status_code == 200


def test_pdf_preview_does_not_enable_confirmation(mobile_client, local_client, tmp_path):
    from tests.fixtures.pdf.gerador import gerar_pdf
    from tests.test_drivewealth_pdf import TEXT

    account = local_client.post(
        "/api/money/accounts",
        headers=LOCAL,
        json={
            "name": "Conta sintética",
            "kind": "investimento",
            "custodian": "DriveWealth",
            "currency": "USD",
            "opening_date": "2025-01-01",
        },
    ).json()
    content = gerar_pdf(TEXT.splitlines(), tmp_path / "sintetico.pdf").read_bytes()
    response = mobile_client.post(
        "/api/investments/imports/drivewealth/preview",
        params={"account_id": account["id"]},
        headers=WRITE,
        content=content,
    )
    assert response.status_code == 200
    assert response.json()["source"] == "drivewealth"
    assert len(response.json()["positions"]) == 7
    assert local_client.get("/api/investments/positions", headers=LOCAL).json() == []


def test_ofx_preview_and_state(mobile_client, local_client):
    account = local_client.post(
        "/api/money/accounts",
        headers=LOCAL,
        json={
            "name": "Conta sintética",
            "kind": "corrente",
            "currency": "BRL",
            "opening_date": "2025-01-01",
        },
    ).json()
    content = Path("tests/fixtures/ofx/conta-xml-utf8.ofx").read_bytes()
    response = mobile_client.post(
        "/api/imports/preview",
        headers=WRITE,
        content=content,
        params={"account_id": account["id"], "format": "ofx", "filename": "sintetico.ofx"},
    )
    assert response.status_code == 202
    batch_id = response.json()["batch_id"]
    mobile_client.app.state.jobs.join()
    preview = mobile_client.get(f"/api/imports/{batch_id}", headers=MOBILE)
    assert preview.status_code == 200
    assert preview.json()["batch"]["state"] == "preview"
    assert preview.json()["rows"]


def test_mobile_accepts_migrated_batch_id_only_for_preview_read(mobile_client):
    path = "/api/imports/-1"
    assert mobile_client.get(path, headers=MOBILE).status_code == 404
    assert mobile_client.post(f"{path}/commit", headers=WRITE).status_code == 403
    assert mobile_client.delete(f"{path}/preview", headers=WRITE).status_code == 403
    assert mobile_client.get("/api/imports/-0", headers=MOBILE).status_code == 403


def test_mobile_checks_existing_habit(mobile_client, local_client):
    from datetime import datetime
    from zoneinfo import ZoneInfo

    day = datetime.now(ZoneInfo("America/Sao_Paulo")).date().isoformat()
    habit = local_client.post(
        "/api/time/habits", headers=LOCAL, json={"name": "Hábito sintético", "start_date": day}
    ).json()
    response = mobile_client.put(
        f"/api/time/habits/{habit['id']}/records/{day}", headers=WRITE, json={"result": "feito"}
    )
    assert response.status_code == 200
    assert response.json()["days"][-1]["result"] == "feito"


@pytest.mark.parametrize("source", ["b3", "okx"], ids=["b3", "okx"])
def test_other_investment_previews_are_available(mobile_client, local_client, source):
    from tests.test_investment_imports_api import sample

    account = local_client.post(
        "/api/money/accounts",
        headers=LOCAL,
        json={
            "name": "Conta sintética",
            "kind": "investimento",
            "custodian": source.upper(),
            "opening_date": "2025-01-01",
        },
    ).json()
    params = {
        "account_id": account["id"],
        "filename": "sintetico.xlsx" if source == "b3" else "sintetico.csv",
    }
    if source == "b3":
        params["month"] = "2026-09"
    response = mobile_client.post(
        f"/api/investments/imports/{source}/preview",
        headers=WRITE,
        params=params,
        content=sample("b3" if source == "b3" else "funding"),
    )
    assert response.status_code == 200
    assert response.json()["movements"]


@pytest.mark.parametrize(
    "header", ["origin", "referer", "x-tomorrowpath"], ids=["origin", "referer", "marker"]
)
def test_ambiguous_csrf_headers_fail(mobile_client, header):
    headers = list(WRITE.items()) + [("Referer", f"https://{HOST}/m/hoje")]
    value = dict((key.lower(), value) for key, value in headers)[header]
    response = mobile_client.post(
        "/api/time/tasks", headers=[*headers, (header, value)], json={"title": "Teste"}
    )
    assert response.status_code == 403
    assert response.json()["code"] == "csrf"


def test_empty_owner_never_authorizes_remote(tmp_path):
    config = Settings(allowed_hosts=(HOST,), tailscale_owner="", app_db_path=tmp_path / "db")
    # A identidade vazia não pode liberar o handler, mesmo se o cabeçalho também vier vazio.
    with TestClient(create_app(config), base_url="http://127.0.0.1:8794") as client:
        response = client.get(
            "/api/rituals/today", headers={"Host": HOST, "Tailscale-User-Login": ""}
        )
        assert response.status_code == 403
        assert response.json()["code"] == "not_owner"


def test_explicit_https_port_and_no_store(tmp_path):
    config = Settings(
        allowed_hosts=(HOST + ":443",), tailscale_owner=OWNER, app_db_path=tmp_path / "db"
    )
    with TestClient(create_app(config), base_url="http://127.0.0.1:8794") as client:
        response = client.post(
            "/api/time/tasks", json={"title": "Teste"}, headers={**WRITE, "Host": HOST + ":443"}
        )
        assert response.status_code == 201
        assert response.headers["cache-control"] == "no-store"
        response = client.get("/api/money/accounts", headers={**MOBILE, "Host": HOST + ":443"})
        assert response.status_code == 403
        assert response.headers["cache-control"] == "no-store"
