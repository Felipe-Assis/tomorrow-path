import csv
import io
import json
import threading
from contextlib import closing
from urllib.parse import parse_qs, urlsplit
from zipfile import ZipFile

import httpx
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.jobs.google_calendar import GoogleRuntime
from core.integrations.google_calendar import SCOPES
from tests.test_google_api import client as google_client
from tests.test_google_api import connect
from tests.test_google_api import db_path as google_db_path
from tests.test_google_calendar import NOW
from tests.test_money_api import HEADERS

WRITE = "https://www.googleapis.com/auth/calendar.app.created"
client = google_client
db_path = google_db_path
BLOCK = "12345678-1234-4234-8234-123456789abc"
BODY = {"goal_id": 1, "start": "2026-10-30T09:00:00-03:00", "end": "2026-10-30T10:00:00-03:00"}


@pytest.fixture
def remote(client, db_path):
    state = {
        "scopes": list(SCOPES),
        "calls": [],
        "events": {},
        "calendars": {},
        "account": "account-a@example.invalid",
        "creation_lost": False,
        "hide_created": False,
        "failure": None,
        "revoke_failure": False,
        "revoke_status": 200,
    }

    def handler(request):
        state["calls"].append(request)
        if request.url.path == "/token":
            return httpx.Response(
                200,
                json={
                    "access_token": "fake-block-access",
                    "refresh_token": "fake-block-refresh",
                    "expires_in": 3600,
                    "scope": " ".join(state["scopes"]),
                },
            )
        if request.url.path == "/revoke":
            status = 503 if state["revoke_failure"] else state["revoke_status"]
            return httpx.Response(
                status, json={"error": "invalid_request"} if status == 400 else {}
            )
        if request.method != "GET" and state["failure"]:
            return httpx.Response(state["failure"])
        if request.url.path.endswith("calendarList"):
            # Uma agenda homônima já existente nunca é adotada para escrita.
            return httpx.Response(
                200,
                json={
                    "items": [
                        {"id": state["account"], "summary": "Principal", "primary": True},
                        {"id": "other", "summary": "TomorrowPath", "selected": True},
                        *(state["calendars"].values() if not state["hide_created"] else []),
                    ],
                    "nextSyncToken": "fake-list",
                },
            )
        if request.method == "GET" and "/events" not in request.url.path:
            identifier = request.url.path.rsplit("/", 1)[-1]
            return httpx.Response(
                200,
                json=state["calendars"].get(
                    identifier,
                    {"id": identifier, "summary": "TomorrowPath", "description": "Outro app"},
                ),
            )
        if request.method == "GET":
            return httpx.Response(200, json={"items": [], "nextSyncToken": "fake-events"})
        if request.url.path == "/calendar/v3/calendars":
            value = json.loads(request.content)
            assert value["summary"] == "TomorrowPath"
            assert value["timeZone"] == "America/Sao_Paulo"
            identifier = (
                "own@example.invalid" if not state["calendars"] else "duplicate@example.invalid"
            )
            state["calendars"][identifier] = {"id": identifier, **value}
            if state["creation_lost"]:
                state["creation_lost"] = False
                raise httpx.ReadError("synthetic lost creation response", request=request)
            return httpx.Response(200, json={"id": identifier})
        if request.method == "DELETE":
            state["events"].pop(request.url.path.rsplit("/", 1)[-1], None)
            return httpx.Response(204)
        value = json.loads(request.content)
        identifier = value.get("id") or request.url.path.rsplit("/", 1)[-1]
        if request.method == "POST" and identifier in state["events"]:
            return httpx.Response(409)
        state["events"][identifier] = value
        return httpx.Response(200, json={"id": identifier})

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler)
    )
    client.app.state.google_now = lambda: NOW
    client.app.state.google_sleep = lambda _: None
    with closing(get_conn(db_path)) as conn:
        conn.execute("INSERT INTO life_area(id,name) VALUES(1,'Estudos')")
        conn.execute(
            "INSERT INTO goal(id,area_id,title,unit,target,initial_value,start_date,"
            "tolerance,effort_minutes)"
            " VALUES(1,1,'Meta sintética','minuto','120','0','2026-10-01','0',120)"
        )
        conn.commit()
    connect(client)
    state["calls"].clear()
    return state


def finish(client, response):
    assert response.status_code == 200, response.text
    query = parse_qs(urlsplit(response.json()["authorization_url"]).query)
    assert client.app.state.google_oauth.complete(query["state"][0], "fake-code")
    return query


def enable(client, remote):
    remote["scopes"] = [*SCOPES, WRITE]
    return finish(client, client.post("/api/time/blocks/enable", headers=HEADERS))


def test_novo_consentimento_somente_ao_ligar(client, remote):
    assert client.get("/api/time/blocks/status").json()["enabled"] is False
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 409
    assert remote["calls"] == []
    query = enable(client, remote)
    assert set(query["scope"][0].split()) == {*SCOPES, WRITE}
    assert client.get("/api/time/blocks/status").json()["enabled"] is True
    assert not any(r.method != "GET" and r.url.path != "/token" for r in remote["calls"])


def test_nenhuma_outra_agenda_alterada_e_repeticao_sem_duplicar(client, remote):
    enable(client, remote)
    remote["calls"].clear()
    for _ in range(2):
        result = client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY)
        assert result.status_code == 200, result.text
    changed = {**BODY, "end": "2026-10-30T11:00:00-03:00"}
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=changed).status_code == 200
    assert len(client.get("/api/time/blocks").json()) == 1
    assert len(remote["events"]) == 1
    assert all("attendees" not in v and "description" not in v for v in remote["events"].values())
    assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 204
    assert client.get("/api/time/blocks").json() == []
    calls = len(remote["calls"])
    assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 404
    assert len(remote["calls"]) == calls
    writes = [r for r in remote["calls"] if r.method != "GET"]
    assert sum(r.url.path == "/calendar/v3/calendars" for r in writes) == 1
    assert all(
        r.url.path == "/calendar/v3/calendars"
        or "/calendars/own@example.invalid/events" in r.url.path
        for r in writes
    )
    assert remote["events"] == {}


def test_consentimento_parcial_preserva_leitura(client, remote):
    finish(client, client.post("/api/time/blocks/enable", headers=HEADERS))
    assert client.get("/api/time/blocks/status").json()["enabled"] is False
    assert client.get("/api/time/calendar/status").json()["connected"] is True
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200


def test_desligar_bloqueia_na_hora_e_remove_escopo(client, remote, db_path):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    response = client.post("/api/time/blocks/disable", headers=HEADERS)
    assert response.status_code == 200, response.text
    assert client.get("/api/time/blocks/status").json()["enabled"] is False
    calls = len(remote["calls"])
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 409
    assert len(remote["calls"]) == calls
    assert client.get("/api/time/calendar?from=2026-10-29&to=2026-10-31").status_code == 200
    remote["scopes"] = list(SCOPES)
    query = finish(client, response)
    assert set(query["scope"][0].split()) == set(SCOPES)
    with closing(get_conn(db_path)) as conn:
        assert WRITE not in json.loads(
            conn.execute("SELECT scopes FROM calendar_connection").fetchone()[0]
        )
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200


@pytest.mark.parametrize(
    "change",
    [
        {"calendar_id": "primary"},
        {"event_id": "other"},
        {"goal_id": 999},
        {"start": "2026-10-30T09:00:00"},
        {"end": BODY["start"]},
        {"end": "2026-10-29T10:00:00-03:00"},
    ],
    ids=["calendar", "event", "goal", "timezone", "equal", "inverted"],
)
def test_validacao_antes_de_escrever(client, remote, change):
    enable(client, remote)
    remote["calls"].clear()
    assert client.put(
        f"/api/time/blocks/{BLOCK}", headers=HEADERS, json={**BODY, **change}
    ).status_code in (404, 422)
    assert remote["calls"] == []


def test_get_sem_rede_e_mutacoes_protegidas(client, remote):
    assert client.get("/api/time/blocks/status").status_code == 200
    assert client.get("/api/time/blocks").status_code == 200
    assert remote["calls"] == []
    assert client.post("/api/time/blocks/enable").status_code == 403
    assert client.post("/api/time/blocks/disable").status_code == 403
    assert client.put(f"/api/time/blocks/{BLOCK}", json=BODY).status_code == 403
    assert client.delete(f"/api/time/blocks/{BLOCK}").status_code == 403


def test_migracao_upgrade_e_exportacao(tmp_path):
    from app.services.money.exports import EXPORT_TABLES

    version = next(n for n, p in _MIGRATIONS if p.name == "time_blocks.sql")
    path = tmp_path / "upgrade.sqlite"
    init_db(
        path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    )
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as conn:
        assert conn.execute("SELECT COUNT(*) FROM time_block").fetchone()[0] == 0
        assert conn.execute("SELECT COUNT(*) FROM block_calendar").fetchone()[0] == 0
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
    assert {"time_block", "block_calendar"} <= set(EXPORT_TABLES)


@pytest.mark.parametrize("failure", [False, True], ids=["ok", "offline"])
def test_desligamento_cancelado_e_reinicio_nao_liberam_escrita(client, remote, db_path, failure):
    from app.jobs.google_calendar import GoogleRuntime

    enable(client, remote)
    remote["revoke_failure"] = failure
    response = client.post("/api/time/blocks/disable", headers=HEADERS)
    assert response.status_code == (503 if failure else 200)
    state = client.get("/api/time/blocks/status").json()
    assert state == {"enabled": False, "needs_read_consent": True, "revocation_pending": failure}
    if not failure:
        client.app.state.google_oauth.close()  # Login cancelado.
    restarted = GoogleRuntime(client.app)
    remote["calls"].clear()
    with pytest.raises(Exception, match="unauthorized"):
        restarted.sync()
    assert remote["calls"] == []
    with closing(get_conn(db_path)) as conn:
        assert (
            conn.execute("SELECT status FROM calendar_connection").fetchone()[0] == "precisa_entrar"
        )
    assert client.get("/api/time/calendar?from=2026-10-29&to=2026-10-30").json()["connected"]
    remote["revoke_failure"] = False
    remote["scopes"] = list(SCOPES)
    finish(client, client.post("/api/time/calendar/connect", headers=HEADERS))
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200
    assert client.get("/api/time/blocks/status").json()["enabled"] is False


def test_desligar_invalida_callback_anterior_e_nao_aceita_escopo_amplo(client, remote):
    enable(client, remote)
    pending = client.post("/api/time/blocks/enable", headers=HEADERS)
    old_state = parse_qs(urlsplit(pending.json()["authorization_url"]).query)["state"][0]
    old_flow = client.app.state.google_oauth
    disabled = client.post("/api/time/blocks/disable", headers=HEADERS)
    assert not old_flow.complete(old_state, "fake-late-code")
    state = parse_qs(urlsplit(disabled.json()["authorization_url"]).query)["state"][0]
    assert not client.app.state.google_oauth.complete(state, "fake-still-write-scoped")
    assert client.get("/api/time/blocks/status").json()["enabled"] is False


def test_trocar_conta_descarta_destino_e_blocos_locais(client, remote, db_path):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    remote["account"] = "account-b@example.invalid"
    finish(client, client.post("/api/time/calendar/connect", headers=HEADERS))
    assert client.get("/api/time/blocks").json() == []
    with closing(get_conn(db_path)) as conn:
        assert conn.execute("SELECT calendar_id FROM block_calendar").fetchone()[0] is None


@pytest.mark.parametrize(
    "identity",
    ["401", "403", "503", "timeout", "json", "missing", "ambiguous", "same", "different"],
    ids=["401", "403", "503", "timeout", "json", "missing", "ambiguous", "same", "different"],
)
def test_identidade_candidata_isolada_antes_de_publicar(
    client, remote, db_path, monkeypatch, identity
):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    runtime = client.app.state.google
    old_access, old_expiry = runtime.access_token, runtime.expires_at
    with closing(get_conn(db_path)) as conn:
        before = "\n".join(conn.iterdump())
    calls, writes = [], []
    original_set = runtime.vault.set

    def save(name, value):
        writes.append((name, value))
        original_set(name, value)

    monkeypatch.setattr(runtime.vault, "set", save)

    def handler(request):
        calls.append(request)
        if request.url.path == "/token":
            grant = parse_qs(request.content.decode())
            if grant["grant_type"] == ["refresh_token"]:
                assert grant["refresh_token"] == ["fake-block-refresh"]
                return httpx.Response(200, json={"access_token": old_access, "expires_in": 3600})
            return httpx.Response(
                200,
                json={
                    "access_token": "fake-candidate-access",
                    "refresh_token": "fake-candidate-refresh",
                    "expires_in": 3600,
                    "scope": " ".join([*SCOPES, WRITE]),
                },
            )
        if request.url.path.endswith("calendarList"):
            if request.headers["Authorization"] == "Bearer fake-candidate-access":
                if identity in ("401", "403", "503"):
                    return httpx.Response(int(identity))
                if identity == "timeout":
                    raise httpx.ReadTimeout("synthetic identity timeout", request=request)
                if identity == "json":
                    return httpx.Response(200, content=b"invalid-json")
                account = (
                    "account-a@example.invalid"
                    if identity == "same"
                    else "account-b@example.invalid"
                )
                items = [{"id": account, "primary": True}]
                if identity == "missing":
                    items = []
                elif identity == "ambiguous":
                    items.append({"id": "account-c@example.invalid", "primary": True})
            else:
                items = [{"id": "account-a@example.invalid", "primary": True}]
            return httpx.Response(200, json={"items": items, "nextSyncToken": "fake-list"})
        return httpx.Response(200, json={"items": [], "nextSyncToken": "fake-events"})

    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler)
    )
    started = client.post("/api/time/calendar/connect", headers=HEADERS)
    assert started.status_code == 200
    state = parse_qs(urlsplit(started.json()["authorization_url"]).query)["state"][0]
    accepted = identity in ("same", "different")
    assert client.app.state.google_oauth.complete(state, "fake-candidate-code") is accepted
    assert all(
        parse_qs(r.content.decode())["grant_type"] == ["authorization_code"]
        for r in calls
        if r.url.path == "/token"
    )
    assert all(
        r.headers["Authorization"] == "Bearer fake-candidate-access"
        for r in calls
        if r.method == "GET"
    )
    if not accepted:
        assert writes == []
        assert (runtime.access_token, runtime.expires_at) == (old_access, old_expiry)
        assert runtime.vault.get("google.refresh_token") == "fake-block-refresh"
        assert not runtime.requires_login
        with closing(get_conn(db_path)) as conn:
            assert "\n".join(conn.iterdump()) == before
    else:
        assert runtime.access_token == "fake-candidate-access"
        assert runtime.vault.get("google.refresh_token") == "fake-candidate-refresh"
        with closing(get_conn(db_path)) as conn:
            row = conn.execute("SELECT calendar_id,account_id FROM block_calendar").fetchone()
            blocks = conn.execute("SELECT id FROM time_block").fetchall()
        assert tuple(row) == (
            ("own@example.invalid", "account-a@example.invalid")
            if identity == "same"
            else (None, "account-b@example.invalid")
        )
        assert [b[0] for b in blocks] == ([BLOCK] if identity == "same" else [])


def test_erro_de_escrita_preserva_bloco_e_nao_expoe_dados(client, remote, db_path, caplog):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    remote["failure"] = 403
    remote["calls"].clear()
    result = client.put(
        f"/api/time/blocks/{BLOCK}",
        headers=HEADERS,
        json={**BODY, "end": "2026-10-30T11:00:00-03:00"},
    )
    assert result.status_code == 503
    assert "Meta sintética" not in result.text + caplog.text
    assert [r.method for r in remote["calls"]] == ["GET", "PUT"]
    assert client.get("/api/time/blocks").json()[0]["end"] == BODY["end"]
    with closing(get_conn(db_path)) as conn:
        dump = "\n".join(conn.iterdump())
    for secret in ("fake-block-access", "fake-block-refresh", "fake-google-secret"):
        assert secret not in dump + result.text + caplog.text


@pytest.mark.parametrize("failed", [False, True], ids=["cancelled", "revoke-failed"])
def test_desconectar_funciona_apos_desligar_e_cancelar_login(client, remote, failed):
    enable(client, remote)
    remote["revoke_failure"] = failed
    disabled = client.post("/api/time/blocks/disable", headers=HEADERS)
    assert disabled.status_code == (503 if failed else 200)
    result = client.delete("/api/time/calendar/connection", headers=HEADERS)
    assert result.status_code == (503 if failed else 200), result.text
    assert client.get("/api/time/calendar/status").json()["connected"] is False
    assert client.get("/api/time/blocks").json() == []
    remote["revoke_failure"] = False
    assert client.delete("/api/time/calendar/connection", headers=HEADERS).status_code == 200


def test_excluir_bloco_ja_removido_no_google_limpa_copia_local(client, remote):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    remote["events"].clear()
    remote["failure"] = 404
    assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 204
    assert client.get("/api/time/blocks").json() == []
    assert remote["events"] == {}


def test_revogacao_400_ao_desligar_mantem_recuperacao(client, remote):
    enable(client, remote)
    remote["revoke_status"] = 400
    failed = client.post("/api/time/blocks/disable", headers=HEADERS)
    assert failed.status_code == 503
    assert client.get("/api/time/blocks/status").json() == {
        "enabled": False,
        "needs_read_consent": True,
        "revocation_pending": True,
    }
    assert client.app.state.google.vault.get("google.refresh_token") == "fake-block-refresh"
    remote["calls"].clear()
    remote["revoke_status"] = 200
    remote["scopes"] = list(SCOPES)
    finish(client, client.post("/api/time/calendar/connect", headers=HEADERS))
    assert any(r.url.path == "/revoke" for r in remote["calls"])
    assert client.get("/api/time/blocks/status").json()["revocation_pending"] is False


@pytest.mark.parametrize("restart", [False, True], ids=["live", "restart"])
@pytest.mark.parametrize("failure", [400, 503], ids=["400", "offline"])
def test_desconexao_com_falha_bloqueia_acesso_e_persiste_recuperacao(
    client, remote, db_path, monkeypatch, restart, failure
):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    remote["revoke_status"] = failure
    assert client.delete("/api/time/calendar/connection", headers=HEADERS).status_code == 503
    assert client.get("/api/time/calendar/status").json()["connected"] is False
    assert client.get("/api/time/blocks").json() == []
    assert client.get("/api/time/blocks/status").json()["revocation_pending"] is True
    with closing(get_conn(db_path)) as conn:
        assert conn.execute("SELECT * FROM calendar_connection").fetchall() == []
        assert conn.execute("SELECT * FROM google_disconnect").fetchone() is not None
    with monkeypatch.context() as phase:
        if restart:
            phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        remote["calls"].clear()
        assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200
        assert (
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 409
        )
        assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 409
        assert remote["calls"] == []
        assert (
            client.put(
                "/api/time/calendar/credentials",
                headers=HEADERS,
                json={"client_id": "fake-other-client", "client_secret": "fake-other-secret"},
            ).status_code
            == 409
        )
        assert client.post("/api/time/calendar/connect", headers=HEADERS).status_code == 503
        assert client.app.state.google.vault.get("google.refresh_token") == "fake-block-refresh"
        assert all(r.url.path == "/revoke" for r in remote["calls"])
        remote["calls"].clear()
        remote["revoke_status"] = 200
        # Recuperar a intenção conclui a desconexão, sem abrir outro consentimento.
        assert client.post("/api/time/calendar/connect", headers=HEADERS).status_code == 503
        assert client.get("/api/time/calendar/status").json()["connected"] is False
        assert client.app.state.google.vault.get("google.refresh_token") is None
        assert client.get("/api/time/blocks/status").json()["revocation_pending"] is False
        assert [r.url.path for r in remote["calls"]] == ["/revoke"]
        assert client.delete("/api/time/calendar/connection", headers=HEADERS).status_code == 200


@pytest.mark.parametrize("action", ["disconnect", "disable"], ids=["disconnect", "disable"])
def test_ligar_em_andamento_e_invalidado_ao_retirar_acesso(client, remote, monkeypatch, action):
    enable(client, remote)
    old = client.app.state.google_oauth
    original_close = old.close
    entered, released = threading.Event(), threading.Event()
    responses, failures = [], []

    def paused_close():
        if not entered.is_set():
            entered.set()
            assert released.wait(15)
        original_close()

    def pending_request():
        try:
            responses.append(client.post("/api/time/blocks/enable", headers=HEADERS))
        except BaseException as error:
            failures.append(error)

    monkeypatch.setattr(old, "close", paused_close)
    worker = threading.Thread(target=pending_request)
    worker.start()
    try:
        assert entered.wait(15)
        response = (
            client.delete("/api/time/calendar/connection", headers=HEADERS)
            if action == "disconnect"
            else client.post("/api/time/blocks/disable", headers=HEADERS)
        )
        assert response.status_code == 200, response.text
        current_flow = client.app.state.google_oauth
    finally:
        released.set()
        worker.join(15)
    assert not worker.is_alive() and not failures
    assert len(responses) == 1 and responses[0].status_code == 503
    assert client.app.state.google_oauth is current_flow
    assert client.get("/api/time/blocks/status").json()["enabled"] is False
    remote["calls"].clear()
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 409
    assert remote["calls"] == []


@pytest.mark.parametrize("restart", [False, True], ids=["live", "restart"])
def test_id_salvo_trocado_nao_redireciona_nenhuma_mutacao(
    client, remote, db_path, monkeypatch, restart
):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    with closing(get_conn(db_path)) as conn:
        conn.execute("UPDATE block_calendar SET calendar_id='other-app@example.invalid'")
        conn.commit()
    with monkeypatch.context() as phase:
        if restart:
            phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        remote["calls"].clear()
        results = [
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY),
            client.put(
                "/api/time/blocks/22345678-1234-4234-8234-123456789abc", headers=HEADERS, json=BODY
            ),
            client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS),
        ]
        assert [r.status_code for r in results] == [503, 503, 503]
        assert not any(r.method != "GET" and "/events" in r.url.path for r in remote["calls"])
    assert len(client.get("/api/time/blocks").json()) == 1


def test_marca_removida_no_google_bloqueia_proxima_escrita(client, remote):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    remote["calendars"]["own@example.invalid"]["description"] = "Outra origem"
    remote["calls"].clear()
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 503
    assert not any(r.method != "GET" for r in remote["calls"])


@pytest.mark.parametrize(
    "mode", ["reconnect", "enable", "cycle"], ids=["reconnect", "enable", "cycle"]
)
def test_mesma_conta_preserva_agenda_e_blocos_apos_reinicio(
    client, remote, db_path, monkeypatch, mode
):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    with monkeypatch.context() as phase:
        phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        if mode == "cycle":
            response = client.post("/api/time/blocks/disable", headers=HEADERS)
            remote["scopes"] = list(SCOPES)
            finish(client, response)
            assert client.get("/api/time/blocks/status").json()["enabled"] is False
            enable(client, remote)
        elif mode == "enable":
            enable(client, remote)
        else:
            finish(client, client.post("/api/time/calendar/connect", headers=HEADERS))
        found = client.get("/api/time/blocks").json()
        assert [b["id"] for b in found] == [BLOCK]
        with closing(get_conn(db_path)) as conn:
            row = conn.execute("SELECT calendar_id,account_id FROM block_calendar").fetchone()
            assert tuple(row) == ("own@example.invalid", "account-a@example.invalid")
        remote["calls"].clear()
        assert (
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
        )
        assert not any(r.url.path == "/calendar/v3/calendars" for r in remote["calls"])
        assert any(
            r.method == "PUT" and "/own@example.invalid/events/" in r.url.path
            for r in remote["calls"]
        )
        assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 204


@pytest.mark.parametrize("failure", ["response", "persistence"], ids=["response", "persistence"])
def test_criacao_incerta_reconcilia_agenda_antes_de_repetir(
    client, remote, db_path, monkeypatch, failure
):
    enable(client, remote)
    remote["calls"].clear()
    if failure == "response":
        remote["creation_lost"] = True
        assert (
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 503
        )
    else:
        with closing(get_conn(db_path)) as conn:
            conn.execute(
                "CREATE TRIGGER fail_calendar BEFORE UPDATE OF calendar_id ON block_calendar"
                " BEGIN SELECT RAISE(ABORT, 'synthetic calendar persistence failure'); END"
            )
            conn.commit()
        assert (
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 500
        )
        with closing(get_conn(db_path)) as conn:
            conn.execute("DROP TRIGGER fail_calendar")
            conn.commit()
    with monkeypatch.context() as phase:
        phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        assert (
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
        )
    assert len(remote["calendars"]) == 1
    assert (
        sum(r.method == "POST" and r.url.path == "/calendar/v3/calendars" for r in remote["calls"])
        == 1
    )
    assert len(remote["events"]) == 1


def test_criacao_incerta_sem_resultado_visivel_nao_cria_outra_agenda(client, remote, monkeypatch):
    enable(client, remote)
    remote["creation_lost"] = True
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 503
    remote["hide_created"] = True
    with monkeypatch.context() as phase:
        phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        assert (
            client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 503
        )
    assert len(remote["calendars"]) == 1
    remote["hide_created"] = False
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200


@pytest.mark.parametrize("fmt", ["csv", "xlsx"], ids=["csv", "xlsx"])
def test_exportacao_completa_contem_agenda_e_blocos_salvos(client, remote, db_path, fmt):
    from openpyxl import load_workbook

    from app.services.money.exports import export_data

    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    with closing(get_conn(db_path)) as conn:
        content = export_data(conn, fmt)
    if fmt == "csv":
        with ZipFile(io.BytesIO(content)) as archive:
            manifest = json.loads(archive.read("manifest.json"))
            blocks = list(
                csv.DictReader(io.StringIO(archive.read("time_block.csv").decode("utf-8-sig")))
            )
            calendars = list(
                csv.DictReader(io.StringIO(archive.read("block_calendar.csv").decode("utf-8-sig")))
            )
    else:
        book = load_workbook(io.BytesIO(content), read_only=True)
        try:
            manifest = {
                "tables": {
                    key.removeprefix("table:"): json.loads(value)
                    for key, value in book["manifest"].iter_rows(min_row=3, values_only=True)
                }
            }
            blocks_sheet = iter(book["time_block"].values)
            columns = next(blocks_sheet)
            blocks = [dict(zip(columns, row, strict=True)) for row in blocks_sheet]
            calendar_sheet = iter(book["block_calendar"].values)
            columns = next(calendar_sheet)
            calendars = [dict(zip(columns, row, strict=True)) for row in calendar_sheet]
        finally:
            book.close()
    assert manifest["tables"]["time_block"]["row_count"] == 1
    assert manifest["tables"]["block_calendar"]["row_count"] == 1
    assert len(blocks) == len(calendars) == 1
    assert {k: str(blocks[0][k]) for k in ("id", "goal_id", "title", "start", "end")} == {
        "id": BLOCK,
        "goal_id": "1",
        "title": "Meta sintética",
        "start": BODY["start"],
        "end": BODY["end"],
    }
    assert str(blocks[0]["calendar_id"]) == str(calendars[0]["id"])
    assert calendars[0]["calendar_id"] == "own@example.invalid"
    assert "fake-block-refresh" not in json.dumps([manifest, blocks, calendars])


@pytest.mark.parametrize("after_delete", [False, True], ids=["before", "after"])
def test_revogacao_confirmada_sobrevive_a_falha_do_cofre(client, remote, monkeypatch, after_delete):
    enable(client, remote)
    vault = client.app.state.google.vault
    original = vault.delete

    def fail(name):
        if after_delete:
            original(name)
        raise RuntimeError("synthetic vault deletion failure")

    with monkeypatch.context() as phase:
        phase.setattr(vault, "delete", fail)
        assert client.delete("/api/time/calendar/connection", headers=HEADERS).status_code == 503
    assert client.get("/api/time/calendar/status").json()["connected"] is False
    remote["calls"].clear()
    remote["revoke_status"] = 503
    with monkeypatch.context() as phase:
        phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        assert client.delete("/api/time/calendar/connection", headers=HEADERS).status_code == 200
    assert remote["calls"] == []
    assert vault.get("google.refresh_token") is None
