"""Diário: semanas com o gasto de cada dia e o que elas têm em comum. Só lê o que já foi gravado.

Vale o dia da compra, e a parcelada conta uma vez, inteira. Por isso as somas daqui não são as do
Mês, que seguem a fatura. Nada conta dias seguidos nem aponta ausência (Z-01, Z-06).
"""

import re
import sqlite3
from collections import Counter, defaultdict
from collections.abc import Callable
from dataclasses import asdict, dataclass, field
from datetime import date, datetime, timedelta
from typing import Literal

from pydantic import BaseModel

from app.errors import api_error
from app.services.rituals.day_close import Mood
from app.services.time.sleep import nights
from core.money.journal import (
    Book,
    Coverage,
    FactKind,
    FindingKind,
    Movement,
    Pending,
    Purchase,
    Refund,
    findings,
    stone_sizes,
    week_days,
    week_fact,
    week_start,
)
from core.money.recurring_spend import merchant_name
from core.time.capacity import FUSO

FIRST_DATE = date(2000, 1, 1)
MIN_OPEN_WEEKS = 4  # abre os meses mais novos até somar estas semanas
SIZE_DAYS = 365
_INSTALLMENT_LABEL = re.compile(r"\s*\(PARCELA [0-9]+ DE [0-9]+\)", re.IGNORECASE)
_IOF = re.compile(r"IOF\b")
_RECORDED = "(state='encerrado' OR nullif(trim(diary),'') IS NOT NULL OR mood IS NOT NULL)"

DayState = Literal["compra", "revisar", "sem_compra", "sem_dados", "futuro"]


class JournalDay(BaseModel):
    date: date
    # "sem_dados": a importação não cobre o dia; não dá para dizer que não houve compra.
    state: DayState
    cents: int
    purchases: int
    size: int
    closed: bool


class JournalFact(BaseModel):
    kind: FactKind
    name: str | None
    count: int
    cents: int


class JournalWeek(BaseModel):
    start: date
    end: date
    # Mês da quinta-feira: a semana que cruza dois meses fica no que tem mais dias dela.
    month: str
    total_cents: int
    # A importação cobre todos os dias até hoje.
    complete: bool
    days: list[JournalDay]
    # Lançamentos para revisar; com algum, o total ainda pode mudar.
    pending_count: int
    fact: JournalFact | None
    line: str | None
    goals_done: list[str]


class JournalMonth(BaseModel):
    month: str
    closed: bool
    weeks: int
    stones: int


class JournalFindingDay(BaseModel):
    date: date
    cents: int


class JournalFinding(BaseModel):
    """Números do achado; o sentido de cada um muda com o tipo (core/money/journal.py)."""

    kind: FindingKind
    start: date
    end: date
    days: list[JournalFindingDay]
    cents: int
    base_cents: int
    percent: int
    count: int
    of: int
    name: str | None


class JournalView(BaseModel):
    today: date
    today_closed: bool
    # Último dia que a importação de todas as contas em uso cobre.
    covered_until: date | None
    findings: list[JournalFinding]
    months: list[JournalMonth]
    # Só as semanas dos meses mais novos; as outras vêm por mês.
    weeks: list[JournalWeek]
    total_stones: int
    pending_count: int
    # Mês de Lançamentos com o item mais antigo para revisar.
    pending_month: str | None


class JournalPurchase(BaseModel):
    name: str
    cents: int
    category: str | None
    refund: bool
    installments: int | None
    # Total calculado pelas parcelas que já apareceram.
    estimated: bool


class JournalHabit(BaseModel):
    name: str
    minimum: bool


class JournalDayView(BaseModel):
    date: date
    state: DayState
    closed: bool
    line: str | None
    mood: Mood | None
    purchases: list[JournalPurchase]
    total_cents: int
    pending_count: int
    sleep_minutes: int | None
    habits: list[JournalHabit]
    tasks_done: int
    goals_done: list[str]


@dataclass(slots=True)
class _Entry:
    """Uma compra com as parcelas, o IOF e os estornos que apontam para ela."""

    day: date
    cents: int
    description: str
    category_id: int | None
    reviewed: bool
    refunded: bool = False
    waiting: list[int] = field(default_factory=list)  # ajustes ainda para revisar
    installments: int | None = None
    estimated: bool = False


@dataclass(slots=True)
class _Spending:
    entries: list[_Entry]
    refunds: list[tuple[Refund, str]]
    book: Book


def _local(value: str) -> date:
    return datetime.fromisoformat(value).astimezone(FUSO).date()


def _installment_entry(rows: list[sqlite3.Row]) -> _Entry | None:
    """A compra inteira, no dia em que foi feita; sem saber o dia, fica de fora."""
    cancelled = any(row["cancelled_at"] is not None for row in rows)
    rows = sorted(rows, key=lambda row: int(row["number"]))
    last = rows[-1]
    # A fatura em PDF repete a data da compra; nos outros arquivos só a 1ª parcela cai nela.
    dated = [row["posted_on"] for row in rows if row["source"] == "pdf" or row["number"] == 1]
    day = last["purchased_on"] or min(dated, default=None)
    if day is None:
        return None
    seen = -sum(row["amount_cents"] for row in rows)
    count = int(last["total_count"])
    estimated = last["total_cents"] is None and not cancelled and len(rows) < count
    if cancelled:
        cents = seen
    elif last["total_cents"] is not None:
        cents = abs(last["total_cents"])
    else:
        cents = seen - last["amount_cents"] * (count - len(rows))
    return _Entry(
        day=date.fromisoformat(day),
        cents=cents,
        description=_INSTALLMENT_LABEL.sub("", last["description_original"]),
        category_id=last["category_id"],
        reviewed=any(row["review_state"] == "revisado" for row in rows),
        installments=count,
        estimated=estimated,
    )


def _still_billed(purchases: list[list[sqlite3.Row]]) -> list[list[sqlite3.Row]]:
    """Junta à compra cancelada a parcela que a fatura seguinte ainda trouxe.

    A importação não liga parcela a compra cancelada e abre outra; sem juntar, as duas contariam.
    """

    def label(row: sqlite3.Row) -> tuple[object, ...]:
        text = _INSTALLMENT_LABEL.sub("", row["description_original"]).upper()
        return row["account_id"], row["posted_on"], text, row["total_count"]

    kept = [rows for rows in purchases if rows[0]["cancelled_at"] is None]
    for cancelled in (rows for rows in purchases if rows[0]["cancelled_at"] is not None):
        merged = list(cancelled)
        for other in list(kept):
            later = min(row["number"] for row in other) > max(row["number"] for row in cancelled)
            gap = abs(other[0]["amount_cents"] - cancelled[0]["amount_cents"])
            same = label(other[0]) == label(cancelled[0]) and gap <= other[0]["total_count"]
            if later and same and other[0]["source"] == "pdf":
                merged += other
                kept.remove(other)
        kept.append(merged)
    return kept


def _spending(con: sqlite3.Connection, today: date) -> _Spending:
    rows = con.execute(
        "SELECT t.id,t.account_id,a.kind AS account_kind,a.closing_day,t.posted_on,"
        "t.competence_month,t.amount_cents,t.kind,t.description_original,"
        "t.category_id,t.review_state,t.source,t.reversal_of_id,t.iof_of_id,"
        "i.number,i.purchase_id,p.total_count,p.total_cents,p.purchased_on,p.cancelled_at"
        " FROM [transaction] t JOIN account a ON a.id=t.account_id"
        " LEFT JOIN installment i ON i.id=t.installment_id"
        " LEFT JOIN installment_purchase p ON p.id=i.purchase_id"
        " WHERE a.currency='BRL' AND t.voided_at IS NULL"
        " ORDER BY t.posted_on,t.id"
    ).fetchall()
    by_id: dict[int, _Entry] = {}
    parcels: dict[int, list[sqlite3.Row]] = defaultdict(list)
    adjustments: list[sqlite3.Row] = []
    for row in rows:
        if row["kind"] == "estorno" or row["iof_of_id"] is not None:
            adjustments.append(row)
        elif row["kind"] == "despesa" and row["purchase_id"] is not None:
            parcels[row["purchase_id"]].append(row)
        elif row["kind"] == "despesa":
            by_id[row["id"]] = _Entry(
                day=date.fromisoformat(row["posted_on"]),
                cents=-row["amount_cents"],
                description=row["description_original"],
                category_id=row["category_id"],
                reviewed=row["review_state"] == "revisado",
            )
    entries = list(by_id.values())
    undated: set[int] = set()
    for group in _still_billed(list(parcels.values())):
        entry = _installment_entry(group)
        if entry is None:
            undated.update(row["id"] for row in group)
            continue
        entries.append(entry)
        by_id.update((row["id"], entry) for row in group)

    refunds: list[tuple[Refund, str]] = []
    pending: list[Pending] = []
    for row in adjustments:
        parent = row["iof_of_id"] if row["iof_of_id"] is not None else row["reversal_of_id"]
        if parent in undated:
            continue
        reviewed = row["review_state"] == "revisado"
        owner = by_id.get(parent)
        day = date.fromisoformat(row["posted_on"])
        if owner is not None:
            if reviewed:
                owner.cents -= row["amount_cents"]
                owner.refunded = owner.refunded or row["kind"] == "estorno"
            else:
                owner.waiting.append(abs(row["amount_cents"]))
        elif row["kind"] == "despesa":
            entries.append(
                _Entry(
                    day=day,
                    cents=-row["amount_cents"],
                    description=row["description_original"],
                    category_id=row["category_id"],
                    reviewed=reviewed,
                )
            )
        elif day > today:
            continue
        elif reviewed:
            refund = Refund(day, row["amount_cents"], row["category_id"])
            refunds.append((refund, row["description_original"]))
        else:
            pending.append(
                Pending(day, row["amount_cents"], row["description_original"], row["category_id"])
            )

    entries = [entry for entry in entries if entry.day <= today]
    for entry in entries:
        waiting = entry.waiting if entry.reviewed else [max(entry.cents, 0)]
        pending += [
            Pending(entry.day, cents, entry.description.upper(), entry.category_id)
            for cents in waiting
        ]
    # Compra devolvida por inteiro some da tela.
    entries = [entry for entry in entries if entry.reviewed and entry.cents > 0]
    spending_accounts = {row["account_id"] for row in rows if row["kind"] == "despesa"}
    movements = [
        Movement(
            row["account_id"],
            date.fromisoformat(row["posted_on"]),
            row["source"] != "manual",
            invoice=row["competence_month"] if row["account_kind"] == "cartao" else None,
            closing_day=row["closing_day"],
            installment=row["purchase_id"] is not None,
            purchase=row["kind"] == "despesa" and row["iof_of_id"] is None,
        )
        for row in rows
        if row["account_id"] in spending_accounts and row["posted_on"] <= today.isoformat()
    ]
    book = Book(
        purchases=[
            Purchase(
                day=entry.day,
                cents=entry.cents,
                description=entry.description.upper(),
                category_id=entry.category_id,
                refunded=entry.refunded,
                fee=_IOF.match(entry.description.upper()) is not None,
            )
            for entry in entries
        ],
        refunds=[refund for refund, _ in refunds],
        pending=pending,
        coverage=Coverage(movements),
        today=today,
    )
    return _Spending(entries, refunds, book)


def _goals(con: sqlite3.Connection) -> dict[date, list[str]]:
    by_day: dict[date, list[str]] = defaultdict(list)
    for title, happened_at in con.execute(
        "SELECT g.title,max(e.happened_at) FROM goal g"
        " JOIN goal_state_event e ON e.goal_id=g.id AND e.to_state='concluida'"
        " WHERE g.state='concluida' GROUP BY g.id ORDER BY g.id"
    ):
        by_day[_local(happened_at)].append(title)
    return by_day


def _done_tasks(con: sqlite3.Connection) -> Counter[date]:
    rows = con.execute("SELECT done_at FROM task WHERE state='feita' AND done_at IS NOT NULL")
    return Counter(_local(row[0]) for row in rows)


def _habits(con: sqlite3.Connection) -> dict[date, list[str]]:
    by_day: dict[date, list[str]] = defaultdict(list)
    for day, name in con.execute(
        "SELECT r.local_date,h.name FROM habit_record r JOIN habit h ON h.id=r.habit_id"
        " WHERE r.result IN ('feito','minimo')"
    ):
        by_day[date.fromisoformat(day)].append(name)
    return by_day


def _state(book: Book, day: date, today: date) -> DayState:
    if day > today:
        return "futuro"
    if book.by_day.get(day):
        return "compra"
    if book.pending_days[day]:
        return "revisar"
    return "sem_compra" if book.coverage.complete(day) else "sem_dados"


class _Weeks:
    """Monta as semanas que têm algo; as vazias nem entram na lista."""

    def __init__(self, con: sqlite3.Connection, today: date) -> None:
        self.today = today
        self.book = _spending(con, today).book
        self.closes = {
            date.fromisoformat(row["local_date"]): row
            for row in con.execute(
                f"SELECT local_date,state,diary FROM day_close WHERE {_RECORDED}"
            )
        }
        self.habits = _habits(con)
        self.goals = _goals(con)
        newest = max(self.book.by_day, default=today)
        self.size: Callable[[int], int] = stone_sizes(
            cents
            for day, cents in self.book.totals.items()
            if cents > 0 and (newest - day).days < SIZE_DAYS
        )
        # Uma parcela antiga traz a data da compra, às vezes meses antes da primeira fatura.
        since = self.book.coverage.since or FIRST_DATE
        money = {*self.book.totals, *self.book.pending_days}
        found = {day for day in money if day >= since} | {*self.closes, *self.habits}
        found |= {*self.goals, *_done_tasks(con)}
        starts = {week_start(day) for day in found if FIRST_DATE <= day <= today}
        if starts:
            # Semana coberta e sem compra também diz algo: aparece entre as outras.
            start = min(starts)
            while start <= max(starts):
                if self.book.covered(week_days(start)):
                    starts.add(start)
                start += timedelta(weeks=1)
        self.months: dict[str, list[date]] = defaultdict(list)
        for start in sorted(starts, reverse=True):
            self.months[(start + timedelta(days=3)).strftime("%Y-%m")].append(start)

    def stones(self, starts: list[date]) -> int:
        days = {day for start in starts for day in week_days(start)}
        return sum(row["state"] == "encerrado" for day, row in self.closes.items() if day in days)

    def _day(self, day: date) -> JournalDay:
        items = self.book.by_day.get(day, [])
        cents = self.book.totals.get(day, 0)
        return JournalDay(
            date=day,
            state=_state(self.book, day, self.today),
            cents=cents,
            purchases=len(items),
            size=self.size(cents) if items else 0,
            closed=day in self.closes and self.closes[day]["state"] == "encerrado",
        )

    def week(self, month: str, start: date) -> JournalWeek:
        days = week_days(start)
        habits = Counter(name for day in days for name in self.habits.get(day, ()))
        fact = week_fact(self.book, start, habits)
        lines = [self.closes[day]["diary"] for day in reversed(days) if day in self.closes]
        return JournalWeek(
            start=start,
            end=days[-1],
            month=month,
            total_cents=self.book.total(days),
            complete=self.book.covered(day for day in days if day <= self.today),
            days=[self._day(day) for day in days],
            pending_count=sum(self.book.pending_days[day] for day in days),
            fact=JournalFact(**asdict(fact)) if fact else None,
            line=next((line.strip() for line in lines if line and line.strip()), None),
            goals_done=[title for day in days for title in self.goals.get(day, ())],
        )


def journal_weeks(con: sqlite3.Connection, today: date, month: str) -> list[JournalWeek]:
    weeks = _Weeks(con, today)
    return [weeks.week(month, start) for start in weeks.months.get(month, ())]


def journal_view(con: sqlite3.Connection, today: date) -> JournalView:
    weeks = _Weeks(con, today)
    opened: list[JournalWeek] = []
    for month, starts in weeks.months.items():
        if len(opened) >= MIN_OPEN_WEEKS:
            break
        opened += [weeks.week(month, start) for start in starts]
    names = dict(con.execute("SELECT id,name FROM category").fetchall())
    closed = {row[0] for row in con.execute("SELECT month FROM month_close WHERE state='fechado'")}
    pending_count, pending_month = con.execute(
        "SELECT count(*),min(t.competence_month) FROM [transaction] t"
        " JOIN account a ON a.id=t.account_id WHERE a.currency='BRL' AND t.voided_at IS NULL"
        " AND t.kind IN ('despesa','estorno') AND t.review_state='pendente' AND t.posted_on<=?",
        (today.isoformat(),),
    ).fetchone()
    return JournalView(
        today=today,
        today_closed=today in weeks.closes and weeks.closes[today]["state"] == "encerrado",
        covered_until=weeks.book.coverage.until,
        findings=[
            JournalFinding.model_validate(
                {**asdict(item), "name": item.name or names.get(item.category_id)}
            )
            for item in findings(weeks.book)
        ],
        months=[
            JournalMonth(
                month=month, closed=month in closed, weeks=len(starts), stones=weeks.stones(starts)
            )
            for month, starts in weeks.months.items()
        ],
        weeks=opened,
        total_stones=sum(row["state"] == "encerrado" for row in weeks.closes.values()),
        pending_count=pending_count,
        pending_month=pending_month,
    )


def journal_day(con: sqlite3.Connection, today: date, day: date) -> JournalDayView:
    if not FIRST_DATE <= day <= today:
        raise api_error(422, "invalid_date", "Escolha uma data de 2000 até hoje.")
    spending = _spending(con, today)
    names = dict(con.execute("SELECT id,name FROM category").fetchall())
    purchases = [
        JournalPurchase(
            name=merchant_name(entry.description),
            cents=entry.cents,
            category=names.get(entry.category_id),
            refund=False,
            installments=entry.installments,
            estimated=entry.estimated,
        )
        for entry in sorted(spending.entries, key=lambda entry: -entry.cents)
        if entry.day == day
    ]
    purchases += [
        JournalPurchase(
            name=merchant_name(description),
            cents=refund.cents,
            category=names.get(refund.category_id),
            refund=True,
            installments=None,
            estimated=False,
        )
        for refund, description in spending.refunds
        if refund.day == day
    ]
    key = day.isoformat()
    close = con.execute("SELECT * FROM day_close WHERE local_date=?", (key,)).fetchone()
    enabled = con.execute("SELECT sleep_enabled FROM settings WHERE id=1").fetchone()[0]
    night = next(iter(nights(con, day, day)), None) if enabled else None
    return JournalDayView(
        date=day,
        state=_state(spending.book, day, today),
        closed=close is not None and close["state"] == "encerrado",
        line=(close["diary"] or "").strip() or None if close else None,
        mood=close["mood"] if close else None,
        purchases=purchases,
        total_cents=spending.book.totals.get(day, 0),
        pending_count=spending.book.pending_days[day],
        sleep_minutes=round((night.wake_at - night.bed_at).total_seconds() / 60) if night else None,
        habits=[
            JournalHabit(name=name, minimum=result == "minimo")
            for name, result in con.execute(
                "SELECT h.name,r.result FROM habit_record r JOIN habit h ON h.id=r.habit_id"
                " WHERE r.local_date=? AND r.result IN ('feito','minimo') ORDER BY h.name",
                (key,),
            )
        ],
        tasks_done=_done_tasks(con)[day],
        goals_done=_goals(con).get(day, []),
    )
