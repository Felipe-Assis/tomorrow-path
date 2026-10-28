"""Passos e frequência cardíaca de repouso do dia, vindos do Gadgetbridge (X-3, R11 §6.4).

Desligado por padrão. Um número por dia e tipo, sem meta, cor ou alerta: a Semana e o Ano mostram
só a média dos dias que têm número. Nada daqui vai para o MCP (04 §5.5).
"""

import sqlite3
from datetime import date, timedelta

from pydantic import BaseModel

from app.services.rituals import year as year_service
from core.integrations.gadgetbridge import DailyMetric

SOURCE = "gadgetbridge"


class DailyMetricsOut(BaseModel):
    steps_avg: int | None
    steps_days: int
    resting_hr_avg: int | None
    resting_hr_days: int


def enabled(con: sqlite3.Connection) -> bool:
    return bool(con.execute("SELECT daily_metrics_enabled FROM settings WHERE id=1").fetchone()[0])


def set_enabled(con: sqlite3.Connection, value: bool) -> bool:
    """Grava a opção e devolve se ela mudou. Desligar apaga os números: o arquivo os devolve."""
    if value == enabled(con):
        return False
    con.execute(
        "UPDATE settings SET daily_metrics_enabled=?, revision=revision+1 WHERE id=1", (value,)
    )
    if not value:
        con.execute("DELETE FROM daily_metric")
    return True


def store(con: sqlite3.Connection, metrics: list[DailyMetric], device: int, today: date) -> None:
    # O dia de hoje ainda está andando: só entram dias fechados.
    for item in metrics:
        if item.device_id != device or item.day >= today:
            continue
        for kind, value in (("passos", item.steps), ("fc_repouso", item.resting_hr)):
            if value is not None:
                con.execute(
                    "INSERT INTO daily_metric(local_date, kind, value, source) VALUES (?,?,?,?)"
                    " ON CONFLICT(local_date, kind, source) DO UPDATE SET value=excluded.value",
                    (item.day.isoformat(), kind, value, SOURCE),
                )


def summary(con: sqlite3.Connection, first: date, last: date) -> DailyMetricsOut | None:
    """Média dos dias com número entre `first` e `last`; None com a opção desligada ou sem dia."""
    if not enabled(con):
        return None
    found = {}
    for kind in ("passos", "fc_repouso"):
        row = con.execute(
            "SELECT count(*), sum(value) FROM daily_metric"
            " WHERE kind=? AND local_date BETWEEN ? AND ?",
            (kind, first.isoformat(), last.isoformat()),
        ).fetchone()
        found[kind] = (row[0], (row[1] + row[0] // 2) // row[0] if row[0] else None)
    if not found["passos"][0] and not found["fc_repouso"][0]:
        return None
    return DailyMetricsOut(
        steps_avg=found["passos"][1],
        steps_days=found["passos"][0],
        resting_hr_avg=found["fc_repouso"][1],
        resting_hr_days=found["fc_repouso"][0],
    )


def week_summary(con: sqlite3.Connection, start: date) -> DailyMetricsOut | None:
    return summary(con, start, start + timedelta(days=6))


def _year_block(con: sqlite3.Connection, year: int) -> year_service.YearBlock | None:
    found = summary(con, date(year, 1, 1), date(year, 12, 31))
    if found is None:
        return None
    return year_service.YearBlock(key="passos_fc", data=found.model_dump())


year_service.register_year_block("passos_fc", _year_block)
