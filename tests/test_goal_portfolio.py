"""WP 3.9: valores sintéticos da reserva; nenhum dado de conta real."""

import sqlite3
from contextlib import closing
from datetime import date
from pathlib import Path

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.services.investments import apply_batch
from core.imports.investment_rows import AssetRef, PositionRow
from tests.test_goals import client as goals_client
from tests.test_goals import goal
from tests.test_investments_api import B3, post, put

client = goals_client


def reserve(client):
    return goal(
        client,
        title="Reserva de emergência",
        unit="BRL",
        target=6000000,
        progress_source="carteira",
        contribution_cents=140000,
    )


def investment(client, name="Tesouro Selic", kind="tesouro"):
    account = post(client, "/api/money/accounts", B3)
    asset = post(
        client,
        "/api/investments/assets",
        {
            "name": name,
            "kind": kind,
            "market": "b3",
            "quote_currency": "BRL",
            "price_source": "b3-consolidado",
        },
    )
    return {"account_id": account["id"], "asset_id": asset["id"]}


def position(client, pair, applied, value, day="2026-10-23"):
    return put(
        client,
        "/api/investments/positions/manual",
        {
            **pair,
            "as_of": day,
            "applied_cents": applied,
            "value_cents": value,
        },
    )


def link(client, plan, pair, status=201):
    return post(
        client,
        f"/api/goals/{plan['id']}/links",
        {
            **pair,
            "kind": "investimento",
            "role": "progresso",
        },
        status=status,
    )


def detail(client, plan):
    return client.get(f"/api/goals/{plan['id']}").json()


def test_pairs_aggregate_saved_not_market_value_and_preserve_unknown(client):
    plan = reserve(client)
    first, second = investment(client), investment(client, "CDB Inter", "renda_fixa")
    position(client, first, 2200000, 2248000)
    position(client, second, 1640000, 1670000)
    link(client, plan, first)
    link(client, plan, second)
    current = detail(client, plan)["current_progress"]
    assert current["value"] == "3840000"
    assert current["source"] == "carteira"
    assert current["quality"] == "measured"
    position(client, first, 2340000, 2100000, "2026-11-23")
    after = detail(client, plan)["current_progress"]
    assert after["value"] == "3980000"
    position(client, first, None, None, "2026-12-23")
    assert detail(client, plan)["current_progress"] == after
    portfolio = client.get(f"/api/goals/{plan['id']}/portfolio?as_of=2026-12-23").json()
    assert portfolio["stale"] is True
    assert portfolio["observed_at"] == after["observed_at"]


def test_pair_unique_primary_but_support_can_repeat(client):
    a, b = reserve(client), reserve(client)
    pair = investment(client)
    link(client, a, pair)
    assert link(client, b, pair, status=409)["code"] == "link_conflict"
    post(
        client,
        f"/api/goals/{b['id']}/links",
        {
            **pair,
            "kind": "investimento",
            "role": "apoio",
        },
    )


@pytest.mark.parametrize("change", ["remove", "swap", "delete"], ids=["remove", "swap", "delete"])
def test_selection_recomputes_older_evidence_and_unlinks(client, change):
    plan = reserve(client)
    older = investment(client)
    newer = investment(client, "CDB Inter", "renda_fixa")
    position(client, older, 2200000, 2248000, "2026-10-22")
    position(client, newer, 1640000, 1670000, "2026-10-23")
    if change != "swap":
        link(client, plan, older)
    newest_link = link(client, plan, newer)
    url = f"/api/goals/{plan['id']}/portfolio"
    before = client.get(f"/api/goals/{plan['id']}/history").json()["observations"]
    if change == "delete":
        response = client.delete(f"/api/goals/{plan['id']}/links/{newest_link['id']}")
        assert response.status_code == 204
        selected = client.get(url).json()
    else:
        selected = put(
            client, url, {"expected_revision": detail(client, plan)["revision"], "pairs": [older]}
        )
    assert selected["guardado_cents"] == 2200000
    assert selected["vale_hoje_cents"] == 2248000
    assert selected["observed_at"] == "2026-10-22T12:00:00Z"
    assert selected["stale"] is False
    current = detail(client, plan)["current_progress"]
    assert current["value"] == "2200000"
    assert current["observed_at"] == selected["observed_at"]
    history = client.get(f"/api/goals/{plan['id']}/history").json()["observations"]
    assert history[: len(before)] == before
    # Regravar a mesma foto não recria observações nem ressuscita a composição antiga.
    position(client, older, 2200000, 2248000, "2026-10-22")
    assert client.get(f"/api/goals/{plan['id']}/history").json()["observations"] == history
    unlinked = put(client, url, {"expected_revision": selected["revision"], "pairs": []})
    assert unlinked["guardado_cents"] == 2200000
    assert unlinked["observed_at"] == selected["observed_at"]
    manual = detail(client, plan)["current_progress"]
    assert manual["source"] == "manual"
    assert manual["value"] == "2200000"
    assert manual["observed_at"] == selected["observed_at"]


def test_successive_removals_replace_all_old_observations(client):
    plan = reserve(client)
    pairs = [investment(client, name) for name in ("Primeiro", "Segundo", "Terceiro")]
    for pair, day, amount in zip(pairs, ("21", "22", "23"), (100000, 200000, 300000), strict=True):
        position(client, pair, amount, amount, f"2026-10-{day}")
    url = f"/api/goals/{plan['id']}/portfolio"
    for selected, saved, day in (
        (pairs, 600000, "23"),
        (pairs[:2], 300000, "22"),
        (pairs[:1], 100000, "21"),
    ):
        result = put(
            client, url, {"expected_revision": detail(client, plan)["revision"], "pairs": selected}
        )
        assert result["guardado_cents"] == saved
        assert result["observed_at"] == f"2026-10-{day}T12:00:00Z"
        assert detail(client, plan)["current_progress"]["value"] == str(saved)


@pytest.mark.parametrize("target", [None, 0, 6000000], ids=["unset", "zero", "target"])
def test_migration_moves_target_and_keeps_old_data(tmp_path: Path, target):
    prior = []
    for n, path in _MIGRATIONS:
        if path.name == "goal_investments.sql":
            break
        prior.append((n, path.read_text(encoding="utf-8")))
    db = tmp_path / "upgrade.db"
    init_db(db, migrations=prior)
    with closing(get_conn(db)) as con:
        con.execute("UPDATE settings SET reserve_target_cents=?", (target,))
        con.commit()
    init_db(db)
    with closing(get_conn(db)) as con:
        columns = {r["name"] for r in con.execute("PRAGMA table_info(settings)")}
        assert "reserve_goal_id" in columns
        assert "reserve_target_cents" not in columns
        rows = con.execute("SELECT * FROM goal").fetchall()
        assert len(rows) == (1 if target else 0)
        if target:
            assert rows[0]["target"] == target
            assert rows[0]["progress_source"] == "manual"
            assert rows[0]["title"] == "Reserva de emergência"
            assert not con.execute("SELECT * FROM goal_link").fetchall()
        assert not con.execute("PRAGMA foreign_key_check").fetchall()


def test_settings_compatibility_reads_goal_as_single_source(client):
    settings = client.get("/api/settings").json()
    saved = client.patch(
        "/api/settings",
        json={
            "expected_revision": settings["revision"],
            "reserve_target_cents": 6000000,
        },
    ).json()
    assert saved.get("reserve_goal_id") is not None
    plan = client.get(f"/api/goals/{saved['reserve_goal_id']}").json()
    response = client.patch(
        f"/api/goals/{plan['id']}",
        json={
            "expected_revision": plan["revision"],
            "target": 7000000,
        },
    )
    assert response.status_code == 200
    assert client.get("/api/settings").json()["reserve_target_cents"] == 7000000


def test_batch_quality_idempotency_correction_and_rollback(client):
    plan = reserve(client)
    pair = investment(client)
    link(client, plan, pair)
    db = client.app.state.settings.app_db_path
    with closing(get_conn(db)) as con:
        asset = AssetRef(
            name="Tesouro Selic",
            kind="tesouro",
            market="b3",
            quote_currency="BRL",
            price_source="b3-consolidado",
        )

        def batch(amount, quality="estimada"):
            apply_batch(
                con,
                account_id=pair["account_id"],
                batch_key="synthetic:2026-10",
                rows=[
                    PositionRow(
                        asset=asset,
                        as_of=date(2026, 10, 23),
                        applied_cents=amount,
                        value_cents=2248000,
                        origin="arquivo",
                        quality=quality,
                    ),
                ],
            )

        batch(2200000)
        first = con.execute("SELECT * FROM goal_progress ORDER BY id DESC LIMIT 1").fetchone()
        assert first["quality"] == "estimated"
        batch(2200000)
        assert con.execute("SELECT count(*) FROM goal_progress").fetchone()[0] == 1
        batch(2300000, "medida")
        correction = con.execute("SELECT * FROM goal_progress ORDER BY id DESC LIMIT 1").fetchone()
        assert correction["supersedes_id"] == first["id"]
        assert correction["value"] == 2300000
        con.execute(
            "CREATE TRIGGER synthetic_failure BEFORE INSERT ON goal_progress "
            "BEGIN SELECT RAISE(ABORT,'synthetic failure'); END"
        )
        con.commit()
        before = list(con.iterdump())
        with pytest.raises(sqlite3.IntegrityError, match="synthetic failure"):
            batch(2400000)
        assert list(con.iterdump()) == before


def test_month_counts_saved_and_ignores_falling_prices(client):
    plan = reserve(client)
    pair = investment(client)
    position(client, pair, 3840000, 3918000, "2026-09-30")
    link(client, plan, pair)
    position(client, pair, 3980000, 3800000, "2026-10-23")
    response = client.get(f"/api/goals/{plan['id']}/portfolio?as_of=2026-10-23")
    assert response.status_code == 200
    data = response.json()
    assert data["month_saved_cents"] == 140000
    assert data["month_status"] == "no_ritmo"
    assert data["vale_hoje_cents"] == 3800000


def test_atomic_selection_revision_conflict_and_read_only_get(client):
    first, second = reserve(client), reserve(client)
    a, b = investment(client), investment(client, "CDB Inter", "renda_fixa")
    link(client, second, b)
    url = f"/api/goals/{first['id']}/portfolio"
    response = client.put(url, json={"expected_revision": 1, "pairs": [a, b]})
    assert response.status_code == 409
    assert detail(client, first)["links"] == []
    response = client.put(url, json={"expected_revision": 1, "pairs": [a]})
    assert response.status_code == 200
    assert response.json()["pairs"] == [{**a, "fraction": "1"}]
    assert client.put(url, json={"expected_revision": 1, "pairs": []}).status_code == 409
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        before = list(con.iterdump())
        assert client.get(url).status_code == 200
        assert list(con.iterdump()) == before


def test_saved_uses_only_pair_movements_not_the_account(client):
    plan = reserve(client)
    pair = investment(client, "CDB Inter", "renda_fixa")
    position(client, pair, None, 1670000)
    post(
        client,
        "/api/investments/movements",
        {
            **pair,
            "posted_on": "2026-10-20",
            "kind": "compra",
            "amount_cents": 1640000,
            "brl_quality": "medido",
        },
    )
    post(
        client,
        "/api/investments/movements",
        {
            "account_id": pair["account_id"],
            "posted_on": "2026-10-20",
            "kind": "compra",
            "amount_cents": 900000,
            "brl_quality": "medido",
        },
    )
    link(client, plan, pair)
    assert detail(client, plan)["current_progress"]["value"] == "1640000"


def test_linked_or_reserve_goal_cannot_change_currency(client):
    plan = reserve(client)
    pair = investment(client)
    link(client, plan, pair)
    current = detail(client, plan)
    response = client.patch(
        f"/api/goals/{plan['id']}",
        json={
            "expected_revision": current["revision"],
            "unit": "item",
            "progress_source": "manual",
            "target": "10",
            "initial_value": "0",
            "tolerance": "0",
        },
    )
    assert response.status_code == 409


def test_reserve_goal_edit_invalidates_settings_revision(client):
    initial = client.get("/api/settings").json()
    saved = client.patch(
        "/api/settings",
        json={"expected_revision": initial["revision"], "reserve_target_cents": 6000000},
    ).json()
    plan = client.get(f"/api/goals/{saved['reserve_goal_id']}").json()
    client.patch(
        f"/api/goals/{plan['id']}", json={"expected_revision": plan["revision"], "target": 7000000}
    )
    response = client.patch(
        "/api/settings",
        json={"expected_revision": saved["revision"], "reserve_target_cents": 8000000},
    )
    assert response.status_code == 409


def test_b3_import_updates_linked_goal_with_report_quality(client):
    from app.services.imports.b3 import commit_import
    from tests.test_b3_service import preview

    plan = reserve(client)
    account = post(client, "/api/money/accounts", B3)
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        commit_import(con, account_id=account["id"], document=preview())
        asset = con.execute("SELECT id FROM asset WHERE kind='tesouro'").fetchone()[0]
    pair = {"account_id": account["id"], "asset_id": asset}
    link(client, plan, pair)
    before = detail(client, plan)["current_progress"]
    assert before["value"] is not None
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        commit_import(con, account_id=account["id"], document=preview(confirmed_month="2026-10"))
    after = detail(client, plan)["current_progress"]
    assert after["id"] != before["id"]
    assert after["quality"] == "measured"
    assert after["observed_at"].startswith("2026-10-31")


def test_upgrade_preserves_relations_append_only_and_backup(tmp_path):
    prior = []
    for n, path in _MIGRATIONS:
        if path.name == "goal_investments.sql":
            break
        prior.append((n, path.read_text(encoding="utf-8")))
    db = tmp_path / "history.db"
    init_db(db, migrations=prior)
    with closing(get_conn(db)) as con:
        con.executescript("""
            INSERT INTO life_area(id,name) VALUES (1,'Dinheiro');
            INSERT INTO goal(id,area_id,title,unit,target,initial_value,start_date,
                tolerance,remaining_minutes)
            VALUES (1,1,'Meta sintética','BRL',10000,0,'2026-01-01',0,0);
            INSERT INTO milestone(id,goal_id,title,target) VALUES (1,1,'Etapa',5000);
            INSERT INTO finite_list(id,title,domain) VALUES (1,'Filmes','filme');
            INSERT INTO goal_link(goal_id,milestone_id,kind,list_id,role)
            VALUES (1,1,'lista',1,'apoio');
            INSERT INTO goal_progress(id,goal_id,observed_at,value,unit,source,quality,source_key)
            VALUES (1,1,'2026-01-01T12:00:00Z',100,'BRL','manual','measured','original');
            INSERT INTO goal_progress(id,goal_id,observed_at,value,unit,source,quality,
                source_key,supersedes_id)
            VALUES (2,1,'2026-01-01T12:00:00Z',200,'BRL','manual','measured','correction',1);
            UPDATE settings SET reserve_target_cents=6000000;
        """)
    init_db(db)
    assert db.with_suffix(f".bak-v{prior[-1][0]}").exists()
    with closing(get_conn(db)) as con:
        assert con.execute("SELECT count(*) FROM goal").fetchone()[0] == 2
        assert con.execute("SELECT count(*) FROM life_area").fetchone()[0] == 1
        assert con.execute("SELECT supersedes_id FROM goal_progress WHERE id=2").fetchone()[0] == 1
        assert con.execute("SELECT milestone_id FROM goal_link").fetchone()[0] == 1
        with pytest.raises(sqlite3.IntegrityError, match="append_only"):
            con.execute("UPDATE goal_progress SET value=300 WHERE id=1")
        with pytest.raises(sqlite3.IntegrityError, match="invalid_milestone_target"):
            con.execute("UPDATE milestone SET target='300' WHERE id=1")


def test_export_contains_portfolio_links_and_reserve_reference(client, caplog):
    import json
    from io import BytesIO
    from zipfile import ZipFile

    from app.services.money.exports import export_data

    plan = reserve(client)
    pair = investment(client)
    position(client, pair, 3840000, 3918000)
    link(client, plan, pair)
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        archive = export_data(con, "csv")
    with ZipFile(BytesIO(archive)) as zipped:
        manifest = json.loads(zipped.read("manifest.json"))
        assert "account_id" in manifest["tables"]["goal_link"]["columns"]
        assert "reserve_goal_id" in manifest["tables"]["settings"]["columns"]
        assert manifest["tables"]["goal_progress"]["row_count"] == 1
    assert "3840000" not in caplog.text
    assert "Tesouro Selic" not in caplog.text
