"""API pessoal da Pluggy. HTTP, relógio e espera são fornecidos pelo chamador."""

import calendar
import json
import logging
from collections.abc import Callable
from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import ROUND_HALF_UP, Decimal, InvalidOperation
from typing import Any
from urllib.parse import parse_qs, quote, urlsplit
from zoneinfo import ZoneInfo

import httpx

from core.imports.normalized import NormalizedRow, normalize_description
from core.money.cents import ensure_cents
from core.money.types import TransactionKind

BASE = "https://api.pluggy.ai"
ZONE = ZoneInfo("America/Sao_Paulo")


class _PrivateRequests(logging.Filter):
    def filter(self, record: logging.LogRecord) -> bool:
        # O INFO do HTTPX inclui a URL completa, com IDs externos e cursores.
        args = record.args if isinstance(record.args, tuple) else ()
        # Outros filtros (ex.: alpha_vantage) podem ter trocado o httpx.URL por texto antes deste.
        return not any(
            httpx.URL(str(arg)).host == "api.pluggy.ai"
            for arg in args
            if isinstance(arg, (str, httpx.URL)) and "pluggy" in str(arg)
        )


logging.getLogger("httpx").addFilter(_PrivateRequests())


class PluggyError(Exception):
    def __init__(self, code: str) -> None:
        super().__init__(code)
        self.code = code


@dataclass(frozen=True)
class PluggyRow:
    external_id: str
    row: NormalizedRow
    bill_id: str | None = None


def identifier(value: Any) -> str:
    if (
        not isinstance(value, str)
        or not value
        or len(value) > 200
        or any(
            char not in "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_:"
            for char in value
        )
    ):
        raise PluggyError("pluggy_response")
    return value


def cents(value: Any) -> int:
    if isinstance(value, bool) or not isinstance(value, (int, Decimal, str)):
        raise PluggyError("pluggy_response")
    try:
        amount = Decimal(value)
        if not amount.is_finite():
            raise ValueError
        return ensure_cents(int((amount * 100).quantize(Decimal(1), rounding=ROUND_HALF_UP)))
    except (InvalidOperation, ValueError, TypeError, OverflowError):
        raise PluggyError("pluggy_response") from None


def civil_date(value: Any) -> date:
    if not isinstance(value, str):
        raise PluggyError("pluggy_response")
    try:
        at = datetime.fromisoformat(value)
        return at.astimezone(ZONE).date() if at.tzinfo else at.date()
    except ValueError:
        raise PluggyError("pluggy_response") from None


def normalize_transactions(data: list[dict[str, Any]], account_type: str) -> list[PluggyRow]:
    if account_type not in ("BANK", "CREDIT"):
        raise PluggyError("pluggy_account_type")
    result = []
    seen = set()
    try:
        for item in data:
            if item["status"] == "PENDING":
                continue
            if item["status"] != "POSTED":
                raise PluggyError("pluggy_response")
            if item["currencyCode"] != "BRL":
                raise PluggyError("pluggy_currency")
            external_id = identifier(item["id"])
            if external_id in seen:
                raise PluggyError("pluggy_response")
            seen.add(external_id)
            amount = cents(item["amount"])
            if account_type == "CREDIT":
                amount = -amount
            description = item.get("descriptionRaw") or item["description"]
            if (
                not isinstance(description, str)
                or not description.strip()
                or len(description) > 2000
            ):
                raise PluggyError("pluggy_response")
            metadata = item.get("creditCardMetadata") or {}
            number, total = metadata.get("installmentNumber"), metadata.get("totalInstallments")
            if number is not None and (type(number) is not int or type(total) is not int):
                raise PluggyError("pluggy_response")
            posted = civil_date(item["date"])
            if number is not None and metadata.get("purchaseDate"):
                purchased = civil_date(metadata["purchaseDate"])
                month_index = purchased.year * 12 + purchased.month - 1 + number - 1
                year, month = divmod(month_index, 12)
                posted = date(
                    year, month + 1, min(purchased.day, calendar.monthrange(year, month + 1)[1])
                )
            row = NormalizedRow(
                posted_on=posted,
                amount_cents=amount,
                description_original=description,
                description_normalized=normalize_description(description),
                kind=TransactionKind.estorno if account_type == "CREDIT" and amount > 0 else None,
                installment_number=number,
                installment_total=total,
            )
            bill_id = metadata.get("billId")
            result.append(PluggyRow(external_id, row, identifier(bill_id) if bill_id else None))
    except (KeyError, TypeError, ValueError, OverflowError):
        raise PluggyError("pluggy_response") from None
    return result


class PluggyClient:
    def __init__(
        self,
        client: httpx.Client,
        *,
        client_id: str,
        client_secret: str,
        clock: Callable[[], datetime],
        sleep: Callable[[float], None],
    ) -> None:
        self.client = client
        self.client_id = client_id
        self._secret = client_secret
        self.clock = clock
        self.sleep = sleep
        self._key: str | None = None
        self._key_at: datetime | None = None

    def _request(self, method: str, path: str, **kwargs: Any) -> dict[str, Any]:
        response = None
        for attempt in range(5):
            try:
                response = self.client.request(
                    method, BASE + path, follow_redirects=False, timeout=10, **kwargs
                )
            except httpx.RequestError:
                response = None
            if (
                response is not None
                and response.status_code not in (429,)
                and response.status_code < 500
            ):
                break
            if attempt < 4:
                self.sleep(min(2**attempt, 32))
        if response is None or response.status_code == 429 or response.status_code >= 500:
            raise PluggyError("pluggy_unavailable")
        if response.status_code in (401, 403):
            raise PluggyError("pluggy_credentials" if path == "/auth" else "pluggy_key_expired")
        if response.status_code == 404:
            raise PluggyError("pluggy_item_removed")
        if not 200 <= response.status_code < 300:
            raise PluggyError("pluggy_response")
        try:
            payload = json.loads(response.content, parse_float=Decimal)
            if not isinstance(payload, dict):
                raise ValueError
            return payload
        except (ValueError, UnicodeError):
            raise PluggyError("pluggy_response") from None

    def _authenticate(self) -> None:
        payload = self._request(
            "POST",
            "/auth",
            json={
                "clientId": self.client_id,
                "clientSecret": self._secret,
            },
        )
        key = payload.get("apiKey")
        if not isinstance(key, str) or not key or any(c in key for c in "\r\n"):
            raise PluggyError("pluggy_response")
        self._key = key
        self._key_at = self.clock()

    def get(self, path: str) -> dict[str, Any]:
        if self._key_at is None or self.clock() - self._key_at >= timedelta(minutes=110):
            self._authenticate()
        for renewal in range(2):
            try:
                return self._request("GET", path, headers={"X-API-KEY": self._key})
            except PluggyError as error:
                if error.code != "pluggy_key_expired":
                    raise
                if renewal:
                    raise PluggyError("pluggy_credentials") from None
                self._authenticate()
        raise AssertionError("Renovação limitada.")

    def item(self, item_id: str) -> dict[str, Any]:
        return self.get("/items/" + quote(identifier(item_id), safe=""))

    def accounts(self, item_id: str) -> list[dict[str, Any]]:
        return self._pages("/accounts", {"itemId": identifier(item_id)})

    def bills(self, account_id: str) -> list[dict[str, Any]]:
        return self._pages("/bills", {"accountId": identifier(account_id)})

    def _pages(self, path: str, params: dict[str, str]) -> list[dict[str, Any]]:
        result = []
        for page in range(1, 1001):
            payload = self.get(path + "?" + str(httpx.QueryParams({**params, "page": page})))
            result.extend(self._results(payload))
            total = payload.get("totalPages", 1)
            if type(total) is not int or not 0 <= total <= 1000:
                raise PluggyError("pluggy_response")
            if page >= total:
                return result
        raise PluggyError("pluggy_response")

    @staticmethod
    def _results(payload: dict[str, Any]) -> list[dict[str, Any]]:
        result = payload.get("results")
        if not isinstance(result, list) or any(not isinstance(row, dict) for row in result):
            raise PluggyError("pluggy_response")
        return result

    def transactions(self, account_id: str, start: date, end: date) -> list[dict[str, Any]]:
        account_id = identifier(account_id)
        path = "/v2/transactions?" + str(
            httpx.QueryParams(
                {
                    "accountId": account_id,
                    "dateFrom": start.isoformat(),
                    "dateTo": end.isoformat(),
                }
            )
        )
        seen: set[str] = set()
        result = []
        for _ in range(1000):
            if path in seen:
                raise PluggyError("pluggy_response")
            seen.add(path)
            payload = self.get(path)
            page = self._results(payload)
            if any(row.get("accountId") != account_id for row in page):
                raise PluggyError("pluggy_response")
            result.extend(page)
            if "next" not in payload:
                raise PluggyError("pluggy_response")
            next_url = payload.get("next")
            if next_url is None:
                return result
            if not isinstance(next_url, str):
                raise PluggyError("pluggy_response")
            parsed = urlsplit(next_url)
            if (parsed.scheme, parsed.netloc, parsed.path) not in (
                ("", "", ""),
                ("", "", "/v2/transactions"),
                ("https", "api.pluggy.ai", "/v2/transactions"),
            ) or parsed.fragment:
                raise PluggyError("pluggy_response")
            params = parse_qs(parsed.query)
            if params.get("accountId") != [account_id] or len(params.get("after", [])) != 1:
                raise PluggyError("pluggy_response")
            path = "/v2/transactions?" + parsed.query
        raise PluggyError("pluggy_response")
