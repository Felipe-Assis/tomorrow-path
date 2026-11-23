"""Encerramento do dia e mudanças em lote nas tarefas da volta (F-22; 03 §4.2 `day_close`).

Tudo o que muda tarefas aqui roda numa transação só: uma revisão vencida devolve 409 e nada é
aplicado. Reabrir devolve as tarefas que ninguém mexeu depois e conta as outras, sem desfazer em
silêncio (03 §6). O humor do dia (X-10) é um toque opcional, sem nota nem média, e só sai no Ano.
"""

import json
import sqlite3
from datetime import UTC, date, datetime, timedelta
from typing import Annotated, Literal, Self

from pydantic import BaseModel, ConfigDict, Field, JsonValue, StringConstraints, model_validator

from app.db import write_tx
from app.errors import api_error
from app.services.rituals.today import TodayTask, task_rows
from app.services.rituals.year import YearBlock, register_year_block
from core import clock as wall_clock
from core.time.capacity import FUSO

MAX_INTEGER = 9007199254740991
Revision = Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)]
TaskId = Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)]
Mood = Literal["leve", "normal", "pesado"]
MOODS: tuple[Mood, ...] = ("leve", "normal", "pesado")


class TaskChange(BaseModel):
    model_config = ConfigDict(extra="forbid")
    task_id: TaskId
    expected_revision: Revision
    state: Literal["aberta", "largada"] | None = None
    planned_on: date | None = None


class TaskChanges(BaseModel):
    model_config = ConfigDict(extra="forbid")
    changes: Annotated[list[TaskChange], Field(min_length=1, max_length=100)]

    @model_validator(mode="after")
    def unique_tasks(self) -> Self:
        if len({change.task_id for change in self.changes}) != len(self.changes):
            raise ValueError("Escolha cada tarefa uma vez.")
        return self


class Decision(BaseModel):
    model_config = ConfigDict(extra="forbid")
    task_id: TaskId
    expected_revision: Revision
    action: Literal["amanha", "outro", "largar"]
    planned_on: date | None = None

    @model_validator(mode="after")
    def other_day_has_date(self) -> Self:
        if (self.action == "outro") != (self.planned_on is not None):
            raise ValueError("Escolha o dia só em Outro dia.")
        return self


class CloseIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_revision: Annotated[int, Field(strict=True, ge=0, le=MAX_INTEGER)]
    decisions: Annotated[list[Decision], Field(max_length=100)] = []
    diary: Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)] | None = None
    # Ausente mantém o que está gravado; null apaga.
    mood: Mood | None = None
    close: bool = False

    @model_validator(mode="after")
    def unique_tasks(self) -> Self:
        if len({decision.task_id for decision in self.decisions}) != len(self.decisions):
            raise ValueError("Escolha cada tarefa uma vez.")
        return self


class ReopenIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    expected_revision: Revision


class Moved(BaseModel):
    task_id: int
    title: str
    action: Literal["amanha", "outro", "largar"]
    planned_on: date | None


class CloseOut(BaseModel):
    date: date
    state: Literal["aberto", "rascunho", "encerrado"]
    decisions: list[Decision]
    diary: str | None
    mood: Mood | None
    closed_at: datetime | None
    revision: int
    open_tasks: list[TodayTask]
    done_tasks: list[TodayTask]
    moved: list[Moved]


class ReopenOut(BaseModel):
    close: CloseOut
    restored: list[str]
    kept: list[str]


def _now() -> str:
    return wall_clock.now(UTC).isoformat(timespec="seconds")


def _locked_tasks(
    con: sqlite3.Connection, changes: list[tuple[int, int]]
) -> dict[int, sqlite3.Row]:
    rows = {}
    for task_id, revision in changes:
        row = con.execute("SELECT * FROM task WHERE id=?", (task_id,)).fetchone()
        if row is None:
            raise api_error(404, "task_not_found", "Tarefa não encontrada.")
        if row["revision"] != revision:
            raise api_error(409, "revision_conflict", "Uma tarefa mudou. Atualize e tente de novo.")
        rows[task_id] = row
    return rows


def _update_task(
    con: sqlite3.Connection, row: sqlite3.Row, state: str, planned_on: str | None
) -> int:
    done_at = row["done_at"] if state == row["state"] else (_now() if state == "feita" else None)
    revision = int(row["revision"]) + 1
    con.execute(
        "UPDATE task SET state=?, planned_on=?, done_at=?, updated_at=?, revision=? WHERE id=?",
        (state, planned_on, done_at, _now(), revision, row["id"]),
    )
    return revision


def apply_changes(con: sqlite3.Connection, body: TaskChanges) -> list[TodayTask]:
    with write_tx(con):
        rows = _locked_tasks(con, [(c.task_id, c.expected_revision) for c in body.changes])
        for change in body.changes:
            row = rows[change.task_id]
            planned = row["planned_on"]
            if "planned_on" in change.model_fields_set:
                planned = change.planned_on.isoformat() if change.planned_on else None
            _update_task(con, row, change.state or row["state"], planned)
        ids = [c.task_id for c in body.changes]
        marks = ",".join("?" * len(ids))
        return task_rows(con, f"t.id IN ({marks})", ids)


def _close_row(con: sqlite3.Connection, day: date) -> sqlite3.Row | None:
    return con.execute("SELECT * FROM day_close WHERE local_date=?", (day.isoformat(),)).fetchone()


def get_close(con: sqlite3.Connection, day: date) -> CloseOut:
    row = _close_row(con, day)
    stored = json.loads(row["decisions"]) if row else []
    closed = row is not None and row["state"] == "encerrado"
    moved = []
    if closed:
        titles = {
            t.id: t.title
            for t in task_rows(
                con,
                f"t.id IN ({','.join('?' * len(stored))})" if stored else "0",
                [d["task_id"] for d in stored],
            )
        }
        moved = [
            Moved(
                task_id=d["task_id"],
                title=titles.get(d["task_id"], ""),
                action=d["action"],
                planned_on=d["after"]["planned_on"],
            )
            for d in stored
        ]
    return CloseOut(
        date=day,
        state=row["state"] if row else "aberto",
        decisions=[
            Decision.model_validate({k: d[k] for k in Decision.model_fields if k in d})
            for d in stored
        ],
        diary=row["diary"] if row else None,
        mood=row["mood"] if row else None,
        closed_at=row["closed_at"] if row else None,
        revision=row["revision"] if row else 0,
        open_tasks=task_rows(con, "t.planned_on=? AND t.state='aberta'", (day.isoformat(),)),
        done_tasks=task_rows(
            con,
            "t.state='feita' AND (t.planned_on=? OR date(t.done_at,'-3 hours')=?)",
            (day.isoformat(), day.isoformat()),
        ),
        moved=moved,
    )


def _target(day: date, decision: Decision) -> tuple[str, str]:
    if decision.action == "largar":
        return "largada", day.isoformat()
    if decision.action == "amanha":
        return "aberta", (day + timedelta(days=1)).isoformat()
    assert decision.planned_on is not None
    if decision.planned_on <= day:
        raise api_error(422, "close_date", "Escolha um dia depois de hoje.")
    return "aberta", decision.planned_on.isoformat()


def put_close(con: sqlite3.Connection, day: date, body: CloseIn, today: date) -> CloseOut:
    if day > today:
        raise api_error(422, "close_future", "Só dá para encerrar um dia que já começou.")
    with write_tx(con):
        row = _close_row(con, day)
        if (row["revision"] if row else 0) != body.expected_revision:
            raise api_error(409, "revision_conflict", "O encerramento mudou. Atualize a tela.")
        closed = row is not None and row["state"] == "encerrado"
        if closed and (body.close or body.decisions):
            raise api_error(409, "day_closed", "O dia já foi encerrado. Reabra para mudar.")
        decisions: list[dict[str, object]] = [d.model_dump(mode="json") for d in body.decisions]
        state = row["state"] if closed and row else "rascunho"
        closed_at = row["closed_at"] if row else None
        if body.close:
            pending = {
                task["id"]
                for task in con.execute(
                    "SELECT id FROM task WHERE planned_on=? AND state='aberta'",
                    (day.isoformat(),),
                )
            }
            if pending != {decision.task_id for decision in body.decisions}:
                raise api_error(
                    409, "task_moved", "As tarefas do dia mudaram. Atualize e tente de novo."
                )
            rows = _locked_tasks(con, [(d.task_id, d.expected_revision) for d in body.decisions])
            decisions = []
            for decision in body.decisions:
                task = rows[decision.task_id]
                if task["planned_on"] != day.isoformat() or task["state"] != "aberta":
                    raise api_error(
                        409, "task_moved", "Uma tarefa mudou. Atualize e tente de novo."
                    )
                new_state, planned = _target(day, decision)
                revision = _update_task(con, task, new_state, planned)
                decisions.append(
                    {
                        **decision.model_dump(mode="json"),
                        "before": {"state": task["state"], "planned_on": task["planned_on"]},
                        "after": {"state": new_state, "planned_on": planned, "revision": revision},
                    }
                )
            state, closed_at = "encerrado", _now()
        elif closed and row:
            decisions = json.loads(row["decisions"])
        else:
            for decision in body.decisions:
                _target(day, decision)
        mood = body.mood if "mood" in body.model_fields_set else (row["mood"] if row else None)
        con.execute(
            "INSERT INTO day_close(local_date,state,decisions,diary,mood,closed_at,revision)"
            " VALUES (?,?,?,?,?,?,1) ON CONFLICT(local_date) DO UPDATE SET state=excluded.state,"
            " decisions=excluded.decisions, diary=excluded.diary, mood=excluded.mood,"
            " closed_at=excluded.closed_at, revision=day_close.revision+1",
            (day.isoformat(), state, json.dumps(decisions), body.diary, mood, closed_at),
        )
        return get_close(con, day)


def reopen(con: sqlite3.Connection, day: date, body: ReopenIn) -> ReopenOut:
    with write_tx(con):
        row = _close_row(con, day)
        if row is None or row["revision"] != body.expected_revision:
            raise api_error(409, "revision_conflict", "O encerramento mudou. Atualize a tela.")
        if row["state"] != "encerrado":
            raise api_error(409, "day_open", "O dia não está encerrado.")
        stored = json.loads(row["decisions"])
        restored, kept = [], []
        for decision in stored:
            task = con.execute("SELECT * FROM task WHERE id=?", (decision["task_id"],)).fetchone()
            if task is None:
                continue
            if task["revision"] == decision["after"]["revision"]:
                before = decision["before"]
                _update_task(con, task, before["state"], before["planned_on"])
                restored.append(task["title"])
            else:
                kept.append(task["title"])
        drafts = [{k: d[k] for k in Decision.model_fields if k in d} for d in stored]
        for draft in drafts:
            current = con.execute(
                "SELECT revision FROM task WHERE id=?", (draft["task_id"],)
            ).fetchone()
            if current:
                draft["expected_revision"] = current["revision"]
        con.execute(
            "UPDATE day_close SET state='rascunho', closed_at=NULL, decisions=?,"
            " revision=revision+1 WHERE local_date=?",
            (json.dumps(drafts), day.isoformat()),
        )
        return ReopenOut(close=get_close(con, day), restored=restored, kept=kept)


def _today() -> date:
    return wall_clock.now(FUSO).date()


def mood_year_block(con: sqlite3.Connection, year: int) -> YearBlock | None:
    """Quantos dias de cada humor no ano e quantos ficaram sem registro, do primeiro até hoje."""
    rows = con.execute(
        "SELECT mood,count(*),min(local_date) FROM day_close WHERE mood IS NOT NULL"
        " AND local_date BETWEEN ? AND ? GROUP BY mood",
        (f"{year}-01-01", f"{year}-12-31"),
    ).fetchall()
    if not rows:
        return None
    counts = {row[0]: row[1] for row in rows}
    # Os dias antes do primeiro registro não contam como falta: seria cobrança no primeiro ano.
    first = date.fromisoformat(min(row[2] for row in rows))
    through = min(_today(), date(year, 12, 31))
    elapsed = (through - first).days + 1
    days: dict[str, int] = {mood: int(counts.get(mood, 0)) for mood in MOODS}
    data: dict[str, JsonValue] = {**days, "sem_registro": max(elapsed - sum(days.values()), 0)}
    return YearBlock(key="humor", data=data)


register_year_block("humor", mood_year_block)
