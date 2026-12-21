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
        "http://127.0.0.1:8791/api/health",
        "http://127.0.0.1:8795/api/health",
        "http://127.0.0.1:8793/api/health",
        "http://127.0.0.1:8796/api/health",
    ]
    assert [(door.room, door.url, door.state, door.checked_at) for door in doors[:2]] == [
        ("reading", "http://127.0.0.1:8788/", "open", NOW),
        ("gaming", "http://127.0.0.1:8790/", "open", NOW),
    ]
    assert all(door.state == "closed" for door in doors[2:])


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
    assert [door.state for door in doors[:2]] == ["closed", "open"]
    assert doors[0].url == "http://127.0.0.1:8788/"
    assert len(requests) == 6


@pytest.mark.parametrize(
    "error", [httpx.ConnectError, httpx.ReadTimeout, httpx.RemoteProtocolError]
)
def test_transport_failure_is_closed_and_does_not_leak_exception(error, caplog):
    def handler(request):
        raise error("payload-sintetico-confidencial", request=request)

    assert all(door.state == "closed" for door in run_probe(handler))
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
    assert all(door.state == "closed" for door in run_probe(handler))
    assert deadlines == [1.0] * 6
    assert started == cancelled == {8788, 8790, 8791, 8795, 8793, 8796}


def test_health_body_is_not_read():
    class UnreadBody(httpx.AsyncByteStream):
        async def __aiter__(self):
            raise AssertionError("A sondagem não deve ler conteúdo da sala.")
            yield b""  # pragma: no cover

    assert all(
        door.state == "open"
        for door in run_probe(
            lambda request: (
                httpx.Response(200, stream=UnreadBody())
                if request.url.port in {8788, 8790}
                else httpx.Response(404)
            )
        )[:2]
    )


@pytest.mark.parametrize(
    ("reading_identity", "gaming_identity", "expected_states"),
    [
        (["reading"], ["gaming"], ["open", "open"]),
        (["gaming"], ["reading"], ["closed", "closed"]),
        ([""], ["hub"], ["closed", "closed"]),
        (["reading", "gaming"], ["gaming", "gaming"], ["closed", "closed"]),
        (["reading, gaming"], ["gaming, gaming"], ["closed", "closed"]),
    ],
    ids=["matching", "swapped", "empty-or-unknown", "repeated", "combined"],
)
def test_v1_health_checks_identity_when_present(reading_identity, gaming_identity, expected_states):
    def handler(request):
        identities = {8788: reading_identity, 8790: gaming_identity}.get(request.url.port)
        if identities is None:
            return httpx.Response(404)
        return httpx.Response(
            200,
            json={"status": "ok"},
            headers=[("X-Room-Identity", identity) for identity in identities],
        )

    assert [door.state for door in run_probe(handler)[:2]] == expected_states


def test_new_rooms_only_open_on_matching_bounded_identity():
    def handler(request):
        if request.url.path == "/":
            return httpx.Response(
                200 if request.url.port == 8791 else 503,
                headers={"content-type": "text/html"},
            )
        payload = {
            8791: {"status": "ok", "room": "watch"},
            8795: {"status": "ok", "room": "hub"},
            8793: {"status": "ok", "room": "content", "padding": "x" * 1024},
            8796: {"status": "ok", "room": "finance"},
        }.get(request.url.port)
        return httpx.Response(200, json=payload, headers={"X-Room-Identity": "reading"})

    doors = run_probe(handler)
    assert {door.room: door.state for door in doors[2:]} == {
        "watch": "open",
        "social": "closed",
        "content": "closed",
        "finance": "closed",
    }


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
        assert [door["state"] for door in doors] == ["open"] + ["closed"] * 5
        assert [door["room"] for door in doors] == [
            "reading",
            "gaming",
            "watch",
            "social",
            "content",
            "finance",
        ]
        assert all(set(door) == {"room", "url", "state", "checked_at"} for door in doors)
        assert all(datetime.fromisoformat(door["checked_at"]).tzinfo for door in doors)
        assert len(calls) == 6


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
