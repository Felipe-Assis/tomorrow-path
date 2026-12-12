"""Fila fechada de tarefa e hábito (04 §4.5): o PC prevalece sobre envios atrasados."""

from collections.abc import Callable, Coroutine
from datetime import UTC, date
from sqlite3 import Connection
from typing import Annotated, Any, Literal, Self
from uuid import UUID

from fastapi import APIRouter, HTTPException, Request, Response
from fastapi.routing import APIRoute
from pydantic import BaseModel, ConfigDict, Field, model_validator
from starlette.types import Message

from app.db import write_tx
from app.errors import ApiError, api_error, error_response
from app.routers.time_habits import Db, Today
from app.services.routine_ids import RoutineIdAllocator, routine_id_allocator
from app.services.time.tasks import (
    MAX_INTEGER,
    CivilDate,
    Estimate,
    TaskCreate,
    Title,
    insert_task,
)
from core import clock as wall_clock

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
    result: Literal["feito", "minimo"] | None
    previous_client_id: UUID | None = None

    @model_validator(mode="after")
    def require_previous_for_undo(self) -> Self:
        if self.result is None and self.previous_client_id is None:
            raise ValueError("Para desfazer, informe a marca anterior.")
        return self


class MobileSyncIn(BaseModel):
    model_config = ConfigDict(extra="forbid")
    items: list[Annotated[Capture | HabitMark, Field(discriminator="kind")]] = Field(max_length=100)


class MobileSyncResult(BaseModel):
    client_id: UUID
    status: Literal["applied", "duplicate", "kept", "rejected"]
    code: str | None = None


class MobileSyncOut(BaseModel):
    results: list[MobileSyncResult]


def apply_item(
    con: Connection,
    item: Capture | HabitMark,
    today: date,
    *,
    allocate_id: RoutineIdAllocator | None = None,
) -> MobileSyncResult:
    client_id = str(item.client_id)
    receipt = con.execute(
        "SELECT kept FROM mobile_receipt WHERE client_id=?", (client_id,)
    ).fetchone()
    if receipt is not None:
        return MobileSyncResult(
            client_id=item.client_id, status="kept" if receipt["kept"] else "duplicate"
        )
    stamp = wall_clock.now(UTC).isoformat()
    status: Literal["applied", "kept", "duplicate"] = "applied"
    if isinstance(item, Capture):
        body = TaskCreate.model_validate(
            item.model_dump(
                mode="json", include={"client_id", "title", "planned_on", "estimate_min"}
            )
        )
        _, created = insert_task(con, body, allocate_id=allocate_id)
        if not created:
            status = "duplicate"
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
        record = con.execute(
            "SELECT origin, mobile_client_id FROM habit_record WHERE habit_id=? AND local_date=?",
            key,
        ).fetchone()
        deleted = con.execute(
            "SELECT 1 FROM mobile_habit_deleted WHERE habit_id=? AND local_date=?", key
        ).fetchone()
        if deleted or (item.previous_client_id is None and record is not None):
            status = "kept"
        elif item.previous_client_id is None:
            con.execute(
                "INSERT INTO habit_record(habit_id,local_date,result,recorded_at,"
                "origin,mobile_client_id)"
                " VALUES (?,?,?,?,'celular',?)",
                (*key, item.result, stamp, client_id),
            )
        elif (
            not record
            or record["origin"] != "celular"
            or record["mobile_client_id"] != str(item.previous_client_id)
        ):
            status = "kept"
        elif item.result is None:
            con.execute("DELETE FROM habit_record WHERE habit_id=? AND local_date=?", key)
            # Só o DELETE acima criou a lápide, nesta mesma transação. O aparelho pode remarcar.
            con.execute("DELETE FROM mobile_habit_deleted WHERE habit_id=? AND local_date=?", key)
        else:
            con.execute(
                "UPDATE habit_record SET result=?, recorded_at=?, mobile_client_id=?"
                " WHERE habit_id=? AND local_date=?",
                (item.result, stamp, client_id, *key),
            )
    con.execute(
        "INSERT INTO mobile_receipt(client_id,kept) VALUES (?,?)", (client_id, status == "kept")
    )
    return MobileSyncResult(client_id=item.client_id, status=status)


@router.post("/sync", responses={413: {"model": ApiError}})
def sync(body: MobileSyncIn, con: Db, today: Today, response: Response) -> MobileSyncOut:
    response.headers["Cache-Control"] = "no-store"
    # Recibo e efeito na mesma transação, inclusive sob reenvio concorrente.
    with write_tx(con):
        allocate_id = routine_id_allocator(con)
        results = [apply_item(con, item, today, allocate_id=allocate_id) for item in body.items]
    return MobileSyncOut(results=results)
