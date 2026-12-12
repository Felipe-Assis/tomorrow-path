"""Importação explícita: a cópia local conserva sua origem e suas edições."""

import hashlib
import json
import sqlite3
from datetime import datetime

from pydantic import BaseModel

from app.db import write_tx
from app.services.routine_ids import routine_id_allocator
from app.services.time.tasks import TaskCreate, insert_task
from core.integrations.google_calendar import LIST_SCOPE, GoogleCalendar, GoogleError
from core.integrations.google_tasks import TASKS_SCOPE, GoogleTasks


class GoogleTasksStatus(BaseModel):
    connected: bool
    enabled: bool
    last_success_at: str | None = None
    last_error_code: str | None = None
    new_count: int = 0
    existing_count: int = 0


def status(conn: sqlite3.Connection) -> GoogleTasksStatus:
    connection = conn.execute("SELECT * FROM calendar_connection WHERE id=1").fetchone()
    row = conn.execute("SELECT * FROM google_tasks_config WHERE id=1").fetchone()
    return GoogleTasksStatus(
        connected=connection is not None,
        enabled=bool(row and row["enabled"]),
        last_success_at=row["last_success_at"] if row else None,
        last_error_code=(
            "unauthorized"
            if connection and connection["status"] == "precisa_entrar"
            else row["last_error_code"]
            if row
            else "tasks_identity"
            if connection and connection["last_error_code"] == "tasks_identity"
            else None
        ),
        new_count=row["new_count"] if row else 0,
        existing_count=row["existing_count"] if row else 0,
    )


def account_key(client: GoogleCalendar, scopes: set[str]) -> str:
    if LIST_SCOPE not in scopes:
        raise GoogleError("tasks_identity")
    try:
        calendars = client.calendars()
    except GoogleError as error:
        if error.code == "forbidden":
            raise GoogleError("tasks_identity") from None
        raise
    primary = [row.get("id") for row in calendars if row.get("primary") is True]
    if (
        len(primary) != 1
        or not isinstance(primary[0], str)
        or not primary[0]
        or primary[0] == "primary"
    ):
        raise GoogleError("tasks_identity")
    return hashlib.sha256(primary[0].encode()).hexdigest()


def import_tasks(
    conn: sqlite3.Connection, client: GoogleCalendar, *, now: datetime
) -> GoogleTasksStatus:
    connection = conn.execute("SELECT * FROM calendar_connection WHERE id=1").fetchone()
    config = conn.execute("SELECT * FROM google_tasks_config WHERE id=1").fetchone()
    if not connection or not config or not config["enabled"]:
        raise GoogleError("tasks_disabled")
    scopes = set(json.loads(connection["scopes"]))
    if connection["status"] == "precisa_entrar":
        raise GoogleError("unauthorized")
    if TASKS_SCOPE not in scopes:
        raise GoogleError("forbidden")
    if account_key(client, scopes) != config["account_key"]:
        raise GoogleError("tasks_identity")
    rows = GoogleTasks(client).read()
    created = existing = 0
    with write_tx(conn):
        allocate_id = routine_id_allocator(conn)
        for row in rows:
            origin = (config["account_key"], row.list_id, row.external_id)
            if conn.execute(
                "SELECT 1 FROM task WHERE source='google_tasks' AND external_account=? "
                "AND external_list_id=? AND external_id=?",
                origin,
            ).fetchone():
                existing += 1
                continue
            # O prazo vira a data planejada só na entrada; reimportar não toca a cópia local.
            body = TaskCreate.model_validate(
                {"title": row.title, "due_on": row.due_on, "planned_on": row.due_on}
            )
            insert_task(conn, body, google=origin, allocate_id=allocate_id)
            created += 1
        conn.execute(
            "UPDATE google_tasks_config SET last_success_at=?,last_error_code=NULL,"
            "new_count=?,existing_count=? WHERE id=1",
            (now.isoformat(), created, existing),
        )
    return status(conn)
