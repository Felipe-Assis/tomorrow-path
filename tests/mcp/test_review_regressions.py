"""Regressões da revisão V-4: dados sintéticos, relógio fixo e banco descartável."""

import asyncio
from contextlib import closing
from datetime import UTC, date, datetime

import pytest
from mcp import Client

from app.db import get_conn
from tests.mcp.test_server import database as synthetic_database

database = synthetic_database
NOW = datetime(2026, 10, 29, 1, tzinfo=UTC)  # Ainda quarta-feira, 28/10, em São Paulo.


@pytest.fixture
def populated(database):
    with closing(get_conn(database)) as conn, conn:
        conn.execute("UPDATE settings SET mcp_enabled=1")
        conn.execute(
            "INSERT INTO account(name,kind,opening_date,closing_day,due_day)"
            " VALUES('Cartão sintético 9876 0000 1111 2222 3333','cartao','2026-01-01',29,1)"
        )
        conn.execute("INSERT INTO category(name,type) VALUES('Categoria sintética','despesa')")
    return database


def entry(conn, key, amount, state="revisado", description="LOJA SINTÉTICA", day="2026-10-26"):
    conn.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,category_id,review_state,source,content_key)"
        " VALUES(1,?,'2026-10',?,'despesa',?,?,1,?,'manual',?)",
        (day, -amount, description, description, state, key),
    )


def test_week_invoice_names_never_expose_card_identifiers(populated, tmp_path):
    from mcp_server.server import create_server

    with closing(get_conn(populated)) as conn, conn:
        conn.execute(
            "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,"
            "statement_status,informed_total_cents)"
            " VALUES(1,'2026-10','2026-10-29','2026-11-01','aberta',12345)"
        )

    async def run():
        async with Client(create_server(populated, tmp_path / "logs", now=lambda: NOW)) as client:
            result = await client.call_tool("ficha_da_semana", {"inicio": "2026-10-26"})
            assert not result.is_error
            serialized = result.model_dump_json(by_alias=True)
            for forbidden in ("Cartão sintético", "9876", "0000 1111 2222 3333"):
                assert forbidden not in serialized
            dues = result.structured_content["upcoming"]
            due = next(item for item in dues if item["kind"] == "fatura_vence")
            assert due["name"] == "Fatura do cartão"
            assert (due["on"], due["amount_cents"]) == ("2026-11-01", 12345)
            assert due["amount_formatado"] == "R$ 123,45"

    asyncio.run(run())


@pytest.mark.parametrize("prefix", ["PIX ", "PAG*", "TED "], ids=["pix", "pag", "ted"])
@pytest.mark.parametrize("linebreak", ["\n", "\r\n"], ids=["lf", "crlf"])
def test_multiline_person_is_masked_in_entire_tool_response(populated, tmp_path, prefix, linebreak):
    from mcp_server.privacy import mask_description
    from mcp_server.server import create_server

    description = prefix + "PESSOA" + linebreak + "SINTÉTICA"
    with closing(get_conn(populated)) as conn, conn:
        entry(conn, "multiline", 10000, description=description)

    async def run():
        async with Client(create_server(populated, tmp_path / "logs", now=lambda: NOW)) as client:
            result = await client.call_tool("lancamentos", {"mes": "2026-10"})
            assert not result.is_error
            serialized = result.model_dump_json(by_alias=True)
            assert "SINTÉTICA" not in serialized
            assert "SINTÉTICA" not in mask_description(description)
            [transaction] = result.structured_content["lancamentos"]
            assert transaction["descricao"] == prefix + "[PESSOA]"
            assert transaction["valor_cents"] == -10000

    asyncio.run(run())


@pytest.mark.parametrize("confirmed", [0, 5000], ids=["pending", "mixed"])
@pytest.mark.parametrize(
    "tool", ["gastos_por_categoria", "ficha_do_mes"], ids=["categories", "month"]
)
def test_category_pending_is_distinct_from_confirmed(populated, tmp_path, confirmed, tool):
    from mcp_server.server import create_server

    with closing(get_conn(populated)) as conn, conn:
        entry(conn, "pending", 10000, "pendente")
        if confirmed:
            entry(conn, "confirmed", confirmed)

    async def run():
        async with Client(create_server(populated, tmp_path / "logs", now=lambda: NOW)) as client:
            result = await client.call_tool(tool, {"mes": "2026-10"})
            assert not result.is_error
            [category] = result.structured_content["categorias"]
            assert category["pendente_cents"] == 10000
            assert category["total_cents"] == confirmed
            assert category["pendente_formatado"] == "R$ 100,00"
            assert category["total_formatado"] == ("R$ 50,00" if confirmed else "R$ 0,00")

    asyncio.run(run())


def test_category_schema_explains_confirmed_and_pending_totals(database, tmp_path):
    from mcp_server.server import create_server

    async def run():
        async with Client(create_server(database, tmp_path / "logs")) as client:
            for tool in (await client.list_tools()).tools:
                if tool.name not in ("gastos_por_categoria", "ficha_do_mes"):
                    continue
                schema = tool.output_schema
                items = schema["properties"]["categorias"]["items"]
                if "$ref" in items:
                    items = schema["$defs"][items["$ref"].rsplit("/", 1)[-1]]
                properties = items["properties"]
                assert (
                    properties["total_cents"]["description"]
                    == "Saídas revisadas, sem incluir valores pendentes."
                )
                assert properties["pendente_cents"]["type"] == "integer"

    asyncio.run(run())


@pytest.mark.parametrize(
    "field",
    ["upcoming", "over_limit", "habits", "goals", "spent_cents"],
    ids=["dues", "limits", "habits", "goals", "money"],
)
def test_week_uses_local_query_date_across_month_boundary(populated, tmp_path, field):
    from app.services.rituals.week import build_sheet
    from app.services.time.habits import create_habit
    from mcp_server.server import create_server

    start, today = date(2026, 10, 26), date(2026, 10, 28)
    with closing(get_conn(populated)) as conn:
        create_habit(
            conn, {"name": "Hábito sintético", "frequency_n": 1, "frequency_days": 1}, start
        )
        with conn:
            conn.execute(
                "INSERT INTO pause(habit_id,start_date,created_at,updated_at)"
                " VALUES(1,'2026-10-29','2026-10-26T12:00:00Z','2026-10-26T12:00:00Z')"
            )
            conn.execute("INSERT INTO life_area(name) VALUES('Área sintética')")
            conn.execute(
                "INSERT INTO goal(area_id,title,unit,target,initial_value,tolerance,start_date,"
                "due_date,remaining_minutes)"
                " VALUES(1,'Meta sintética','livro','7','0','0','2026-10-26','2026-11-01',60)"
            )
            entry(conn, "current", 10000)
            entry(conn, "future", 5000, day="2026-10-31")
            conn.execute(
                "INSERT INTO monthly_limit(category_id,month,limit_cents)"
                " VALUES(1,'2026-10',5000),(1,'2026-11',20000)"
            )
        expected = build_sheet(conn, start, today, None).model_dump(mode="json")[field]
        wrong = build_sheet(conn, start, date(2026, 11, 1), None).model_dump(mode="json")[field]
        # A fixture precisa distinguir as referências, inclusive ritmo e pausa do hábito.
        assert expected != wrong

    async def run():
        async with Client(create_server(populated, tmp_path / "logs", now=lambda: NOW)) as client:
            result = await client.call_tool("ficha_da_semana", {"inicio": start.isoformat()})
            assert not result.is_error
            actual = result.structured_content[field]
            if isinstance(actual, list):
                # Formatação monetária acrescentada pela borda não muda os cálculos da tela.
                actual = [
                    {k: v for k, v in item.items() if not k.endswith("_formatado")}
                    for item in actual
                ]
            if field == "upcoming":
                actual = [{k: v for k, v in item.items() if k != "name"} for item in actual]
                expected_without_names = [
                    {k: v for k, v in item.items() if k != "name"} for item in expected
                ]
                assert actual == expected_without_names
            else:
                assert actual == expected

    asyncio.run(run())
