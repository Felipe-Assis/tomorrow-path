"""OKX v5: destinos fixos, só GET e permissão conferida antes dos dados privados."""

import base64
import hashlib
import hmac
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from typing import Any
from urllib.parse import urlencode

import httpx

from core import clock as wall_clock

BASE = "https://openapi.okx.com/api/v5/"
PUBLIC = frozenset({"public/time", "public/instruments", "market/ticker"})
PRIVATE = frozenset(
    {
        "account/config",
        "account/balance",
        "asset/balances",
        "finance/staking-defi/orders-active",
        "asset/asset-valuation",
        "asset/bills-history",
        "fiat/deposit-order-history",
        "fiat/withdrawal-order-history",
        "trade/fills-history",
    }
)


class OkxError(Exception):
    def __init__(self, code: str = "okx_unavailable") -> None:
        self.code = code
        super().__init__(code)


class OkxClient:
    def __init__(
        self,
        client: httpx.Client,
        *,
        api_key: str = "",
        secret_key: str = "",
        passphrase: str = "",
        clock: Callable[[], datetime] = lambda: wall_clock.now(UTC),
        sleep: Callable[[float], None] = lambda seconds: None,
    ) -> None:
        self.client = client
        self._credentials = (api_key, secret_key, passphrase)
        self.clock = clock
        self.sleep = sleep
        self._offset = timedelta()
        self._authorized = False
        self._pairs: set[str] | None = None

    def authorize(self) -> None:
        self._authorized = False
        rows = self.get("account/config")
        if len(rows) != 1 or rows[0].get("perm") != "read_only":
            raise OkxError("okx_permission")
        self._authorized = True

    def get(self, endpoint: str, params: dict[str, str] | None = None) -> list[dict[str, Any]]:
        if endpoint not in PUBLIC | PRIVATE:
            raise OkxError("okx_endpoint")
        private = endpoint in PRIVATE
        if private and endpoint != "account/config" and not self._authorized:
            raise OkxError("okx_permission")
        if private and not all(self._credentials):
            raise OkxError("okx_credentials")
        path = "/api/v5/" + endpoint
        if params:
            path += "?" + urlencode(params)
        adjusted = False
        for attempt in range(5):
            headers = {}
            if private:
                stamp = (
                    (self.clock() + self._offset)
                    .astimezone(UTC)
                    .isoformat(timespec="milliseconds")
                    .replace("+00:00", "Z")
                )
                key, secret, phrase = self._credentials
                signature = hmac.new(
                    secret.encode(), (stamp + "GET" + path).encode(), hashlib.sha256
                ).digest()
                headers = {
                    "OK-ACCESS-KEY": key,
                    "OK-ACCESS-PASSPHRASE": phrase,
                    "OK-ACCESS-TIMESTAMP": stamp,
                    "OK-ACCESS-SIGN": base64.b64encode(signature).decode(),
                }
            try:
                response = self.client.get(
                    BASE + endpoint + ("?" + urlencode(params) if params else ""),
                    headers=headers,
                    follow_redirects=False,
                    timeout=10,
                )
            except httpx.RequestError:
                if attempt == 4:
                    raise OkxError() from None
                self.sleep(min(2**attempt, 32))
                continue
            try:
                payload = response.json()
                if not isinstance(payload, dict):
                    raise ValueError
                code = str(payload.get("code", ""))
            except (ValueError, TypeError):
                if response.status_code == 429 or response.status_code >= 500:
                    if attempt == 4:
                        raise OkxError() from None
                    self.sleep(min(2**attempt, 32))
                    continue
                raise OkxError("okx_response") from None
            if code in {"51773", "50051"}:
                raise OkxError("okx_region")
            if code == "50102" and endpoint != "public/time" and not adjusted:
                rows = self.get("public/time")
                try:
                    server = datetime.fromtimestamp(int(rows[0]["ts"]) / 1000, UTC)
                    self._offset = server - self.clock()
                except (IndexError, KeyError, ValueError, OverflowError, TypeError):
                    raise OkxError("okx_response") from None
                adjusted = True
                continue
            if response.status_code == 429 or response.status_code >= 500 or code == "50011":
                if attempt == 4:
                    raise OkxError()
                self.sleep(min(2**attempt, 32))
                continue
            if not response.is_success or code != "0":
                raise OkxError("okx_response")
            data = payload.get("data")
            if not isinstance(data, list) or not all(isinstance(row, dict) for row in data):
                raise OkxError("okx_response")
            return data
        raise OkxError()

    def has_pair(self, instrument: str) -> bool:
        """Contrato público usado pela X-14; não precisa das credenciais da conta."""
        if self._pairs is None:
            self._pairs = {
                str(row["instId"])
                for row in self.get("public/instruments", {"instType": "SPOT"})
                if isinstance(row.get("instId"), str)
            }
        return instrument in self._pairs
