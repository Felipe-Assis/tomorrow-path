"""Regressões da revisão, com bancos e respostas inteiramente sintéticos."""

import asyncio
import json
import logging
from contextlib import closing, contextmanager
from datetime import UTC, datetime
from pathlib import Path

import pytest

from app.db import get_conn
from tests.test_pluggy_api import SECRET, active, commit, inject, setup, sync
from tests.test_pluggy_api import api as api
from tests.test_pluggy_client import fixture


def card_round(client, app, *, swapped=False, identical=False):
    records = [
        {
            "id": f"fake-{'new' if swapped else 'old'}-{month}",
            "accountId": "fake-bank",
            "date": f"2026-{'10' if identical else month}-18T03:00:00Z",
            "description": "Loja sintética",
            "amount": "157.90",
            "currencyCode": "BRL",
            "status": "POSTED",
            "creditCardMetadata": {"billId": f"fake-bill-{month}"},
        }
        for month in ("09", "10")
    ]
    inject(app, account_type="CREDIT", transactions=records)
    from app.routers.pluggy import get_http_client

    original = app.dependency_overrides[get_http_client]

    def http_client():
        import httpx

        with contextmanager(original)() as source:

            def handler(request):
                if request.url.path == "/bills":
                    return httpx.Response(
                        200,
                        json={
                            "results": [
                                {
                                    "id": f"fake-bill-{month}",
                                    "dueDate": f"2026-{month}-28",
                                    "billClosingDate": f"2026-{month}-24",
                                    "totalAmount": "157.90",
                                    "totalAmountCurrencyCode": "BRL",
                                }
                                for month in ("09", "10")
                            ],
                            "totalPages": 1,
                        },
                    )
                return source.send(request)

            with httpx.Client(transport=httpx.MockTransport(handler), trust_env=False) as http:
                yield http

    app.dependency_overrides[get_http_client] = http_client
    response = client.post("/api/pluggy/sync", json={"force": True})
    assert response.status_code == 200, response.text
    return response.json()["batch_ids"]


def undo(client, batch):
    preview = client.get(f"/api/imports/{batch}").json()
    response = client.post(
        f"/api/imports/{batch}/undo", json={"expected_revision": preview["batch"]["revision"]}
    )
    assert response.status_code == 200, response.text


@pytest.mark.parametrize("reverse", [False, True], ids=["forward", "reverse"])
def test_id_swaps_across_bills_never_mark_present_purchases_missing(api, reverse):
    client, app, path = api
    setup(api, account_type="CREDIT")
    for batch in card_round(client, app):
        commit(client, batch)
    second = card_round(client, app, swapped=True)
    if reverse:
        second.reverse()
    for batch in second:
        commit(client, batch)
        assert client.get("/api/pluggy").json()["missing"] == []
    assert len(active(path)) == 2
    for batch in reversed(second):
        undo(client, batch)
    with closing(get_conn(path)) as con:
        assert {r[0] for r in con.execute("SELECT external_id FROM pluggy_link")} == {
            "fake-old-09",
            "fake-old-10",
        }
    third = card_round(client, app, swapped=True)
    assert client.delete(f"/api/imports/{third[0]}/preview").status_code == 204
    commit(client, third[1])
    assert client.get("/api/pluggy").json()["missing"] == []


def test_candidate_is_reserved_across_bill_groups(api):
    client, app, path = api
    setup(api, account_type="CREDIT")
    first = card_round(client, app, identical=True)
    for batch in first:
        commit(client, batch)
    # Só uma compra antiga fica disponível para o casamento aproximado dos dois grupos.
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET voided_at='2026-10-28' WHERE id=2")
    second = card_round(client, app, swapped=True, identical=True)
    for batch in second:
        commit(client, batch)
    assert len(active(path)) == 2
    with closing(get_conn(path)) as con:
        assert (
            con.execute("SELECT count(*) FROM pluggy_link WHERE source_missing=1").fetchone()[0]
            == 0
        )


@pytest.mark.parametrize("changed", [False, True], ids=["duplicate", "new-closed-row"])
def test_snapshot_imutavel_apos_sincronizacao_com_mes_aberto(api, changed):
    client, app, path = api
    _, account_id = setup(api)
    september = fixture("tx_v2_p1")["results"][0]
    september["date"] = "2026-09-18T03:00:00Z"
    september["amount"] = str(september["amount"])
    inject(app, transactions=[september])
    commit(client, sync(client))
    category = client.get("/api/money/categories").json()[0]["id"]
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET category_id=?,review_state='revisado'", (category,))
    url = "/api/rituals/months/2026-09"
    reviewed = client.post(
        url + "/review",
        json={"expected_revision": 0, "account_ids": [account_id], "invoice_ids": []},
    )
    assert reviewed.status_code == 200, reviewed.text
    closed = client.post(url + "/close", json={"expected_revision": 1})
    assert closed.status_code == 200, closed.text
    with closing(get_conn(path)) as con:
        frozen = con.execute(
            "SELECT snapshot_json FROM month_event WHERE to_state='fechado'"
        ).fetchone()[0]
    old_transactions = active(path)
    if changed:
        september = {**september, "id": "fake-new-september", "amount": "-200.00"}
    october = {**september, "id": "fake-october", "date": "2026-10-18T03:00:00Z"}
    inject(app, transactions=[september, october])
    result = client.post("/api/pluggy/sync", json={"force": True})
    assert result.status_code == 200, result.text
    previews = [client.get(f"/api/imports/{batch}").json() for batch in result.json()["batch_ids"]]
    opened = [p for p in previews if all(r["posted_on"].startswith("2026-10") for r in p["rows"])]
    assert len(opened) == 1, "O mês aberto precisa de um lote independente do fechado"
    commit(client, opened[0]["batch"]["id"])
    assert [r for r in active(path) if r["competence_month"] == "2026-09"] == old_transactions
    assert client.get(url).json() == closed.json()
    with closing(get_conn(path)) as con:
        assert (
            con.execute(
                "SELECT snapshot_json FROM month_event WHERE to_state='fechado'"
            ).fetchone()[0]
            == frozen
        )
        assert con.execute("SELECT snapshot_json FROM month_close").fetchone()[0] == frozen
    if changed:
        reopened = client.post(
            url + "/reopen",
            json={"expected_revision": 2, "reason": "Conferir sincronização sintética"},
        )
        assert reopened.status_code == 200, reopened.text
        for preview in previews:
            if preview not in opened:
                assert (
                    client.delete(f"/api/imports/{preview['batch']['id']}/preview").status_code
                    == 204
                )
        refreshed = client.post("/api/pluggy/sync", json={"force": True}).json()["batch_ids"]
        for batch in refreshed:
            if client.get(f"/api/imports/{batch}").json()["batch"]["state"] == "preview":
                commit(client, batch)
        assert len([r for r in active(path) if r["competence_month"] == "2026-09"]) == 2


@pytest.mark.parametrize("action", ["discard", "undo"], ids=["discard", "undo"])
def test_initial_history_is_retried_until_applied(api, action):
    client, app, path = api
    setup(api)
    old = {**fixture("tx_v2_p1")["results"][0], "date": "2026-03-18T03:00:00Z", "amount": "-157.90"}
    inject(app, transactions=[old])
    batch = sync(client)
    if action == "discard":
        assert client.delete(f"/api/imports/{batch}/preview").status_code == 204
    else:
        commit(client, batch)
        undo(client, batch)
    calls = inject(app, transactions=[old])
    retried = sync(client)
    assert (
        next(r for r in calls if r.url.path == "/v2/transactions").url.params["dateFrom"]
        == "2025-10-28"
    )
    commit(client, retried)
    assert active(path)[0]["posted_on"] == "2026-03-18"
    calls = inject(app, transactions=[])
    sync(client)
    assert (
        next(r for r in calls if r.url.path == "/v2/transactions").url.params["dateFrom"]
        == "2026-07-30"
    )


@pytest.mark.parametrize("action", ["discard", "undo"], ids=["discard", "undo"])
def test_initial_card_history_requires_every_bill(api, action):
    client, app, path = api
    setup(api, account_type="CREDIT")
    batches = card_round(client, app)
    commit(client, batches[0])
    if action == "discard":
        assert client.delete(f"/api/imports/{batches[1]}/preview").status_code == 204
    else:
        commit(client, batches[1])
        undo(client, batches[1])
    calls = inject(app, account_type="CREDIT", transactions=[])
    sync(client)
    assert (
        next(r for r in calls if r.url.path == "/v2/transactions").url.params["dateFrom"]
        == "2025-10-28"
    )


def test_complete_initial_card_history_switches_to_ninety_days(api):
    client, app, _ = api
    setup(api, account_type="CREDIT")
    for batch in card_round(client, app):
        commit(client, batch)
    calls = inject(app, account_type="CREDIT", transactions=[])
    sync(client)
    assert (
        next(r for r in calls if r.url.path == "/v2/transactions").url.params["dateFrom"]
        == "2026-07-30"
    )


def test_legacy_bill_id_reused_by_file_does_not_complete_initial_history(api):
    client, app, path = api
    _, account_id = setup(api, account_type="CREDIT")
    batches = card_round(client, app)
    commit(client, batches[0])
    assert client.delete(f"/api/imports/{batches[1]}/preview").status_code == 204
    with closing(get_conn(path)) as con, con:
        # Até a v52, a lista inicial podia apontar para um ID já ocupado por outro arquivo.
        # Reproduza a referência antiga sem reutilizar um ID protegido pela v53.
        file_id = batches[1] + 1
        con.execute(
            "INSERT INTO import_batch(id,account_id,file_sha256,display_name,format,"
            "parser_version,namespace,state) VALUES(?,?,?,'Arquivo sintético',"
            "'ofx','1','ofx:synthetic','committed')",
            (file_id, account_id, "b" * 64),
        )
        con.execute(
            "UPDATE pluggy_batch SET initial_batch_ids=? WHERE batch_id=?",
            (json.dumps([batches[0], file_id]), batches[0]),
        )
    calls = inject(app, account_type="CREDIT", transactions=[])
    sync(client)
    assert (
        next(r for r in calls if r.url.path == "/v2/transactions").url.params["dateFrom"]
        == "2025-10-28"
    )


@pytest.mark.parametrize(
    "today,expected",
    [
        (datetime(2026, 10, 31, 12, tzinfo=UTC), "2025-10-31"),
        (datetime(2024, 2, 29, 12, tzinfo=UTC), "2023-02-28"),
    ],
    ids=["oct31", "leap-day"],
)
def test_initial_window_respects_calendar_year(api, today, expected):
    from app.routers.pluggy import get_clock

    client, app, _ = api
    setup(api)
    calls = inject(app, transactions=[])
    app.dependency_overrides[get_clock] = lambda: lambda: today
    sync(client)
    assert (
        next(r for r in calls if r.url.path == "/v2/transactions").url.params["dateFrom"]
        == expected
    )


def test_pluggy_does_not_expand_mcp_contract_or_expose_vault_and_metadata(api, tmp_path, caplog):
    from mcp import Client

    from mcp_server.server import create_server

    client, app, path = api
    caplog.set_level(logging.INFO)
    setup(api)
    commit(client, sync(client))
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE settings SET mcp_enabled=1")
        con.execute(
            "UPDATE [transaction] SET review_state='revisado',"
            "category_id=(SELECT id FROM category LIMIT 1)"
        )
    snapshot = json.loads(Path("tests/mcp/snapshots/tools_list.json").read_text(encoding="utf-8"))
    from tests.mcp.proposal_args import proposal_arguments

    proposal_args = proposal_arguments(path)

    async def run():
        async with Client(
            create_server(path, tmp_path / "audit", now=lambda: datetime(2026, 10, 28, tzinfo=UTC))
        ) as mcp:
            tools = (await mcp.list_tools()).tools
            assert [
                t.model_dump(mode="json", by_alias=True, exclude_none=True) for t in tools
            ] == snapshot
            for tool in tools:
                fields = tool.input_schema["properties"]
                args = (
                    {"mes": "2026-10"}
                    if "mes" in fields
                    else {"inicio": "2026-10-19"}
                    if "inicio" in fields
                    else {}
                )
                result = await mcp.call_tool(tool.name, proposal_args.get(tool.name, args))
                assert not result.is_error, (tool.name, result.content)
                assert result.structured_content is not None
                text = result.model_dump_json()
                for marker in (
                    SECRET,
                    "fake-memory-key",
                    "fake-bank",
                    "fake-item",
                    "fake-old",
                    "external_id",
                    "source_missing",
                    "bank_updated_at",
                    "pluggy",
                ):
                    assert marker not in text
                if tool.name == "ficha_do_mes":
                    assert result.structured_content["fluxo"]["saidas_cents"] == 15790

    asyncio.run(run())
    audit = "".join(p.read_text(encoding="utf-8") for p in (tmp_path / "audit").glob("*.jsonl"))
    for marker in (SECRET, "fake-memory-key", "fake-bank", "fake-item", "fake-old"):
        assert marker not in audit
    for marker in (SECRET, "fake-memory-key"):
        assert marker not in caplog.text


def test_voided_duplicate_does_not_come_back_on_the_next_sync(api):
    client, _, path = api
    _, account = setup(api)
    first = sync(client)
    commit(client, first)
    (pluggy,) = active(path)
    body = {
        "account_id": account,
        "posted_on": pluggy["posted_on"],
        "amount_cents": pluggy["amount_cents"],
        "kind": pluggy["kind"],
        "description": f"{pluggy['description_original']} LTDA",
    }
    manual = client.post("/api/money/transactions", json=body).json()["transaction"]
    items = [{"transaction_id": t["id"], "expected_revision": 1} for t in (pluggy, manual)]
    decision = client.post(
        "/api/money/duplicates/decisions", json={"items": items, "keep_id": manual["id"]}
    )
    assert decision.status_code == 201, decision.text
    second = sync(client)
    commit(client, second)
    assert [t["id"] for t in active(path)] == [manual["id"]]
    # Desfeita a decisão, os dois lotes voltam a poder ser desfeitos, do mais novo ao mais antigo.
    decision_url = f"/api/money/duplicates/decisions/{decision.json()['id']}"
    assert client.delete(decision_url, headers={"X-TomorrowPath": "1"}).status_code == 204
    with closing(get_conn(path)) as con:
        rows = con.execute("SELECT batch_id, transaction_id FROM import_row ORDER BY batch_id")
        assert [tuple(row) for row in rows] == [(first, pluggy["id"]), (second, pluggy["id"])]
    undo(client, second)
    undo(client, first)
    assert [t["id"] for t in active(path)] == [manual["id"]]


def test_undoing_the_sync_of_a_voided_duplicate_lets_the_next_one_ask_again(api):
    client, _, path = api
    _, account = setup(api)
    batch = sync(client)
    commit(client, batch)
    (pluggy,) = active(path)
    body = {key: pluggy[key] for key in ("posted_on", "amount_cents", "kind")}
    body |= {"account_id": account, "description": f"{pluggy['description_original']} LTDA"}
    manual = client.post("/api/money/transactions", json=body).json()["transaction"]
    items = [{"transaction_id": t["id"], "expected_revision": 1} for t in (pluggy, manual)]
    client.post("/api/money/duplicates/decisions", json={"items": items, "keep_id": manual["id"]})
    undo(client, batch)
    assert client.get("/api/money/duplicates").json()["decided"][0]["ended"] is True
    commit(client, sync(client))
    assert len(active(path)) == 2
