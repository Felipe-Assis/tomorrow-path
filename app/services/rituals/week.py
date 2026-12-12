"""Semana (F-24): junta os dados do banco, chama a ficha do core e grava a revisão.

`GET /rituals/weeks/{week_start}` só lê; `PUT` salva a etapa ou conclui a revisão completa ou
curta (03 §4.2, §6). As respostas da revisão são texto do dono: nunca vão para log nem erro.
"""

import json
import sqlite3
from collections.abc import Mapping
from datetime import UTC, date, datetime, time, timedelta
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from app.db import write_tx
from app.errors import api_error
from app.services.goals import store
from app.services.goals.fit import effort, pauses_for, progress_at
from app.services.money.invoices import get_invoice, month_date
from app.services.money.limits import month_limits
from app.services.rituals.calendar import bill_occurs, invoice_dates, list_bills
from app.services.rituals.today import TodayTask, agenda_snapshot, cached_agenda, task_rows
from app.services.time import calendar, daily_metrics
from app.services.time.calendar import CalendarIssue, CalendarReader
from app.services.time.habits import list_habits
from app.services.time.sleep import today_snapshot
from core import clock as wall_clock
from core.goals.pace import goal_pace
from core.reviews.week import (
    DueFact,
    FreeFact,
    GoalFact,
    HabitFact,
    LimitFact,
    MoneyFact,
    TaskFact,
    WeekSheet,
    week_sheet,
)
from core.time.capacity import FUSO

Step = Literal["limpar", "rever", "planejar"]
Answer = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]


class ReviewIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_revision: int = Field(ge=0, le=2**31)
    mode: Literal["completa", "curta"]
    step: Step
    answers: dict[Step, Answer] = Field(default_factory=dict)
    finish: bool = False


class ReviewOut(BaseModel):
    week_start: date
    mode: Literal["completa", "curta"]
    step: Step
    answers: dict[Step, str]
    finished_at: datetime | None
    revision: int


class WeekView(BaseModel):
    calendar_status: str = "desligada"
    calendar_last_success_at: str | None = None
    calendar_last_error_code: str | None = None
    calendar_errors: list[CalendarIssue] = []
    week_start: date
    current_week: date
    today: date
    sheet: WeekSheet
    # Abertas de dias anteriores da semana: o que a etapa Limpar decide.
    left_open: list[TodayTask]
    review: ReviewOut | None
    # Fora da ficha da semana de propósito: a ficha vai para o MCP, passos e frequência não.
    daily_metrics: daily_metrics.DailyMetricsOut | None


def monday(day: date) -> date:
    return day - timedelta(days=day.weekday())


def check_start(start: date) -> None:
    if start.weekday() != 0:
        raise api_error(422, "week_start", "A semana começa na segunda-feira.")


def _window_minutes(con: sqlite3.Connection, day: date) -> int | None:
    window = today_snapshot(con, day).window
    if window is None:
        return None
    wake, bed = time.fromisoformat(window.wake), time.fromisoformat(window.bed)
    minutes = (bed.hour * 60 + bed.minute) - (wake.hour * 60 + wake.minute)
    return minutes if minutes > 0 else minutes + 24 * 60


def _free(con: sqlite3.Connection, day: date, read: CalendarReader) -> FreeFact | None:
    """A Sobra que o Hoje mostrará no dia, com e sem a margem; None sem janela."""
    capacity = agenda_snapshot(con, day, cached_agenda(con, day, read=read)).capacity
    if capacity is None:
        return None
    return FreeFact(
        capacity.saldo_min,
        capacity.livre_min - capacity.planejado_min,
        capacity.cobertura_completa,
    )


def _local(value: str) -> date:
    return datetime.fromisoformat(value).astimezone(FUSO).date()


def _tasks(con: sqlite3.Connection, start: date) -> list[TaskFact]:
    last = start + timedelta(days=13)
    rows = con.execute(
        "SELECT t.planned_on,t.estimate_min,t.actual_min,t.state,t.done_at,a.name AS area"
        " FROM task t"
        " LEFT JOIN life_area a ON a.id=t.area_id"
        " WHERE t.planned_on BETWEEN ? AND ? OR (t.done_at >= ? AND t.done_at < ?)",
        (
            start.isoformat(),
            last.isoformat(),
            (start - timedelta(days=1)).isoformat(),
            (start + timedelta(days=8)).isoformat(),
        ),
    )
    return [
        TaskFact(
            planned_on=date.fromisoformat(row["planned_on"]) if row["planned_on"] else None,
            estimate_min=row["estimate_min"],
            actual_min=row["actual_min"],
            state=row["state"],
            done_on=_local(row["done_at"]) if row["done_at"] else None,
            area=row["area"],
        )
        for row in rows
    ]


def _money(con: sqlite3.Connection, start: date) -> list[MoneyFact]:
    rows = con.execute(
        "SELECT t.posted_on,t.kind,t.amount_cents,t.review_state FROM [transaction] t"
        " JOIN account a ON a.id=t.account_id WHERE t.voided_at IS NULL AND a.currency='BRL'"
        " AND t.posted_on BETWEEN ? AND ?",
        (start.isoformat(), (start + timedelta(days=6)).isoformat()),
    )
    return [
        MoneyFact(
            posted_on=date.fromisoformat(row["posted_on"]),
            kind=row["kind"],
            amount_cents=row["amount_cents"],
            reviewed=row["review_state"] == "revisado",
        )
        for row in rows
    ]


def _limits(con: sqlite3.Connection, month: str) -> list[LimitFact]:
    names = dict(con.execute("SELECT id,name FROM category").fetchall())
    return [
        LimitFact(names[item.category_id], item.limit_cents, item.spent_cents)
        for item in month_limits(con, month).items
    ]


def _goals(con: sqlite3.Connection, today: date, next_start: date) -> tuple[list[GoalFact], int]:
    next_end = next_start + timedelta(days=6)
    task_minutes = dict(
        con.execute(
            "SELECT l.goal_id, sum(t.estimate_min) FROM goal_link l JOIN task t ON t.id=l.task_id"
            " WHERE t.state='aberta' AND t.planned_on BETWEEN ? AND ?"
            " AND t.estimate_min IS NOT NULL GROUP BY l.goal_id",
            (next_start.isoformat(), next_end.isoformat()),
        ).fetchall()
    )
    result = []
    covered_minutes = 0
    for goal in store.list_goals(con, None, "ativa"):
        pauses = pauses_for(con, goal.id)
        pace = goal_pace(goal, today, progress_at(con, goal, today), pauses)
        difference = None if pace.difference is None else str(pace.difference)
        minutes = effort(goal, next_start, next_end, pauses)
        result.append(GoalFact(goal.title, pace.status, difference, minutes))
        # O saldo do Hoje já desconta essas tarefas. Cada uma cobre só o esforço da sua meta.
        covered_minutes += min(minutes or 0, task_minutes.get(goal.id, 0))
    return result, covered_minutes


def _months(day: date) -> list[str]:
    first = day.replace(day=1)
    return [
        month_date(first.strftime("%Y-%m"), 1, offset).strftime("%Y-%m") for offset in (-1, 0, 1)
    ]


def _dues(con: sqlite3.Connection, today: date) -> list[DueFact]:
    """Fechamento e vencimento das faturas e contas fixas em aberto perto de hoje (D7)."""
    result: list[DueFact] = []
    accounts = con.execute(
        "SELECT * FROM account WHERE kind='cartao' AND currency='BRL' AND archived_at IS NULL"
        " AND closing_day IS NOT NULL AND due_day IS NOT NULL ORDER BY id"
    ).fetchall()
    for month in _months(today):
        for account in accounts:
            closes, due = invoice_dates(con, account, month)
            invoice = con.execute(
                "SELECT id,informed_total_cents FROM invoice WHERE account_id=?"
                " AND competence_month=?",
                (account["id"], month),
            ).fetchone()
            amount = invoice["informed_total_cents"] if invoice else None
            name = f"Fatura do {account['name']}"
            result.append(DueFact(closes, "fatura_fecha", name, amount, month))
            paid = invoice is not None and get_invoice(con, invoice["id"]).payment_status == "paga"
            if not paid:
                result.append(DueFact(due, "fatura_vence", name, amount, month))
        for bill in list_bills(con):
            if not bill_occurs(con, bill, month):
                continue
            linked = con.execute(
                "SELECT 1 FROM fixed_bill_link WHERE fixed_bill_id=? AND month=?"
                " AND transaction_id IS NOT NULL",
                (bill.id, month),
            ).fetchone()
            if linked is None:
                on = month_date(month, bill.day_of_month)
                result.append(DueFact(on, "conta", bill.name, bill.amount_cents, month))
    return result


def build_sheet(
    con: sqlite3.Connection,
    start: date,
    today: date,
    agenda: Mapping[date, int] | None,
    *,
    read_calendar: CalendarReader | None = None,
) -> WeekSheet:
    end = start + timedelta(days=6)
    if read_calendar is None:
        read_calendar = calendar.view_for_days(con)
    goals, covered_minutes = _goals(con, today, start + timedelta(days=7))
    sheet = week_sheet(
        start,
        today,
        tasks=_tasks(con, start),
        windows={
            start + timedelta(days=i): _window_minutes(con, start + timedelta(days=i))
            for i in range(14)
        },
        agenda=agenda,
        money=_money(con, start),
        limits=_limits(con, min(end, today).strftime("%Y-%m")),
        habits=[
            HabitFact(item["name"], item["strength"], item["paused"])
            for item in list_habits(con, today)
        ],
        goals=goals,
        covered_goal_minutes=covered_minutes,
        dues=_dues(con, today),
        free={
            start + timedelta(days=i): _free(con, start + timedelta(days=i), read_calendar)
            for i in range(7, 14)
        },
    )
    incomplete = con.execute(
        "SELECT 1 FROM calendar_connection WHERE status<>'ok' OR NOT EXISTS"
        " (SELECT 1 FROM calendar_sync WHERE selected=1) OR EXISTS"
        " (SELECT 1 FROM calendar_sync WHERE selected=1 AND status<>'ok')"
    ).fetchone()
    if incomplete:
        # Minutos conhecidos continuam válidos; ausência de evento não prova dia livre.
        sheet.sunday_without_agenda = False
    return sheet


def _review(con: sqlite3.Connection, start: date) -> ReviewOut | None:
    row = con.execute("SELECT * FROM weekly_review WHERE week_start=?", (start.isoformat(),))
    found = row.fetchone()
    if found is None:
        return None
    return ReviewOut(
        week_start=found["week_start"],
        mode=found["mode"],
        step=found["step"],
        answers=json.loads(found["answers"]),
        finished_at=found["finished_at"],
        revision=found["revision"],
    )


def week_view(
    con: sqlite3.Connection, start: date, today: date, agenda: Mapping[date, int] | None
) -> WeekView:
    check_start(start)
    read_calendar = calendar.view_for_days(con)
    found = read_calendar(start, start + timedelta(days=7))
    return WeekView(
        calendar_status=found.status,
        calendar_last_success_at=found.last_success_at,
        calendar_last_error_code=found.last_error_code,
        calendar_errors=found.calendar_errors,
        week_start=start,
        current_week=monday(today),
        today=today,
        sheet=build_sheet(con, start, today, agenda, read_calendar=read_calendar),
        left_open=task_rows(
            con,
            "t.state='aberta' AND t.planned_on BETWEEN ? AND ?",
            (
                start.isoformat(),
                min(start + timedelta(days=6), today - timedelta(days=1)).isoformat(),
            ),
        ),
        review=_review(con, start),
        daily_metrics=daily_metrics.week_summary(con, start),
    )


def save_review(
    con: sqlite3.Connection,
    start: date,
    body: ReviewIn,
    today: date,
    agenda: Mapping[date, int] | None,
) -> ReviewOut:
    check_start(start)
    if start > monday(today):
        raise api_error(422, "week_future", "A revisão é da semana atual ou de uma anterior.")
    now = wall_clock.now(UTC).isoformat(timespec="seconds").replace("+00:00", "Z")
    with write_tx(con):
        current = _review(con, start)
        if (current.revision if current else 0) != body.expected_revision:
            raise api_error(409, "revision_conflict", "A revisão mudou. Atualize a tela.")
        answers = {**(current.answers if current else {}), **body.answers}
        # A ficha fica como estava na conclusão; editar depois não muda o snapshot.
        finished = snapshot = None
        if body.finish and not (current and current.finished_at):
            finished = now
            snapshot = build_sheet(con, start, today, agenda).model_dump_json()
        con.execute(
            "INSERT INTO weekly_review(week_start,mode,step,answers,snapshot_json,finished_at,"
            "updated_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(week_start) DO UPDATE SET"
            " mode=excluded.mode, step=excluded.step, answers=excluded.answers,"
            " snapshot_json=coalesce(weekly_review.snapshot_json,excluded.snapshot_json),"
            " finished_at=coalesce(weekly_review.finished_at,excluded.finished_at),"
            " updated_at=excluded.updated_at, revision=weekly_review.revision+1",
            (
                start.isoformat(),
                body.mode,
                body.step,
                json.dumps(answers, ensure_ascii=False),
                snapshot,
                finished,
                now,
            ),
        )
    review = _review(con, start)
    assert review is not None
    return review
