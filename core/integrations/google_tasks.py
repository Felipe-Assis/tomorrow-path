"""Leitura do Google Tasks com a sessão OAuth existente e sem efeitos remotos."""

import logging
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Any
from urllib.parse import quote

import httpx

from core.integrations.google_calendar import GoogleCalendar, GoogleError

TASKS_SCOPE = "https://www.googleapis.com/auth/tasks.readonly"
API_URL = "https://tasks.googleapis.com/tasks/v1"


class _PrivateTasksRequests(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        args = record.args if isinstance(record.args, tuple) else ()
        return not any(
            isinstance(arg, (str, httpx.URL)) and "tasks.googleapis.com/" in str(arg)
            for arg in args
        )


logging.getLogger("httpx").addFilter(_PrivateTasksRequests())


@dataclass(frozen=True)
class ImportedTask:
    list_id: str
    external_id: str
    title: str
    due_on: str | None


class GoogleTasks:
    def __init__(self, auth: GoogleCalendar) -> None:
        self.auth = auth

    def _get(self, path: str, params: dict[str, str]) -> dict[str, Any]:
        auth = self.auth
        if auth.expires_at is None or auth.expires_at <= auth.clock() + timedelta(minutes=5):
            auth._refresh()
        response = auth._request("GET", API_URL + path, params=params, authorized=True)
        if response.status_code == 401:
            auth._refresh()
            response = auth._request("GET", API_URL + path, params=params, authorized=True)
        if response.status_code != 200:
            raise GoogleError(
                {401: "unauthorized", 403: "forbidden", 404: "not_found"}.get(
                    response.status_code, "invalid_response"
                )
            )
        return auth._json(response)

    def _pages(self, path: str, params: dict[str, str]) -> list[dict[str, Any]]:
        items: list[dict[str, Any]] = []
        seen: set[str] = set()
        for _ in range(2000):
            page = self._get(path, params)
            rows = page.get("items", [])
            if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
                raise GoogleError("invalid_response")
            items.extend(rows)
            if len(items) > 100000:
                raise GoogleError("invalid_response")
            following = page.get("nextPageToken")
            if following is None:
                return items
            if not isinstance(following, str) or not following or following in seen:
                raise GoogleError("invalid_response")
            seen.add(following)
            params = {**params, "pageToken": following}
        raise GoogleError("invalid_response")

    def read(self) -> list[ImportedTask]:
        result: list[ImportedTask] = []
        for tasklist in self._pages("/users/@me/lists", {"maxResults": "1000"}):
            list_id = tasklist.get("id")
            if not isinstance(list_id, str) or not list_id or len(list_id) > 1024:
                raise GoogleError("invalid_response")
            for row in self._pages(
                f"/lists/{quote(list_id, safe='')}/tasks",
                {
                    "maxResults": "100",
                    "showCompleted": "false",
                    "showDeleted": "false",
                    "showHidden": "false",
                },
            ):
                if (
                    row.get("deleted") is True
                    or row.get("hidden") is True
                    or row.get("status") == "completed"
                ):
                    continue
                identifier, title, due = row.get("id"), row.get("title"), row.get("due")
                if isinstance(title, str) and len(title.strip()) > 500:
                    raise GoogleError("tasks_title_too_long")
                if (
                    row.get("status") != "needsAction"
                    or not isinstance(identifier, str)
                    or not identifier
                    or len(identifier) > 1024
                    or not isinstance(title, str)
                    or not 1 <= len(title.strip()) <= 500
                ):
                    raise GoogleError("invalid_response")
                try:
                    # O prazo é data civil, mesmo vindo em RFC3339 à meia-noite UTC.
                    civil_due = None
                    if due is not None:
                        if not isinstance(due, str) or len(due) < 20:
                            raise ValueError
                        instant = datetime.fromisoformat(due)
                        if instant.tzinfo is None:
                            raise ValueError
                        civil_due = instant.date().isoformat()
                except ValueError:
                    raise GoogleError("invalid_response") from None
                result.append(ImportedTask(list_id, identifier, title.strip(), civil_due))
                if len(result) > 100000:
                    raise GoogleError("invalid_response")
        return result
