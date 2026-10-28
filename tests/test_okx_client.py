import base64
import hashlib
import hmac
import importlib.util
from datetime import UTC, datetime

import httpx
import pytest

NOW = datetime(2026, 10, 28, 11, 38, tzinfo=UTC)


def module():
    assert importlib.util.find_spec("core.integrations.okx"), "Falta o cliente OKX só leitura."
    from core.integrations import okx

    return okx


def make_client(handler, **kwargs):
    return module().OkxClient(
        httpx.Client(transport=httpx.MockTransport(handler)),
        api_key="fake-key",
        secret_key="fake-secret",
        passphrase="fake-passphrase",
        clock=lambda: NOW,
        sleep=lambda seconds: None,
        **kwargs,
    )


@pytest.mark.parametrize(
    "perm",
    ["trade", "withdraw", "read_only,trade", " read_only", ""],
    ids=["trade", "withdraw", "mixed", "space", "empty"],
)
def test_permission_blocks_all_other_calls(perm):
    paths = []

    def handler(request):
        paths.append(request.url.path)
        return httpx.Response(200, json={"code": "0", "data": [{"perm": perm}]})

    client = make_client(handler)
    with pytest.raises(module().OkxError, match="okx_permission"):
        client.authorize()
    with pytest.raises(module().OkxError, match="okx_permission"):
        client.get("account/balance")
    assert paths == ["/api/v5/account/config"]


def test_signature_includes_encoded_query_and_get_only():
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(200, json={"code": "0", "data": [{"perm": "read_only"}]})

    client = make_client(handler)
    client.authorize()
    client.get("asset/bills-history", {"before": "123", "limit": "100"})
    request = requests[-1]
    timestamp = "2026-10-28T11:38:00.000Z"
    prehash = timestamp + "GET" + request.url.raw_path.decode()
    expected = base64.b64encode(
        hmac.new(b"fake-secret", prehash.encode(), hashlib.sha256).digest()
    ).decode()
    assert request.headers["OK-ACCESS-SIGN"] == expected
    assert request.headers["OK-ACCESS-TIMESTAMP"] == timestamp
    assert all(r.method == "GET" and r.url.host == "openapi.okx.com" for r in requests)
    for path in ["https://evil.test", "../trade/order", "trade/order", "account/config?x=1"]:
        with pytest.raises(module().OkxError):
            client.get(path)
    assert len(requests) == 2


def test_time_adjustment_only_after_clock_error():
    requests = []

    def handler(request):
        requests.append(request)
        if request.url.path.endswith("public/time"):
            return httpx.Response(
                200, json={"code": "0", "data": [{"ts": str(int(NOW.timestamp() * 1000) + 45000)}]}
            )
        if len(requests) == 1:
            return httpx.Response(200, json={"code": "50102", "msg": "fake-sensitive", "data": []})
        return httpx.Response(200, json={"code": "0", "data": [{"perm": "read_only"}]})

    make_client(handler).authorize()
    assert [r.url.path for r in requests] == [
        "/api/v5/account/config",
        "/api/v5/public/time",
        "/api/v5/account/config",
    ]
    assert requests[-1].headers["OK-ACCESS-TIMESTAMP"] == "2026-10-28T11:38:45.000Z"
    assert "OK-ACCESS-KEY" not in requests[1].headers


@pytest.mark.parametrize("code", ["51773", "50051"], ids=["region", "compliance"])
def test_region_errors_and_raw_message_never_escape(code, caplog):
    client = make_client(
        lambda request: httpx.Response(
            403, json={"code": code, "msg": "fake-private-payload", "data": []}
        )
    )
    with pytest.raises(module().OkxError, match="okx_region") as caught:
        client.authorize()
    assert "fake-private-payload" not in str(caught.value) + caplog.text


def test_retries_are_bounded_and_redirects_rejected():
    calls = []
    sleeps = []

    def handler(request):
        calls.append(request)
        return httpx.Response(429, json={"code": "50011", "data": []})

    client = make_client(handler)
    client.sleep = sleeps.append
    with pytest.raises(module().OkxError):
        client.authorize()
    assert len(calls) == 5
    assert sleeps == [1, 2, 4, 8]
    client = make_client(
        lambda request: httpx.Response(302, headers={"Location": "https://evil.test"})
    )
    with pytest.raises(module().OkxError):
        client.authorize()


def test_public_pairs_are_available_without_credentials():
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(
            200, json={"code": "0", "data": [{"instId": "BTC-BRL"}, {"instId": "ETH-USDT"}]}
        )

    client = module().OkxClient(httpx.Client(transport=httpx.MockTransport(handler)))
    assert client.has_pair("BTC-BRL")
    assert not client.has_pair("FAKE-USDT")
    assert len(requests) == 1
    assert "OK-ACCESS-KEY" not in requests[0].headers


def test_server_errors_without_json_are_retried():
    calls = []

    def handler(request):
        calls.append(request)
        if len(calls) < 3:
            return httpx.Response(503, text="fake-private-error-page")
        return httpx.Response(200, json={"code": "0", "data": [{"perm": "read_only"}]})

    make_client(handler).authorize()
    assert len(calls) == 3
