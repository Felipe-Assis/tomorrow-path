import asyncio
import importlib
import sqlite3
from datetime import UTC, datetime

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

NOW = datetime(2026, 10, 26, 12, 30, tzinfo=UTC)


def probe_module():
    return importlib.import_module("core.integrations.rooms_probe")


def run_probe(handler):
    async def run():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            return await probe_module().probe_rooms(client, now=lambda: NOW)

    return asyncio.run(run())


def test_probes_only_fixed_health_endpoints_without_credentials_or_redirects():
    requests = []

    def handler(request):
        requests.append(request)
        assert request.method == "GET"
        assert request.url.query == b""
        assert not {"cookie", "authorization", "x-tomorrowpath"} & request.headers.keys()
        assert all(0 < value <= 1 for value in request.extensions["timeout"].values())
        return httpx.Response(200, json={"status": "ok"}, headers={"set-cookie": "test=room"})

    doors = run_probe(handler)
    assert [str(request.url) for request in requests] == [
        "http://127.0.0.1:8788/api/health",
        "http://127.0.0.1:8790/api/health",
    ]
    assert [(door.room, door.url, door.state, door.checked_at) for door in doors] == [
        ("reading", "http://127.0.0.1:8788/", "open", NOW),
        ("gaming", "http://127.0.0.1:8790/", "open", NOW),
    ]


@pytest.mark.parametrize("status", [204, 301, 302, 307, 404, 500, 503])
def test_non_200_closes_only_that_door_and_preserves_link(status):
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(
            status if request.url.port == 8788 else 200,
            headers={"location": "https://example.invalid/private"},
        )

    doors = run_probe(handler)
    assert [door.state for door in doors] == ["closed", "open"]
    assert doors[0].url == "http://127.0.0.1:8788/"
    assert len(requests) == 2


@pytest.mark.parametrize(
    "error", [httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError]
)
def test_transport_failure_is_closed_and_does_not_leak_exception(error, caplog):
    def handler(request):
        raise error("payload-sintetico-confidencial", request=request)

    assert [door.state for door in run_probe(handler)] == ["closed", "closed"]
    assert "payload-sintetico-confidencial" not in caplog.text


def test_total_deadline_is_one_second_and_probes_run_concurrently(monkeypatch):
    real_timeout = asyncio.timeout
    deadlines = []
    started = set()
    cancelled = set()

    def short_timeout(seconds):
        deadlines.append(seconds)
        # Acelera o limite sem tornar duração de parede um critério do gate.
        return real_timeout(0.01)

    async def handler(request):
        started.add(request.url.port)
        try:
            await asyncio.Event().wait()
        finally:
            cancelled.add(request.url.port)

    monkeypatch.setattr(probe_module().asyncio, "timeout", short_timeout)
    assert [door.state for door in run_probe(handler)] == ["closed", "closed"]
    assert deadlines == [1.0, 1.0]
    assert started == cancelled == {8788, 8790}


def test_health_body_is_not_read():
    class UnreadBody(httpx.AsyncByteStream):
        async def __aiter__(self):
            raise AssertionError("A sondagem não deve ler conteúdo da sala.")
            yield b""  # pragma: no cover

    assert all(
        door.state == "open"
        for door in run_probe(lambda request: httpx.Response(200, stream=UnreadBody()))
    )


def test_api_probes_without_mutating_database_or_forwarding_incoming_headers(tmp_path):
    router = importlib.import_module("app.routers.rooms")
    calls = []

    def handler(request):
        calls.append(request)
        assert not {"authorization", "cookie", "x-tomorrowpath"} & request.headers.keys()
        return httpx.Response(200 if request.url.port == 8788 else 503)

    async def fake_client():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            yield client

    database = tmp_path / "test.db"
    app = create_app(Settings(app_db_path=database, frontend_dist_path=tmp_path / "dist"))
    app.dependency_overrides[router.get_probe_client] = fake_client
    with TestClient(app, base_url="http://127.0.0.1:8792") as client:
        with sqlite3.connect(database) as connection:
            before = list(connection.iterdump())
        response = client.get(
            "/api/rooms?url=https://example.invalid/",
            headers={
                "Authorization": "test-private",
                "Cookie": "test=private",
                "X-TomorrowPath": "1",
            },
        )
        with sqlite3.connect(database) as connection:
            assert list(connection.iterdump()) == before
        assert response.status_code == 200
        assert response.headers["cache-control"] == "no-store"
        doors = response.json()
        assert [door["state"] for door in doors] == ["open", "closed"]
        assert [door["room"] for door in doors] == ["reading", "gaming"]
        assert all(set(door) == {"room", "url", "state", "checked_at"} for door in doors)
        assert all(datetime.fromisoformat(door["checked_at"]).tzinfo for door in doors)
        assert len(calls) == 2


def test_production_client_ignores_environment_proxies(monkeypatch):
    router = importlib.import_module("app.routers.rooms")
    monkeypatch.setenv("HTTP_PROXY", "http://example.invalid:9000")
    monkeypatch.setenv("HTTPS_PROXY", "http://example.invalid:9000")
    monkeypatch.setenv("ALL_PROXY", "http://example.invalid:9000")

    async def run():
        async for client in router.get_probe_client():
            assert client.trust_env is False
            assert client.follow_redirects is False
            assert client.timeout == httpx.Timeout(1.0)

    asyncio.run(run())
