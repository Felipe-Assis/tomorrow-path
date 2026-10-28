"""X-7: rota de sugestão. Nunca grava, só para lançamento sem regra, nada sai do PC."""

import json
import logging
import socket
from types import SimpleNamespace

import httpx
import pytest

from app.routers.money_suggest import llm_client
from app.services.money.local_llm import OllamaClient
from app.settings import Settings
from core.money.suggest import NAO_SEI, LocalLlmError
from tests import test_money_api as money_api
from tests.test_money_api import CORRENTE, HEADERS, STEAM, patch, post

client = money_api.client
db_path = money_api.db_path

SUGGEST = "/api/money/transactions/{}/suggest-category"
LOCAL = "http://127.0.0.1:11434"


class Fake:
    def __init__(self, answer="Lazer", error=None):
        self.answer, self.error, self.calls = answer, error, []

    def choose(self, prompt, options):
        self.calls.append((prompt, options))
        if self.error:
            raise self.error
        return self.answer


@pytest.fixture
def fake(client):
    dummy = Fake()
    client.app.dependency_overrides[llm_client] = lambda: dummy
    return dummy


def setup(client):
    post(client, "/api/money/accounts", CORRENTE)
    return post(client, "/api/money/transactions", STEAM)["transaction"]


def suggest(client, tx, status=200):
    response = client.post(SUGGEST.format(tx["id"]), headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json()


def category_id(client, name):
    return next(c["id"] for c in client.get("/api/money/categories").json() if c["name"] == name)


def test_status_is_off_without_client(client):
    assert client.get("/api/money/category-suggestions/status").json() == {"enabled": False}


def test_status_is_on_with_client(client, fake):
    assert client.get("/api/money/category-suggestions/status").json() == {"enabled": True}


def test_off_by_default_answers_503_and_writes_nothing(client):
    tx = setup(client)
    assert suggest(client, tx, 503)["code"] == "llm_off"
    assert client.get("/api/money/transactions").json()["items"][0]["revision"] == tx["revision"]


def test_suggestion_is_not_applied_without_touch(client, fake):
    tx = setup(client)
    result = suggest(client, tx)
    assert result["category_name"] == "Lazer"
    after = client.get("/api/money/transactions").json()["items"][0]
    assert (after["category_id"], after["revision"], after["review_state"]) == (
        None,
        tx["revision"],
        "pendente",
    )
    # O toque é o PATCH que já existe: só ele vira categoria manual.
    done = patch(
        client,
        f"/api/money/transactions/{tx['id']}",
        {"expected_revision": tx["revision"], "category_id": result["category_id"]},
    )
    assert done["category_source"] == "manual"


def test_nao_sei_gives_empty_suggestion(client, fake):
    fake.answer = NAO_SEI
    tx = setup(client)
    assert suggest(client, tx) == {"category_id": None, "category_name": None}


def test_only_active_categories_of_the_same_kind_are_offered(client, fake):
    tx = setup(client)
    old = post(client, "/api/money/categories", {"name": "Velha", "type": "despesa"})
    patch(client, f"/api/money/categories/{old['id']}", {"expected_revision": 1, "archived": True})
    suggest(client, tx)
    options = fake.calls[0][1]
    assert "Lazer" in options and "Velha" not in options
    income = {
        c["name"] for c in client.get("/api/money/categories").json() if c["type"] == "receita"
    }
    assert income and not income & set(options)


def test_transaction_with_matching_rule_gets_no_suggestion(client, fake):
    tx = setup(client)
    body = {"description": "STEAM", "category_id": category_id(client, "Lazer")}
    post(client, "/api/money/category-rules", body)
    assert suggest(client, tx, 422)["code"] == "suggestion_not_applicable"
    assert fake.calls == []


def test_reviewed_transaction_gets_no_suggestion(client, fake):
    tx = setup(client)
    patch(
        client,
        f"/api/money/transactions/{tx['id']}",
        {"expected_revision": tx["revision"], "review_state": "revisado"},
    )
    assert suggest(client, tx, 422)["code"] == "suggestion_not_applicable"
    assert fake.calls == []


def test_unknown_transaction_is_404(client, fake):
    assert suggest(client, {"id": 999}, 404)["code"] == "not_found"


def test_model_failure_is_503_and_log_has_no_description(client, fake, caplog):
    fake.error = LocalLlmError("falhou STEAMGAMES.COM")
    tx = setup(client)
    with caplog.at_level(logging.DEBUG):
        assert suggest(client, tx, 503)["code"] == "llm_unavailable"
    assert "STEAMGAMES" not in caplog.text


def test_suggestion_works_with_network_blocked(client, fake, monkeypatch):
    def blocked(*args, **kwargs):
        raise AssertionError("tentou abrir rede")

    monkeypatch.setattr(socket.socket, "connect", blocked)
    monkeypatch.setattr(socket, "create_connection", blocked)
    assert suggest(client, setup(client))["category_name"] == "Lazer"


# Cliente real (Ollama local), sempre por MockTransport.


def ollama(handler):
    return OllamaClient(LOCAL, "modelo-x", transport=httpx.MockTransport(handler))


def test_ollama_client_posts_only_to_the_local_url_with_enum_schema():
    seen = []

    def handler(request):
        seen.append(request)
        return httpx.Response(200, json={"message": {"content": '{"categoria": "Lazer"}'}})

    assert ollama(handler).choose("prompt", ["Lazer", "Mercado"]) == "Lazer"
    assert [(r.url.host, r.url.port, r.url.path) for r in seen] == [
        ("127.0.0.1", 11434, "/api/chat")
    ]
    body = json.loads(seen[0].content)
    assert body["model"] == "modelo-x" and body["stream"] is False
    assert body["format"]["properties"]["categoria"]["enum"] == ["Lazer", "Mercado", NAO_SEI]


@pytest.mark.parametrize("failure", ["connect", "status", "json", "shape"], ids=str)
def test_ollama_client_wraps_failures(failure):
    def handler(request):
        if failure == "connect":
            raise httpx.ConnectError("sem servidor")
        if failure == "status":
            return httpx.Response(500, text="x")
        if failure == "json":
            return httpx.Response(200, text="nao e json")
        return httpx.Response(200, json={"message": {"content": "[]"}})

    with pytest.raises(LocalLlmError):
        ollama(handler).choose("p", ["Lazer"])


def test_cloud_model_tag_is_refused():
    with pytest.raises(LocalLlmError):
        OllamaClient(LOCAL, "qwen3.5:cloud").choose("p", ["Lazer"])


@pytest.mark.parametrize(
    ("url", "expected"),
    [
        ("", ""),
        (LOCAL, LOCAL),
        ("http://localhost:11434", "http://localhost:11434"),
        ("http://example.com:11434", ""),
        ("https://127.0.0.1.evil.com", ""),
        ("http://127.0.0.1@evil.com", ""),
        ("http://192.168.0.5:11434", ""),
        ("ftp://127.0.0.1", ""),
    ],
    ids=str,
)
def test_only_loopback_urls_enable_the_model(url, expected):
    assert Settings(local_llm_url=url).local_llm_url == expected


def test_default_wiring_needs_url_and_model():
    def wire(**values):
        state = SimpleNamespace(settings=Settings(**values))
        return llm_client(SimpleNamespace(app=SimpleNamespace(state=state)))

    assert wire() is None
    assert wire(local_llm_url=LOCAL) is None
    assert isinstance(wire(local_llm_url=LOCAL, local_llm_model="m"), OllamaClient)
