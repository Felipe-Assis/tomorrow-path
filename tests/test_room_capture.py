"""Provas do hub com ASGI e transporte das Rooms em memória."""

import asyncio
import json
from contextlib import closing
from hashlib import sha256
from uuid import UUID

import httpx
import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.routers.room_capture import get_capture_client
from app.settings import Settings
from core.integrations.room_capture import MAX_CAPTURE_BYTES
from tests.test_mobile_security import HOST, LOCAL, MOBILE, OWNER, WRITE

PAIR = "/api/room-capture/pair"
STATUS = "/api/room-capture/status"
FORGET = "/api/room-capture/forget"
CAPTURE = "/api/mobile/room-capture"
LIST = {"kind": "destinations"}
OWNER_ID = sha256(b"tomorrow-path/room-capture/v1/owner/tailscale\0" + OWNER.encode()).hexdigest()
CODE = "a" * 64
TOKEN = "b" * 64
INSTALLATION = "b37ca5e6-2125-4e9c-8f2a-14f48872e18f"
RESTORED = "256b193d-887b-4344-8d07-d0f2e6cabc15"
DRAFT = "a115a71d-da2e-44ab-bd4e-15ddce456a6a"
REQUEST = "d43843e2-86e5-454b-94f3-32dbab372a86"
CONTENT = {"title": "Pauta sintética", "public_text": "Texto privado fictício"}
SOCIAL = {
    "person": "Pessoa sintética",
    "commitment": "Retomar o assunto",
    "due_date": "2026-12-23",
    "draft": "Rascunho fictício",
}


class RoomFake:
    def __init__(self, room, scope):
        self.room = room
        self.scope = scope
        self.generation = "sessao-1"
        self.installation = INSTALLATION
        self.owner_id = None
        self.pending = True
        self.allowed = True
        self.health_fault = None
        self.check_result = None
        self.change_after_check = False
        self.save_result = None
        self.calls = []
        self.saves = []

    def destination(self):
        return {
            "room": self.room,
            "scope": self.scope,
            "installation_id": self.installation,
            "owner_id": self.owner_id,
        }

    async def __call__(self, request):
        self.calls.append(request.url.path)
        port = 8793 if self.room == "content" else 8795
        assert str(request.url).startswith(f"http://127.0.0.1:{port}/api/")
        assert request.headers["accept-encoding"] == "identity"
        assert not set(request.headers).intersection(
            {"cookie", "authorization", "tailscale-user-login", "x-tomorrowpath", "origin"}
        )
        if request.url.path == "/api/health":
            assert request.method == "GET"
            assert not request.content
            assert "x-capture-token" not in request.headers
            headers = [("X-Room-Generation", self.generation)]
            room = self.room
            if self.health_fault == "offline":
                raise httpx.ConnectError("Mensagem privada do transporte")
            if self.health_fault == "redirect":
                return httpx.Response(307, headers={"Location": "https://invalido.example.test/"})
            if self.health_fault == "wrong":
                room = "watch"
            if self.health_fault == "missing":
                headers = []
            if self.health_fault == "duplicate":
                headers *= 2
            return httpx.Response(200, json={"room": room, "status": "ok"}, headers=headers)

        assert request.method == "POST"
        assert request.headers["x-room"] == self.room
        assert request.headers["x-room-generation"] == self.generation
        body = json.loads(request.content)
        if request.url.path == "/api/mobile-capture/claim":
            # Cede a execução enquanto o pareamento ainda não publicou o vínculo.
            await asyncio.sleep(0)
            assert set(body) == {"room", "scope", "code", "owner_id"}
            assert "x-capture-token" not in request.headers
            if not self.pending or not self.allowed or body["code"] != CODE:
                return httpx.Response(403, json={"detail": TOKEN})
            assert (body["room"], body["scope"]) == (self.room, self.scope)
            self.pending = False
            self.owner_id = body["owner_id"]
            return httpx.Response(200, json={**self.destination(), "token": TOKEN})

        assert request.headers["x-capture-token"] == TOKEN
        if not self.allowed:
            return httpx.Response(403, json={"detail": TOKEN})
        if request.url.path == "/api/mobile-capture/check":
            assert body == self.destination()
            if self.change_after_check:
                self.generation = "sessao-2"
                self.change_after_check = False
            return self.check_result or httpx.Response(200, json=self.destination())

        assert request.url.path == "/api/mobile-capture/save"
        assert all(body[key] == val for key, val in self.destination().items())
        self.saves.append(body)
        if self.save_result is not None:
            return self.save_result(body)
        return httpx.Response(
            200,
            json={
                "status": "saved",
                "draft_id": body["draft_id"],
                "request_id": body["request_id"],
                "revision": 1,
            },
        )


@pytest.fixture
def setup_capture(tmp_path, monkeypatch):
    async def no_transport(*args, **kwargs):
        pytest.fail("O ensaio usa apenas transporte em memória.")

    monkeypatch.setattr(httpx.AsyncHTTPTransport, "handle_async_request", no_transport)
    rooms = {"content": RoomFake("content", "default"), "social": RoomFake("social", "work")}
    settings = Settings(
        app_db_path=tmp_path / "not-created.sqlite3",
        frontend_dist_path=tmp_path / "not-built",
        tailscale_owner=OWNER,
        allowed_hosts=(HOST,),
    )

    async def fake_transport():
        async def exchange(request):
            room = rooms["content" if request.url.port == 8793 else "social"]
            return await room(request)

        transport = httpx.MockTransport(exchange)
        async with httpx.AsyncClient(transport=transport, trust_env=False) as client:
            yield client

    def make_app(**settings_override):
        app = create_app(settings.model_copy(update=settings_override))
        app.dependency_overrides[get_capture_client] = fake_transport
        return app

    yield make_app, rooms
    assert not settings.app_db_path.exists()


@pytest.fixture
def capture_clients(setup_capture):
    make_app, rooms = setup_capture
    app = make_app()
    pc = TestClient(app, base_url="http://127.0.0.1:8792")
    mobile = TestClient(app, base_url="http://127.0.0.1:8794")
    try:
        yield pc, mobile, rooms
    finally:
        pc.close()
        mobile.close()


def pair(pc, room="content", scope="default"):
    response = pc.post(PAIR, headers=LOCAL, json={"room": room, "scope": scope, "code": CODE})
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert set(response.json()) == {"room", "scope", "installation_id", "owner_id"}
    return response.json()


def pc_status(pc):
    response = pc.post(STATUS, headers=LOCAL, json={})
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    return response.json()["items"]


def operation(destination, fields=None, **changes):
    return {
        **destination,
        "kind": "save",
        "draft_id": DRAFT,
        "request_id": REQUEST,
        "base_revision": None,
        "fields": fields if fields is not None else CONTENT,
        **changes,
    }


def test_pc_pair_mobile_save_and_forget(capture_clients):
    pc, mobile, rooms = capture_clients
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [],
    }
    assert rooms["content"].calls == rooms["social"].calls == []
    destination = pair(pc)
    assert destination["owner_id"] == OWNER_ID
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [destination],
    }

    packet = operation(destination)
    response = mobile.post(CAPTURE, headers={**WRITE, "X-Capture-Token": "untrusted"}, json=packet)
    assert response.status_code == 200
    assert response.json() == {
        "status": "saved",
        "draft_id": DRAFT,
        "request_id": REQUEST,
        "revision": 1,
    }
    assert response.headers["cache-control"] == "no-store"
    room = rooms["content"]
    assert room.saves == [packet]
    assert room.calls[-4:] == [
        "/api/health",
        "/api/mobile-capture/check",
        "/api/health",
        "/api/mobile-capture/save",
    ]
    assert rooms["social"].calls == []

    (status,) = pc_status(pc)
    assert status["state"] == "linked"
    before = room.calls.copy()
    forgotten = pc.post(
        FORGET, headers=LOCAL, json={"room": "content", "expected_version": status["version"]}
    )
    assert forgotten.json() == {"room": "content"}
    assert forgotten.headers["cache-control"] == "no-store"
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [],
    }
    assert mobile.post(CAPTURE, headers=WRITE, json=packet).status_code == 403
    assert before == room.calls


def test_pc_can_forget_an_offline_room_without_touching_the_other_link(capture_clients):
    pc, mobile, rooms = capture_clients
    assert pc_status(pc) == []
    assert rooms["content"].calls == rooms["social"].calls == []
    content = pair(pc)
    social = pair(pc, "social", "work")
    content_item, social_item = pc_status(pc)
    for item, room, scope in (
        (content_item, "content", "default"),
        (social_item, "social", "work"),
    ):
        assert item == {"room": room, "scope": scope, "state": "linked", "version": item["version"]}
        parsed = UUID(item["version"])
        assert parsed.version == 4 and str(parsed) == item["version"]
    assert social_item["version"] != content_item["version"]

    rooms["social"].health_fault = "offline"
    assert pc_status(pc) == [content_item, {**social_item, "state": "offline"}]
    rooms["content"].health_fault = "offline"
    assert pc_status(pc) == [
        {**content_item, "state": "offline"},
        {**social_item, "state": "offline"},
    ]

    before = {name: room.calls.copy() for name, room in rooms.items()}
    wrong_room = pc.post(
        FORGET, headers=LOCAL, json={"room": "social", "expected_version": content_item["version"]}
    )
    assert wrong_room.status_code == 409
    forgotten = pc.post(
        FORGET, headers=LOCAL, json={"room": "social", "expected_version": social_item["version"]}
    )
    assert forgotten.status_code == 200
    assert forgotten.json() == {"room": "social"}
    assert {name: room.calls for name, room in rooms.items()} == before

    rooms["content"].health_fault = rooms["social"].health_fault = None
    assert pc_status(pc) == [content_item]
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [content],
    }
    assert (
        mobile.post(CAPTURE, headers=WRITE, json=operation(social, fields=SOCIAL)).status_code
        == 403
    )
    assert rooms["social"].calls == before["social"]
    assert rooms["social"].saves == []


def test_old_pc_tab_cannot_forget_new_link_in_the_same_scope(capture_clients):
    pc, mobile, rooms = capture_clients
    original = pair(pc, "social", "work")
    (old_item,) = pc_status(pc)
    old_request = {"room": "social", "expected_version": old_item["version"]}
    another_tab = TestClient(pc.app, base_url="http://127.0.0.1:8792")
    try:
        assert another_tab.post(FORGET, headers=LOCAL, json=old_request).status_code == 200
        assert another_tab.post(FORGET, headers=LOCAL, json=old_request).status_code == 409
        rooms["social"].pending = True
        assert pair(another_tab, "social", "work") == original
    finally:
        another_tab.close()

    (current_item,) = pc_status(pc)
    assert current_item["version"] != old_item["version"]
    before = rooms["social"].calls.copy()
    stale = pc.post(FORGET, headers=LOCAL, json=old_request)
    assert stale.status_code == 409
    assert stale.headers["cache-control"] == "no-store"
    assert current_item["version"] not in stale.text
    assert rooms["social"].calls == before
    assert pc_status(pc) == [current_item]
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [original],
    }


def test_pc_status_and_forget_require_closed_bodies(capture_clients):
    pc, _, rooms = capture_clients
    pair(pc)
    (item,) = pc_status(pc)
    previous = rooms["content"].calls.copy()
    assert pc.post(STATUS, headers=LOCAL, json={"room": "content"}).status_code == 422
    assert pc.post(STATUS, headers=LOCAL).status_code == 422
    for body in (
        {"room": "content"},
        {"room": "content", "expected_version": DRAFT.upper()},
        {"room": "content", "expected_version": DRAFT.replace("-44ab-", "-14ab-")},
        {"room": "content", "expected_version": item["version"], "scope": "default"},
    ):
        result = pc.post(FORGET, headers=LOCAL, json=body)
        assert result.status_code == 422
        assert result.headers["cache-control"] == "no-store"
    assert rooms["content"].calls == previous
    assert pc_status(pc) == [item]


def test_pc_status_drops_confirmed_revocation_and_never_lists_the_version_again(capture_clients):
    pc, mobile, rooms = capture_clients
    pair(pc)
    (item,) = pc_status(pc)
    rooms["content"].allowed = False
    assert pc_status(pc) == []
    response = pc.post(
        FORGET, headers=LOCAL, json={"room": "content", "expected_version": item["version"]}
    )
    assert response.status_code == 409
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [],
    }


def test_mobile_discovery_reveals_owner_only_after_authentication(capture_clients):
    _, mobile, rooms = capture_clients
    refused = mobile.post(
        CAPTURE, headers={**WRITE, "Tailscale-User-Login": "outra@example.test"}, json=LIST
    )
    assert refused.status_code == 403
    assert OWNER_ID not in refused.text
    accepted = mobile.post(CAPTURE, headers=WRITE, json=LIST)
    assert accepted.status_code == 200
    assert accepted.json() == {"owner_id": OWNER_ID, "items": []}
    assert rooms["content"].calls == rooms["social"].calls == []


def test_mobile_save_rejects_previous_owner_with_or_without_new_link(
    capture_clients, setup_capture
):
    pc, _, rooms = capture_clients
    old = pair(pc, "social", "work")
    room = rooms["social"]

    make_app, _ = setup_capture
    current_login = "outra@example.test"
    current_app = make_app(tailscale_owner=current_login)
    current_headers = {**WRITE, "Tailscale-User-Login": current_login}
    with (
        closing(TestClient(current_app, base_url="http://127.0.0.1:8792")) as current_pc,
        closing(TestClient(current_app, base_url="http://127.0.0.1:8794")) as current_mobile,
    ):
        discovery = current_mobile.post(CAPTURE, headers=current_headers, json=LIST)
        assert discovery.status_code == 200
        current_owner = discovery.json()["owner_id"]
        assert current_owner != old["owner_id"]
        assert discovery.json() == {"owner_id": current_owner, "items": []}

        stale = operation(old, fields=SOCIAL)
        before = room.calls.copy()
        rejected = current_mobile.post(CAPTURE, headers=current_headers, json=stale)
        assert (rejected.status_code, rejected.json()["code"]) == (403, "not_owner")
        assert rejected.headers["cache-control"] == "no-store"
        no_link = current_mobile.post(
            CAPTURE, headers=current_headers, json={**stale, "owner_id": current_owner}
        )
        assert (no_link.status_code, no_link.json()["code"]) == (403, "capture_forbidden")
        assert room.calls == before

        room.pending = True
        current = pair(current_pc, "social", "work")
        assert current["owner_id"] == current_owner
        before = room.calls.copy()
        rejected = current_mobile.post(CAPTURE, headers=current_headers, json=stale)
        assert (rejected.status_code, rejected.json()["code"]) == (403, "not_owner")
        assert rejected.headers["cache-control"] == "no-store"
        for wrong in ({"installation_id": RESTORED}, {"scope": "personal"}):
            packet = operation({**current, **wrong}, fields=SOCIAL)
            response = current_mobile.post(CAPTURE, headers=current_headers, json=packet)
            assert response.status_code == 200
            assert response.json() == {
                "status": "unavailable",
                "draft_id": DRAFT,
                "request_id": REQUEST,
            }
        assert room.calls == before
        assert room.saves == []

        packet = operation(current, fields=SOCIAL)
        saved = current_mobile.post(CAPTURE, headers=current_headers, json=packet)
        assert saved.status_code == 200
        assert saved.json()["status"] == "saved"
        assert room.saves == [packet]


def test_local_owner_namespace_and_new_hub_start(setup_capture):
    make_app, rooms = setup_capture
    with_local_identity = make_app(tailscale_owner="")
    pc = TestClient(with_local_identity, base_url="http://127.0.0.1:8792")
    try:
        local = pair(pc)
        assert local["owner_id"] == sha256(b"tomorrow-path/room-capture/v1/owner/local").hexdigest()
        assert pc.post(CAPTURE, headers=LOCAL, json=LIST).json() == {
            "owner_id": local["owner_id"],
            "items": [local],
        }
    finally:
        pc.close()
    rooms["content"].calls.clear()
    restarted = TestClient(make_app(), base_url="http://127.0.0.1:8794")
    try:
        assert restarted.post(CAPTURE, headers=WRITE, json=LIST).json() == {
            "owner_id": OWNER_ID,
            "items": [],
        }
        assert restarted.post(CAPTURE, headers=WRITE, json=operation(local)).status_code == 403
        assert rooms["content"].calls == []
    finally:
        restarted.close()


@pytest.mark.parametrize(
    "method,path,headers",
    [
        ("POST", PAIR, WRITE),
        ("POST", FORGET, WRITE),
        ("POST", STATUS, WRITE),
        ("GET", CAPTURE, WRITE),
        ("PUT", CAPTURE, WRITE),
        ("OPTIONS", CAPTURE, WRITE),
        ("POST", CAPTURE + "/", WRITE),
        ("POST", CAPTURE, LOCAL),
        ("POST", CAPTURE, MOBILE),
        ("POST", CAPTURE, {**WRITE, "Origin": "http://" + HOST}),
        ("POST", CAPTURE, {**WRITE, "Tailscale-User-Login": "outra@example.test"}),
        ("POST", CAPTURE, {**WRITE, "Host": "outra.example.test"}),
    ],
)
def test_serve_never_relaxes_other_routes_or_current_boundary(
    capture_clients, method, path, headers
):
    _, mobile, rooms = capture_clients
    response = mobile.request(method, path, headers=headers, json=LIST, follow_redirects=False)
    assert response.status_code == 403
    assert response.headers["cache-control"] == "no-store"
    assert rooms["content"].calls == rooms["social"].calls == []


def test_pc_routes_require_post_and_local_policy(capture_clients):
    pc, _, rooms = capture_clients
    for path in (PAIR, FORGET, STATUS, CAPTURE):
        assert pc.get(path).status_code == 404
        assert pc.post(path, json=LIST).status_code == 403
        response = pc.post(
            path, headers={**LOCAL, "Origin": "https://fora.example.test"}, json=LIST
        )
        assert response.status_code == 403
        assert response.headers["cache-control"] == "no-store"
    assert rooms["content"].calls == rooms["social"].calls == []


@pytest.mark.parametrize(
    "change",
    [
        {"room": "reading"},
        {"scope": "work"},
        {"installation_id": INSTALLATION.upper()},
        {"draft_id": DRAFT.replace("-44ab-", "-14ab-")},
        {"request_id": REQUEST + "\n"},
        {"owner_id": "ABC" * 21 + "D"},
        {"base_revision": True},
        {"base_revision": 1.0},
        {"base_revision": 0},
        {"base_revision": 9007199254740992},
        {"kind": "publish"},
        {"fields": {"title": "  ", "public_text": "x"}},
        {"fields": {"title": "x" * 241, "public_text": "x"}},
        {"fields": {"title": "x", "public_text": "x" * 4001}},
        {"fields": {"title": "x", "public_text": "x", "plan": "privado"}},
        {"fields": {"title": "x", "public_text": "\ud800"}},
        {"fields": SOCIAL},
        {"account_id": "não deixe sair"},
    ],
)
def test_rejects_invalid_operations_without_room_io(capture_clients, change):
    pc, mobile, rooms = capture_clients
    destination = pair(pc)
    rooms["content"].calls.clear()
    response = mobile.post(
        CAPTURE,
        headers={**WRITE, "Content-Type": "application/json"},
        content=json.dumps(operation(destination, **change)),
    )
    assert response.status_code == 422
    assert response.json() == {
        "code": "validation_error",
        "message": "Dados inválidos na requisição.",
    }
    assert rooms["content"].calls == rooms["social"].calls == []


def test_requires_closed_json_before_room_io(capture_clients, caplog):
    pc, mobile, rooms = capture_clients
    secret = "marcador-ficticio-privado"
    media = {**LOCAL, "Content-Type": "application/json"}
    invalid = (
        '{"kind":"destinations","kind":"destinations"}',
        '{"kind":NaN}',
        '{"kind":"destinations", "secret":"' + secret + '"}',
        '{"kind":"destinations"',
        "[" * 2000 + "]" * 2000,
    )
    for content in invalid:
        response = pc.post(CAPTURE, headers=media, content=content)
        assert response.status_code == 422
        assert response.headers["cache-control"] == "no-store"
        assert secret not in response.text
    assert pc.post(CAPTURE, headers=LOCAL, content=json.dumps(LIST)).status_code == 422
    assert (
        pc.post(
            PAIR,
            headers=LOCAL,
            json={
                "room": "content",
                "scope": "default",
                "code": CODE,
                "url": "http://fora.example.test/",
            },
        ).status_code
        == 422
    )
    assert (
        pc.post(FORGET, headers=LOCAL, json={"room": "social", "scope": "work"}).status_code == 422
    )
    response = mobile.post(
        CAPTURE,
        headers={**WRITE, "Content-Type": "application/json"},
        content=b" " * (MAX_CAPTURE_BYTES + 1),
    )
    assert response.status_code == 413
    assert response.headers["cache-control"] == "no-store"

    def streamed():
        for _ in range(3):
            yield b" " * (MAX_CAPTURE_BYTES // 2)

    response = pc.post(CAPTURE, headers=media, content=streamed())
    assert response.status_code == 413
    assert response.headers["cache-control"] == "no-store"
    assert rooms["content"].calls == rooms["social"].calls == []
    assert secret not in caplog.text


@pytest.mark.parametrize("fault", ["wrong", "missing", "duplicate", "redirect", "offline"])
def test_health_checks_identity_before_sending_code(fault, capture_clients, caplog):
    pc, _, rooms = capture_clients
    rooms["content"].health_fault = fault
    response = pc.post(
        PAIR, headers=LOCAL, json={"room": "content", "scope": "default", "code": CODE}
    )
    assert response.status_code == 503
    assert response.headers["cache-control"] == "no-store"
    assert rooms["content"].calls == ["/api/health"]
    assert CODE not in response.text + caplog.text
    assert "Mensagem privada do transporte" not in response.text + caplog.text


@pytest.mark.parametrize("offline_room", ["content", "social"])
def test_destination_revalidation_is_independent_and_retains_offline_link(
    capture_clients, offline_room
):
    pc, mobile, rooms = capture_clients
    destinations = {"content": pair(pc), "social": pair(pc, "social", "work")}
    active_room = "social" if offline_room == "content" else "content"
    offline, active = rooms[offline_room], rooms[active_room]
    offline.health_fault = "offline"
    offline.calls.clear()
    active.calls.clear()
    response = mobile.post(CAPTURE, headers=WRITE, json=LIST)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {
        "owner_id": OWNER_ID,
        "items": [destinations[active_room]],
        "offline": [offline_room],
    }
    assert offline.calls == ["/api/health"]
    assert active.calls == ["/api/health", "/api/mobile-capture/check"]

    fields = CONTENT if offline_room == "content" else SOCIAL
    pending = operation(destinations[offline_room], fields=fields)
    assert mobile.post(CAPTURE, headers=WRITE, json=pending).status_code == 503
    assert offline.calls == ["/api/health", "/api/health"]
    assert offline.saves == []

    active.health_fault = "offline"
    response = mobile.post(CAPTURE, headers=WRITE, json=LIST)
    assert response.status_code == 200
    assert response.json() == {"owner_id": OWNER_ID, "items": [], "offline": ["content", "social"]}
    active.health_fault = None
    active.allowed = False
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [],
        "offline": [offline_room],
    }
    offline.health_fault = None
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [destinations[offline_room]],
    }
    active_fields = SOCIAL if active_room == "social" else CONTENT
    revoked = operation(destinations[active_room], fields=active_fields)
    assert mobile.post(CAPTURE, headers=WRITE, json=revoked).status_code == 403
    assert active.saves == []


def test_new_link_needs_explicit_action_and_never_receives_old_operations(capture_clients):
    pc, mobile, rooms = capture_clients
    old = pair(pc, "social", "work")
    room = rooms["social"]
    response = pc.post(
        PAIR, headers=LOCAL, json={"room": "social", "scope": "personal", "code": CODE}
    )
    assert response.status_code == 409
    assert response.json()["code"] == "capture_already_linked"
    assert room.calls.count("/api/mobile-capture/claim") == 1

    room.allowed = False
    response = mobile.post(CAPTURE, headers=WRITE, json=operation(old, fields=SOCIAL))
    assert response.status_code == 403
    assert TOKEN not in response.text
    assert room.saves == []

    room.scope = "personal"
    room.allowed = room.pending = True
    current = pair(pc, "social", "personal")
    before = room.calls.copy()
    response = mobile.post(CAPTURE, headers=WRITE, json=operation(old, fields=SOCIAL))
    assert response.json() == {"status": "unavailable", "draft_id": DRAFT, "request_id": REQUEST}
    assert room.calls == before
    assert (
        mobile.post(
            CAPTURE,
            headers=WRITE,
            json=operation(
                current,
                fields={**SOCIAL, "due_date": "2026-02-30"},
            ),
        ).status_code
        == 422
    )
    result = mobile.post(CAPTURE, headers=WRITE, json=operation(current, fields=SOCIAL))
    assert result.json()["status"] == "saved"


def test_room_returning_another_destination_cannot_receive_original_fields(capture_clients):
    pc, mobile, rooms = capture_clients
    destination = pair(pc, "social", "work")
    room = rooms["social"]
    room.check_result = httpx.Response(200, json={**destination, "scope": "personal"})
    response = mobile.post(CAPTURE, headers=WRITE, json=operation(destination, fields=SOCIAL))
    assert response.status_code == 409
    assert room.saves == []
    assert "personal" not in response.text
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [],
    }


@pytest.mark.parametrize("changed_after_check", [False, True])
def test_generation_change_blocks_save_before_transmitting_fields(
    capture_clients, changed_after_check
):
    pc, mobile, rooms = capture_clients
    destination = pair(pc)
    room = rooms["content"]
    if changed_after_check:
        room.change_after_check = True
    else:
        room.generation = "sessao-2"
    response = mobile.post(CAPTURE, headers=WRITE, json=operation(destination))
    assert response.status_code == 409
    assert room.saves == []
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [],
    }

    room.installation = RESTORED
    room.pending = True
    assert pair(pc)["installation_id"] == RESTORED
    assert (
        mobile.post(CAPTURE, headers=WRITE, json=operation(destination)).json()["status"]
        == "unavailable"
    )
    assert room.saves == []


@pytest.mark.parametrize(
    "bad_response", ["revision", "extra", "id", "fields", "oversize", "truncated"]
)
def test_wrong_room_receipt_is_transient_and_redacted(capture_clients, caplog, bad_response):
    pc, mobile, rooms = capture_clients
    destination = pair(pc)
    packet = operation(destination)
    room = rooms["content"]
    receipt = {"status": "saved", "draft_id": DRAFT, "request_id": REQUEST, "revision": 1}
    alternatives = {
        "revision": httpx.Response(200, json={**receipt, "revision": True}),
        "extra": httpx.Response(200, json={**receipt, "token": TOKEN}),
        "id": httpx.Response(200, json={**receipt, "request_id": DRAFT}),
        "fields": httpx.Response(200, json={**receipt, "status": "conflict", "fields": SOCIAL}),
        "oversize": httpx.Response(
            200,
            content=b" " * (MAX_CAPTURE_BYTES + 1),
            headers={"Content-Type": "application/json"},
        ),
        "truncated": httpx.Response(
            200, content=b'{"status": "saved"', headers={"Content-Type": "application/json"}
        ),
    }
    room.save_result = lambda _: alternatives[bad_response]
    response = mobile.post(CAPTURE, headers=WRITE, json=packet)
    assert response.status_code == 503
    assert TOKEN not in response.text + caplog.text
    assert CONTENT["public_text"] not in response.text + caplog.text
    room.save_result = lambda _: httpx.Response(200, json=receipt)
    assert mobile.post(CAPTURE, headers=WRITE, json=packet).json() == receipt
    assert room.saves == [packet, packet]


def test_room_results_preserve_revision_conflict_fields_and_protected_errors(capture_clients):
    pc, mobile, rooms = capture_clients
    destination = pair(pc)
    correction = operation(destination, base_revision=3)
    room = rooms["content"]
    fields = {**CONTENT, "title": "Título atual no PC"}
    conflict = {
        "status": "conflict",
        "draft_id": DRAFT,
        "request_id": REQUEST,
        "revision": 4,
        "fields": fields,
    }
    room.save_result = lambda _: httpx.Response(200, json=conflict)
    response = mobile.post(CAPTURE, headers=WRITE, json=correction)
    assert response.json() == conflict

    unavailable = {"status": "unavailable", "draft_id": DRAFT, "request_id": REQUEST}
    room.save_result = lambda _: httpx.Response(200, json=unavailable)
    assert mobile.post(CAPTURE, headers=WRITE, json=correction).json() == unavailable

    for status in (409, 422, 403):
        room.save_result = lambda _, status=status: httpx.Response(status, json={"secret": TOKEN})
        response = mobile.post(CAPTURE, headers=WRITE, json=correction)
        assert response.status_code == status
        assert TOKEN not in response.text
    assert mobile.post(CAPTURE, headers=WRITE, json=LIST).json() == {
        "owner_id": OWNER_ID,
        "items": [],
    }


@pytest.mark.parametrize(
    "changes",
    [
        {},
        {"person": "\ufeff" + SOCIAL["person"]},
        {"commitment": "Retomar  o assunto"},
        {"due_date": "2026-12-24"},
    ],
)
def test_social_conflict_only_exposes_matching_fixed_fields(capture_clients, caplog, changes):
    pc, mobile, rooms = capture_clients
    destination = pair(pc, "social", "work")
    sent = {
        **SOCIAL,
        "person": "\x1c\u00a0" + SOCIAL["person"] + "\t",
        "commitment": "\u0085" + SOCIAL["commitment"] + "\u3000",
    }
    correction = operation(destination, fields=sent, base_revision=3)
    pc_fields = {**SOCIAL, "draft": "Texto atual no PC", **changes}
    conflict = {
        "status": "conflict",
        "draft_id": DRAFT,
        "request_id": REQUEST,
        "revision": 4,
        "fields": pc_fields,
    }
    room = rooms["social"]
    room.save_result = lambda _: httpx.Response(200, json=conflict)
    response = mobile.post(CAPTURE, headers=WRITE, json=correction)
    assert response.status_code == 200
    assert room.saves == [correction]
    if changes:
        assert response.json() == {
            "status": "unavailable",
            "draft_id": DRAFT,
            "request_id": REQUEST,
        }
        assert pc_fields["draft"] not in response.text + caplog.text
    else:
        assert response.json() == conflict


@pytest.mark.parametrize(
    "room_id,scope,fields,text_key",
    [
        ("content", "default", CONTENT, "public_text"),
        ("social", "work", SOCIAL, "draft"),
    ],
)
def test_conflict_text_over_mobile_limit_is_unavailable(
    capture_clients, caplog, room_id, scope, fields, text_key
):
    pc, mobile, rooms = capture_clients
    destination = pair(pc, room_id, scope)
    correction = operation(destination, fields=fields, base_revision=3)
    current = "📚" * 4000
    conflict = {"status": "conflict", "draft_id": DRAFT, "request_id": REQUEST, "revision": 4}
    room = rooms[room_id]
    room.save_result = lambda _: httpx.Response(
        200, json={**conflict, "fields": {**fields, text_key: current}}
    )
    response = mobile.post(CAPTURE, headers=WRITE, json=correction)
    assert response.status_code == 200
    assert response.json()["fields"][text_key] == current

    current += "z"
    response = mobile.post(CAPTURE, headers=WRITE, json=correction)
    assert response.status_code == 200
    assert response.json() == {"status": "unavailable", "draft_id": DRAFT, "request_id": REQUEST}
    assert current not in response.text + caplog.text

    room.save_result = lambda _: httpx.Response(
        200, json={**conflict, "request_id": DRAFT, "fields": {**fields, text_key: current}}
    )
    assert mobile.post(CAPTURE, headers=WRITE, json=correction).status_code == 503


def test_concurrent_pair_requests_consume_only_one_code(setup_capture):
    make_app, rooms = setup_capture

    async def concurrently():
        app = make_app()
        transport = httpx.ASGITransport(app=app)
        async with httpx.AsyncClient(
            transport=transport, base_url="http://127.0.0.1:8792"
        ) as client:
            body = {"room": "content", "scope": "default", "code": CODE}
            return await asyncio.gather(
                *(client.post(PAIR, headers=LOCAL, json=body) for _ in range(2))
            )

    responses = asyncio.run(concurrently())
    assert sorted(response.status_code for response in responses) == [200, 409]
    assert rooms["content"].calls.count("/api/mobile-capture/claim") == 1
