from datetime import date
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from app.db import write_tx
from app.errors import api_error
from app.routers.money_core import Db
from app.routers.rituals_day import no_store
from app.services.time import calendar
from core.integrations.google_calendar import GoogleError

router = APIRouter(prefix="/api/time/calendar", tags=["google"], dependencies=[Depends(no_store)])


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    client_id: SecretStr = Field(min_length=1, max_length=512)
    client_secret: SecretStr = Field(min_length=1, max_length=512)


class Selection(BaseModel):
    model_config = ConfigDict(extra="forbid")
    calendar_ids: list[str] = Field(max_length=250)


class GoogleLogin(BaseModel):
    authorization_url: str


def unavailable(error: GoogleError):
    return api_error(
        503,
        "google_" + error.code,
        {
            "unavailable": "Sem conexão com o Google. Os eventos de antes continuam aqui.",
            "quota": "O Google limitou as consultas. O TomorrowPath tenta de novo sozinho.",
            "not_found": "Uma agenda não está mais acessível. Os eventos de antes continuam aqui.",
            "forbidden": "O Google não deu acesso à agenda. Confira as permissões em Ajustes.",
            "invalid_request": (
                "Não deu para buscar a agenda. Isso é um defeito do TomorrowPath. "
                "Os eventos de antes continuam aqui."
            ),
            "unauthorized": (
                "O Google pediu para entrar de novo. "
                "A agenda mostra os eventos até a última sincronização."
            ),
        }.get(
            error.code,
            "Não foi possível atualizar o Google. Confira os dados em Ajustes e tente de novo.",
        ),
    )


@router.get("/status")
def status(conn: Db, request: Request) -> calendar.GoogleStatus:
    try:
        configured = request.app.state.google.configured()
    except GoogleError as error:
        raise unavailable(error) from None
    return calendar.status(conn, configured=configured)


@router.get("")
def read(
    conn: Db, begin: Annotated[date, Query(alias="from")], end: Annotated[date, Query(alias="to")]
) -> calendar.CalendarView:
    if not 0 < (end - begin).days <= 366:
        raise api_error(422, "calendar_range", "Escolha um intervalo de até um ano.")
    try:
        return calendar.view(conn, begin, end)
    except GoogleError as error:
        raise unavailable(error) from None


@router.put("/credentials")
def credentials(body: Credentials, conn: Db, request: Request) -> calendar.GoogleStatus:
    runtime = request.app.state.google
    if request.app.state.google_oauth:
        request.app.state.google_oauth.close()
    with runtime.lock:
        if (
            conn.execute("SELECT 1 FROM calendar_connection").fetchone()
            or conn.execute("SELECT 1 FROM google_disconnect").fetchone()
        ):
            raise api_error(
                409, "google_connected", "Desconecte o Google antes de trocar os dados."
            )
        runtime.revision += 1
        previous = {}
        try:
            previous = {
                name: runtime.vault.get(name)
                for name in ("google.client_id", "google.client_secret")
            }
            runtime.vault.set("google.client_id", body.client_id.get_secret_value())
            runtime.vault.set("google.client_secret", body.client_secret.get_secret_value())
        except Exception:
            for name, value in previous.items():
                try:
                    if value is None:
                        runtime.vault.delete(name)
                    else:
                        runtime.vault.set(name, value)
                except Exception:
                    pass
            raise api_error(
                503, "google_vault", "Não foi possível guardar os dados no cofre do Windows."
            ) from None
    return status(conn, request)


@router.post("/connect")
def connect(request: Request) -> GoogleLogin:
    try:
        return GoogleLogin(authorization_url=request.app.state.google.begin())
    except GoogleError as error:
        raise unavailable(error) from None


@router.post("/sync")
def sync(conn: Db, request: Request) -> calendar.GoogleStatus:
    try:
        request.app.state.google.sync()
    except GoogleError as error:
        raise unavailable(error) from None
    return status(conn, request)


@router.put("/calendars")
def select(body: Selection, conn: Db, request: Request) -> calendar.GoogleStatus:
    with request.app.state.google.lock, write_tx(conn):
        known = {row[0] for row in conn.execute("SELECT calendar_id FROM calendar_sync")}
        if set(body.calendar_ids) - known:
            raise api_error(422, "calendar_unknown", "Escolha uma agenda da lista.")
        conn.execute("UPDATE calendar_sync SET selected=0")
        conn.executemany(
            "UPDATE calendar_sync SET selected=1 WHERE calendar_id=?",
            [(cid,) for cid in body.calendar_ids],
        )
    return status(conn, request)


@router.delete("/connection")
def disconnect(conn: Db, request: Request) -> calendar.GoogleStatus:
    runtime = request.app.state.google
    with runtime.lock:
        runtime.revision += 1
        with write_tx(conn):
            if conn.execute("SELECT 1 FROM calendar_connection").fetchone():
                conn.execute("INSERT OR IGNORE INTO google_disconnect(id) VALUES(1)")
            conn.execute("DELETE FROM calendar_connection")
            conn.execute(
                "UPDATE integration_state SET status='desligada',last_success_at=NULL,"
                "last_error_code=NULL WHERE name='google'"
            )
        runtime.requires_login = True
        runtime.access_token = runtime.expires_at = None
        old = request.app.state.google_oauth
    # O callback adquire o lock do runtime; não esperar o listener segurando esse lock.
    if old:
        old.close()
    with runtime.lock:
        try:
            runtime.finish_disconnect(conn)
        except GoogleError as error:
            raise unavailable(error) from None
    return status(conn, request)
