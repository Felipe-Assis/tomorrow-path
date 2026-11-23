"""Lembretes devidos agora e a hora sugerida para encerrar o dia (W-3).

Tudo é calculado aqui, em hora de São Paulo, para o app desktop só mostrar. Os textos não contam
atraso nem cobram: dizem o que está à espera.
"""

import sqlite3
from datetime import date, datetime, time
from statistics import median
from typing import Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel

from app.services.rituals.week import monday
from core import clock as wall_clock

FUSO = ZoneInfo("America/Sao_Paulo")
MIN_CLOSINGS = 5
RECENT_CLOSINGS = 14
SUNDAY = 6


class Reminder(BaseModel):
    key: Literal["dia", "semana", "mes"]
    title: str
    text: str
    route: str


class DueReminders(BaseModel):
    reminders: list[Reminder]


class SuggestedTime(BaseModel):
    # Fica nulo até haver encerramentos suficientes; a tela só oferece, nunca grava.
    time: str | None
    closings: int


def _after(now: datetime, hour: str) -> bool:
    return now.time() >= time.fromisoformat(hour)


def _month_start(day: date) -> date:
    return day.replace(day=1)


def _previous_month(day: date) -> str:
    first = _month_start(day)
    year, number = (first.year, first.month - 1) if first.month > 1 else (first.year - 1, 12)
    return f"{year:04d}-{number:02d}"


def due_reminders(con: sqlite3.Connection, now: datetime | None = None) -> DueReminders:
    now = (now or wall_clock.now(FUSO)).astimezone(FUSO)
    today = now.date()
    prefs = con.execute("SELECT * FROM settings WHERE id=1").fetchone()
    due: list[Reminder] = []

    if prefs["reminder_day_enabled"] and _after(now, prefs["reminder_day_time"]):
        closed = con.execute(
            "SELECT 1 FROM day_close WHERE local_date=? AND state='encerrado'", (today.isoformat(),)
        ).fetchone()
        if not closed:
            due.append(
                Reminder(
                    key="dia",
                    title="Encerrar o dia",
                    text="Quando quiser, a pedra de hoje espera.",
                    route="/hoje/encerrar",
                )
            )

    if (
        prefs["reminder_week_enabled"]
        and today.weekday() == SUNDAY
        and _after(now, prefs["reminder_week_time"])
    ):
        done = con.execute(
            "SELECT 1 FROM weekly_review WHERE week_start=? AND finished_at IS NOT NULL",
            (monday(today).isoformat(),),
        ).fetchone()
        if not done:
            due.append(
                Reminder(
                    key="semana",
                    title="Revisar a semana",
                    text="Quando quiser, a semana pode ser olhada com calma.",
                    route="/semana",
                )
            )

    # Só nos três primeiros dias: passado isso, repetir vira cobrança (Z-01).
    if prefs["reminder_month_enabled"] and (
        today.day <= 3 and _after(now, prefs["reminder_month_time"])
    ):
        month = _previous_month(today)
        closed = con.execute(
            "SELECT 1 FROM month_close WHERE month=? AND state='fechado'", (month,)
        ).fetchone()
        has_entries = con.execute(
            "SELECT 1 FROM [transaction] WHERE competence_month=? AND voided_at IS NULL LIMIT 1",
            (month,),
        ).fetchone()
        if not closed and has_entries:
            due.append(
                Reminder(
                    key="mes",
                    title="Fechar o mês",
                    text="Quando quiser, o mês passado está pronto para ser conferido.",
                    route=f"/mes/{month}/fechamento",
                )
            )
    return DueReminders(reminders=due)


def suggested_day_time(con: sqlite3.Connection) -> SuggestedTime:
    """Mediana da hora dos últimos 14 encerramentos, só com 5 ou mais."""
    rows = con.execute(
        "SELECT closed_at FROM day_close WHERE state='encerrado' AND closed_at IS NOT NULL"
        " ORDER BY closed_at DESC LIMIT ?",
        (RECENT_CLOSINGS,),
    ).fetchall()
    if len(rows) < MIN_CLOSINGS:
        return SuggestedTime(time=None, closings=len(rows))
    minutes = []
    for row in rows:
        local = datetime.fromisoformat(row["closed_at"]).astimezone(FUSO)
        value = local.hour * 60 + local.minute
        # Encerrar de madrugada pertence à noite anterior; senão 23:50 e 00:10 ficam longe.
        minutes.append(value + 1440 if value < 240 else value)
    middle = int(median(minutes)) % 1440
    return SuggestedTime(time=f"{middle // 60:02d}:{middle % 60:02d}", closings=len(rows))
