"""X-7 (correção da revisão): a conversa com o modelo nunca sai do PC e nunca nasce do celular.

Os servidores abaixo são sockets reais em 127.0.0.1 (o conftest só deixa o loopback passar),
para provar por onde o POST de fato vai, e não só o que o cliente diz que faria.
"""

import threading
from contextlib import contextmanager, suppress
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

from app.errors import install_error_handlers
from app.routers import money_suggest
from app.routers.money_core import db
from app.services.money.local_llm import OllamaClient
from app.settings import Settings
from core.money.suggest import LocalLlmError
from tests.test_money_api import HEADERS

LOCAL = "http://127.0.0.1:11434"
ANSWER = b'{"message": {"content": "{\\"categoria\\": \\"Lazer\\"}"}}'


@contextmanager
def serve(status=200, headers=(), body=ANSWER):
    seen = []

    class Handler(BaseHTTPRequestHandler):
        def do_POST(self):
            seen.append((self.path, self.rfile.read(int(self.headers.get("content-length", 0)))))
            self.send_response(status)
            for name, value in headers:
                self.send_header(name, value)
            self.send_header("content-length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *args):
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        yield f"http://127.0.0.1:{server.server_port}", seen
    finally:
        server.shutdown()
        server.server_close()


def test_ollama_client_ignores_proxy_from_environment(monkeypatch):
    with serve() as (target, at_target), serve(status=502) as (proxy, at_proxy):
        for name in ("HTTP_PROXY", "HTTPS_PROXY", "ALL_PROXY"):
            monkeypatch.setenv(name, proxy)
        monkeypatch.delenv("NO_PROXY", raising=False)
        monkeypatch.delenv("no_proxy", raising=False)
        with suppress(LocalLlmError):
            OllamaClient(target, "modelo-x").choose("descricao-sintetica", ["Lazer"])
    assert at_proxy == []
    assert [path for path, _ in at_target] == ["/api/chat"]


def test_ollama_client_does_not_follow_redirects():
    with serve() as (elsewhere, at_elsewhere):
        with serve(status=307, headers=[("location", f"{elsewhere}/api/chat")]) as (target, _):
            with pytest.raises(LocalLlmError):
                OllamaClient(target, "modelo-x").choose("p", ["Lazer"])
    assert at_elsewhere == []


@pytest.mark.parametrize(
    "url",
    [
        "http://example.com:11434",
        "http://192.168.0.5:11434",
        "http://127.0.0.1@evil.com",
        "ftp://127.0.0.1",
        "",
    ],
    ids=str,
)
def test_ollama_client_refuses_any_address_but_loopback(url):
    with pytest.raises(LocalLlmError):
        OllamaClient(url, "modelo-x")


def fake_request(**values):
    state = SimpleNamespace(settings=Settings(**values))
    return SimpleNamespace(app=SimpleNamespace(state=state))


def test_http_client_is_closed_when_the_request_ends():
    wiring = money_suggest.llm_client(fake_request(local_llm_url=LOCAL, local_llm_model="m"))
    client = next(wiring)
    assert not client.http.is_closed
    with pytest.raises(StopIteration):
        next(wiring)
    assert client.http.is_closed


def test_status_does_not_build_an_http_client(monkeypatch):
    def forbidden(*args, **kwargs):
        raise AssertionError("o status não precisa de cliente HTTP")

    monkeypatch.setattr(httpx.Client, "__init__", forbidden)
    request = fake_request(local_llm_url=LOCAL, local_llm_model="m")
    request.headers = {"host": "127.0.0.1:8792"}
    assert money_suggest.status(request).enabled is True


# R09 §5.1: IA nunca é disparada pelo celular. O middleware de hosts de hoje já barra qualquer
# Host que não seja do PC; a rota confere por conta própria para o dia em que o Tailscale entrar.


@pytest.fixture
def app_with_model():
    app = FastAPI()
    install_error_handlers(app)
    app.include_router(money_suggest.router)
    app.state.settings = Settings(local_llm_url=LOCAL, local_llm_model="m")
    app.dependency_overrides[db] = lambda: None
    return app


@pytest.mark.parametrize(
    "host", ["100.64.0.7:8792", "meu-pc.tailnet.ts.net", "192.168.0.9"], ids=str
)
def test_suggest_route_refuses_a_host_that_is_not_the_pc(app_with_model, host):
    with TestClient(app_with_model, base_url=f"http://{host}") as client:
        response = client.post("/api/money/transactions/1/suggest-category", headers=HEADERS)
        assert (response.status_code, response.json()["code"]) == (403, "not_on_mobile")
        assert client.get("/api/money/category-suggestions/status").json()["enabled"] is False


@pytest.mark.parametrize("host", ["127.0.0.1:8792", "localhost:8792", "localhost"], ids=str)
def test_status_is_on_for_the_pc(app_with_model, host):
    with TestClient(app_with_model, base_url=f"http://{host}") as client:
        assert client.get("/api/money/category-suggestions/status").json() == {
            "enabled": True,
            "url": LOCAL,
            "model": "m",
        }
