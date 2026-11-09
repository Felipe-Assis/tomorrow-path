"""F-25: horários sintéticos de dados-do-dia, sem dado de saúde real."""

import json
from contextlib import closing
from datetime import date

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.routers.time_habits import get_today
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
DAY = "2026-10-24"
NIGHT = {"bed_at": "2026-10-24T00:30:00-03:00", "wake_at": "2026-10-24T07:30:00-03:00"}
WINDOW = {str(i): {"wake": "07:30", "bed": "00:30"} for i in range(7)}


@pytest.fixture(autouse=True)
def morning_clock(monkeypatch):
    from datetime import datetime

    from app.services.time import sleep

    class Morning(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime.fromisoformat("2026-10-24T10:00:00-03:00")

    monkeypatch.setattr(sleep, "datetime", Morning)


def configure(client, **changes):
    current = client.get("/api/settings").json()
    response = client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": current["revision"],
            **changes,
        },
    )
    assert response.status_code == 200, response.text
    return response.json()


def put(client, body=None):
    return client.put(f"/api/time/sleep/{DAY}", headers=HEADERS, json=body or NIGHT)


def test_defaults_and_singleton_preservation(client):
    before = client.get("/api/settings").json()
    assert before["sleep_enabled"] is False
    assert before["short_night_min"] == 360
    assert before["sleep_window"] == {}
    assert before["day_window"] == {}
    assert before["margin_pct"] == 30
    assert before["sky_city"] == "Rio de Janeiro, RJ"
    saved = configure(client, sleep_enabled=True, sleep_window=WINDOW)
    assert saved["sleep_window"] == WINDOW
    assert saved["reading_reader_id"] == before["reading_reader_id"]
    assert saved["theme"] == before["theme"]
    assert (
        client.patch(
            "/api/settings",
            headers=HEADERS,
            json={
                "expected_revision": before["revision"],
                "sleep_enabled": False,
            },
        ).status_code
        == 409
    )


@pytest.mark.parametrize(
    "change",
    [
        {"sleep_window": {"7": {"wake": "07:30", "bed": "00:30"}}},
        {"sleep_window": {"0": {"wake": "07:30", "bed": "07:30"}}},
        {"sleep_window": {str(i): {"wake": "25:00", "bed": "00:30"} for i in range(7)}},
        {"margin_pct": 35},
        {"short_night_min": -1},
        {"sleep_enabled": None},
    ],
    ids=["weekday", "equal", "hour", "margin", "threshold", "null"],
)
def test_settings_validation(client, change):
    revision = client.get("/api/settings").json()["revision"]
    assert (
        client.patch(
            "/api/settings",
            headers=HEADERS,
            json={
                "expected_revision": revision,
                **change,
            },
        ).status_code
        == 422
    )


def test_idempotence_precedence_delete_and_local_date(client, db_path):
    assert put(client).status_code == 200
    first = put(client).json()
    assert put(client).json() == first
    confirmed = {**NIGHT, "source": "confirmado", "wake_at": "2026-10-24T08:00:00-03:00"}
    assert put(client, confirmed).status_code == 200
    rows = client.get(f"/api/time/sleep?from={DAY}&to={DAY}").json()
    assert len(rows) == 1
    assert rows[0]["source"] == "manual"
    assert rows[0]["wake_at"].startswith("2026-10-24T07:30")
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM sleep_night").fetchone()[0] == 2
    assert client.delete(f"/api/time/sleep/{DAY}", headers=HEADERS).status_code == 204
    assert client.get(f"/api/time/sleep?from={DAY}&to={DAY}").json() == []
    assert client.delete(f"/api/time/sleep/{DAY}", headers=HEADERS).status_code == 204


@pytest.mark.parametrize(
    "body",
    [
        {**NIGHT, "wake_at": "2026-10-25T07:30:00-03:00"},
        {**NIGHT, "wake_at": NIGHT["bed_at"]},
        {**NIGHT, "bed_at": "2026-10-24T00:30:00"},
        {**NIGHT, "asleep_min": 400},
        {**NIGHT, "source": "garmin"},
    ],
    ids=["date", "order", "zone", "estimate", "device"],
)
def test_invalid_night_is_safe(client, body, caplog):
    response = put(client, body)
    assert response.status_code == 422
    assert NIGHT["bed_at"] not in response.text + caplog.text
    assert "input" not in response.json()


def test_today_window_capacity_and_margin_choice(client, db_path):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    assert client.get("/api/rituals/today").json()["capacity"] is None
    configure(client, sleep_enabled=True, sleep_window=WINDOW)
    assert put(client, {**NIGHT, "bed_at": "2026-10-24T02:10:00-03:00"}).status_code == 200
    snapshot = client.get("/api/rituals/today").json()
    assert snapshot["window"] == {"wake": "07:30", "bed": "00:30"}
    assert snapshot["capacity"]["livre_min"] == 1020
    assert snapshot["capacity"]["capacidade_min"] == 714
    assert snapshot["margin_offer"] is True
    assert (
        client.put(
            f"/api/time/sleep/{DAY}/margin", headers=HEADERS, json={"accept": True}
        ).status_code
        == 200
    )
    after = client.get("/api/rituals/today").json()
    assert after["margin_pct"] == 40
    assert after["capacity"]["capacidade_min"] == 612
    assert after["margin_offer"] is False
    configure(
        client,
        sleep_enabled=False,
        day_window={str(i): {"wake": "08:00", "bed": "18:00"} for i in range(7)},
    )
    disabled = client.get("/api/rituals/today").json()
    assert disabled["night"] is None
    assert disabled["margin_offer"] is False
    assert disabled["window"] == {"wake": "08:00", "bed": "18:00"}


def test_declining_margin_is_remembered_and_not_reversible_by_retry(client):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    configure(client, sleep_enabled=True, sleep_window=WINDOW)
    put(client, {**NIGHT, "bed_at": "2026-10-24T02:10:00-03:00"})
    path = f"/api/time/sleep/{DAY}/margin"
    assert client.put(path, headers=HEADERS, json={"accept": False}).status_code == 200
    assert client.get("/api/rituals/today").json()["margin_offer"] is False
    assert client.get("/api/rituals/today").json()["margin_pct"] == 30


def test_auto_habit_tolerance_unknown_days_and_manual_priority(client, db_path):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    habit = client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Acordar até 07:00",
            "auto_rule": {"kind": "acordar_ate", "time": "07:00", "tolerance_min": 30},
        },
    ).json()
    put(client)
    path = f"/api/time/habits/{habit['id']}/records/{DAY}"
    with closing(get_conn(db_path)) as con:
        record = dict(con.execute("SELECT * FROM habit_record").fetchone())
    assert record["result"] == "feito"
    assert record["origin"] == "sono"
    strength = client.get("/api/time/habits?date=2026-10-24").json()["habits"][0]["strength"]
    future = client.get("/api/time/habits?date=2026-10-30").json()["habits"][0]
    assert future["strength"] == strength
    assert future["missed_in_row"] == 0
    client.put(path, headers=HEADERS, json={"result": "minimo"})
    put(client, {**NIGHT, "wake_at": "2026-10-24T09:00:00-03:00"})
    assert client.get("/api/time/habits").json()["habits"][0]["days"][-1]["result"] == "minimo"
    client.delete(f"/api/time/sleep/{DAY}", headers=HEADERS)
    assert client.get("/api/time/habits").json()["habits"][0]["days"][-1]["result"] == "minimo"


@pytest.mark.parametrize(
    "change", [{"archived": True}, {"auto_rule": None}], ids=["archived", "no-rule"]
)
def test_resend_preserves_historical_marks(client, db_path, change):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    habit = client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Acordar",
            "auto_rule": {"kind": "acordar_ate", "time": "07:30", "tolerance_min": 0},
        },
    ).json()
    assert put(client).status_code == 200
    with closing(get_conn(db_path)) as con:
        before = dict(con.execute("SELECT * FROM habit_record").fetchone())
    path = f"/api/time/habits/{habit['id']}"
    changed = client.patch(
        path, headers=HEADERS, json={"expected_revision": habit["revision"], **change}
    )
    assert changed.status_code == 200
    assert put(client).status_code == 200
    with closing(get_conn(db_path)) as con:
        assert [dict(row) for row in con.execute("SELECT * FROM habit_record")] == [before]
    # Uma correção da noite também não reescreve hábitos fora do conjunto ativo.
    assert put(client, {**NIGHT, "wake_at": "2026-10-24T08:00:00-03:00"}).status_code == 200
    with closing(get_conn(db_path)) as con:
        assert [dict(row) for row in con.execute("SELECT * FROM habit_record")] == [before]
    restored = client.patch(
        path,
        headers=HEADERS,
        json={
            "expected_revision": changed.json()["revision"],
            "archived": False,
            "auto_rule": habit["auto_rule"],
        },
    )
    assert restored.status_code == 200
    with closing(get_conn(db_path)) as con:
        assert [dict(row) for row in con.execute("SELECT * FROM habit_record")] == [before]
    assert put(client, {**NIGHT, "wake_at": "2026-10-24T08:00:00-03:00"}).status_code == 200
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT result FROM habit_record").fetchone()[0] == "falta"


@pytest.mark.parametrize(
    "target,bed,wake,result",
    [
        ("00:30", "23T18:00", "24T00:15", "feito"),
        ("00:30", "23T18:00", "24T00:30", "feito"),
        ("00:30", "24T00:31", "24T07:30", "falta"),
        ("23:30", "23T23:30", "24T07:30", "feito"),
        ("23:30", "24T00:00", "24T07:30", "falta"),
        ("11:59", "24T00:00", "24T07:30", "feito"),
        ("12:00", "23T18:00", "24T07:30", "falta"),
    ],
    ids=["early-wake", "equal-wake", "late-bed", "evening", "late-evening", "before-noon", "noon"],
)
def test_bedtime_deadline_does_not_follow_actual_wake(client, db_path, target, bed, wake, result):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    response = client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Dormir",
            "auto_rule": {"kind": "deitar_ate", "time": target, "tolerance_min": 0},
        },
    )
    assert response.status_code == 201
    assert (
        put(
            client, {"bed_at": f"2026-10-{bed}:00-03:00", "wake_at": f"2026-10-{wake}:00-03:00"}
        ).status_code
        == 200
    )
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT result FROM habit_record").fetchone()[0] == result


def test_put_response_survives_delete_after_commit(client, db_path, monkeypatch):
    from contextlib import contextmanager

    from app.services.time import sleep

    original = sleep.write_tx
    deleted = False

    @contextmanager
    def delete_after_commit(con):
        nonlocal deleted
        with original(con):
            yield
        if not deleted:
            deleted = True
            with closing(get_conn(db_path)) as other:
                sleep.delete_night(other, date.fromisoformat(DAY))

    monkeypatch.setattr(sleep, "write_tx", delete_after_commit)
    response = put(client)
    assert response.status_code == 200
    assert response.json()["wake_date"] == DAY
    assert deleted
    assert client.get(f"/api/time/sleep?from={DAY}&to={DAY}").json() == []


def test_sleep_upgrade_preserves_settings_and_records(tmp_path):
    prior = []
    for version, path in _MIGRATIONS:
        if path.name == "sleep.sql":
            break
        prior.append((version, path.read_text(encoding="utf-8")))
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=prior)
    with closing(get_conn(path)) as con:
        con.execute("UPDATE settings SET theme='dark',revision=9,reading_reader_id=42")
        con.execute(
            "INSERT INTO habit(name,frequency_n,frequency_days,period_anchor,"
            "frequency_segments,start_date,created_at,updated_at) VALUES"
            " ('Acordar',1,1,'2026-10-24','[]','2026-10-24','2026-10-24','2026-10-24')"
        )
        con.execute(
            "INSERT INTO habit_record(habit_id,local_date,result,recorded_at,origin)"
            " VALUES(1,'2026-10-24','minimo','2026-10-24T07:32:00-03:00','celular')"
        )
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        row = dict(con.execute("SELECT * FROM settings").fetchone())
        assert row["sleep_enabled"] == 0
        assert (row["theme"], row["revision"], row["reading_reader_id"]) == ("dark", 9, 42)
        assert json.loads(row["sleep_window"]) == {}
        record = con.execute("SELECT result,origin FROM habit_record").fetchone()
        assert tuple(record) == ("minimo", "celular")
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
    assert path.with_suffix(f".bak-v{prior[-1][0]}").exists()


def test_capacity_uses_day_window_and_events_from_caller(client, db_path):
    from datetime import datetime

    from app.services.time.sleep import today_snapshot
    from core.time.capacity import Event

    configure(client, day_window={str(i): {"wake": "08:00", "bed": "18:00"} for i in range(7)})
    events = [
        Event(
            datetime.fromisoformat(f"{DAY}T{start}:00-03:00"),
            datetime.fromisoformat(f"{DAY}T{end}:00-03:00"),
        )
        for start, end in [("09:00", "09:45"), ("11:00", "12:00"), ("15:00", "16:30")]
    ]
    with closing(get_conn(db_path)) as con:
        result = today_snapshot(con, date(2026, 10, 24), events=events, calendar_coverage=True)
    assert result.capacity.livre_min == 405
    assert result.capacity.capacidade_min == 283


@pytest.mark.parametrize(
    "bed,result",
    [
        ("2026-10-23T23:59:00-03:00", "feito"),
        ("2026-10-24T00:00:00-03:00", "feito"),
        ("2026-10-24T00:01:00-03:00", "falta"),
    ],
    ids=["before", "limit", "after"],
)
def test_bedtime_tolerance_across_midnight(client, bed, result):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Dormir até 23:30",
            "auto_rule": {"kind": "deitar_ate", "time": "23:30", "tolerance_min": 30},
        },
    )
    assert put(client, {**NIGHT, "bed_at": bed}).status_code == 200
    assert client.get("/api/time/habits").json()["habits"][0]["days"][-1]["result"] == result


def test_unknown_sleep_never_penalizes_flexible_habit(client):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Acordar",
            "frequency_n": 5,
            "frequency_days": 7,
            "auto_rule": {"kind": "acordar_ate", "time": "07:00", "tolerance_min": 30},
        },
    )
    put(client)
    habit = client.get("/api/time/habits?date=2026-11-15").json()["habits"][0]
    assert habit["missed_in_row"] == 0


def test_sleep_tables_in_full_export(client):
    import io
    from zipfile import ZipFile

    from app.services.money.exports import EXPORT_TABLES

    assert {"sleep_night", "day_override"} <= set(EXPORT_TABLES)
    put(client)
    response = client.get("/api/exports?format=csv")
    assert response.status_code == 200
    with ZipFile(io.BytesIO(response.content)) as archive:
        assert "sleep_night.csv" in archive.namelist()
        assert "2026-10-24" in archive.read("sleep_night.csv").decode("utf-8-sig")


def test_margin_only_in_morning(client, db_path, monkeypatch):
    from datetime import datetime

    from app.services.time import sleep

    class Afternoon(datetime):
        @classmethod
        def now(cls, tz=None):
            return datetime.fromisoformat("2026-10-24T13:00:00-03:00")

    configure(client, sleep_enabled=True, sleep_window=WINDOW)
    put(client, {**NIGHT, "bed_at": "2026-10-24T02:10:00-03:00"})
    monkeypatch.setattr(sleep, "datetime", Afternoon)
    with closing(get_conn(db_path)) as con:
        assert sleep.today_snapshot(con, date(2026, 10, 24)).margin_offer is False


def test_night_recalculation_does_not_discard_later_phone_mark(client, db_path):
    from uuid import uuid4

    from app.routers.mobile import HabitMark, apply_item

    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    habit = client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Acordar",
            "auto_rule": {"kind": "acordar_ate", "time": "07:30", "tolerance_min": 0},
        },
    ).json()
    assert put(client).status_code == 200
    assert client.delete(f"/api/time/sleep/{DAY}", headers=HEADERS).status_code == 204
    mark = HabitMark(kind="habit", client_id=uuid4(), habit_id=habit["id"], day=DAY, result="feito")
    with closing(get_conn(db_path)) as con, con:
        result = apply_item(con, mark, date(2026, 10, 24))
        assert result.status == "applied"
        assert con.execute("SELECT origin FROM habit_record").fetchone()[0] == "celular"


def test_pc_deletion_of_automatic_mark_still_blocks_late_phone_mark(client, db_path):
    from uuid import uuid4

    from app.routers.mobile import HabitMark, apply_item

    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 24)
    habit = client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Acordar",
            "auto_rule": {"kind": "acordar_ate", "time": "07:30", "tolerance_min": 0},
        },
    ).json()
    assert put(client).status_code == 200
    client.delete(f"/api/time/habits/{habit['id']}/records/{DAY}", headers=HEADERS)
    mark = HabitMark(kind="habit", client_id=uuid4(), habit_id=habit["id"], day=DAY, result="feito")
    with closing(get_conn(db_path)) as con, con:
        assert apply_item(con, mark, date(2026, 10, 24)).status == "kept"
