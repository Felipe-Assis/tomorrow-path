import json
from uuid import UUID

from fastapi import APIRouter, Depends, Request, Response

from app.errors import api_error
from app.routers.money_core import Db
from app.routers.rituals_day import no_store
from app.routers.time_calendar import GoogleLogin, unavailable
from app.services.time import blocks
from core.integrations.google_calendar import BLOCKS_SCOPE, SCOPES, GoogleError

router = APIRouter(prefix="/api/time/blocks", tags=["google"], dependencies=[Depends(no_store)])


@router.get("/status")
def status(conn: Db) -> blocks.BlocksStatus:
    return blocks.status(conn)


@router.get("")
def read(conn: Db) -> list[blocks.TimeBlock]:
    return blocks.read(conn)


@router.post("/enable")
def enable(conn: Db, request: Request) -> GoogleLogin:
    runtime = request.app.state.google
    with runtime.lock:
        revision = runtime.revision
        current = conn.execute("SELECT scopes FROM calendar_connection").fetchone()
        if current is None:
            raise api_error(409, "google_disconnected", "Conecte o Google em Ajustes.")
        extras = [scope for scope in json.loads(current[0]) if scope not in SCOPES]
    try:
        return GoogleLogin(
            authorization_url=runtime.begin(
                extra_scopes=[*extras, BLOCKS_SCOPE], expected_revision=revision
            )
        )
    except GoogleError as error:
        raise unavailable(error) from None


@router.post("/disable")
def disable(conn: Db, request: Request) -> GoogleLogin:
    runtime = request.app.state.google
    if request.app.state.google_oauth:
        request.app.state.google_oauth.close()
    with runtime.lock:
        runtime.revision += 1
        revision = runtime.revision
        blocks.disable(conn)
        runtime.requires_login = True
        runtime.access_token = runtime.expires_at = None
    try:
        return GoogleLogin(authorization_url=runtime.begin(expected_revision=revision))
    except GoogleError as error:
        raise unavailable(error) from None


@router.put("/{block_id}")
def save(block_id: UUID, body: blocks.BlockInput, conn: Db, request: Request) -> blocks.TimeBlock:
    runtime = request.app.state.google
    with runtime.lock:
        if not blocks.status(conn).enabled:
            raise api_error(409, "blocks_disabled", "Ligue os blocos de tempo em Ajustes › Google.")
        try:
            with runtime.client() as client:
                return blocks.save(conn, client, block_id, body)
        except GoogleError as error:
            raise unavailable(error) from None


@router.delete("/{block_id}", status_code=204)
def remove(block_id: UUID, conn: Db, request: Request) -> Response:
    runtime = request.app.state.google
    with runtime.lock:
        if not blocks.status(conn).enabled:
            raise api_error(409, "blocks_disabled", "Ligue os blocos de tempo em Ajustes › Google.")
        try:
            with runtime.client() as client:
                blocks.remove(conn, client, block_id)
        except GoogleError as error:
            raise unavailable(error) from None
    return Response(status_code=204)
