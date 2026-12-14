import asyncio
import json

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.routers.room_local_summary import get_local_summary_client
from app.settings import Settings
from core.integrations import room_local_summary

PROFILE = "9bbf9b2d-7c93-4a46-9e3c-534a35ea2239"
CODE = f"watch:2026:{PROFILE}"
PATH = "/api/rooms/local/read"
HEADERS = {"X-TomorrowPath": "1"}


@pytest.fixture
def watch_summary():
    return {
        "schema_version": 2,
        "room": "watch",
        "app_version": "0.2.0",
        "profile": PROFILE,
        "generated_at": "2026-12-14T10:00:00.000001Z",
        "timezone": "America/Sao_Paulo",
        "now": [{"id": "a" * 24, "state": "in_progress"}],
        "now_total": 1,
        "year": {
            "year": 2026,
            "measures": [
                {
                    "key": "films",
                    "value": 0,
                    "unit": "count",
                    "quality": "measured",
                    "source": "diary",
                },
                {
                    "key": "episodes",
                    "value": 4,
                    "unit": "count",
                    "quality": "measured",
                    "source": "diary",
                },
                {
                    "key": "measured_minutes",
                    "value": None,
                    "unit": "minutes",
                    "quality": "unknown",
                    "source": "diary",
                },
                {
                    "key": "estimated_minutes",
                    "value": 60,
                    "unit": "minutes",
                    "quality": "estimated",
                    "source": "diary",
                },
            ],
        },
    }


def fake_http(handler):
    return httpx.AsyncClient(
        transport=httpx.MockTransport(handler),
        auth=("ignored", "ignored"),
        cookies={"test": "ignored"},
        headers={"X-Room": "ignored"},
        follow_redirects=True,
    )


def run_fetch(handler, code=CODE):
    async def run():
        async with fake_http(handler) as client:
            return await room_local_summary.fetch_local_summary(client, code)

    return asyncio.run(run())


def test_api_reads_only_on_request_and_forgets_after_revocation(tmp_path, watch_summary):
    replies = iter([httpx.Response(200, json=watch_summary), httpx.Response(403)])
    calls = []

    def handler(request):
        calls.append(request)
        assert request.method == "GET"
        assert (
            str(request.url) == f"http://127.0.0.1:8791/api/hub/summary?year=2026&profile={PROFILE}"
        )
        assert not {"authorization", "cookie", "x-room", "x-tomorrowpath"} & request.headers.keys()
        return next(replies)

    async def override():
        async with fake_http(handler) as client:
            yield client

    db = tmp_path / "test.db"
    app = create_app(Settings(app_db_path=db, frontend_dist_path=tmp_path / "dist"))
    app.dependency_overrides[get_local_summary_client] = override
    client = TestClient(app, base_url="http://127.0.0.1:8792")

    for body in (
        {"code": f"finance:2026:{PROFILE}"},
        {"code": "watch:2026:https://example.invalid"},
        {"code": f"{CODE}\n"},
        {"code": CODE, "url": "https://example.invalid"},
    ):
        assert client.post(PATH, json=body, headers=HEADERS).status_code == 422
    assert client.post(PATH, json={"code": CODE}).status_code == 403
    assert not calls

    headers = {**HEADERS, "Cookie": "api=ignored", "Authorization": "ignored"}
    result = client.post(PATH, headers=headers, json={"code": CODE})
    expected = {
        k: watch_summary[k] for k in ("room", "generated_at", "timezone", "now_total", "year")
    }
    assert result.status_code == 200
    assert result.headers["cache-control"] == "no-store"
    assert result.json() == {"status": "ok", "summary": expected}
    revoked = client.post(PATH, headers=headers, json={"code": CODE})
    assert revoked.headers["cache-control"] == "no-store"
    assert revoked.json() == {"status": "revoked"}
    assert len(calls) == 2
    assert not db.exists()


@pytest.mark.parametrize(
    ("room", "port", "source", "keys"),
    [
        ("social", 8795, "local_returns", ["open_returns", "completed_returns"]),
        ("content", 8793, "recorded_publications", ["published_pieces"]),
    ],
)
def test_other_room_contracts(watch_summary, room, port, source, keys):
    watch_summary.update(room=room, now=[], now_total=0)
    watch_summary["year"]["measures"] = [
        {"key": key, "value": 0, "unit": "count", "quality": "measured", "source": source}
        for key in keys
    ]

    def handler(request):
        assert request.url.port == port
        return httpx.Response(200, json=watch_summary)

    assert run_fetch(handler, f"{room}:2026:{PROFILE}").status == "ok"


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("schema_version", 1),
        ("schema_version", 2.0),
        ("generated_at", "2026-02-31T10:00:00Z"),
        ("timezone", "Invented/Timezone"),
        ("now_total", True),
        ("title", "informação privada sintética"),
    ],
)
def test_rejects_invalid_envelope(watch_summary, field, value):
    watch_summary[field] = value
    result = run_fetch(lambda _: httpx.Response(200, json=watch_summary))
    assert result.model_dump(exclude_unset=True) == {"status": "incompatible"}


@pytest.mark.parametrize("version", [2, 3])
def test_envelope_for_another_profile_invalidates_selection(watch_summary, version):
    watch_summary["profile"] = "other_profile"
    watch_summary["schema_version"] = version
    result = run_fetch(lambda _: httpx.Response(200, json=watch_summary))
    assert result.model_dump(exclude_unset=True) == {"status": "mismatch"}


@pytest.mark.parametrize(
    ("field", "value"),
    [
        ("key", "balance"),
        ("value", 2**53),
        ("unit", "minutes"),
        ("quality", "unknown"),
        ("source", "private_source"),
    ],
)
def test_rejects_invalid_measures(watch_summary, field, value):
    watch_summary["year"]["measures"][0][field] = value
    assert run_fetch(lambda _: httpx.Response(200, json=watch_summary)).status == "incompatible"


def test_rejects_mismatched_year_and_room(watch_summary):
    watch_summary["year"]["year"] = 2025
    assert run_fetch(lambda _: httpx.Response(200, json=watch_summary)).status == "mismatch"
    watch_summary["year"]["year"] = 2026
    assert (
        run_fetch(
            lambda _: httpx.Response(200, json=watch_summary), f"social:2026:{PROFILE}"
        ).status
        == "mismatch"
    )


@pytest.mark.parametrize(("status", "expected"), [(302, "incompatible"), (503, "closed")])
def test_response_status_and_redirects(status, expected):
    calls = []

    def handler(request):
        calls.append(request.url)
        return httpx.Response(status, headers={"Location": "https://example.invalid/"})

    assert run_fetch(handler).status == expected
    assert len(calls) == 1


def test_rejects_duplicate_json_keys(watch_summary):
    raw = json.dumps(watch_summary).replace(
        '"schema_version": 2', '"schema_version": 1, "schema_version": 2'
    )
    result = run_fetch(
        lambda _: httpx.Response(200, content=raw, headers={"Content-Type": "application/json"})
    )
    assert result.status == "incompatible"


def test_caps_body_before_looking_for_next_chunk():
    class Oversized(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield b" " * (64 * 1024)
            yield b" "
            raise AssertionError("Leitura além do limite.")

    result = run_fetch(
        lambda _: httpx.Response(
            200, stream=Oversized(), headers={"Content-Type": "application/json"}
        )
    )
    assert result.status == "incompatible"


def test_limit_is_over_whole_http_exchange(monkeypatch):
    real_timeout = asyncio.timeout
    events = []

    def short_timeout(seconds):
        assert seconds == 2.0
        return real_timeout(0.05)

    class Slow(httpx.AsyncByteStream):
        async def __aiter__(self):
            yield b"{"
            await asyncio.Event().wait()

        async def aclose(self):
            events.append("closed")

    monkeypatch.setattr(room_local_summary.asyncio, "timeout", short_timeout)
    result = run_fetch(
        lambda _: httpx.Response(200, stream=Slow(), headers={"Content-Type": "application/json"})
    )
    assert result.status == "closed"
    assert events == ["closed"]


def test_production_client_disables_proxies(monkeypatch):
    monkeypatch.setenv("HTTP_PROXY", "http://example.invalid:9000")

    async def run():
        async for client in get_local_summary_client():
            assert not client.trust_env
            assert not client.follow_redirects

    asyncio.run(run())
