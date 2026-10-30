import json
import logging
from datetime import UTC, datetime
from pathlib import Path

import httpx
import pytest

from core.integrations.google_calendar import GoogleCalendar, GoogleError


def test_tasks_pages_readonly_and_civil_due(caplog):
    from core.integrations.google_tasks import GoogleTasks

    calls = []

    def handler(request):
        calls.append(request)
        assert request.method == "GET"
        assert request.url.host == "tasks.googleapis.com"
        assert request.headers["Authorization"] == "Bearer fake-access"
        if request.url.path.endswith("/@me/lists"):
            if "pageToken" not in request.url.params:
                return httpx.Response(
                    200, json={"items": [{"id": "list/a"}], "nextPageToken": "fake-cursor"}
                )
            return httpx.Response(200, json={"items": [{"id": "list-b"}]})
        assert request.url.params["showCompleted"] == "false"
        assert request.url.params["showDeleted"] == "false"
        if request.url.path.endswith("list-b/tasks"):
            return httpx.Response(200, json={})
        if "pageToken" not in request.url.params:
            fixture = Path(__file__).parent / "fixtures/google_tasks/tasks_open.json"
            return httpx.Response(200, json=json.loads(fixture.read_text(encoding="utf-8")))
        return httpx.Response(
            200,
            json={
                "items": [
                    {"id": "done", "status": "completed"},
                    {"id": "deleted", "deleted": True},
                    {"id": "two", "title": "Outra", "status": "needsAction"},
                ]
            },
        )

    with httpx.Client(transport=httpx.MockTransport(handler), trust_env=False) as http:
        auth = GoogleCalendar(
            http,
            client_id="fake-client",
            client_secret="fake-secret",
            refresh_token="fake-refresh",
            clock=lambda: datetime(2026, 10, 29, tzinfo=UTC),
            sleep=lambda _: None,
        )
        auth.access_token = "fake-access"
        auth.expires_at = datetime(2026, 10, 30, tzinfo=UTC)
        with caplog.at_level(logging.DEBUG):
            found = GoogleTasks(auth).read()
    assert [(r.list_id, r.external_id, r.title, r.due_on) for r in found] == [
        ("list/a", "one", "Tarefa sintética", "2026-10-30"),
        ("list/a", "two", "Outra", None),
    ]
    assert "%2Fa" in str(calls[2].url)
    assert len(calls) == 5
    for private in (
        "list/a",
        "fake-cursor",
        "fake-task-cursor",
        "fake-access",
        "private-note",
        "Tarefa sintética",
    ):
        assert private not in caplog.text


@pytest.mark.parametrize(
    "case",
    ["loop", "malformed", "redirect", "bad_due", "long_title"],
    ids=["loop", "shape", "redirect", "date", "title"],
)
def test_tasks_rejects_invalid_responses(case):
    from core.integrations.google_tasks import GoogleTasks

    def handler(request):
        if case == "redirect":
            return httpx.Response(302, headers={"Location": "https://example.com"})
        if request.url.path.endswith("/@me/lists"):
            return httpx.Response(
                200,
                json={
                    "items": [{"id": "a"}],
                    **({"nextPageToken": "same"} if case == "loop" else {}),
                },
            )
        item = {"id": "a", "title": "Tarefa", "status": "needsAction"}
        if case == "bad_due":
            item["due"] = "invalid-date"
        if case == "long_title":
            item["title"] = "x" * 501
        return httpx.Response(200, json={"items": "invalid" if case == "malformed" else [item]})

    with httpx.Client(transport=httpx.MockTransport(handler), trust_env=False) as http:
        auth = GoogleCalendar(
            http,
            client_id="fake-client",
            client_secret="fake-secret",
            refresh_token="",
            clock=lambda: datetime(2026, 10, 29, tzinfo=UTC),
            sleep=lambda _: None,
        )
        auth.access_token = "fake-access"
        auth.expires_at = datetime(2026, 10, 30, tzinfo=UTC)
        expected = "tasks_title_too_long" if case == "long_title" else "invalid_response"
        with pytest.raises(GoogleError, match=expected):
            GoogleTasks(auth).read()
