"""Contratos públicos da Pluggy, sem rede e sem credenciais reais."""

import json
from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from pathlib import Path

import httpx
import pytest

NOW = datetime(2026, 10, 28, 12, tzinfo=UTC)
FIXTURES = Path(__file__).parent / "fixtures" / "pluggy"


def fixture(name):
    return json.loads((FIXTURES / f"{name}.json").read_text(), parse_float=Decimal)


def make_client(handler, *, clock=lambda: NOW, sleeps=None):
    from core.integrations.pluggy import PluggyClient

    return PluggyClient(
        httpx.Client(transport=httpx.MockTransport(handler), trust_env=False),
        client_id="fake-client",
        client_secret="fake-secret",
        clock=clock,
        sleep=(sleeps if sleeps is not None else []).append,
    )


def test_httpx_info_never_logs_external_identifiers_or_credentials(caplog):
    import logging

    caplog.set_level(logging.INFO, logger="httpx")

    def handler(request):
        if request.url.path == "/auth":
            return httpx.Response(200, json={"apiKey": "fake-log-api-key"})
        if request.url.path.startswith("/items/"):
            return httpx.Response(200, json={"status": "UPDATED"})
        return httpx.Response(
            200,
            json={
                "results": [],
                "next": None
                if "after" in request.url.params
                else "?accountId=fake-log-account&after=fake-log-cursor",
            },
        )

    client = make_client(handler)
    client.item("fake-log-item")
    client.transactions("fake-log-account", date(2026, 7, 1), date(2026, 10, 28))
    for marker in (
        "fake-log-item",
        "fake-log-account",
        "fake-log-cursor",
        "fake-log-api-key",
        "fake-secret",
    ):
        assert marker not in caplog.text
    with httpx.Client(transport=httpx.MockTransport(lambda _: httpx.Response(200))) as other:
        other.get("https://example.invalid/health")
    assert "example.invalid/health" in caplog.text


def test_v2_cursor_renewal_retries_same_cursor_and_never_lists_items():
    calls = []
    auth_count = 0
    expired = False

    def handler(request):
        nonlocal auth_count, expired
        calls.append(request)
        if request.url.path == "/auth":
            assert json.loads(request.content) == {
                "clientId": "fake-client",
                "clientSecret": "fake-secret",
            }
            auth_count += 1
            return httpx.Response(200, json={"apiKey": f"fake-api-{auth_count}"})
        assert request.method == "GET"
        assert request.url.path == "/v2/transactions"
        if "after" in request.url.params:
            if not expired:
                expired = True
                return httpx.Response(401, json={"message": "fake-provider-secret"})
            return httpx.Response(200, text=(FIXTURES / "tx_v2_p2.json").read_text())
        assert request.url.params["dateFrom"] == "2026-07-30"
        return httpx.Response(200, text=(FIXTURES / "tx_v2_p1.json").read_text())

    client = make_client(handler)
    rows = client.transactions("fake-bank", date(2026, 7, 30), date(2026, 10, 28))
    assert [r["id"] for r in rows] == ["fake-old", "fake-other"]
    assert rows[0]["amount"] == Decimal("-157.90")
    assert auth_count == 2
    repeated = [r for r in calls if "after" in r.url.params]
    assert repeated[0].url == repeated[1].url
    assert repeated[0].headers["X-API-KEY"] != repeated[1].headers["X-API-KEY"]


@pytest.mark.parametrize(
    "next_url",
    [
        "https://evil.invalid/v2/transactions?accountId=fake-bank&after=x",
        "http://api.pluggy.ai/v2/transactions?accountId=fake-bank&after=x",
        "https://api.pluggy.ai/investments?accountId=fake-bank&after=x",
        "?accountId=another-account&after=x",
        "?accountId=fake-bank&after=repeat",
    ],
    ids=["host", "http", "path", "account", "cycle"],
)
def test_cursor_cannot_change_destination_or_loop(next_url):
    from core.integrations.pluggy import PluggyError

    calls = []

    def handler(request):
        calls.append(request)
        if request.url.path == "/auth":
            return httpx.Response(200, json={"apiKey": "fake-key"})
        return httpx.Response(200, json={"results": [], "next": next_url})

    with pytest.raises(PluggyError, match="pluggy_response"):
        make_client(handler).transactions("fake-bank", date(2026, 7, 30), date(2026, 10, 28))
    assert all(r.url.host == "api.pluggy.ai" for r in calls)
    assert len(calls) <= 3


def test_memory_key_renews_after_110_minutes():
    at = [NOW]
    auths = []

    def handler(request):
        if request.url.path == "/auth":
            auths.append(request)
            return httpx.Response(200, json={"apiKey": "fake-key"})
        return httpx.Response(200, json={"id": "fake-item", "status": "UPDATED"})

    client = make_client(handler, clock=lambda: at[0])
    client.item("fake-item")
    at[0] += timedelta(minutes=109)
    client.item("fake-item")
    at[0] += timedelta(minutes=1)
    client.item("fake-item")
    assert len(auths) == 2


@pytest.mark.parametrize("status", [401, 403], ids=["unauthorized", "forbidden"])
def test_auth_error_is_safe_and_not_retried(status):
    from core.integrations.pluggy import PluggyError

    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(status, json={"message": "fake-secret-do-not-echo"})

    with pytest.raises(PluggyError, match="pluggy_credentials") as error:
        make_client(handler).item("fake-item")
    assert "fake-secret" not in str(error.value)
    assert len(calls) == 1


def test_backoff_is_bounded_and_injected():
    from core.integrations.pluggy import PluggyError

    sleeps = []
    calls = []

    def handler(request):
        calls.append(request)
        raise httpx.ConnectError("fake-private-data", request=request)

    with pytest.raises(PluggyError, match="pluggy_unavailable"):
        make_client(handler, sleeps=sleeps).item("fake-item")
    assert len(calls) == 5
    assert sleeps == [1, 2, 4, 8]


def test_normalization_cents_card_pending_and_installment():
    from core.integrations.pluggy import normalize_transactions

    rows = normalize_transactions(fixture("tx_credit_installments")["results"], "CREDIT")
    assert len(rows) == 1
    assert rows[0].row.amount_cents == -15790
    assert rows[0].row.installment_number == 2
    assert rows[0].row.installment_total == 3
    assert rows[0].bill_id == "fake-bill"
    assert rows[0].row.posted_on == date(2026, 10, 18)
    assert rows[0].row.description_original == "LOJA EXEMPLO"
    assert not hasattr(rows[0], "cardNumber")
    amount = fixture("tx_amount_float")["results"]
    assert normalize_transactions(amount, "BANK")[0].row.amount_cents == 30


def test_pending_is_ignored_foreign_and_malformed_are_rejected():
    from core.integrations.pluggy import PluggyError, normalize_transactions

    data = fixture("tx_pending_then_posted")["results"]
    assert len(normalize_transactions(data, "BANK")) == 1
    with pytest.raises(PluggyError, match="pluggy_currency"):
        normalize_transactions(fixture("tx_foreign_currency")["results"], "CREDIT")
    with pytest.raises(PluggyError, match="pluggy_response"):
        normalize_transactions([{**data[-1], "amount": "NaN"}], "BANK")


def test_missing_cursor_field_is_not_treated_as_complete_history():
    from core.integrations.pluggy import PluggyError

    def handler(request):
        if request.url.path == "/auth":
            return httpx.Response(200, json={"apiKey": "fake-key"})
        return httpx.Response(200, json={"results": []})

    with pytest.raises(PluggyError, match="pluggy_response"):
        make_client(handler).transactions("fake-bank", NOW.date(), NOW.date())


def test_bill_dates_are_civil_dates_even_with_utc_midnight():
    from app.services.imports.pluggy import safe_bills

    data = fixture("bills")["results"]
    data[0]["dueDate"] = "2026-11-01T00:00:00Z"
    data[0]["billClosingDate"] = "2026-10-24T00:00:00Z"
    bill = safe_bills(data)[0]
    assert bill["closes_on"] == "2026-10-24"
    assert bill["due_on"] == "2026-11-01"
