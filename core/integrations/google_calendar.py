"""Leitura de agendas e escrita só na agenda própria (F-20 e F-42)."""

import logging
from collections.abc import Callable, Iterator
from datetime import UTC, date, datetime, time, timedelta
from typing import Any
from urllib.parse import quote
from zoneinfo import ZoneInfo

import httpx
from dateutil.rrule import rrulestr
from dateutil.tz import datetime_exists
from pydantic import BaseModel

from core.time.capacity import FUSO

EVENTS_SCOPE = "https://www.googleapis.com/auth/calendar.events.readonly"
LIST_SCOPE = "https://www.googleapis.com/auth/calendar.calendarlist.readonly"
SCOPES = (EVENTS_SCOPE, LIST_SCOPE)
BLOCKS_SCOPE = "https://www.googleapis.com/auth/calendar.app.created"
EXTRA_SCOPES = [BLOCKS_SCOPE]
TOKEN_URL = "https://oauth2.googleapis.com/token"
API_URL = "https://www.googleapis.com/calendar/v3"


class _PrivateGoogleRequests(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        # O INFO do HTTPX inclui IDs de agendas e cursores na URL.
        args = record.args if isinstance(record.args, tuple) else ()
        return not any(
            isinstance(arg, (str, httpx.URL))
            and ("www.googleapis.com/calendar/" in str(arg) or "oauth2.googleapis.com/" in str(arg))
            for arg in args
        )


logging.getLogger("httpx").addFilter(_PrivateGoogleRequests())


class GoogleError(Exception):
    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


class GoogleCalendar:
    def __init__(
        self,
        http: httpx.Client,
        *,
        client_id: str,
        client_secret: str,
        refresh_token: str,
        clock: Callable[[], datetime],
        sleep: Callable[[float], None],
        jitter: Callable[[], float] = lambda: 0.25,
    ) -> None:
        self.http = http
        self.client_id = client_id
        self.client_secret = client_secret
        self.refresh_token = refresh_token
        self.clock = clock
        self.sleep = sleep
        self.jitter = jitter
        self.access_token: str | None = None
        self.expires_at: datetime | None = None
        self.blocks_calendar_id: str | None = None
        self.blocks_calendar_marker: str | None = None

    def _request(
        self,
        method: str,
        url: str,
        *,
        data: dict[str, str] | None = None,
        params: dict[str, str] | None = None,
        authorized: bool = False,
        json_body: dict[str, Any] | None = None,
        retryable: bool = True,
    ) -> httpx.Response:
        for attempt in range(5):
            response = None
            try:
                response = self.http.request(
                    method,
                    url,
                    data=data,
                    json=json_body,
                    params=params,
                    headers={"Authorization": f"Bearer {self.access_token}"} if authorized else {},
                    timeout=10,
                    follow_redirects=False,
                )
            except httpx.RequestError:
                if not retryable:
                    raise GoogleError("unavailable") from None
            if response is not None:
                if response.status_code == 403:
                    try:
                        reasons = [e.get("reason") for e in response.json()["error"]["errors"]]
                    except (ValueError, KeyError, TypeError):
                        reasons = []
                    retry = bool(set(reasons) & {"rateLimitExceeded", "userRateLimitExceeded"})
                else:
                    retry = response.status_code == 429 or response.status_code >= 500
                if not retryable or not retry:
                    return response
            if attempt < 4:
                self.sleep(min(2**attempt + self.jitter(), 32))
        raise GoogleError(
            "quota"
            if response is not None and response.status_code in (403, 429)
            else "unavailable"
        )

    @staticmethod
    def _json(response: httpx.Response) -> dict[str, Any]:
        if len(response.content) > 8 * 1024 * 1024:
            raise GoogleError("invalid_response")
        try:
            value = response.json()
        except ValueError:
            raise GoogleError("invalid_response") from None
        if not isinstance(value, dict):
            raise GoogleError("invalid_response")
        return value

    def token(self, data: dict[str, str]) -> dict[str, Any]:
        response = self._request(
            "POST",
            TOKEN_URL,
            data={
                "client_id": self.client_id,
                "client_secret": self.client_secret,
                **data,
            },
        )
        if response.status_code != 200:
            raise GoogleError(
                "unauthorized" if response.status_code in (400, 401) else "unavailable"
            )
        value = self._json(response)
        if not isinstance(value.get("access_token"), str) or not value["access_token"]:
            raise GoogleError("invalid_response")
        expires = value.get("expires_in")
        if not isinstance(expires, int) or not 300 < expires <= 86400:
            raise GoogleError("invalid_response")
        self.access_token = value["access_token"]
        self.expires_at = self.clock() + timedelta(seconds=expires)
        return value

    def exchange(self, code: str, verifier: str, redirect_uri: str) -> dict[str, Any]:
        return self.token(
            {
                "grant_type": "authorization_code",
                "code": code,
                "code_verifier": verifier,
                "redirect_uri": redirect_uri,
            }
        )

    def _refresh(self) -> None:
        if not self.refresh_token:
            raise GoogleError("unauthorized")
        self.token({"grant_type": "refresh_token", "refresh_token": self.refresh_token})

    def get(self, path: str, params: dict[str, str]) -> dict[str, Any]:
        if self.expires_at is None or self.expires_at <= self.clock() + timedelta(minutes=5):
            self._refresh()
        response = self._request("GET", API_URL + path, params=params, authorized=True)
        if response.status_code == 401:
            self._refresh()
            response = self._request("GET", API_URL + path, params=params, authorized=True)
        if response.status_code != 200:
            raise GoogleError(
                {
                    400: "invalid_request",
                    410: "expired_cursor",
                    401: "unauthorized",
                    403: "forbidden",
                    404: "not_found",
                }.get(response.status_code, "invalid_response")
            )
        return self._json(response)

    def pages(self, path: str, params: dict[str, str]) -> tuple[list[dict[str, Any]], str]:
        items: list[dict[str, Any]] = []
        seen: set[str] = set()
        for _ in range(1000):
            page = self.get(path, params)
            rows = page.get("items", [])
            if not isinstance(rows, list) or not all(isinstance(row, dict) for row in rows):
                raise GoogleError("invalid_response")
            items.extend(rows)
            following = page.get("nextPageToken")
            if not following:
                cursor = page.get("nextSyncToken")
                if not isinstance(cursor, str) or not cursor:
                    raise GoogleError("invalid_response")
                return items, cursor
            if not isinstance(following, str) or following in seen:
                raise GoogleError("invalid_response")
            seen.add(following)
            params = {**params, "pageToken": following}
        raise GoogleError("invalid_response")

    def calendars(self) -> list[dict[str, Any]]:
        items, _ = self.pages("/users/me/calendarList", {"maxResults": "250"})
        return items

    def account_id(self) -> str | None:
        primary = [
            item.get("id")
            for item in self.calendars()
            if item.get("primary") is True and not item.get("deleted")
        ]
        if len(primary) != 1:
            return None
        identifier = primary[0]
        return (
            identifier
            if isinstance(identifier, str) and identifier and identifier != "primary"
            else None
        )

    def events(self, calendar_id: str, cursor: str | None) -> tuple[list[dict[str, Any]], str]:
        params = {"singleEvents": "false", "maxResults": "1000", "showDeleted": "true"}
        if cursor:
            params["syncToken"] = cursor
        return self.pages(f"/calendars/{quote(calendar_id, safe='')}/events", params)

    def _write(
        self,
        method: str,
        path: str,
        body: dict[str, Any] | None = None,
        *,
        verify_blocks: bool = False,
    ) -> httpx.Response:
        if self.expires_at is None or self.expires_at <= self.clock() + timedelta(minutes=5):
            self._refresh()
        if verify_blocks:
            self._verify_blocks_calendar()
        # calendars.insert não tem chave idempotente: não repetir POST após resposta incerta.
        response = self._request(
            method, API_URL + path, json_body=body, authorized=True, retryable=False
        )
        if response.status_code == 401:
            self._refresh()
            if verify_blocks:
                self._verify_blocks_calendar()
            response = self._request(
                method, API_URL + path, json_body=body, authorized=True, retryable=False
            )
        if response.status_code == 404 and method == "DELETE":
            return response
        if response.status_code not in (200, 201, 204, 409):
            raise GoogleError(
                {
                    400: "invalid_request",
                    401: "unauthorized",
                    403: "forbidden",
                    404: "not_found",
                }.get(response.status_code, "unavailable")
            )
        return response

    def find_blocks_calendar(self, marker: str) -> str | None:
        matches = [
            item.get("id")
            for item in self.calendars()
            if item.get("description") == marker and not item.get("deleted")
        ]
        if not matches:
            return None
        if (
            len(matches) != 1
            or not isinstance(matches[0], str)
            or not matches[0]
            or matches[0] == "primary"
        ):
            raise GoogleError("forbidden")
        return matches[0]

    def create_blocks_calendar(self, marker: str) -> str:
        response = self._write(
            "POST",
            "/calendars",
            {"summary": "TomorrowPath", "timeZone": "America/Sao_Paulo", "description": marker},
        )
        if response.status_code not in (200, 201):
            raise GoogleError("invalid_response")
        identifier = self._json(response).get("id")
        if not isinstance(identifier, str) or not identifier or identifier == "primary":
            raise GoogleError("invalid_response")
        self.blocks_calendar_id = identifier
        return identifier

    def _blocks_path(self, event_id: str) -> str:
        if not self.blocks_calendar_id or self.blocks_calendar_id == "primary":
            raise GoogleError("forbidden")
        return (
            f"/calendars/{quote(self.blocks_calendar_id, safe='')}"
            f"/events/{quote(event_id, safe='')}"
        )

    def _verify_blocks_calendar(self) -> None:
        if not self.blocks_calendar_marker or not self.blocks_calendar_id:
            raise GoogleError("forbidden")
        metadata = self.get(f"/calendars/{quote(self.blocks_calendar_id, safe='')}", {})
        if (
            metadata.get("id") != self.blocks_calendar_id
            or metadata.get("description") != self.blocks_calendar_marker
        ):
            raise GoogleError("forbidden")

    def save_block(self, event_id: str, body: dict[str, Any], *, create: bool) -> None:
        path = self._blocks_path(event_id)
        if create:
            response = self._write(
                "POST", path.rsplit("/", 1)[0], {**body, "id": event_id}, verify_blocks=True
            )
            if response.status_code == 409:
                response = self._write("PUT", path, body, verify_blocks=True)
        else:
            response = self._write("PUT", path, body, verify_blocks=True)
        if response.status_code not in (200, 201):
            raise GoogleError("invalid_response")

    def delete_block(self, event_id: str) -> None:
        response = self._write("DELETE", self._blocks_path(event_id), verify_blocks=True)
        if response.status_code not in (200, 204, 404):
            raise GoogleError("invalid_response")

    def revoke(self) -> None:
        if not self.refresh_token:
            raise GoogleError("unauthorized")
        response = self._request(
            "POST", "https://oauth2.googleapis.com/revoke", data={"token": self.refresh_token}
        )
        if response.status_code != 200:
            raise GoogleError("unavailable")


def _point(value: dict[str, Any], timezone: str) -> str:
    if "date" in value:
        return date.fromisoformat(value["date"]).isoformat()
    instant = datetime.fromisoformat(value["dateTime"])
    if instant.tzinfo is None:
        instant = instant.replace(tzinfo=ZoneInfo(value.get("timeZone", timezone)))
    return instant.astimezone(UTC).isoformat()


def normalize_event(raw: dict[str, Any], timezone: str) -> dict[str, Any]:
    """Conserva apenas os campos usados; convidados e descrições nunca entram no cache."""
    try:
        identifier = raw["id"]
        if not isinstance(identifier, str) or not identifier:
            raise ValueError
        result: dict[str, Any] = {"id": identifier, "status": raw.get("status", "confirmed")}
        if raw.get("recurringEventId"):
            result["series"] = raw["recurringEventId"]
            result["original"] = _point(raw["originalStartTime"], timezone)
        if result["status"] == "cancelled":
            return result
        start = raw["start"]
        zone = start.get("timeZone", timezone)
        ZoneInfo(zone)
        result.update(
            {
                "title": raw.get("summary") or "Ocupado",
                "start": _point(start, zone),
                "end": _point(raw["end"], zone) if raw.get("end") else None,
                "all_day": "date" in start,
                "timezone": zone,
                "transparent": raw.get("transparency") == "transparent",
                "response": next(
                    (
                        a.get("responseStatus")
                        for a in raw.get("attendees", [])
                        if a.get("self") is True
                    ),
                    None,
                ),
                "event_type": raw.get("eventType", "default"),
                "recurrence": raw.get("recurrence", []),
            }
        )
        if not isinstance(result["title"], str) or not isinstance(result["recurrence"], list):
            raise ValueError
        if not all(isinstance(line, str) for line in result["recurrence"]):
            raise ValueError
        return result
    except (ValueError, TypeError, KeyError):
        raise GoogleError("invalid_response") from None


class CalendarEvent(BaseModel):
    external_id: str
    calendar_id: str = ""
    calendar_name: str = ""
    title: str
    start: datetime | None = None
    end: datetime | None = None
    start_date: date | None = None
    end_date: date | None = None
    timezone: str
    response: str | None = None
    event_type: str
    busy: bool
    recurring: bool


_MAX_OCCURRENCES = 10_000


class RecurrenceCache:
    """Candidatos de um único calendário e geração, durante a leitura de uma semana."""

    def __init__(self) -> None:
        self._series: dict[str, tuple[datetime, list[datetime], Iterator[datetime]] | None] = {}

    def after(
        self, event_id: str, rule: str, start: datetime, lower: datetime
    ) -> Iterator[datetime]:
        if event_id not in self._series:
            source = rrulestr(rule, dtstart=start, forceset=True).xafter(lower, inc=True)
            self._series[event_id] = (lower, [], source)
        entry = self._series[event_id]
        if entry is None or lower < entry[0]:
            yield from rrulestr(rule, dtstart=start, forceset=True).xafter(lower, inc=True)
            return
        _, seen, remaining = entry
        for candidate in seen:
            if candidate >= lower:
                yield candidate
        for candidate in remaining:
            # Guarde também a ocorrência que interrompeu a janela anterior, antes
            # de excluir horários inexistentes ou converter o fuso da série.
            if len(seen) < _MAX_OCCURRENCES:
                seen.append(candidate)
            else:
                # Libere o histórico da série densa e releia só os próximos recortes.
                self._series[event_id] = None
            if candidate >= lower:
                yield candidate


def expand_events(
    items: list[dict[str, Any]],
    begin: date,
    end: date,
    *,
    cache: RecurrenceCache | None = None,
) -> list[CalendarEvent]:
    """Intervalo civil [begin, end); a exceção substitui a ocorrência original da série."""
    lower = datetime.combine(begin, time.min, FUSO)
    upper = datetime.combine(end, time.min, FUSO)
    exceptions = {(r["series"], r["original"]) for r in items if r.get("series")}
    result: list[CalendarEvent] = []
    try:
        for row in items:
            if row["status"] == "cancelled":
                continue
            zone = ZoneInfo(row["timezone"])
            all_day = row["all_day"]
            # Datas de dia inteiro pertencem ao calendário civil, sem conversão para São Paulo.
            window_start = datetime.combine(begin, time.min) if all_day else lower
            window_end = datetime.combine(end, time.min) if all_day else upper
            start = (
                datetime.combine(date.fromisoformat(row["start"]), time.min)
                if all_day
                else datetime.fromisoformat(row["start"]).astimezone(zone)
            )
            finish = (
                (
                    datetime.combine(date.fromisoformat(row["end"]), time.min)
                    if all_day
                    else datetime.fromisoformat(row["end"]).astimezone(zone)
                )
                if row["end"]
                else None
            )
            duration = finish - start if finish else timedelta(0)
            if duration < timedelta(0):
                raise ValueError
            occurrences = [start]
            if row["recurrence"]:
                # dateutil não aceita VALUE=DATE; os valores civis continuam sem fuso.
                lines = [
                    line.replace(";VALUE=DATE:", ":", 1) if all_day else line
                    for line in row["recurrence"]
                ]
                rule = "\n".join(lines)
                cutoff = window_start - duration
                candidates = (
                    cache.after(row["id"], rule, start, cutoff)
                    if cache is not None
                    else rrulestr(rule, dtstart=start, forceset=True).xafter(cutoff, inc=True)
                )
                occurrences = []
                for occurrence in candidates:
                    if occurrence >= window_end:
                        break
                    if len(occurrences) >= _MAX_OCCURRENCES:
                        raise ValueError
                    occurrences.append(occurrence)
            for occurrence in occurrences:
                stop = occurrence + duration if finish else None
                if occurrence >= window_end or (
                    stop <= window_start if stop else occurrence < window_start
                ):
                    continue
                if not all_day and not datetime_exists(occurrence):
                    continue
                original = (
                    occurrence.date().isoformat()
                    if all_day
                    else occurrence.astimezone(UTC).isoformat()
                )
                if row["recurrence"] and (row["id"], original) in exceptions:
                    continue
                busy = (
                    not row["transparent"]
                    and row["response"] != "declined"
                    and row["event_type"] not in ("birthday", "workingLocation")
                    and (not all_day or row["event_type"] == "outOfOffice")
                )
                result.append(
                    CalendarEvent(
                        external_id=row["id"],
                        title=row["title"],
                        timezone=row["timezone"],
                        start=None if all_day else occurrence.astimezone(FUSO),
                        end=None if all_day or stop is None else stop.astimezone(FUSO),
                        start_date=occurrence.date() if all_day else None,
                        end_date=stop.date() if all_day and stop else None,
                        response=row["response"],
                        event_type=row["event_type"],
                        busy=busy,
                        recurring=bool(row["recurrence"] or row.get("series")),
                    )
                )
    except (ValueError, TypeError, KeyError, OverflowError):
        raise GoogleError("invalid_recurrence") from None
    return sorted(
        result, key=lambda e: e.start or datetime.combine(e.start_date or begin, time.min, FUSO)
    )
