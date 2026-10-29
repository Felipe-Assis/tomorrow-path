"""Propostas sintéticas: arquivo antes do toque, banco só depois da confirmação."""

import asyncio
import json
import sqlite3
from contextlib import closing

import pytest
from mcp import Client

from app.db import _MIGRATIONS, get_conn, init_db
from mcp_server.server import create_server, open_database
from tests.test_money_api import HEADERS, STEAM
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
NAMES = {"propor_tarefa", "propor_partes_da_meta", "propor_categoria"}
TASK = {"titulo": "Tarefa proposta sintética", "data": "2026-10-28", "duracao_min": 30}


def call(db_path, name, args, *, origin="sob_demanda"):
    async def run():
        async with Client(create_server(db_path, db_path.parent / "logs", origin=origin)) as mcp:
            return await mcp.call_tool(name, args)

    return asyncio.run(run())


def enable(db_path):
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE settings SET mcp_enabled=1")


def proposals(client, kind="tarefa", **params):
    result = client.get("/api/review-proposals", params={"kind": kind, **params})
    assert result.status_code == 200, result.text
    assert result.headers["cache-control"] == "no-store"
    return result.json()


def decide(client, item, action="apply", headers=HEADERS):
    return client.post(
        f"/api/review-proposals/{item['id']}/{action}",
        json={"digest": item["digest"]},
        headers=headers,
    )


def test_three_tools_require_interaction_and_leave_database_read_only(client, db_path, caplog):
    enable(db_path)

    async def inspect():
        async with Client(create_server(db_path, db_path.parent / "logs")) as mcp:
            tools = (await mcp.list_tools()).tools
            added = [t.model_dump(mode="json", by_alias=True) for t in tools if t.name in NAMES]
            assert {t["name"] for t in added} == NAMES
            for tool in added:
                assert tool["_meta"]["anthropic/requiresUserInteraction"] is True
                assert tool["annotations"]["readOnlyHint"] is False
                assert tool["annotations"]["openWorldHint"] is False
                assert tool["outputSchema"]

    asyncio.run(inspect())
    with closing(get_conn(db_path)) as con:
        before = list(con.iterdump())
    result = call(db_path, "propor_tarefa", TASK)
    assert not result.is_error, result.content
    assert set(result.structured_content) == {"id", "status"}
    assert result.structured_content["status"] == "proposta"
    with closing(open_database(db_path)) as con:
        assert list(con.iterdump()) == before
        with pytest.raises(sqlite3.OperationalError):
            con.execute("INSERT INTO life_area(name) VALUES('Sintética')")
    files = list((db_path.parent / "revisoes/caixa-de-entrada/propostas").glob("*.json"))
    assert len(files) == 1
    items = proposals(client)
    assert items[0]["titulo"] == TASK["titulo"]
    assert TASK["titulo"] not in caplog.text
    assert TASK["titulo"] not in next((db_path.parent / "logs").glob("*.jsonl")).read_text()


def test_task_only_applies_after_touch_and_once_even_if_file_remains(client, db_path, monkeypatch):
    enable(db_path)
    assert not call(db_path, "propor_tarefa", TASK).is_error
    item = proposals(client)[0]
    assert client.get("/api/time/tasks").json()["total"] == 0
    assert decide(client, item, headers={}).status_code == 403
    wrong = {**item, "digest": "0" * 64}
    assert decide(client, wrong).status_code == 409
    from pathlib import Path

    replace = Path.replace

    def unavailable_archive(path, target):
        if str(target).endswith(".aplicada.json"):
            raise OSError("Sintético: arquivo em uso")
        return replace(path, target)

    monkeypatch.setattr(Path, "replace", unavailable_archive)
    assert decide(client, item).status_code == 200
    assert decide(client, item).status_code == 409
    saved = client.get("/api/time/tasks").json()
    assert saved["total"] == 1
    assert saved["items"][0]["title"] == TASK["titulo"]
    assert saved["items"][0]["estimate_min"] == 30
    assert proposals(client) == []
    assert (db_path.parent / f"revisoes/caixa-de-entrada/propostas/{item['id']}.json").exists()


def test_discard_never_writes_domain(client, db_path):
    enable(db_path)
    assert not call(db_path, "propor_tarefa", TASK).is_error
    item = proposals(client)[0]
    with closing(get_conn(db_path)) as con:
        before = list(con.iterdump())
    assert decide(client, item, "discard").status_code == 200
    assert proposals(client) == []
    with closing(get_conn(db_path)) as con:
        assert list(con.iterdump()) == before


@pytest.mark.parametrize("case", ["off", "scheduled", "invalid"], ids=["off", "job", "bad"])
def test_refused_proposals_leave_no_file(client, db_path, case, caplog):
    if case != "off":
        enable(db_path)
    args = {**TASK, "duracao_min": True} if case == "invalid" else TASK
    result = call(
        db_path, "propor_tarefa", args, origin="agendada" if case == "scheduled" else "sob_demanda"
    )
    assert result.is_error
    assert not (db_path.parent / "revisoes/caixa-de-entrada/propostas").exists()
    assert TASK["titulo"] not in str(result.content) + caplog.text


def category_setup(client):
    client.post(
        "/api/money/accounts",
        json={"name": "Conta sintética", "kind": "corrente", "opening_date": "2026-01-01"},
        headers=HEADERS,
    )
    category = client.post(
        "/api/money/categories",
        json={"name": "Lazer sintético", "type": "despesa"},
        headers=HEADERS,
    ).json()
    tx = client.post("/api/money/transactions", json=STEAM, headers=HEADERS).json()
    return category["id"], tx


def test_category_applies_only_exact_unclassified_batch(client, db_path):
    enable(db_path)
    category, _ = category_setup(client)
    result = call(
        db_path,
        "propor_categoria",
        {
            "mes": "2026-10",
            "categoria_id": category,
            "descricao": "STEAMGAMES.COM",
            "data": "2026-10-20",
            "valor_cents": -10915,
        },
    )
    assert not result.is_error, result.content
    assert "transaction" not in json.dumps(result.structured_content)
    item = proposals(client, "categoria", month="2026-10")[0]
    assert item["quantidade"] == 1
    assert decide(client, item).status_code == 200
    with closing(get_conn(db_path)) as con:
        row = con.execute(
            "SELECT category_id,category_source,category_automatic,review_state FROM [transaction]"
        ).fetchone()
        assert tuple(row) == (category, "manual", 0, "pendente")


@pytest.mark.parametrize(
    "change", ["category", "new", "revision", "closed"], ids=["cat", "new", "rev", "closed"]
)
def test_category_changed_batch_or_closed_month_rejected(client, db_path, change):
    enable(db_path)
    category, _ = category_setup(client)
    assert not call(
        db_path,
        "propor_categoria",
        {"mes": "2026-10", "categoria_id": category, "descricao": "STEAMGAMES.COM"},
    ).is_error
    item = proposals(client, "categoria", month="2026-10")[0]
    with closing(get_conn(db_path)) as con, con:
        if change == "category":
            con.execute("UPDATE [transaction] SET category_id=?,revision=revision+1", (category,))
        elif change == "new":
            client.post(
                "/api/money/transactions",
                json={**STEAM, "posted_on": "2026-10-21"},
                headers=HEADERS,
            )
        elif change == "closed":
            con.execute(
                "INSERT INTO month_close(month,state,revision) VALUES('2026-10','fechado',1)"
            )
        else:
            con.execute("UPDATE [transaction] SET revision=revision+1")
    with closing(get_conn(db_path)) as con:
        before = list(con.iterdump())
    assert decide(client, item).status_code == 409
    with closing(get_conn(db_path)) as con:
        assert list(con.iterdump()) == before


def test_upgrade_preserves_existing_data_and_exports_receipt(tmp_path):
    version = next(n for n, path in _MIGRATIONS if path.name == "review_proposals.sql")
    path = tmp_path / "upgrade.db"
    init_db(
        path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    )
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE settings SET revision=9")
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT revision FROM settings").fetchone()[0] == 9
        assert con.execute("SELECT count(*) FROM proposal_application").fetchone()[0] == 0
        assert not con.execute("PRAGMA foreign_key_check").fetchall()
    from app.services.money.exports import EXPORT_TABLES

    assert "proposal_application" in EXPORT_TABLES


def goal_setup(client, unit="item"):
    area = client.post(
        "/api/goals/areas", json={"name": "Estudo sintético"}, headers=HEADERS
    ).json()
    goal = client.post(
        "/api/goals",
        json={
            "title": "Curso sintético",
            "area_id": area["id"],
            "unit": unit,
            "target": "5",
            "initial_value": "0",
            "start_date": "2026-10-01",
            "remaining_minutes": 120,
        },
        headers=HEADERS,
    )
    assert goal.status_code == 201, goal.text
    identifier = goal.json()["id"]
    client.post(
        f"/api/goals/{identifier}/milestones",
        json={"title": "Etapa já existente", "position": 4},
        headers=HEADERS,
    )
    return identifier


def test_goal_parts_append_preserve_existing_and_reject_changed_goal(client, db_path):
    enable(db_path)
    identifier = goal_setup(client)
    args = {
        "meta_id": identifier,
        "partes": [{"titulo": "Etapa proposta", "target": "3", "data": "2026-11-01"}],
    }
    assert not call(db_path, "propor_partes_da_meta", args).is_error
    item = proposals(client, "partes_da_meta", goal_id=identifier)[0]
    assert proposals(client, "partes_da_meta", goal_id=identifier + 1) == []
    assert decide(client, item).status_code == 200
    steps = client.get(f"/api/goals/{identifier}").json()["milestones"]
    assert [s["title"] for s in steps] == ["Etapa já existente", "Etapa proposta"]
    assert steps[1]["position"] == 5
    assert steps[1]["target"] == "3"
    assert not call(db_path, "propor_partes_da_meta", args).is_error
    item = proposals(client, "partes_da_meta", goal_id=identifier)[0]
    client.post(
        f"/api/goals/{identifier}/milestones", json={"title": "Nova etapa manual"}, headers=HEADERS
    )
    assert decide(client, item).status_code == 409


def test_malformed_file_is_safe_and_path_input_never_escapes(client, db_path, caplog):
    enable(db_path)
    assert not call(db_path, "propor_tarefa", TASK).is_error
    file = next((db_path.parent / "revisoes/caixa-de-entrada/propostas").glob("*.json"))
    file.write_text('{"titulo": "PRIVATE_SENTINEL"', encoding="utf-8")
    response = client.get("/api/review-proposals?kind=tarefa")
    assert response.status_code == 503
    assert "PRIVATE_SENTINEL" not in response.text + caplog.text
    assert (
        client.post(
            "/api/review-proposals/bad:filename/apply", headers=HEADERS, json={"digest": "0" * 64}
        ).status_code
        == 422
    )


def test_inbox_symlink_rejected_before_write(client, db_path, tmp_path):
    enable(db_path)
    outside = tmp_path / "outside"
    outside.mkdir()
    root = db_path.parent / "revisoes"
    try:
        root.symlink_to(outside, target_is_directory=True)
    except OSError:
        pytest.skip("Criação de symlink indisponível neste Windows.")
    result = call(db_path, "propor_tarefa", TASK)
    assert result.is_error
    assert list(outside.iterdir()) == []


def test_receipt_failure_rolls_back_domain_and_allows_retry(client, db_path):
    enable(db_path)
    assert not call(db_path, "propor_tarefa", TASK).is_error
    item = proposals(client)[0]
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "CREATE TRIGGER receipt_failure BEFORE INSERT ON proposal_application "
            "BEGIN SELECT RAISE(ABORT,'synthetic'); END"
        )
    assert decide(client, item).status_code == 503
    with closing(get_conn(db_path)) as con, con:
        assert con.execute("SELECT count(*) FROM task").fetchone()[0] == 0
        assert con.execute("SELECT count(*) FROM proposal_application").fetchone()[0] == 0
        con.execute("DROP TRIGGER receipt_failure")
    assert decide(client, item).status_code == 200


def test_stale_category_proposal_does_not_invent_zero_count(client, db_path):
    enable(db_path)
    category, _ = category_setup(client)
    assert not call(
        db_path,
        "propor_categoria",
        {"mes": "2026-10", "categoria_id": category, "descricao": "STEAMGAMES.COM"},
    ).is_error
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")
    item = proposals(client, "categoria", month="2026-10")[0]
    assert item["quantidade"] is None
    assert item["aplicavel"] is False


def test_money_parts_use_integer_cents_and_show_reais(client, db_path):
    enable(db_path)
    identifier = goal_setup(client, "BRL")
    args = {"meta_id": identifier, "partes": [{"titulo": "Etapa sintética", "target": "10.5"}]}
    assert call(db_path, "propor_partes_da_meta", args).is_error
    assert proposals(client, "partes_da_meta", goal_id=identifier) == []
    args["partes"][0]["target"] = "10915"
    assert not call(db_path, "propor_partes_da_meta", args).is_error
    item = proposals(client, "partes_da_meta", goal_id=identifier)[0]
    assert item["payload"]["partes"][0]["target"] == "10915"
    assert item["unidade"] == "BRL"
    assert decide(client, item).status_code == 200
    with closing(get_conn(db_path)) as con:
        row = con.execute("SELECT target,typeof(target) FROM milestone ORDER BY id DESC").fetchone()
        assert tuple(row) == (10915, "integer")


@pytest.mark.parametrize(
    "argument", ["extra", "date", "title", "minutes"], ids=["extra", "date", "title", "min"]
)
def test_invalid_proposal_fields_never_echo_or_write(client, db_path, argument, caplog):
    enable(db_path)
    fields = {
        "extra": {"arbitrary": "PRIVATE_SENTINEL"},
        "date": {"data": "PRIVATE_SENTINEL"},
        "title": {"titulo": " "},
        "minutes": {"duracao_min": 0},
    }
    result = call(db_path, "propor_tarefa", {**TASK, **fields[argument]})
    assert result.is_error
    assert "PRIVATE_SENTINEL" not in str(result.content) + caplog.text
    assert proposals(client) == []


def test_conversation_queries_then_proposes_with_returned_names(client, db_path):
    enable(db_path)
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO life_area(id,name) VALUES(81,'Outra área sintética')")
        con.execute("INSERT INTO category(id,name,type) VALUES(212,'Outra categoria','despesa')")
        con.execute(
            "INSERT INTO goal(id,area_id,title,unit,target,initial_value,start_date,tolerance,"
            "remaining_minutes,state) VALUES(143,81,'Outra meta sintética','item','1','0',"
            "'2026-10-01','0',30,'pausada')"
        )
    goal_id = goal_setup(client)
    category_id, _ = category_setup(client)
    assert goal_id > 143 and category_id > 212
    client.post(
        "/api/money/transactions",
        json={**STEAM, "posted_on": "2026-10-21", "category_id": category_id},
        headers=HEADERS,
    )

    async def conversation():
        async with Client(create_server(db_path, db_path.parent / "logs")) as mcp:
            goals = await mcp.call_tool("metas_ativas", {})
            categories = await mcp.call_tool("gastos_por_categoria", {"mes": "2026-10"})
            transactions = await mcp.call_tool("lancamentos", {"mes": "2026-10"})
            assert not any(r.is_error for r in (goals, categories, transactions))
            goal = goals.structured_content["metas"][0]
            category = next(
                c
                for c in categories.structured_content["categorias"]
                if c["categoria"] == "Lazer sintético"
            )
            transaction = next(
                t for t in transactions.structured_content["lancamentos"] if t["categoria"] is None
            )
            arguments = {
                "propor_tarefa": {**TASK, "area_id": goal["area"]},
                "propor_partes_da_meta": {
                    "meta_id": goal["meta"],
                    "partes": [{"titulo": "Etapa pela conversa"}],
                },
                "propor_categoria": {
                    "mes": "2026-10",
                    "categoria_id": category["categoria"],
                    "descricao": transaction["descricao"],
                },
            }
            with closing(get_conn(db_path)) as con:
                before = list(con.iterdump())
            for name, args in arguments.items():
                result = await mcp.call_tool(name, args)
                assert not result.is_error, (name, result.content)
            with closing(get_conn(db_path)) as con:
                assert list(con.iterdump()) == before

    asyncio.run(conversation())
    assert proposals(client)[0]["payload"]["area_id"] > 81
    assert proposals(client, "partes_da_meta", goal_id=goal_id)[0]["payload"]["meta_id"] == goal_id
    assert (
        proposals(client, "categoria", month="2026-10")[0]["payload"]["categoria_id"] == category_id
    )


@pytest.mark.parametrize("case", ["missing", "ambiguous"], ids=["missing", "ambiguous"])
def test_named_goal_must_be_exact_and_unambiguous(client, db_path, case, caplog):
    enable(db_path)
    goal_id = goal_setup(client)
    if case == "ambiguous":
        with closing(get_conn(db_path)) as con, con:
            con.execute(
                "INSERT INTO goal(area_id,title,unit,target,initial_value,start_date,tolerance,"
                "remaining_minutes) SELECT area_id,title,unit,target,initial_value,start_date,"
                "tolerance,remaining_minutes FROM goal WHERE id=?",
                (goal_id,),
            )
    name = "PRIVATE_SENTINEL" if case == "missing" else "Curso sintético"
    result = call(
        db_path,
        "propor_partes_da_meta",
        {
            "meta_id": name,
            "partes": [{"titulo": "Etapa pela conversa"}],
        },
    )
    assert result.is_error
    assert "nome exato e único" in str(result.content)
    assert "PRIVATE_SENTINEL" not in str(result.content) + caplog.text
    assert proposals(client, "partes_da_meta", goal_id=goal_id) == []


def test_refresh_keeps_changed_proposal_inapplicable_and_digest_unchanged(client, db_path):
    enable(db_path)
    goal_id = goal_setup(client)
    assert not call(
        db_path,
        "propor_partes_da_meta",
        {
            "meta_id": goal_id,
            "partes": [{"titulo": "Etapa pela conversa"}],
        },
    ).is_error
    item = proposals(client, "partes_da_meta", goal_id=goal_id)[0]
    assert item["aplicavel"] is True
    client.post(f"/api/goals/{goal_id}/milestones", json={"title": "Etapa manual"}, headers=HEADERS)
    assert decide(client, item).status_code == 409
    refreshed = proposals(client, "partes_da_meta", goal_id=goal_id)[0]
    assert refreshed["aplicavel"] is False
    assert refreshed["digest"] == item["digest"]
    assert decide(client, refreshed).status_code == 409
