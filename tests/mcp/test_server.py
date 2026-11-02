"""Contrato MCP com banco e textos sintéticos, sem rede ou cofre real."""

import asyncio
import hashlib
import json
import sqlite3
import sys
from contextlib import closing
from datetime import date
from pathlib import Path

import pytest
from mcp import Client
from mcp.client.stdio import StdioServerParameters

from app.db import get_conn, init_db


@pytest.fixture
def database(tmp_path):
    path = tmp_path / "synthetic.db"
    init_db(path)
    return path


def test_read_only_and_default_off(database):
    from mcp_server.server import open_database

    with closing(open_database(database)) as con:
        assert con.execute("PRAGMA query_only").fetchone()[0] == 1
        with pytest.raises(sqlite3.OperationalError):
            con.execute("INSERT INTO life_area(name) VALUES('Sintética')")
        assert con.execute("SELECT mcp_enabled FROM settings").fetchone()[0] == 0


def test_contract_snapshot_and_opt_in(database, tmp_path):
    from mcp_server.server import create_server

    async def run():
        async with Client(create_server(database, tmp_path / "logs")) as client:
            tools = await client.list_tools()
            actual = [
                tool.model_dump(mode="json", by_alias=True, exclude_none=True)
                for tool in tools.tools
            ]
            expected = json.loads(
                (Path(__file__).parent / "snapshots/tools_list.json").read_text(encoding="utf-8")
            )
            assert actual == expected
            # G-2 tipa apenas os eventos das agendas; as demais definições continuam fixas.
            assert hashlib.sha256(json.dumps(actual[:13], sort_keys=True).encode()).hexdigest() == (
                "7951a915d530142267c4198ed99b09463c4dbe168fa78c27245b4fc4b874b69a"
            )
            assert len(actual) == 16
            assert {tool["name"] for tool in actual[13:]} == {
                "propor_tarefa",
                "propor_partes_da_meta",
                "propor_categoria",
            }
            # Revisão I1: só os alvos das três propostas passam a aceitar nome ou ID.
            for tool, field in zip(
                actual[13:], ("area_id", "meta_id", "categoria_id"), strict=True
            ):
                target = tool["inputSchema"]["properties"][field]
                if field == "area_id":
                    target = target["anyOf"][0]
                assert {choice["type"] for choice in target["anyOf"]} == {"integer", "string"}
            for tool in actual[:13]:
                assert tool["annotations"]["readOnlyHint"] is True
                assert tool["annotations"]["openWorldHint"] is False
                assert tool["outputSchema"]
                assert tool["outputSchema"].get("properties")
            result = await client.call_tool("fluxo_do_mes", {"mes": "2026-10"})
            assert result.is_error
            with closing(get_conn(database)) as con:
                con.execute("UPDATE settings SET mcp_enabled=1")
                con.commit()
            result = await client.call_tool("fluxo_do_mes", {"mes": "2026-10"})
            assert not result.is_error
            assert result.structured_content["motivo"] == "sem lançamentos importados em 2026-10"
            assert {p.name for p in (await client.list_prompts()).prompts} == {
                "revisao_da_semana",
                "revisao_do_mes",
                "dividir_meta",
            }

    asyncio.run(run())


def test_sheets_match_screen_without_private_fields(database):
    from app.services.money.limits import month_limits
    from app.services.rituals.week import build_sheet
    from core.reviews.sheets import month_sheet, week_sheet

    with closing(get_conn(database)) as con:
        start = date(2026, 10, 19)
        today = date(2026, 10, 25)
        weekly = week_sheet(con, start, today=today)
        assert weekly["done_count"] == build_sheet(con, start, date(2026, 10, 25), None).done_count
        assert (
            month_sheet(con, "2026-10", today=today)["fluxo"]
            == month_limits(con, "2026-10").flow.model_dump()
        )
        text = json.dumps(weekly) + json.dumps(month_sheet(con, "2026-10", today=today))
        for forbidden in ("sleep", "night", "answers", "diary", "mood", "pluggy", "lastfm"):
            assert forbidden not in text


def test_masking():
    from mcp_server.privacy import mask_description

    assert mask_description("PIX MARIA SILVA 99999999") == "PIX [PESSOA]"
    value = mask_description("LOJA PARC 03/10 teste@example.com 123.456.789-00 +55 21 99999-9999")
    assert "@" not in value
    assert "123" not in value
    assert "9999" not in value
    assert "03/10" not in value


def test_audit_failure_refuses_data(database, tmp_path, monkeypatch):
    from mcp_server.server import create_server

    with closing(get_conn(database)) as con:
        con.execute("UPDATE settings SET mcp_enabled=1")
        con.commit()
    blocker = tmp_path / "not_a_directory"
    blocker.write_text("synthetic")

    async def run():
        async with Client(create_server(database, blocker)) as client:
            result = await client.call_tool("fluxo_do_mes", {"mes": "2026-10"})
            assert result.is_error
            assert not result.structured_content

    asyncio.run(run())


def test_all_tools_and_audit_without_content(database, tmp_path, caplog):
    from datetime import UTC, datetime

    from mcp_server.server import create_server

    with closing(get_conn(database)) as con:
        con.execute("UPDATE settings SET mcp_enabled=1")
        con.execute(
            "INSERT INTO account(name,kind,opening_date)"
            " VALUES('Sintética','corrente','2026-01-01')"
        )
        con.execute("INSERT INTO category(name,type) VALUES('Restaurantes','despesa')")
        con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
            "description_original,description_normalized,category_id,review_state,source,content_key)"
            " VALUES(1,'2026-10-20','2026-10',-81240,'despesa','PIX MARIA SILVA 99999999',"
            "'PIX MARIA SILVA',1,'revisado','manual','sintetico')"
        )
        con.execute(
            "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,statement_status)"
            " VALUES(1,'2026-10','2026-10-24','2026-11-01','aberta')"
        )
        con.commit()

    async def run():
        server = create_server(
            database, tmp_path / "logs", now=lambda: datetime(2026, 10, 26, tzinfo=UTC)
        )
        async with Client(server) as client:
            for tool in (await client.list_tools()).tools:
                if tool.name.startswith("propor_"):
                    continue
                args = (
                    {"mes": "2026-10"}
                    if "mes" in tool.input_schema["properties"]
                    else {"inicio": "2026-10-19"}
                    if "inicio" in tool.input_schema["properties"]
                    else {}
                )
                result = await client.call_tool(tool.name, args)
                assert not result.is_error, (tool.name, result.content)
                assert result.structured_content is not None
                text = json.dumps(result.structured_content)
                assert "MARIA" not in text
                assert "99999999" not in text
                assert "account_id" not in text
                assert "description_original" not in text
                if tool.name == "gastos_por_categoria":
                    assert result.structured_content["categorias"][0]["total_cents"] == 81240
                if tool.name == "fluxo_do_mes":
                    assert result.structured_content["fluxo"]["saidas_cents"] == 81240
                if tool.name == "ficha_do_mes":
                    assert result.structured_content["categorias"][0]["total_cents"] == 81240
                    assert "metas" in result.structured_content
            bad = await client.call_tool("fluxo_do_mes", {"mes": "2026-99"})
            assert bad.is_error
            assert "Mês inválido" in bad.content[0].text
            bad = await client.call_tool("lancamentos", {"mes": "2026-10", "limite": 51})
            assert bad.is_error

    asyncio.run(run())
    records = list((tmp_path / "logs").glob("*.jsonl"))
    assert len(records) == 1
    lines = records[0].read_text(encoding="utf-8").splitlines()
    assert len(lines) == 15
    for line in lines:
        record = json.loads(line)
        assert set(record) == {
            "ts",
            "ferramenta",
            "argumentos",
            "itens",
            "bytes",
            "ms",
            "resultado",
            "origem",
            "sha256",
        }
        assert len(record["sha256"]) == 64
        assert not any(value in line for value in ("81240", "MARIA", "PIX", "Restaurantes"))
    assert "MARIA" not in caplog.text
    assert "81240" not in caplog.text


def test_stdio_sdk_roundtrip(database, tmp_path):
    with closing(get_conn(database)) as con:
        con.execute("UPDATE settings SET mcp_enabled=1")
        con.commit()

    async def run():
        params = StdioServerParameters(
            command=sys.executable,
            args=["-m", "mcp_server"],
            env={"TOMORROW_PATH_APP_DB_PATH": str(database), "LOCALAPPDATA": str(tmp_path)},
        )
        async with Client(params) as client:
            assert len((await client.list_tools()).tools) == 16
            result = await client.call_tool("fluxo_do_mes", {"mes": "2026-10"})
            assert not result.is_error

    asyncio.run(run())


def test_server_sources_do_not_import_network_or_vault():
    import ast

    for path in Path("mcp_server").rglob("*.py"):
        for node in ast.walk(ast.parse(path.read_text(encoding="utf-8"))):
            if isinstance(node, ast.Import):
                assert all(n.name.split(".")[0] not in {"httpx", "keyring"} for n in node.names)
            if isinstance(node, ast.ImportFrom):
                assert (node.module or "").split(".")[0] not in {"httpx", "keyring"}


def test_upgrade_preserves_preferences(tmp_path):
    from app.db import _MIGRATIONS

    path = tmp_path / "upgrade.db"
    migrations = [(n, file.read_text(encoding="utf-8")) for n, file in _MIGRATIONS]
    init_db(path, migrations=migrations[:-1])
    with closing(get_conn(path)) as con:
        con.execute("UPDATE settings SET reading_reader_id=7")
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        assert tuple(
            con.execute("SELECT reading_reader_id,mcp_enabled FROM settings").fetchone()
        ) == (7, 0)
