"""Dois sockets locais compartilham o processo e o lifespan do servidor."""

import socket
import threading
from contextlib import asynccontextmanager
from types import SimpleNamespace

import httpx
import pytest
import uvicorn
from fastapi import FastAPI

import app.main
import run
from app.security import LocalOnlyMiddleware
from app.settings import Settings


@pytest.fixture
def ports():
    with socket.socket() as local, socket.socket() as mobile:
        local.bind(("127.0.0.1", 0))
        mobile.bind(("127.0.0.1", 0))
        return local.getsockname()[1], mobile.getsockname()[1]


@pytest.mark.parametrize("reload", [False, True], ids=["normal", "reload"])
def test_main_passes_both_loopback_sockets_and_closes_them(monkeypatch, ports, reload):
    local_port, mobile_port = ports
    monkeypatch.setattr(run, "settings", Settings(port=local_port, mobile_port=mobile_port))
    received = []
    configs = []
    supervisors = []

    def serve(*, sockets):
        assert [sock.getsockname() for sock in sockets] == [
            ("127.0.0.1", local_port),
            ("127.0.0.1", mobile_port),
        ]
        received.extend(sockets)

    def server(config):
        configs.append(config)
        return SimpleNamespace(run=serve, started=True)

    def supervisor(config, *, target, sockets):
        supervisors.append(config)
        return SimpleNamespace(run=lambda: target(sockets=sockets))

    # Somente o loop bloqueante/reloader é substituído; os binds e Settings são reais.
    monkeypatch.setattr(uvicorn, "Server", server)
    monkeypatch.setattr(uvicorn, "run", lambda *args, **kwargs: None)
    monkeypatch.setattr(run, "ChangeReload", supervisor, raising=False)
    run.main(["--reload"] if reload else [])
    assert len(received) == 2
    assert len(configs) == 1
    assert configs[0].factory is True
    assert configs[0].access_log is False
    assert configs[0].timeout_graceful_shutdown == run.SHUTDOWN_GRACE_SECONDS
    assert bool(supervisors) is reload
    assert all(sock.fileno() == -1 for sock in received)


def test_mobile_bind_failure_closes_local_socket(monkeypatch, ports):
    local_port, mobile_port = ports
    monkeypatch.setattr(run, "settings", Settings(port=local_port, mobile_port=mobile_port))
    monkeypatch.setattr(uvicorn, "run", lambda *args, **kwargs: None)
    with socket.socket() as occupied:
        occupied.bind(("127.0.0.1", mobile_port))
        occupied.listen()
        with pytest.raises(OSError):
            run.main([])
    # Nenhuma metade do serviço pode ficar no ar depois da falha.
    with socket.socket() as released:
        released.bind(("127.0.0.1", local_port))


def test_real_listeners_share_lifespan_and_use_socket_port(monkeypatch, ports):
    local_port, mobile_port = ports
    config = Settings(port=local_port, mobile_port=mobile_port)
    monkeypatch.setattr(run, "settings", config)
    lifecycle = []

    @asynccontextmanager
    async def lifespan(app):
        lifecycle.append("start")
        yield
        lifecycle.append("stop")

    minimal = FastAPI(lifespan=lifespan)
    minimal.add_middleware(
        LocalOnlyMiddleware,
        port=local_port,
        mobile_port=mobile_port,
        allowed_hosts=("casa-01.exemplo.ts.net",),
        tailscale_owner="dono@example.test",
    )

    @minimal.get("/api/rituals/today")
    def today():
        return {"ok": True}

    # Sem banco, jobs ou cofre; o launcher, sockets, ASGI e middleware são reais.
    monkeypatch.setattr(app.main, "create_app", lambda: minimal)
    ready = threading.Event()
    servers = []
    errors = []

    class ObservedServer(uvicorn.Server):
        async def startup(self, sockets=None):
            servers.append(self)
            await super().startup(sockets=sockets)
            ready.set()

    monkeypatch.setattr(uvicorn, "Server", ObservedServer)

    def start():
        try:
            run.main([])
        except BaseException as exc:
            errors.append(exc)
            ready.set()

    thread = threading.Thread(target=start)
    thread.start()
    try:
        assert ready.wait(10)
        assert not errors
        local = f"http://127.0.0.1:{local_port}"
        mobile = f"http://127.0.0.1:{mobile_port}"
        identity = {"Host": "casa-01.exemplo.ts.net", "Tailscale-User-Login": "dono@example.test"}
        with httpx.Client(trust_env=False, timeout=5) as client:
            assert client.get(local + "/api/rituals/today").status_code == 200
            assert client.get(local + "/api/rituals/today", headers=identity).status_code == 403
            allowed = client.get(mobile + "/api/rituals/today", headers=identity)
            assert allowed.status_code == 200
            assert allowed.headers["cache-control"] == "no-store"
            rejected = client.get(
                mobile + "/api/rituals/today",
                headers={
                    "Host": f"127.0.0.1:{local_port}",
                    "X-Forwarded-Proto": "https",
                    "X-Forwarded-Host": "casa-01.exemplo.ts.net",
                },
            )
            assert rejected.status_code == 403
            assert rejected.headers["cache-control"] == "no-store"
    finally:
        for server in servers:
            server.should_exit = True
        thread.join(10)
    assert not thread.is_alive()
    assert not errors
    assert lifecycle == ["start", "stop"]
