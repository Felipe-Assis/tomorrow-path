import json
from datetime import UTC, datetime
from pathlib import Path

import httpx
import pytest


def client(handler, **kwargs):
    from core.integrations.google_calendar import GoogleCalendar

    return GoogleCalendar(
        httpx.Client(transport=httpx.MockTransport(handler)),
        client_id="fake-client",
        client_secret="fake-secret",
        refresh_token="fake-refresh",
        clock=lambda: datetime(2026, 10, 29, tzinfo=UTC),
        sleep=lambda _: None,
        **kwargs,
    )


def test_refresh_and_paginate_without_exposing_credentials(caplog):
    caplog.set_level("DEBUG")
    calls = []

    def handle(request):
        calls.append(request)
        if request.url.path == "/token":
            return httpx.Response(200, json={"access_token": "fake-access", "expires_in": 3600})
        assert request.method == "GET"
        assert request.headers["Authorization"] == "Bearer fake-access"
        if request.url.params.get("pageToken") == "page-two":
            return httpx.Response(
                200,
                json=json.loads(
                    (Path(__file__).parent / "fixtures/google/events_full_p2.json").read_text()
                ),
            )
        return httpx.Response(
            200,
            json=json.loads(
                (Path(__file__).parent / "fixtures/google/events_full_p1.json").read_text()
            ),
        )

    google = client(handle)
    items, cursor = google.events("agenda@example.com", "cursor-one")
    assert [item["id"] for item in items] == ["a", "b"]
    assert cursor == "cursor-two"
    for request in calls[1:]:
        assert request.url.params["syncToken"] == "cursor-one"
        assert not {"timeMin", "timeMax", "orderBy"}.intersection(request.url.params)
    assert "fake-secret" not in caplog.text
    assert "fake-refresh" not in caplog.text
    assert "fake-access" not in caplog.text
    assert "agenda@example.com" not in caplog.text
    assert "cursor-one" not in caplog.text


@pytest.mark.parametrize(
    "status,attempts",
    [(429, 5), (503, 5), (400, 1), (302, 1)],
    ids=["quota", "down", "bad", "redirect"],
)
def test_bounded_retry(status, attempts):
    from core.integrations.google_calendar import GoogleError

    calls = []

    def handle(request):
        calls.append(request)
        return httpx.Response(status, headers={"Location": "https://example.invalid/steal"})

    with pytest.raises(GoogleError):
        client(handle).events("primary", None)
    assert len(calls) == attempts


def test_refresh_401_only_once():
    from core.integrations.google_calendar import GoogleError

    counts = {"token": 0, "events": 0}

    def handle(request):
        if request.url.path == "/token":
            counts["token"] += 1
            return httpx.Response(200, json={"access_token": "fake-access", "expires_in": 3600})
        counts["events"] += 1
        return httpx.Response(401)

    with pytest.raises(GoogleError, match="unauthorized"):
        client(handle).events("primary", None)
    assert counts == {"token": 2, "events": 2}


def test_invalid_grant_is_safe(caplog):
    from core.integrations.google_calendar import GoogleError

    google = client(
        lambda _: httpx.Response(
            400, json={"error": "invalid_grant", "error_description": "fake-private-detail"}
        )
    )
    with pytest.raises(GoogleError, match="unauthorized") as caught:
        google.events("primary", None)
    assert "fake-private-detail" not in str(caught.value) + caplog.text
