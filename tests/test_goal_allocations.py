"""X-13: rateio sintético, sem conta nem arquivo real."""

from contextlib import closing
from decimal import Decimal

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from core.goals.allocation import allocate_cents
from tests.test_goal_portfolio import detail, investment, link, position, reserve
from tests.test_goals import client as goals_client

client = goals_client
URL = "/api/goals/portfolio/allocation"


def allocation(client, pair, shares, *, removed=()):
    return client.put(
        URL,
        json={
            **pair,
            "allocations": [
                {
                    "goal_id": plan["id"],
                    "expected_revision": detail(client, plan)["revision"],
                    "fraction": fraction,
                }
                for plan, fraction in shares
            ],
            "removed": [
                {"goal_id": plan["id"], "expected_revision": detail(client, plan)["revision"]}
                for plan in removed
            ],
        },
    )


def portfolio(client, plan):
    return client.get(f"/api/goals/{plan['id']}/portfolio?as_of=2026-10-23").json()


def test_split_scales_saved_value_month_and_keeps_history(client, caplog):
    caplog.set_level("INFO")
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    position(client, pair, 3840000, 3918000, "2026-09-30")
    position(client, pair, 3980000, 3800000)
    link(client, first, pair)
    history_url = f"/api/goals/{first['id']}/history"
    before = client.get(history_url).json()["observations"]
    assert allocation(client, pair, [(first, "0.6"), (second, "0.4")]).status_code == 200
    for plan, saved, value, monthly in (
        (first, 2388000, 2280000, 84000),
        (second, 1592000, 1520000, 56000),
    ):
        data = portfolio(client, plan)
        assert data["guardado_cents"] == saved
        assert data["vale_hoje_cents"] == value
        assert data["month_saved_cents"] == monthly
        assert detail(client, plan)["current_progress"]["value"] == str(saved)
    assert client.get(history_url).json()["observations"][: len(before)] == before
    # Repetir a mesma distribuição não muda revisão nem duplica observações.
    after = detail(client, first)
    history = client.get(history_url).json()
    assert allocation(client, pair, [(first, "0.60"), (second, "0.40")]).status_code == 200
    assert detail(client, first) == after
    assert client.get(history_url).json() == history
    position(client, pair, 4000000, 4100000)
    assert detail(client, first)["current_progress"]["value"] == "2400000"
    assert detail(client, second)["current_progress"]["value"] == "1600000"
    for sensitive in (
        "2388000",
        "2280000",
        "1592000",
        "1520000",
        "Reserva de emergência",
        "Tesouro Selic",
    ):
        assert sensitive not in caplog.text


def test_cent_remainder_is_conserved_and_ties_use_goal_id(client):
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    position(client, pair, 101, 103)
    assert allocation(client, pair, [(second, "0.5"), (first, "0.5")]).status_code == 200
    assert [portfolio(client, p)["guardado_cents"] for p in (first, second)] == [51, 50]
    assert [portfolio(client, p)["vale_hoje_cents"] for p in (first, second)] == [52, 51]


@pytest.mark.parametrize(
    "fractions",
    [
        ("0.6", "0.3"),
        ("0.6", "0.5"),
        ("0", "1"),
        ("-0.1", "1.1"),
        ("NaN", "1"),
        ("Infinity", "1"),
        (0.6, 0.4),
        (True, "0"),
        ("0.1234567", "0.8765433"),
    ],
    ids=["below", "above", "zero", "negative", "nan", "infinite", "float", "bool", "precision"],
)
def test_invalid_fractions_are_atomic(client, fractions):
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    position(client, pair, 101, 103)
    link(client, first, pair)
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        before = list(con.iterdump())
        assert (
            allocation(client, pair, list(zip((first, second), fractions, strict=True))).status_code
            == 422
        )
        assert list(con.iterdump()) == before


def test_allocation_revision_conflict_rolls_back_every_goal(client):
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    link(client, first, pair)
    response = client.put(
        URL,
        json={
            **pair,
            "allocations": [
                {"goal_id": first["id"], "expected_revision": 1, "fraction": "0.5"},
                {"goal_id": second["id"], "expected_revision": 1, "fraction": "0.5"},
            ],
        },
    )
    assert response.status_code == 409
    assert len(detail(client, first)["links"]) == 1
    assert detail(client, second)["links"] == []


def test_partial_delete_and_legacy_replace_cannot_leave_incomplete_allocation(client):
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    position(client, pair, 101, 103)
    assert allocation(client, pair, [(first, "0.6"), (second, "0.4")]).status_code == 200
    current = detail(client, first)
    assert (
        client.delete(f"/api/goals/{first['id']}/links/{current['links'][0]['id']}").status_code
        == 409
    )
    assert (
        client.put(
            f"/api/goals/{first['id']}/portfolio",
            json={
                "expected_revision": current["revision"],
                "pairs": [],
            },
        ).status_code
        == 409
    )
    assert allocation(client, pair, [(second, "1")]).status_code == 409
    assert allocation(client, pair, [(second, "1")], removed=[first]).status_code == 200
    assert portfolio(client, second)["guardado_cents"] == 101
    assert detail(client, first)["progress_source"] == "manual"
    assert allocation(client, pair, [], removed=[second]).status_code == 200
    assert detail(client, second)["progress_source"] == "manual"


def test_upgrade_preserves_old_links_as_full_share(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "goal_fractions.sql")
    migrations = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    db = tmp_path / "upgrade.db"
    init_db(db, migrations=migrations)
    with closing(get_conn(db)) as con:
        con.execute("INSERT INTO life_area(id,name) VALUES (1,'Dinheiro')")
        con.execute(
            "INSERT INTO goal(id,area_id,title,unit,target,initial_value,start_date,"
            "tolerance,remaining_minutes) VALUES (1,1,'Meta','BRL',100,0,'2026-10-01',0,0)"
        )
        con.execute(
            "INSERT INTO account(id,name,kind,currency,custodian,opening_date) "
            "VALUES (1,'Conta','investimento','BRL','B3','2026-10-01')"
        )
        con.execute(
            "INSERT INTO asset(id,name,kind,market,quote_currency,price_source) "
            "VALUES (100,'Ativo','tesouro','b3','BRL','b3-consolidado')"
        )
        con.execute(
            "INSERT INTO goal_link(goal_id,kind,role,account_id,asset_id) "
            "VALUES (1,'investimento','progresso',1,100)"
        )
        con.commit()
    init_db(db)
    with closing(get_conn(db)) as con:
        saved = con.execute("SELECT * FROM goal_link").fetchone()
        assert Decimal(saved["fraction"]) == 1
        assert saved["goal_id"] == 1
        assert not con.execute("PRAGMA foreign_key_check").fetchall()
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


@pytest.mark.parametrize("value", [0, 1, 101, 9007199254740991], ids=["zero", "cent", "odd", "max"])
def test_exact_allocation_preserves_integer_boundaries(value):
    result = allocate_cents(
        value, [(3, Decimal("0.333334")), (2, Decimal("0.333333")), (1, Decimal("0.333333"))]
    )
    assert sum(result.values()) == value
    assert all(isinstance(v, int) and v >= 0 for v in result.values())
    if value == 1:
        assert result == {1: 0, 2: 0, 3: 1}


def test_options_are_unique_read_only_and_show_every_share(client):
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    position(client, pair, 101, 103)
    assert allocation(client, pair, [(first, "0.6"), (second, "0.4")]).status_code == 200
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        before = list(con.iterdump())
        data = portfolio(client, first)
        assert len(data["options"]) == 1
        assert [a["goal_id"] for a in data["options"][0]["allocations"]] == [
            first["id"],
            second["id"],
        ]
        assert data["pairs"][0]["fraction"] == "0.6"
        assert list(con.iterdump()) == before


def test_failed_snapshot_rolls_back_links_revisions_and_observations(client):
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    position(client, pair, 101, 103)
    link(client, first, pair)
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        con.execute(
            "CREATE TRIGGER synthetic_allocation_failure BEFORE INSERT ON goal_progress "
            "BEGIN SELECT RAISE(ABORT,'synthetic'); END"
        )
        con.commit()
        before = list(con.iterdump())
        assert allocation(client, pair, [(first, "0.6"), (second, "0.4")]).status_code == 409
        assert list(con.iterdump()) == before


def test_shares_keep_unknown_and_last_observation(client):
    first, second = reserve(client), reserve(client)
    pair = investment(client)
    position(client, pair, 101, 103)
    assert allocation(client, pair, [(first, "0.6"), (second, "0.4")]).status_code == 200
    last = detail(client, second)["current_progress"]
    position(client, pair, None, None, "2026-10-24")
    data = client.get(f"/api/goals/{second['id']}/portfolio?as_of=2026-10-24").json()
    assert data["stale"]
    assert data["guardado_cents"] == 40
    assert data["vale_hoje_cents"] is None
    assert detail(client, second)["current_progress"] == last


@pytest.mark.parametrize("archived", ["asset", "account"], ids=["asset", "account"])
@pytest.mark.parametrize("has_position", [True, False], ids=["position", "no-position"])
def test_archived_shared_pair_can_be_removed_with_revisions_and_rollback(
    client, archived, has_position
):
    first, second, unrelated = reserve(client), reserve(client), reserve(client)
    pair = investment(client)
    if has_position:
        position(client, pair, 101, 103)
    assert allocation(client, pair, [(first, "0.6"), (second, "0.4")]).status_code == 200
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        con.execute(
            f"UPDATE {archived} SET archived_at='2026-10-24T12:00:00Z' WHERE id=?",
            (pair[f"{archived}_id"],),
        )
        con.commit()
        before = list(con.iterdump())
        # Retirar só parte dos vínculos não deixa uma soma incompleta.
        assert allocation(client, pair, [], removed=[first]).status_code == 409
        assert allocation(client, pair, [], removed=[first, unrelated]).status_code == 409
        assert list(con.iterdump()) == before
        for plan in (first, second):
            options = portfolio(client, plan)["options"]
            assert len(options) == 1
            assert options[0]["archived"] is True
        assert portfolio(client, unrelated)["options"] == []
        stale = client.put(
            URL,
            json={
                **pair,
                "allocations": [],
                "removed": [
                    {"goal_id": p["id"], "expected_revision": p["revision"]}
                    for p in (first, second)
                ],
            },
        )
        assert stale.status_code == 409
        assert stale.json()["code"] == "revision_conflict"
        assert list(con.iterdump()) == before
        # Arquivar não autoriza novas ligações nem manter parte do rateio.
        assert allocation(client, pair, [(first, "1")], removed=[second]).status_code == 422
        assert list(con.iterdump()) == before
        con.execute(
            "CREATE TRIGGER synthetic_unlink_failure BEFORE UPDATE ON goal "
            "BEGIN SELECT RAISE(ABORT,'synthetic'); END"
        )
        con.commit()
        before_failure = list(con.iterdump())
        assert allocation(client, pair, [], removed=[first, second]).status_code == 409
        assert list(con.iterdump()) == before_failure
        con.execute("DROP TRIGGER synthetic_unlink_failure")
        con.commit()
    assert allocation(client, pair, [], removed=[first, second]).status_code == 200
    for plan in (first, second):
        assert portfolio(client, plan)["pairs"] == []
        assert portfolio(client, plan)["options"] == []
        assert detail(client, plan)["progress_source"] == "manual"
