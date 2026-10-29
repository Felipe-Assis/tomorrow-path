import base64
import hashlib
from datetime import UTC, datetime, timedelta
from urllib.parse import parse_qs, urlsplit

import httpx


def test_pkce_state_single_use_and_expiry():
    from app.oauth import GoogleOAuth

    now = datetime(2026, 10, 29, tzinfo=UTC)
    received = []
    flow = GoogleOAuth(
        lambda code, verifier, redirect: received.append((code, verifier, redirect)),
        clock=lambda: now,
        app_port=8792,
    )
    try:
        url = flow.start("fake-client")
        params = parse_qs(urlsplit(url).query)
        assert params["code_challenge_method"] == ["S256"]
        assert set(params["scope"][0].split()) == {
            "https://www.googleapis.com/auth/calendar.events.readonly",
            "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
        }
        assert flow.complete("wrong", "fake-code") is False
        assert flow.complete("inválido", "fake-code") is False
        assert flow.complete(params["state"][0], "fake-code") is True
        assert flow.complete(params["state"][0], "fake-code") is False
        code, verifier, redirect = received[0]
        assert 43 <= len(verifier) <= 128
        challenge = (
            base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
            .rstrip(b"=")
            .decode()
        )
        assert params["code_challenge"] == [challenge]
        assert params["redirect_uri"] == [redirect]
        assert urlsplit(redirect).hostname == "127.0.0.1"
        params = parse_qs(urlsplit(flow.start("fake-client")).query)
        now += timedelta(minutes=6)
        assert flow.complete(params["state"][0], "fake-code") is False
        assert len(received) == 1
    finally:
        flow.close()


def test_listener_checks_host_path_and_duplicate_state(caplog):
    from app.oauth import GoogleOAuth

    received = []
    flow = GoogleOAuth(
        lambda *args: received.append(args),
        clock=lambda: datetime(2026, 10, 29, tzinfo=UTC),
        app_port=8792,
    )
    try:
        params = parse_qs(urlsplit(flow.start("fake-client")).query)
        redirect = params["redirect_uri"][0]
        state = params["state"][0]
        with httpx.Client(trust_env=False, follow_redirects=False) as http:
            assert http.get(redirect, headers={"Host": "evil.example"}).status_code == 400
            assert http.get(redirect + "?state=x&state=y&code=fake-code").status_code == 400
            assert http.get(redirect + "?state=" + state + "&code=fake-code").status_code == 303
        assert len(received) == 1
        assert "fake-code" not in caplog.text
    finally:
        flow.close()


def test_failure_consumes_state():
    from app.oauth import GoogleOAuth

    def fails(*args):
        raise ValueError("fake-private-error")

    flow = GoogleOAuth(fails, clock=lambda: datetime(2026, 10, 29, tzinfo=UTC), app_port=8792)
    try:
        params = parse_qs(urlsplit(flow.start("fake-client")).query)
        assert flow.complete(params["state"][0], "fake-code") is False
        assert flow.complete(params["state"][0], "fake-code") is False
    finally:
        flow.close()
