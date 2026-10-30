from datetime import timedelta

import httpx
import pytest

from core.integrations.google_calendar import GoogleError
from tests.test_google_client import client as make_client


@pytest.mark.parametrize("mode", ["unset", "primary"], ids=["unset", "primary"])
def test_escrita_sem_agenda_propria_e_recusada(mode):
    calls = []
    google = make_client(lambda request: calls.append(request))
    google.blocks_calendar_id = None if mode == "unset" else "primary"
    with pytest.raises(GoogleError, match="forbidden"):
        google.save_block("fake-event", {}, create=True)
    assert calls == []


@pytest.mark.parametrize(
    "failure", [302, 429, 503, "network"], ids=["redirect", "quota", "down", "network"]
)
def test_criar_agenda_nao_repete_pedido_incerto(failure):
    calls = []

    def handler(request):
        calls.append(request)
        if failure == "network":
            raise httpx.ConnectError("fake-private", request=request)
        return httpx.Response(failure, headers={"Location": "https://example.invalid/private"})

    google = make_client(handler)
    google.access_token = "fake-access"
    google.expires_at = google.clock() + timedelta(hours=1)
    with pytest.raises(GoogleError):
        google.create_blocks_calendar("fake-marker")
    assert len(calls) == 1
    assert calls[0].url.host == "www.googleapis.com"


def test_criar_agenda_recusa_principal_retornada_pelo_google():
    google = make_client(lambda _: httpx.Response(200, json={"id": "primary"}))
    google.access_token = "fake-access"
    google.expires_at = google.clock() + timedelta(hours=1)
    with pytest.raises(GoogleError, match="invalid_response"):
        google.create_blocks_calendar("fake-marker")


def test_escrita_renova_401_uma_vez_sem_logar_destino(caplog):
    caplog.set_level("DEBUG")
    calls = []

    def handler(request):
        calls.append(request)
        if request.url.path == "/token":
            return httpx.Response(200, json={"access_token": "fake-new-access", "expires_in": 3600})
        if request.method == "GET":
            return httpx.Response(
                200, json={"id": "own@example.invalid", "description": "fake-marker"}
            )
        return httpx.Response(401)

    google = make_client(handler)
    google.access_token = "fake-access"
    google.expires_at = google.clock() + timedelta(hours=1)
    google.blocks_calendar_id = "own@example.invalid"
    google.blocks_calendar_marker = "fake-marker"
    with pytest.raises(GoogleError, match="unauthorized"):
        google.save_block("fake-event", {"summary": "Título sintético"}, create=False)
    assert [r.method for r in calls] == ["GET", "PUT", "POST", "GET", "PUT"]
    for value in ["own@example.invalid", "Título sintético", "fake-access", "fake-new-access"]:
        assert value not in caplog.text


@pytest.mark.parametrize("status", [200, 204, 302, 400, 401, 503], ids=str)
def test_revogacao_so_aceita_200(status):
    google = make_client(lambda _: httpx.Response(status, json={"error": "invalid_request"}))
    if status == 200:
        google.revoke()
    else:
        with pytest.raises(GoogleError, match="unavailable"):
            google.revoke()


def test_sem_credencial_nao_confirma_revogacao():
    calls = []
    google = make_client(lambda request: calls.append(request))
    google.refresh_token = ""
    with pytest.raises(GoogleError, match="unauthorized"):
        google.revoke()
    assert calls == []


def test_renovacao_401_reconfere_marca_antes_de_repetir_escrita():
    calls = []
    marker = "fake-marker"

    def handler(request):
        nonlocal marker
        calls.append(request)
        if request.url.path == "/token":
            return httpx.Response(200, json={"access_token": "fake-new-access", "expires_in": 3600})
        if request.method == "GET":
            return httpx.Response(200, json={"id": "own@example.invalid", "description": marker})
        marker = "Outra origem"
        return httpx.Response(401)

    google = make_client(handler)
    google.access_token = "fake-access"
    google.expires_at = google.clock() + timedelta(hours=1)
    google.blocks_calendar_id = "own@example.invalid"
    google.blocks_calendar_marker = "fake-marker"
    with pytest.raises(GoogleError, match="forbidden"):
        google.save_block("fake-event", {}, create=False)
    assert [r.method for r in calls] == ["GET", "PUT", "POST", "GET"]
