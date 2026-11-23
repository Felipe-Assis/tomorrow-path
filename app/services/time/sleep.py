"""Registro local de sono e entradas da capacidade, sem consultar serviços externos."""

import json
import sqlite3
from collections.abc import Sequence
from dataclasses import asdict
from datetime import UTC, date, datetime, time, timedelta

from app.db import write_tx
from app.errors import api_error
from app.models.sleep import CapacityOut, SleepIn, SleepOut, SleepWindow, TodayOut
from core import clock as wall_clock
from core.time.capacity import FUSO, AllDayEvent, DayWindow, Event, day_capacity


def nights(con: sqlite3.Connection, start: date, end: date) -> list[SleepOut]:
    if end < start or (end - start).days > 366:
        raise api_error(422, "sleep_range", "Escolha um período de até um ano.")
    rows = con.execute(
        "SELECT * FROM sleep_night WHERE wake_date BETWEEN ? AND ? ORDER BY wake_date,"
        " CASE source WHEN 'manual' THEN 0 WHEN 'confirmado' THEN 1 ELSE 2 END,"
        " recorded_at DESC, id DESC",
        (start.isoformat(), end.isoformat()),
    )
    result: dict[str, SleepOut] = {}
    for row in rows:
        if row["wake_date"] not in result:
            result[row["wake_date"]] = SleepOut.model_validate(dict(row))
    return list(result.values())


def _sync_habits(con: sqlite3.Connection, day: date) -> None:
    found = nights(con, day, day)
    habits = con.execute(
        "SELECT * FROM habit WHERE auto_rule IS NOT NULL AND archived=0 AND start_date<=?",
        (day.isoformat(),),
    ).fetchall()
    # O histórico de hábitos arquivados ou sem regra não participa do recálculo.
    con.executemany(
        "DELETE FROM habit_record WHERE local_date=? AND origin='sono' AND habit_id=?",
        [(day.isoformat(), habit["id"]) for habit in habits],
    )
    if not found:
        return
    night = found[0]
    wake = night.wake_at.astimezone(FUSO)
    bed = night.bed_at.astimezone(FUSO)
    for habit in habits:
        rule = json.loads(habit["auto_rule"])
        deadline = datetime.combine(day, time.fromisoformat(rule["time"]), FUSO)
        actual = wake
        if rule["kind"] == "deitar_ate":
            actual = bed
            # A noite começa ao meio-dia da véspera, independente do despertar real.
            if deadline.hour >= 12:
                deadline -= timedelta(days=1)
        deadline += timedelta(minutes=rule["tolerance_min"])
        result = "feito" if actual <= deadline else "falta"
        con.execute(
            "INSERT INTO habit_record(habit_id,local_date,result,recorded_at,origin)"
            " VALUES (?,?,?,?,'sono') ON CONFLICT(habit_id,local_date) DO NOTHING",
            (habit["id"], day.isoformat(), result, night.recorded_at.isoformat()),
        )


def put_night(
    con: sqlite3.Connection, day: date, body: SleepIn, today: date, *, now: datetime | None = None
) -> SleepOut:
    now = now or wall_clock.now(UTC)
    wake = body.wake_at.astimezone(FUSO)
    bed = body.bed_at.astimezone(FUSO)
    if wake.date() != day or day > today or wake > now:
        raise api_error(422, "sleep_date", "Use a data em que acordou, até hoje.")
    stamp = now.isoformat(timespec="seconds")
    with write_tx(con):
        con.execute(
            "INSERT INTO sleep_night(wake_date,bed_at,wake_at,source,recorded_at)"
            " VALUES (?,?,?,?,?) ON CONFLICT(wake_date,source) DO UPDATE SET"
            " bed_at=excluded.bed_at,wake_at=excluded.wake_at,recorded_at=excluded.recorded_at"
            " WHERE sleep_night.bed_at<>excluded.bed_at OR sleep_night.wake_at<>excluded.wake_at",
            (day.isoformat(), bed.isoformat(), wake.isoformat(), body.source, stamp),
        )
        _sync_habits(con, day)
        result = nights(con, day, day)[0]
    return result


def delete_night(con: sqlite3.Connection, day: date) -> None:
    with write_tx(con):
        con.execute(
            "DELETE FROM sleep_night WHERE wake_date=? AND source IN ('manual','confirmado')",
            (day.isoformat(),),
        )
        _sync_habits(con, day)


def today_snapshot(
    con: sqlite3.Connection,
    day: date,
    *,
    events: Sequence[Event | AllDayEvent] = (),
    calendar_coverage: bool = False,
    now: datetime | None = None,
) -> TodayOut:
    local_now = (now or wall_clock.now(FUSO)).astimezone(FUSO)
    settings = con.execute("SELECT * FROM settings WHERE id=1").fetchone()
    enabled = bool(settings["sleep_enabled"])
    windows = json.loads(settings["sleep_window"]) if enabled else {}
    window = windows.get(str(day.weekday())) or json.loads(settings["day_window"]).get(
        str(day.weekday())
    )
    found = nights(con, day, day) if enabled else []
    night = found[0] if found else None
    override = con.execute(
        "SELECT folga FROM day_override WHERE local_date=?", (day.isoformat(),)
    ).fetchone()
    margin = override["folga"] if override else settings["margin_pct"]
    estimates = [
        row[0]
        for row in con.execute(
            "SELECT estimate_min FROM task WHERE planned_on=? AND state='aberta'",
            (day.isoformat(),),
        )
    ]
    capacity = None
    if window:
        calculated = day_capacity(
            day=day,
            window=DayWindow(time.fromisoformat(window["wake"]), time.fromisoformat(window["bed"])),
            margin_pct=settings["margin_pct"],
            day_override=margin,
            events=events,
            task_estimates_min=estimates,
        )
        capacity = CapacityOut(**asdict(calculated))
        capacity.cobertura_completa = capacity.cobertura_completa and calendar_coverage
    duration = (night.wake_at - night.bed_at).total_seconds() / 60 if night else None
    return TodayOut(
        date=day,
        window=SleepWindow(**window) if window else None,
        sleep_enabled=enabled,
        night=night,
        margin_pct=margin,
        margin_offer=bool(
            night
            and duration is not None
            and duration < settings["short_night_min"]
            and override is None
            and margin < 40
            and local_now.date() == day
            and local_now.hour < 12
        ),
        capacity=capacity,
        calendar_coverage=calendar_coverage,
    )


def choose_margin(con: sqlite3.Connection, day: date, accept: bool, today: date) -> TodayOut:
    with write_tx(con):
        snapshot = today_snapshot(con, day)
        previous = con.execute(
            "SELECT 1 FROM day_override WHERE local_date=?", (day.isoformat(),)
        ).fetchone()
        if day != today or (not snapshot.margin_offer and previous is None):
            raise api_error(422, "sleep_margin", "A margem só muda na oferta de hoje.")
        con.execute(
            "INSERT INTO day_override(local_date,folga) VALUES (?,?)"
            " ON CONFLICT(local_date) DO NOTHING",
            (day.isoformat(), 40 if accept else snapshot.margin_pct),
        )
    return today_snapshot(con, day)
