"""Hoje (F-22): o resumo da 2.11 ampliado com agenda, tarefas, fatura e a última abertura.

`GET /rituals/today` só lê (03 §6); a abertura é gravada por `POST /rituals/today/visit`.
"""

import sqlite3
from collections.abc import Sequence
from datetime import date, datetime, time, timedelta
from typing import Literal, NamedTuple

from pydantic import AwareDatetime, BaseModel, Field

from app.db import write_tx
from app.models.sleep import TodayOut
from app.services.money.free import FreeToday, free_today
from app.services.money.invoices import get_invoice
from app.services.time import calendar
from app.services.time.calendar import CalendarIssue, CalendarReader
from app.services.time.habits import list_habits
from app.services.time.sleep import today_snapshot
from core.time.capacity import FUSO, AllDayEvent, Event


class AgendaEvent(BaseModel):
    """Evento com hora vindo da agenda; a 2.1 entrega os do Google já sem cancelados e recusados."""

    title: str
    start: AwareDatetime
    end: AwareDatetime | None
    transparent: bool = False
    all_day: bool = False
    response: str | None = None


class Agenda(NamedTuple):
    connected: bool
    events: list[AgendaEvent]
    status: str = "ok"
    last_success_at: str | None = None
    last_error_code: str | None = None
    calendar_errors: tuple[CalendarIssue, ...] = ()


def cached_agenda(
    con: sqlite3.Connection, day: date, *, read: CalendarReader | None = None
) -> Agenda:
    end = datetime.combine(day + timedelta(days=1), time.min, FUSO)
    window = today_snapshot(con, day).window
    if window and window.bed <= window.wake:
        end = datetime.combine(day + timedelta(days=1), time.fromisoformat(window.bed), FUSO)
    stop = end.date() + timedelta(days=int(end.time() != time.min))
    found = calendar.view(con, day, stop) if read is None else read(day, stop)
    events = [
        AgendaEvent(
            title=e.title,
            start=e.start or datetime.combine(e.start_date or day, time.min, FUSO),
            end=e.end
            if e.start
            else datetime.combine(e.end_date or day + timedelta(days=1), time.min, FUSO),
            transparent=not e.busy,
            all_day=e.start_date is not None,
            response=e.response,
        )
        for e in found.events
        if e.response != "declined"
        and (e.start < end if e.start else e.start_date is not None and e.start_date <= day)
    ]
    return Agenda(
        found.connected,
        events,
        found.status,
        found.last_success_at,
        found.last_error_code,
        tuple(found.calendar_errors),
    )


def agenda_snapshot(con: sqlite3.Connection, day: date, agenda: Agenda) -> TodayOut:
    """A mesma capacidade para Hoje, metas e MCP, usando só a agenda recebida."""
    busy = [
        AllDayEvent(e.start.date(), e.end.date(), e.transparent)
        if e.all_day and e.end
        else Event(e.start, e.end, e.transparent)
        for e in agenda.events
        if e.end is None or e.end > e.start
    ]
    return today_snapshot(
        con, day, events=busy, calendar_coverage=agenda.connected and agenda.status == "ok"
    )


class TodayTask(BaseModel):
    id: int
    title: str
    area_id: int | None
    area_name: str | None
    planned_on: date | None
    due_on: date | None
    state: Literal["aberta", "feita", "largada"]
    estimate_min: int | None
    done_at: datetime | None
    revision: int


class TodayInvoice(BaseModel):
    id: int
    account_name: str
    closes_on: date
    due_on: date
    total_cents: int
    payment_status: Literal["desconhecido", "em_aberto", "parcial", "paga"]


class TodayHabit(BaseModel):
    id: int
    name: str
    minimum: str | None
    result: Literal["feito", "minimo", "falta"] | None
    paused: bool


class UploadDestination(BaseModel):
    id: int
    name: str
    kind: Literal["corrente", "cartao", "carteira", "investimento"]
    currency: Literal["BRL", "USD"]


class TodayView(TodayOut):
    calendar_connected: bool
    calendar_status: str = "desligada"
    calendar_last_success_at: str | None = None
    calendar_last_error_code: str | None = None
    calendar_errors: list[CalendarIssue] = []
    events: list[AgendaEvent]
    tasks: list[TodayTask]
    carried: list[TodayTask]
    invoices: list[TodayInvoice]
    previous_open_on: date | None
    close_state: Literal["rascunho", "encerrado"] | None
    habits: list[TodayHabit] = Field(default_factory=list)
    upload_destinations: list[UploadDestination] = Field(default_factory=list)
    free_today: FreeToday | None = None


TASK_SELECT = (
    "SELECT t.*, a.name AS area_name FROM task t LEFT JOIN life_area a ON a.id = t.area_id"
)


def task_rows(con: sqlite3.Connection, where: str, values: Sequence[object]) -> list[TodayTask]:
    rows = con.execute(f"{TASK_SELECT} WHERE {where} ORDER BY t.planned_on, t.id", values)
    return [TodayTask.model_validate(dict(row)) for row in rows]


def _invoices(con: sqlite3.Connection, day: date) -> list[TodayInvoice]:
    # Fecha hoje, ou já fechou e ainda não venceu (dados-do-dia, D7).
    rows = con.execute(
        "SELECT i.id, a.name FROM invoice i JOIN account a ON a.id = i.account_id"
        " WHERE i.closes_on <= ? AND i.due_on >= ? ORDER BY i.due_on, i.id",
        (day.isoformat(), day.isoformat()),
    ).fetchall()
    result = []
    for row in rows:
        invoice = get_invoice(con, row["id"])
        if invoice.payment_status == "paga":
            continue
        result.append(
            TodayInvoice(
                id=invoice.id,
                account_name=row["name"],
                closes_on=invoice.closes_on,
                due_on=invoice.due_on,
                total_cents=invoice.items_total_cents,
                payment_status=invoice.payment_status,
            )
        )
    return result


def previous_open(con: sqlite3.Connection, day: date) -> date | None:
    row = con.execute("SELECT last_on, previous_on FROM day_visit WHERE id=1").fetchone()
    if row is None:
        return None
    value = row["previous_on"] if row["last_on"] == day.isoformat() else row["last_on"]
    return date.fromisoformat(value) if value else None


def record_visit(con: sqlite3.Connection, day: date) -> date | None:
    with write_tx(con):
        before = previous_open(con, day)
        con.execute(
            "INSERT INTO day_visit(id,last_on,previous_on) VALUES (1,?,NULL)"
            " ON CONFLICT(id) DO UPDATE SET previous_on=day_visit.last_on, last_on=excluded.last_on"
            " WHERE day_visit.last_on <> excluded.last_on",
            (day.isoformat(),),
        )
    return before


def today_view(
    con: sqlite3.Connection,
    day: date,
    *,
    events: Sequence[AgendaEvent] = (),
    calendar_connected: bool = False,
    calendar_status: str = "ok",
    calendar_last_success_at: str | None = None,
    calendar_last_error_code: str | None = None,
    calendar_errors: Sequence[CalendarIssue] = (),
) -> TodayView:
    snapshot = agenda_snapshot(con, day, Agenda(calendar_connected, list(events), calendar_status))
    close = con.execute("SELECT state FROM day_close WHERE local_date=?", (day.isoformat(),))
    close_row = close.fetchone()
    return TodayView(
        **snapshot.model_dump(),
        calendar_connected=calendar_connected,
        calendar_status=calendar_status if calendar_connected else "desligada",
        calendar_last_success_at=calendar_last_success_at,
        calendar_last_error_code=calendar_last_error_code,
        calendar_errors=list(calendar_errors),
        events=sorted(events, key=lambda e: e.start),
        tasks=task_rows(
            con,
            "t.planned_on=? AND t.state IN ('aberta','feita')",
            (day.isoformat(),),
        ),
        carried=task_rows(con, "t.planned_on<? AND t.state='aberta'", (day.isoformat(),)),
        invoices=_invoices(con, day),
        previous_open_on=previous_open(con, day),
        close_state=close_row["state"] if close_row else None,
        habits=[
            TodayHabit(
                id=h["id"],
                name=h["name"],
                minimum=h["minimum"],
                result=h["days"][-1]["result"],
                paused=h["paused"],
            )
            for h in list_habits(con, day)
            if h["start_date"] <= day.isoformat()
        ],
        upload_destinations=[
            UploadDestination.model_validate(dict(row))
            for row in con.execute(
                "SELECT id,name,kind,currency FROM account"
                " WHERE archived_at IS NULL ORDER BY name,id"
            )
        ],
        free_today=free_today(con, day),
    )
