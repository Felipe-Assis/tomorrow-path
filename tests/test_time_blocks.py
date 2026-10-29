import json
from contextlib import closing
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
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
        "failure": None,
        "revoke_failure": False,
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
            return httpx.Response(503 if state["revoke_failure"] else 200)
        if request.method != "GET" and state["failure"]:
            return httpx.Response(state["failure"])
        if request.url.path.endswith("calendarList"):
            # Uma agenda homônima já existente nunca é adotada para escrita.
            return httpx.Response(
                200,
                json={
                    "items": [
                        {"id": "primary", "summary": "Principal", "primary": True},
                        {"id": "other", "summary": "TomorrowPath", "selected": True},
                    ],
                    "nextSyncToken": "fake-list",
                },
            )
        if request.method == "GET":
            return httpx.Response(200, json={"items": [], "nextSyncToken": "fake-events"})
        if request.url.path == "/calendar/v3/calendars":
            assert json.loads(request.content) == {
                "summary": "TomorrowPath",
                "timeZone": "America/Sao_Paulo",
            }
            return httpx.Response(200, json={"id": "own@example.invalid"})
        assert "/calendars/own@example.invalid/events" in request.url.path
        if request.method == "DELETE":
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
    assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 204
    writes = [r for r in remote["calls"] if r.method != "GET"]
    assert sum(r.url.path == "/calendar/v3/calendars" for r in writes) == 1
    assert all(
        r.url.path == "/calendar/v3/calendars"
        or "/calendars/own@example.invalid/events" in r.url.path
        for r in writes
    )
    assert len(remote["events"]) == 1
    assert all("attendees" not in v and "description" not in v for v in remote["events"].values())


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
    finish(client, client.post("/api/time/calendar/connect", headers=HEADERS))
    assert client.get("/api/time/blocks").json() == []
    with closing(get_conn(db_path)) as conn:
        assert conn.execute("SELECT calendar_id FROM block_calendar").fetchone()[0] is None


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
    assert len(remote["calls"]) == 1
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
    remote["revoke_failure"] = False
    result = client.delete("/api/time/calendar/connection", headers=HEADERS)
    assert result.status_code == 200, result.text
    assert result.json()["connected"] is False
    assert client.get("/api/time/blocks").json() == []


def test_excluir_bloco_ja_removido_no_google_limpa_copia_local(client, remote):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    remote["failure"] = 404
    assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 204
    assert client.get("/api/time/blocks").json() == []
