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


# (dia, tipo, número novo); None retira o número daquele dia.
Change = tuple[str, str, int | None]


def plan(
    con: sqlite3.Connection, metrics: list[DailyMetric], device: int, today: date
) -> list[Change]:
    """O que muda nos números para refletir o arquivo, só do aparelho escolhido.

    O dia de hoje ainda está andando: só entram dias fechados. O que a fonte informa como sem
    medida retira o número guardado, e números de outro aparelho saem. Dias que o arquivo não traz
    ficam como estão.
    """
    wanted: dict[tuple[str, str], int | None] = {}
    for item in metrics:
        if item.device_id == device and item.day < today:
            wanted[(item.day.isoformat(), "passos")] = item.steps
            wanted[(item.day.isoformat(), "fc_repouso")] = item.resting_hr
    current = {
        (row["local_date"], row["kind"]): (row["value"], row["device_id"])
        for row in con.execute("SELECT local_date, kind, value, device_id FROM daily_metric")
    }
    for key, (_, owner) in current.items():
        if owner != device:
            wanted.setdefault(key, None)
    changes = []
    for (day, kind), value in sorted(wanted.items()):
        old = current.get((day, kind))
        if old == (value, device) or (old is None and value is None):
            continue
        changes.append((day, kind, value))
    return changes


def apply(
    con: sqlite3.Connection, changes: list[Change], device: int, batch: int | None
) -> list[dict]:
    """Grava as mudanças no lote e devolve as linhas que ele substituiu ou retirou."""
    replaced = []
    for day, kind, value in changes:
        old = con.execute(
            "SELECT local_date, kind, value, device_id, import_batch_id FROM daily_metric"
            " WHERE local_date=? AND kind=? AND source=?",
            (day, kind, SOURCE),
        ).fetchone()
        if old:
            replaced.append(dict(old))
        if value is None:
            con.execute(
                "DELETE FROM daily_metric WHERE local_date=? AND kind=? AND source=?",
                (day, kind, SOURCE),
            )
        else:
            con.execute(
                "INSERT INTO daily_metric(local_date, kind, value, source, device_id,"
                " import_batch_id) VALUES (?,?,?,?,?,?) ON CONFLICT(local_date, kind, source)"
                " DO UPDATE SET value=excluded.value, device_id=excluded.device_id,"
                " import_batch_id=excluded.import_batch_id",
                (day, kind, value, SOURCE, device, batch),
            )
    return replaced


def undo(con: sqlite3.Connection, batch: int, replaced: list[dict]) -> None:
    """Tira os números do lote e devolve os que ele substituiu (com a opção desligada, só tira)."""
    con.execute("DELETE FROM daily_metric WHERE import_batch_id=?", (batch,))
    if not enabled(con):
        return
    for old in replaced:
        con.execute(
            "INSERT INTO daily_metric(local_date, kind, value, source, device_id, import_batch_id)"
            " VALUES (?,?,?,?,?,?)",
            (
                old["local_date"],
                old["kind"],
                old["value"],
                SOURCE,
                old["device_id"],
                old["import_batch_id"],
            ),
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
