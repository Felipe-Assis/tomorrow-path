import sqlite3
from contextlib import closing
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Annotated, Literal
from uuid import UUID, uuid4

from pydantic import AwareDatetime, BaseModel, BeforeValidator, ConfigDict, Field, model_validator

from app.db import get_conn, write_tx
from app.errors import api_error
from app.services.routine_ids import RoutineIdAllocator, routine_id_allocator
from core import clock as wall_clock

MAX_INTEGER = 9007199254740991
TaskState = Literal["aberta", "feita", "largada"]
Minutes = Annotated[int, Field(strict=True, ge=0, le=MAX_INTEGER)]
Estimate = Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)]
Title = Annotated[str, Field(strict=True, min_length=1, max_length=500)]


def civil_date(value: object) -> object:
    if not isinstance(value, str) or len(value) != 10:
        raise ValueError("Use uma data civil.")
    if date.fromisoformat(value).isoformat() != value:
        raise ValueError("Use uma data civil.")
    return value


CivilDate = Annotated[date, BeforeValidator(civil_date)]


def completion_timestamp(value: object) -> object:
    if not isinstance(value, str) or value[10:11] != "T":
        raise ValueError("Use uma data e hora com fuso horário.")
    return value


class TaskCreate(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    client_id: UUID = Field(default_factory=uuid4)
    title: Title
    area_id: Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)] | None = None
    planned_on: CivilDate | None = None
    due_on: CivilDate | None = None
    estimate_min: Estimate | None = None
    actual_min: Minutes | None = None


class TaskPatch(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    expected_revision: Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)]
    title: Title | None = None
    area_id: Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)] | None = None
    planned_on: CivilDate | None = None
    due_on: CivilDate | None = None
    state: TaskState | None = None
    restore_done_at: Annotated[AwareDatetime, BeforeValidator(completion_timestamp)] | None = None
    estimate_min: Estimate | None = None
    actual_min: Minutes | None = None

    @model_validator(mode="after")
    def required_fields_not_null(self) -> "TaskPatch":
        for field in ("title", "state"):
            if field in self.model_fields_set and getattr(self, field) is None:
                raise ValueError("Campo obrigatório.")
        return self


class Task(BaseModel):
    id: int
    client_id: UUID
    title: str
    area_id: int | None
    planned_on: date | None
    due_on: date | None
    state: TaskState
    estimate_min: int | None
    actual_min: int | None
    done_at: datetime | None
    created_at: datetime
    updated_at: datetime
    revision: int
    source: Literal["local", "google_tasks"] = "local"


class TaskPage(BaseModel):
    items: list[Task]
    total: int
    limit: int
    offset: int


def insert_task(
    con: sqlite3.Connection,
    body: TaskCreate,
    *,
    google: tuple[str, str, str] | None = None,
    allocate_id: RoutineIdAllocator | None = None,
) -> tuple[Task, bool]:
    """Única inserção de tarefa (PC, celular, proposta e Google Tasks); quem chama abre a transação.

    O mesmo `client_id` devolve a tarefa existente sem sobrescrever (idempotência da fila).
    `google` é a origem (conta, lista, id) de uma tarefa importada do Google Tasks.
    """
    existing = con.execute(
        "SELECT * FROM task WHERE client_id=?", (str(body.client_id),)
    ).fetchone()
    if existing is not None:
        return Task.model_validate(dict(existing)), False
    now = wall_clock.now(UTC).isoformat()
    fields = body.model_dump(mode="json")
    if body.area_id is not None:
        area = con.execute("SELECT archived FROM life_area WHERE id=?", (body.area_id,)).fetchone()
        if area is None:
            raise api_error(404, "area_not_found", "Área não encontrada.")
        if area["archived"]:
            raise api_error(422, "area_archived", "Essa área está arquivada.")
    account, list_id, external_id = google or (None, None, None)
    task_id = (allocate_id or routine_id_allocator(con))("task")
    con.execute(
        "INSERT INTO task (id,client_id,title,planned_on,due_on,estimate_min,actual_min,"
        "created_at,updated_at,area_id,source,external_account,external_list_id,external_id)"
        " VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (
            task_id,
            fields["client_id"],
            fields["title"],
            fields["planned_on"],
            fields["due_on"],
            fields["estimate_min"],
            fields["actual_min"],
            now,
            now,
            fields["area_id"],
            "google_tasks" if google else "local",
            account,
            list_id,
            external_id,
        ),
    )
    row = con.execute("SELECT * FROM task WHERE id=?", (task_id,)).fetchone()
    return Task.model_validate(dict(row)), True


def create_task(path: Path, body: TaskCreate) -> tuple[Task, bool]:
    with closing(get_conn(path)) as con, write_tx(con):
        return insert_task(con, body)


def patch_task(path: Path, task_id: int, body: TaskPatch) -> Task:
    with closing(get_conn(path)) as con, write_tx(con):
        row = con.execute("SELECT * FROM task WHERE id=?", (task_id,)).fetchone()
        if row is None:
            raise api_error(404, "task_not_found", "Tarefa não encontrada.")
        if row["revision"] != body.expected_revision:
            raise api_error(409, "revision_conflict", "A tarefa mudou. Atualize antes de salvar.")
        fields = body.model_dump(
            mode="json", exclude_unset=True, exclude={"expected_revision", "restore_done_at"}
        )
        if (
            body.area_id is not None
            and con.execute("SELECT 1 FROM life_area WHERE id=?", (body.area_id,)).fetchone()
            is None
        ):
            raise api_error(404, "area_not_found", "Área não encontrada.")
        now = wall_clock.now(UTC)
        state_changed = body.state is not None and body.state != row["state"]
        restored = body.restore_done_at
        if restored is not None:
            if not state_changed or body.state != "feita":
                raise api_error(
                    422, "invalid_completion_restore", "Restaure a conclusão ao voltar para feita."
                )
            created = datetime.fromisoformat(row["created_at"])
            updated = datetime.fromisoformat(row["updated_at"])
            # O fechamento diário grava a conclusão com precisão de segundos.
            if not created.replace(microsecond=0) <= restored <= min(updated, now):
                raise api_error(
                    422,
                    "invalid_completion_restore",
                    "A data de conclusão está fora do período da tarefa.",
                )
        if not fields:
            return Task.model_validate(dict(row))
        if state_changed:
            fields["done_at"] = (
                (restored or now).astimezone(UTC).isoformat() if body.state == "feita" else None
            )
        fields.update(updated_at=now.isoformat(), revision=row["revision"] + 1)
        assignments = ",".join(f"{name}=?" for name in fields)
        con.execute(f"UPDATE task SET {assignments} WHERE id=?", (*fields.values(), task_id))
        row = con.execute("SELECT * FROM task WHERE id=?", (task_id,)).fetchone()
        return Task.model_validate(dict(row))


def list_tasks(
    path: Path,
    *,
    planned_on: date | None,
    due_on: date | None,
    state: TaskState | None,
    unscheduled: bool,
    limit: int,
    offset: int,
) -> TaskPage:
    clauses: list[str] = []
    values: list[str | int] = []
    for name, value in (("planned_on", planned_on), ("due_on", due_on), ("state", state)):
        if value is not None:
            clauses.append(f"{name}=?")
            values.append(value.isoformat() if isinstance(value, date) else value)
    if unscheduled:
        clauses.append("planned_on IS NULL")
    where = " WHERE " + " AND ".join(clauses) if clauses else ""
    with closing(get_conn(path)) as con:
        con.execute("BEGIN")
        total = con.execute(f"SELECT COUNT(*) FROM task{where}", values).fetchone()[0]
        rows = con.execute(
            f"SELECT * FROM task{where} ORDER BY id DESC LIMIT ? OFFSET ?",
            (*values, limit, offset),
        ).fetchall()
    return TaskPage(
        items=[Task.model_validate(dict(row)) for row in rows],
        total=total,
        limit=limit,
        offset=offset,
    )
