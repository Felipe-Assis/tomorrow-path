"""Entradas malformadas e limites de privacidade, com conteúdo sintético."""

import asyncio
import json
from contextlib import closing

import pytest
from mcp import Client

from app.db import get_conn
from tests.mcp.test_server import database as synthetic_database

database = synthetic_database


@pytest.mark.parametrize("state", ["missing", "newer", "older"], ids=["missing", "newer", "older"])
def test_database_errors_are_safe(database, tmp_path, state):
    from mcp_server.server import BUSY, MISSING, NEWER, create_server

    if state == "missing":
        database = tmp_path / "absent.db"
        expected = MISSING
    else:
        with closing(get_conn(database)) as con:
            con.execute(f"PRAGMA user_version={999 if state == 'newer' else 1}")
        expected = NEWER if state == "newer" else BUSY

    async def run():
        async with Client(create_server(database, tmp_path / "logs")) as client:
            result = await client.call_tool("fluxo_do_mes", {"mes": "2026-10"})
            assert result.is_error
            assert result.content[0].text == expected
            assert str(tmp_path) not in result.content[0].text

    asyncio.run(run())


def test_four_digit_identifiers_are_masked():
    from mcp_server.privacy import mask_description

    assert "1234" not in mask_description("LOJA 1234")


def test_agenda_capacity_matches_today_without_exposing_sleep(database, tmp_path):
    from datetime import date

    from app.services.time.sleep import today_snapshot
    from mcp_server.server import create_server

    with closing(get_conn(database)) as con:
        con.execute(
            "UPDATE settings SET mcp_enabled=1,sleep_enabled=1,sleep_window=?",
            (json.dumps({"0": {"wake": "08:00", "bed": "22:00"}}),),
        )
        con.commit()
        expected = today_snapshot(con, date(2026, 10, 26)).capacity.model_dump(mode="json")

    async def run():
        async with Client(create_server(database, tmp_path / "logs")) as client:
            result = await client.call_tool("agenda_do_dia", {"data": "2026-10-26"})
            assert not result.is_error
            assert result.structured_content["capacidade"] == expected
            assert "sleep" not in json.dumps(result.structured_content)

    asyncio.run(run())


def test_room_cache_respects_selected_reader(database, tmp_path):
    from datetime import UTC, datetime

    from mcp_server.server import create_server
    from tests.test_rooms_summary import example

    with closing(get_conn(database)) as con:
        con.execute("UPDATE settings SET mcp_enabled=1,reading_reader_id=2")
        payload = example()
        payload["now"][0]["title"] = "OTHER_READER_SENTINEL"
        con.execute(
            "INSERT INTO room_summary_cache(room,reader_key,year,schema_version,generated_at,"
            "fetched_at,payload,last_attempt_at) VALUES('reading','1',2026,1,?,?,?,?)",
            (
                "2026-10-26T12:00:00Z",
                "2026-10-26T12:00:00Z",
                json.dumps(payload),
                "2026-10-26T12:00:00Z",
            ),
        )
        con.commit()

    async def run():
        async with Client(
            create_server(
                database, tmp_path / "logs", now=lambda: datetime(2026, 10, 26, tzinfo=UTC)
            )
        ) as client:
            result = await client.call_tool("salas_agora")
            assert not result.is_error
            assert "OTHER_READER_SENTINEL" not in json.dumps(result.structured_content)

    asyncio.run(run())


def test_bad_sdk_input_does_not_echo_private_text(database, tmp_path):
    from mcp_server.server import create_server

    async def run():
        async with Client(create_server(database, tmp_path / "logs")) as client:
            result = await client.call_tool(
                "lancamentos", {"mes": "2026-10", "limite": "PRIVATE_SENTINEL"}
            )
            assert result.is_error
            assert "PRIVATE_SENTINEL" not in str(result.content)

    asyncio.run(run())
    records = list((tmp_path / "logs").glob("*.jsonl"))
    assert len(records) == 1
    assert json.loads(records[0].read_text(encoding="utf-8"))["resultado"] == "erro"


def test_unused_arguments_never_enter_audit(database, tmp_path):
    from mcp_server.server import create_server

    with closing(get_conn(database)) as con:
        con.execute("UPDATE settings SET mcp_enabled=1")
        con.commit()

    async def run():
        async with Client(create_server(database, tmp_path / "logs")) as client:
            result = await client.call_tool("habitos", {"mes": "PRIVATE_SENTINEL"})
            assert result.is_error

    asyncio.run(run())
    text = next((tmp_path / "logs").glob("*.jsonl")).read_text(encoding="utf-8")
    assert "PRIVATE_SENTINEL" not in text


def test_card_filter_does_not_return_another_card(database, tmp_path):
    from mcp_server.server import create_server

    with closing(get_conn(database)) as con:
        con.execute("UPDATE settings SET mcp_enabled=1")
        for name, amount in (("Cartão A", 10000), ("Cartão B", 20000)):
            account = con.execute(
                "INSERT INTO account(name,kind,opening_date) VALUES(?,'cartao','2026-01-01')",
                (name,),
            ).lastrowid
            con.execute(
                "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,"
                "statement_status,informed_total_cents)"
                " VALUES(?,'2026-10','2026-10-24','2026-11-01','aberta',?)",
                (account, amount),
            )
        con.commit()

    async def run():
        async with Client(create_server(database, tmp_path / "logs")) as client:
            result = await client.call_tool("fatura_atual", {"cartao": "Cartão A"})
            assert not result.is_error
            assert [item["total_cents"] for item in result.structured_content["faturas"]] == [10000]

    asyncio.run(run())
