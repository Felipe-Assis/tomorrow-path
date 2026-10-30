"""Fila fechada de tarefa e hábito (04 §4.5): o PC prevalece sobre envios atrasados."""

from collections.abc import Callable, Coroutine
from datetime import UTC, date, datetime
from sqlite3 import Connection
from typing import Annotated, Any, Literal
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, Field
from starlette.types import Message

from app.db import write_tx
from app.errors import ApiError, api_error, error_response
from app.routers.time_habits import Db, Today
from app.services.time.tasks import MAX_INTEGER, CivilDate, Estimate, Title

# Comporta 100 títulos de 500 caracteres, inclusive escapados no JSON.
SYNC_MAX_BYTES = 1024 * 1024


class LimitedSyncRoute(APIRoute):
    def get_route_handler(self) -> Callable[[Request], Coroutine[Any, Any, Response]]:
        handler = super().get_route_handler()

        async def limited(request: Request) -> Response:
            message = "O envio passa do tamanho permitido. Envie menos itens por vez."
            too_large = api_error(413, "sync_too_large", message)
            refusal = error_response(413, "sync_too_large", message)
            refusal.headers["Cache-Control"] = "no-store"
            declared = request.headers.get("content-length")
            if declared is not None:
                try:
                    length = int(declared)
                except ValueError:
                    raise api_error(400, "invalid_length", "Tamanho do envio inválido.") from None
                if length > SYNC_MAX_BYTES:
                    return refusal
            size = 0

            async def receive() -> Message:
                nonlocal size
                message = await request.receive()
                if message["type"] == "http.request":
                    size += len(message.get("body", b""))
                    if size > SYNC_MAX_BYTES:
                        raise too_large
                return message

            # A contagem acontece antes de o FastAPI juntar e decodificar o corpo.
            try:
                return await handler(Request(request.scope, receive))
            except HTTPException as exc:
                if exc is too_large:
                    return refusal
                raise

        return limited


router = APIRouter(prefix="/api/mobile", tags=["celular"], route_class=LimitedSyncRoute)


class Capture(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)
    kind: Literal["task"]
    client_id: UUID
    title: Title
    planned_on: CivilDate | None = None
    estimate_min: Estimate | None = None


class HabitMark(BaseModel):
    model_config = ConfigDict(extra="forbid")
    kind: Literal["habit"]
    client_id: UUID
    habit_id: Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)]
    day: CivilDate
    result: Literal["feito", "minimo"]


class MobileSyncIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[Annotated[Capture | HabitMark, Field(discriminator="kind")]] = Field(max_length=100)


class MobileSyncResult(BaseModel):
    client_id: UUID
    status: Literal["applied", "duplicate", "kept", "rejected"]
    code: str | None = None


class MobileSyncOut(BaseModel):
    results: list[MobileSyncResult]


def apply_item(con: Connection, item: Capture | HabitMark, today: date) -> MobileSyncResult:
    client_id = str(item.client_id)
    if con.execute("SELECT 1 FROM mobile_receipt WHERE client_id=?", (client_id,)).fetchone():
        return MobileSyncResult(client_id=item.client_id, status="duplicate")
    stamp = datetime.now(UTC).isoformat()
    status: Literal["applied", "kept", "duplicate"] = "applied"
    if isinstance(item, Capture):
        existing = con.execute("SELECT 1 FROM task WHERE client_id=?", (client_id,)).fetchone()
        if existing:
            status = "duplicate"
        else:
            con.execute(
                "INSERT INTO task(client_id,title,planned_on,estimate_min,created_at,updated_at)"
                " VALUES (?,?,?,?,?,?)",
                (
                    client_id,
                    item.title,
                    item.planned_on.isoformat() if item.planned_on else None,
                    item.estimate_min,
                    stamp,
                    stamp,
                ),
            )
    else:
        habit = con.execute("SELECT * FROM habit WHERE id=?", (item.habit_id,)).fetchone()
        code = None
        if habit is None:
            code = "habit_not_found"
        elif habit["archived"]:
            code = "habit_archived"
        elif item.day > today:
            code = "future_date"
        elif item.day.isoformat() < habit["start_date"]:
            code = "before_start"
        if code:
            return MobileSyncResult(client_id=item.client_id, status="rejected", code=code)
        key = (item.habit_id, item.day.isoformat())
        # Não há last-write-wins por relógio do telefone: uma correção do PC é definitiva.
        occupied = con.execute(
            "SELECT 1 FROM habit_record WHERE habit_id=? AND local_date=?"
            " UNION ALL SELECT 1 FROM mobile_habit_deleted WHERE habit_id=? AND local_date=?",
            (*key, *key),
        ).fetchone()
        if occupied:
            status = "kept"
        else:
            con.execute(
                "INSERT INTO habit_record(habit_id,local_date,result,recorded_at,origin)"
                " VALUES (?,?,?,?,'celular')",
                (*key, item.result, stamp),
            )
    con.execute("INSERT INTO mobile_receipt(client_id) VALUES (?)", (client_id,))
    return MobileSyncResult(client_id=item.client_id, status=status)


@router.post("/sync", responses={413: {"model": ApiError}})
def sync(body: MobileSyncIn, con: Db, today: Today, response: Response) -> MobileSyncOut:
    response.headers["Cache-Control"] = "no-store"
    # Recibo e efeito na mesma transação, inclusive sob reenvio concorrente.
    with write_tx(con):
        results = [apply_item(con, item, today) for item in body.items]
    return MobileSyncOut(results=results)
