"""Diário: os dias que têm algo, do mais recente para trás. Só lê o que os rituais já gravaram.

Dia sem registro simplesmente não vem: nada conta dias seguidos nem aponta ausência (Z-01, Z-06).
"""

import sqlite3
from collections import defaultdict
from datetime import date, datetime, timedelta

from pydantic import BaseModel

from app.errors import api_error
from app.services.rituals.day_close import Mood
from core.time.capacity import FUSO

DEFAULT_DAYS = 30
MAX_DAYS = 92
FIRST_DATE = date(2000, 1, 1)
MONTH_NAMES = (
    "janeiro",
    "fevereiro",
    "março",
    "abril",
    "maio",
    "junho",
    "julho",
    "agosto",
    "setembro",
    "outubro",
    "novembro",
    "dezembro",
)
_SPEND_FILTER = (
    "t.voided_at IS NULL AND a.currency='BRL' AND t.kind='despesa' AND t.review_state='revisado'"
    " AND t.amount_cents<0"
)
_MOOD_OR_LINE = "(state='encerrado' OR nullif(trim(diary),'') IS NOT NULL OR mood IS NOT NULL)"


class JournalSpend(BaseModel):
    description: str
    amount_cents: int
    category: str | None


class JournalDay(BaseModel):
    date: date
    closed: bool
    line: str | None
    mood: Mood | None
    tasks_done: int
    habits_done: int
    largest_spend: JournalSpend | None
    goals_done: list[str]
    months_closed: list[str]


class JournalMonth(BaseModel):
    month: str
    name: str
    closed: bool
    stones: int


class JournalView(BaseModel):
    today: date
    days: list[JournalDay]
    months: list[JournalMonth]
    next_before: date | None
    total_stones: int


def _local(value: str) -> date:
    return datetime.fromisoformat(value).astimezone(FUSO).date()


def _goals(con: sqlite3.Connection) -> list[tuple[date, str]]:
    rows = con.execute(
        "SELECT g.title,max(e.happened_at) FROM goal g"
        " JOIN goal_state_event e ON e.goal_id=g.id AND e.to_state='concluida'"
        " WHERE g.state='concluida' GROUP BY g.id"
    )
    return [(_local(row[1]), row[0]) for row in rows]


def _closed_months(con: sqlite3.Connection) -> list[tuple[date, str]]:
    rows = con.execute(
        "SELECT month,closed_at FROM month_close WHERE state='fechado' AND closed_at IS NOT NULL"
    )
    return [(_local(row["closed_at"]), row["month"]) for row in rows]


def _days(
    con: sqlite3.Connection,
    start: date,
    end: date,
    goals: list[tuple[date, str]],
    closed_months: list[tuple[date, str]],
) -> list[JournalDay]:
    first, stop = start.isoformat(), end.isoformat()
    span = (first, stop)
    closes = {
        row["local_date"]: row
        for row in con.execute(
            f"SELECT local_date,state,diary,mood FROM day_close WHERE {_MOOD_OR_LINE}"
            " AND local_date>=? AND local_date<?",
            span,
        )
    }
    done: dict[str, int] = defaultdict(int)
    for (value,) in con.execute(
        "SELECT done_at FROM task WHERE state='feita' AND done_at>=? AND done_at<?",
        ((start - timedelta(days=1)).isoformat(), (end + timedelta(days=1)).isoformat()),
    ):
        on = _local(value)
        if start <= on < end:
            done[on.isoformat()] += 1
    habits: dict[str, int] = dict(
        con.execute(
            "SELECT local_date,count(DISTINCT habit_id) FROM habit_record"
            " WHERE result IN ('feito','minimo') AND local_date>=? AND local_date<?"
            " GROUP BY local_date",
            span,
        ).fetchall()
    )
    spends: dict[str, JournalSpend] = {}
    for row in con.execute(
        "SELECT t.posted_on,t.description_original,t.amount_cents,c.name FROM [transaction] t"
        " JOIN account a ON a.id=t.account_id LEFT JOIN category c ON c.id=t.category_id"
        f" WHERE {_SPEND_FILTER} AND t.posted_on>=? AND t.posted_on<?"
        " ORDER BY t.posted_on,t.amount_cents,t.id",
        span,
    ):
        spends.setdefault(
            row[0], JournalSpend(description=row[1], amount_cents=-row[2], category=row[3])
        )
    goals_by_day: dict[str, list[str]] = defaultdict(list)
    for on, title in goals:
        if start <= on < end:
            goals_by_day[on.isoformat()].append(title)
    months_by_day: dict[str, list[str]] = defaultdict(list)
    for on, month in closed_months:
        if start <= on < end:
            months_by_day[on.isoformat()].append(month)
    keys = set(closes) | set(done) | set(habits) | set(spends) | set(goals_by_day)
    keys |= set(months_by_day)
    return [
        JournalDay(
            date=date.fromisoformat(key),
            closed=key in closes and closes[key]["state"] == "encerrado",
            line=(closes[key]["diary"] or None) if key in closes else None,
            mood=closes[key]["mood"] if key in closes else None,
            tasks_done=done.get(key, 0),
            habits_done=habits.get(key, 0),
            largest_spend=spends.get(key),
            goals_done=goals_by_day.get(key, []),
            months_closed=months_by_day.get(key, []),
        )
        for key in sorted(keys, reverse=True)
    ]


def _latest_before(
    con: sqlite3.Connection,
    start: date,
    goals: list[tuple[date, str]],
    closed_months: list[tuple[date, str]],
) -> date | None:
    """A data mais recente com algo antes de `start`, para a próxima página não vir vazia."""
    key = start.isoformat()
    found: list[date] = [on for on, _ in goals + closed_months if on < start]
    for query in (
        f"SELECT max(local_date) FROM day_close WHERE local_date<? AND {_MOOD_OR_LINE}",
        "SELECT max(local_date) FROM habit_record"
        " WHERE local_date<? AND result IN ('feito','minimo')",
        "SELECT max(t.posted_on) FROM [transaction] t JOIN account a ON a.id=t.account_id"
        f" WHERE t.posted_on<? AND {_SPEND_FILTER}",
    ):
        value = con.execute(query, (key,)).fetchone()[0]
        if value:
            found.append(date.fromisoformat(value))
    # O índice ordena pelo texto em UTC; a primeira que cair antes de `start` no fuso é a mais nova.
    for (value,) in con.execute(
        "SELECT done_at FROM task WHERE state='feita' AND done_at<? ORDER BY done_at DESC",
        ((start + timedelta(days=1)).isoformat(),),
    ):
        on = _local(value)
        if on < start:
            found.append(on)
            break
    return max(found, default=None)


def journal_view(
    con: sqlite3.Connection, today: date, before: date | None, limit: int
) -> JournalView:
    if before is not None and before < FIRST_DATE:
        raise api_error(422, "invalid_date", "Informe uma data a partir de 2000.")
    tomorrow = today + timedelta(days=1)
    end = min(before, tomorrow) if before else tomorrow
    start = end - timedelta(days=limit)
    goals, closed_months = _goals(con), _closed_months(con)
    days = _days(con, start, end, goals, closed_months)
    older = _latest_before(con, start, goals, closed_months)
    # Janela vazia com passado guardado: salta para ele, senão a tela mostraria só "Ver mais dias".
    if not days and older:
        end = older + timedelta(days=1)
        start = end - timedelta(days=limit)
        days = _days(con, start, end, goals, closed_months)
        older = _latest_before(con, start, goals, closed_months)
    stones: dict[str, int] = dict(
        con.execute(
            "SELECT substr(local_date,1,7),count(*) FROM day_close WHERE state='encerrado'"
            " GROUP BY 1"
        ).fetchall()
    )
    closed = {row[0] for row in con.execute("SELECT month FROM month_close WHERE state='fechado'")}
    months = sorted({day.date.strftime("%Y-%m") for day in days}, reverse=True)
    return JournalView(
        today=today,
        days=days,
        months=[
            JournalMonth(
                month=month,
                name=MONTH_NAMES[int(month[5:]) - 1],
                closed=month in closed,
                stones=stones.get(month, 0),
            )
            for month in months
        ],
        next_before=older + timedelta(days=1) if older else None,
        total_stones=sum(stones.values()),
    )
