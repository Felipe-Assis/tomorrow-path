import asyncio
import importlib
import json
import logging
from contextlib import closing
from datetime import UTC, datetime, timedelta
from pathlib import Path

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import get_conn
from app.main import create_app
from app.settings import Settings

ROOT = Path(__file__).resolve().parents[1]
NOW = datetime(2026, 10, 26, 12, 30, tzinfo=UTC)
HEADERS = {"X-TomorrowPath": "1"}


def module():
    try:
        return importlib.import_module("core.integrations.rooms")
    except ModuleNotFoundError:
        pytest.fail("O cliente de resumo ainda não existe.")


def example(room="reading"):
    return json.loads((ROOT / f"docs/contracts/examples/{room}.json").read_text(encoding="utf-8"))


def fetch(handler, room="reading", year=2026, reader_id=1):
    async def run():
        async with httpx.AsyncClient(
            transport=httpx.MockTransport(handler),
            headers={"Authorization": "teste-privado"},
            cookies={"private": "teste"},
        ) as client:
            return await module().fetch_summary(
                client, room, year=year, reader_id=reader_id, now=lambda: NOW
            )

    return asyncio.run(run())


@pytest.mark.parametrize("room,port", [("reading", 8788), ("gaming", 8790)])
def test_fetch_uses_only_fixed_endpoint_and_explicit_identity(room, port):
    calls = []

    def handler(request):
        calls.append(request)
        assert request.method == "GET"
        assert str(request.url).startswith(f"http://127.0.0.1:{port}/api/hub/summary?")
        assert dict(request.url.params) == (
            {"year": "2026", "reader_id": "1"} if room == "reading" else {"year": "2026"}
        )
        assert not {"cookie", "authorization", "x-tomorrowpath"} & request.headers.keys()
        assert request.headers["accept"] == "application/json"
        assert request.extensions["timeout"]["connect"] == 0.5
        assert request.extensions["timeout"]["read"] == 1.5
        return httpx.Response(200, json=example(room))

    result = fetch(handler, room)
    assert result.state == "open"
    assert result.payload.model_dump(exclude_unset=True) == example(room)
    assert len(calls) == 1


VECTORS = sorted((ROOT / "tests/contracts/vectors").glob("*.json"))


@pytest.mark.parametrize("path", VECTORS, ids=lambda path: path.stem)
def test_client_consumes_frozen_contract_vectors(path):
    vector = json.loads(path.read_text(encoding="utf-8"))
    payload = vector["payload"]
    result = fetch(lambda request: httpx.Response(200, json=payload), payload["room"])
    assert result.state == ("open" if vector["hub"] == "aceito" else "incompatible")
    if result.payload:
        clean = result.payload.model_dump(exclude_unset=True)
        assert "notes" not in clean and "extra" not in clean
        for item in clean["now"]:
            assert not {"disk_path", "price_paid", "cover"} & item.keys()
        assert all(m["key"] != "coffee_cups" for m in clean["year"]["measures"])


@pytest.mark.parametrize(
    "status,state", [(302, "incompatible"), (404, "incompatible"), (500, "error"), (503, "error")]
)
def test_http_failure_never_follows_redirect_or_exposes_body(status, state, caplog):
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(
            status,
            text="payload-sintetico-confidencial",
            headers={"location": "https://example.invalid/private"},
        )

    result = fetch(handler)
    assert result.state == state and result.payload is None
    assert len(calls) == 1
    assert "payload-sintetico-confidencial" not in caplog.text + repr(result)


@pytest.mark.parametrize(
    "content,content_type",
    [(b"{}", "text/html"), (b"bad", "application/json"), (b"\xff", "application/json")],
)
def test_invalid_json_and_content_type_are_incompatible(content, content_type):
    result = fetch(
        lambda request: httpx.Response(200, content=content, headers={"content-type": content_type})
    )
    assert result.state == "incompatible"


@pytest.mark.parametrize("error", [httpx.ConnectError, httpx.ReadTimeout])
def test_network_failure_is_closed_without_private_exception(error, caplog):
    def handler(request):
        raise error("payload-sintetico-confidencial", request=request)

    result = fetch(handler)
    assert result.state == "closed" and result.payload is None
    assert "payload-sintetico-confidencial" not in caplog.text + repr(result)


@pytest.mark.parametrize("change", ["room", "reader", "year"])
def test_response_identity_must_match_request(change):
    payload = example()
    if change == "room":
        payload = example("gaming")
    elif change == "reader":
        payload["reader"]["id"] = 2
    else:
        payload["year"]["year"] = 2025
    assert fetch(lambda request: httpx.Response(200, json=payload)).state == "incompatible"


@pytest.mark.parametrize("extra,expected", [(0, "open"), (1, "incompatible")])
def test_limit_counts_utf8_bytes_including_ignored_fields(extra, expected, caplog):
    payload = example()
    payload["padding"] = "á" * 20000
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    body += b" " * (65536 - len(body) + extra)
    assert len(body.decode("utf-8")) < 65536
    result = fetch(
        lambda request: httpx.Response(
            200, content=body, headers={"content-type": "application/json"}
        )
    )
    assert result.state == expected
    if extra:
        assert "65537" in caplog.text
        assert "Grande Sertão" not in caplog.text


def test_stream_aborts_immediately_at_limit_and_closes():
    class Body(httpx.AsyncByteStream):
        closed = False

        async def __aiter__(self):
            yield b" " * 65536
            yield b"x"
            raise AssertionError("Não deve consumir o restante do corpo.")

        async def aclose(self):
            self.closed = True

    body = Body()
    result = fetch(
        lambda request: httpx.Response(
            200, stream=body, headers={"content-type": "application/json"}
        )
    )
    assert result.state == "incompatible" and body.closed


def test_total_deadline_includes_stream(monkeypatch):
    real_timeout = asyncio.timeout
    deadlines = []

    def short_timeout(seconds):
        deadlines.append(seconds)
        return real_timeout(0.01)

    class Body(httpx.AsyncByteStream):
        async def __aiter__(self):
            await asyncio.Event().wait()
            yield b""

    monkeypatch.setattr(module().asyncio, "timeout", short_timeout)
    result = fetch(
        lambda request: httpx.Response(
            200, stream=Body(), headers={"content-type": "application/json"}
        )
    )
    assert result.state == "closed" and deadlines == [2.0]


def test_future_clock_is_accepted_and_logged_without_content(caplog):
    payload = example()
    payload["generated_at"] = "2026-10-26T12:35:01Z"
    with caplog.at_level(logging.WARNING):
        result = fetch(lambda request: httpx.Response(200, json=payload))
    assert result.state == "open"
    assert "room_clock_ahead" in caplog.text
    assert "Grande Sertão" not in caplog.text and "Alex" not in caplog.text


@pytest.fixture
def api(tmp_path):
    module()
    router = importlib.import_module("app.routers.rooms_summary")
    clock = [NOW]
    calls = []
    response = [
        lambda request: httpx.Response(
            200, json=example(request.url.port == 8790 and "gaming" or "reading")
        )
    ]

    def handler(request):
        calls.append(request)
        return response[0](request)

    async def fake_client():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            yield client

    path = tmp_path / "summary.db"
    app = create_app(Settings(app_db_path=path, frontend_dist_path=tmp_path / "dist"))
    app.dependency_overrides[router.get_summary_client] = fake_client
    app.dependency_overrides[router.get_clock] = lambda: lambda: clock[0]
    with TestClient(app, base_url="http://127.0.0.1:8792") as client:
        yield client, path, clock, calls, response


def refresh(client, room="reading", year=2026, force=False):
    return client.post(
        f"/api/rooms/{room}/refresh", params={"year": year, "force": force}, headers=HEADERS
    )


def test_get_is_cache_only_and_does_not_write_or_fetch(api):
    client, path, _, calls, _ = api
    with closing(get_conn(path)) as con:
        before = list(con.iterdump())
    result = client.get("/api/rooms/reading/summary?year=2026")
    assert result.status_code == 200 and result.json()["payload"] is None
    assert result.json()["state"] == "unknown"
    assert result.headers["cache-control"] == "no-store"
    assert calls == []
    with closing(get_conn(path)) as con:
        assert list(con.iterdump()) == before


@pytest.mark.parametrize(
    "failure,state", [("version", "incompatible"), ("closed", "closed"), ("error", "error")]
)
def test_failure_preserves_last_valid_snapshot_and_timestamps(api, failure, state, caplog):
    client, _, clock, _, response = api
    first = refresh(client).json()
    clock[0] += timedelta(minutes=6)

    def fail(request):
        if failure == "closed":
            raise httpx.ConnectError("payload-sintetico-confidencial", request=request)
        if failure == "error":
            return httpx.Response(500, text="payload-sintetico-confidencial")
        return httpx.Response(
            200, json={"schema_version": 2, "notes": "payload-sintetico-confidencial"}
        )

    response[0] = fail
    result = refresh(client).json()
    assert result["state"] == state
    assert result["payload"] == first["payload"]
    assert result["fetched_at"] == first["fetched_at"]
    assert result["last_attempt_at"] != first["last_attempt_at"]
    assert result["stale"] is True
    assert result["last_consultation"] == "última consulta às 09:30"
    if failure == "version":
        assert result["title"] == "Sala com versão incompatível"
    assert "payload-sintetico-confidencial" not in str(result) + caplog.text
    unknown = next(m for m in result["payload"]["year"]["measures"] if m["quality"] == "unknown")
    assert unknown["value"] is None


def test_closed_without_cache_has_no_numbers(api):
    client, _, _, _, response = api

    def fail(request):
        raise httpx.ReadTimeout("teste", request=request)

    response[0] = fail
    result = refresh(client).json()
    assert result["payload"] is None and result["fetched_at"] is None
    assert result["title"] == "Sala fechada"
    assert result["message"] == (
        "O Reading Room não está rodando. Quando ele abrir, o que você está lendo aparece aqui."
    )


def test_refresh_intervals_are_per_room_and_retry_bypasses_both(api):
    client, _, clock, calls, _ = api
    refresh(client)
    clock[0] += timedelta(seconds=60)
    refresh(client)
    assert len(calls) == 1
    clock[0] += timedelta(seconds=240)
    refresh(client)
    assert len(calls) == 1  # exatamente 5 minutos ainda está fresco
    clock[0] += timedelta(seconds=1)
    refresh(client)
    assert len(calls) == 2
    refresh(client, year=2025)
    assert len(calls) == 2  # intervalo cobre todos os anos e leitores da sala
    refresh(client, "gaming")
    assert len(calls) == 3
    refresh(client, force=True)
    assert len(calls) == 4


def test_reader_selection_is_local_persistent_and_cache_is_partitioned(api):
    client, path, clock, calls, response = api
    first = refresh(client).json()
    calls.clear()
    result = client.put("/api/rooms/reading/reader", json={"reader_id": 2}, headers=HEADERS)
    assert result.status_code == 200 and calls == []
    assert client.get("/api/rooms/reading/summary?year=2026").json()["payload"] is None
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT reading_reader_id FROM settings WHERE id=1").fetchone()[0] == 2

    def second(request):
        payload = example()
        payload["reader"]["id"] = int(request.url.params["reader_id"])
        payload["year"]["year"] = int(request.url.params["year"])
        return httpx.Response(200, json=payload)

    response[0] = second
    clock[0] += timedelta(seconds=60)
    assert refresh(client).json()["payload"]["reader"]["id"] == 2
    assert refresh(client, year=2025, force=True).json()["payload"]["year"]["year"] == 2025
    client.put("/api/rooms/reading/reader", json={"reader_id": 1}, headers=HEADERS)
    assert client.get("/api/rooms/reading/summary?year=2026").json()["payload"] == first["payload"]
    assert all(
        request.method == "GET" and request.url.path == "/api/hub/summary" for request in calls
    )


def test_validation_and_mutation_guard_prevent_requests(api):
    client, _, _, calls, _ = api
    assert client.post("/api/rooms/reading/refresh").status_code == 403
    assert client.put("/api/rooms/reading/reader", json={"reader_id": 2}).status_code == 403
    for year in [1999, 2101]:
        assert refresh(client, year=year).status_code == 400
    assert refresh(client, room="other").status_code == 422
    for reader_id in [0, -1, True, "2"]:
        assert (
            client.put(
                "/api/rooms/reading/reader", json={"reader_id": reader_id}, headers=HEADERS
            ).status_code
            == 422
        )
    assert calls == []


# Follow-ups da revisão da 3.5 (M1, B1 a B4), corrigidos na 3.7.


def test_dates_are_relative_in_sao_paulo(api):
    client, _, clock, _, response = api
    refresh(client)  # 26/10 às 09:30 em São Paulo
    opened = client.get("/api/rooms/reading/summary?year=2026").json()
    assert opened["last_consultation"] == "última consulta às 09:30"
    assert opened["title"] is None and opened["message"] is None

    def closed(request):
        raise httpx.ConnectError("teste", request=request)

    response[0] = closed
    clock[0] += timedelta(days=1)
    result = refresh(client).json()
    assert result["title"] == "Sala fechada"
    assert result["message"] == (
        "O Reading Room não está rodando. Estes dados são da última consulta, ontem às 09:30."
    )
    assert result["last_consultation"] == "última consulta ontem às 09:30"
    response[0] = lambda request: httpx.Response(500)
    clock[0] += timedelta(days=4)
    result = refresh(client).json()
    assert result["title"] is None
    assert result["message"] == (
        "O Reading Room respondeu com erro. Mostrando a última leitura, de 26/10."
    )
    assert result["last_consultation"] == "última consulta em 26/10"


def test_relative_moment_ranges():
    from app.services.rooms import relative_moment

    now = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)  # 09:00 em São Paulo
    assert relative_moment(datetime(2026, 1, 1, 3, 30, tzinfo=UTC), now) == "hoje às 00:30"
    assert relative_moment(datetime(2026, 1, 1, 2, 30, tzinfo=UTC), now) == "ontem às 23:30"
    assert relative_moment(datetime(2025, 12, 30, 12, 0, tzinfo=UTC), now) == "30/12/2025"
    later = datetime(2026, 10, 26, 12, 0, tzinfo=UTC)
    assert relative_moment(datetime(2026, 3, 2, 12, 0, tzinfo=UTC), later) == "02/03"


def test_closed_and_incompatible_titles_are_separate(api):
    client, _, _, _, response = api
    response[0] = lambda request: httpx.Response(200, json={"schema_version": 2})
    result = refresh(client).json()
    assert result["state"] == "incompatible"
    assert result["title"] == "Sala com versão incompatível"
    assert result["message"] == (
        "O Reading Room respondeu num formato que o TomorrowPath não conhece. "
        "Atualize os dois apps."
    )


def test_unknown_reader_has_its_own_state(api):
    client, _, _, _, response = api
    response[0] = lambda request: httpx.Response(404, json={"code": "reader_not_found"})
    result = refresh(client).json()
    assert result["state"] == "reader_not_found"
    assert result["title"] == "Leitor não encontrado"
    assert "leitor escolhido" in result["message"]
    response[0] = lambda request: httpx.Response(404, json={"code": "outro"})
    assert refresh(client, force=True).json()["state"] == "incompatible"
    response[0] = lambda request: httpx.Response(404, text="x" * 5000)
    assert refresh(client, force=True).json()["state"] == "incompatible"


def test_huge_reader_id_is_validation_error(api):
    client, _, _, calls, _ = api
    for reader_id in [9007199254740992, 9223372036854775808]:
        result = client.put(
            "/api/rooms/reading/reader", json={"reader_id": reader_id}, headers=HEADERS
        )
        assert result.status_code == 422
    assert calls == []


def test_unexpected_transport_error_closes_without_leaking(api, caplog):
    client, _, _, _, response = api

    def boom(request):
        raise RuntimeError("payload-sintetico-confidencial")

    response[0] = boom
    result = refresh(client)
    assert result.status_code == 200
    assert result.json()["state"] == "closed"
    assert result.json()["error_code"] == "room_unavailable"
    assert "payload-sintetico-confidencial" not in result.text + caplog.text
