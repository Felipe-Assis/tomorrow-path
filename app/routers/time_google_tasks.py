from fastapi import APIRouter, Depends, Request

from app.db import write_tx
from app.errors import api_error
from app.routers.money_core import Db
from app.routers.rituals_day import no_store
from app.routers.time_calendar import GoogleLogin
from app.services.time import google_tasks
from core.integrations.google_calendar import GoogleError
from core.integrations.google_tasks import TASKS_SCOPE

router = APIRouter(
    prefix="/api/time/google-tasks", tags=["google-tasks"], dependencies=[Depends(no_store)]
)


def unavailable(error: GoogleError):
    return api_error(
        409 if error.code == "tasks_disabled" else 503,
        "google_" + error.code,
        {
            "tasks_disabled": "Ligue a importação do Google Tasks antes de importar.",
            "tasks_title_too_long": (
                "Uma tarefa no Google passa de 500 caracteres. "
                "Encurte o título no Google Tasks e importe de novo. Nenhuma tarefa foi importada."
            ),
            "tasks_identity": (
                "Não foi possível confirmar a conta Google. "
                "Reconecte e permita ver a lista de agendas."
            ),
            "unauthorized": (
                "O Google pediu para entrar de novo. Reconecte o Google para importar tarefas."
            ),
            "forbidden": (
                "O Google não deu acesso às tarefas. "
                "Ligue a importação e confira a permissão no Google."
            ),
        }.get(
            error.code,
            "Não foi possível importar as tarefas. "
            "As tarefas de antes continuam aqui. Tente de novo.",
        ),
    )


@router.get("/status")
def status(conn: Db) -> google_tasks.GoogleTasksStatus:
    return google_tasks.status(conn)


@router.post("/connect")
def connect(conn: Db, request: Request) -> GoogleLogin:
    if not conn.execute("SELECT 1 FROM calendar_connection").fetchone():
        raise api_error(
            409, "google_not_connected", "Conecte o Google Agenda antes de ligar a importação."
        )
    try:
        return GoogleLogin(
            authorization_url=request.app.state.google.begin(extra_scopes=[TASKS_SCOPE])
        )
    except GoogleError as error:
        raise unavailable(error) from None


@router.post("/import")
def import_tasks(conn: Db, request: Request) -> google_tasks.GoogleTasksStatus:
    runtime = request.app.state.google
    with runtime.lock:
        if not google_tasks.status(conn).enabled:
            raise unavailable(GoogleError("tasks_disabled"))
        try:
            with runtime.client() as client:
                return google_tasks.import_tasks(conn, client, now=request.app.state.google_now())
        except GoogleError as error:
            with write_tx(conn):
                conn.execute(
                    "UPDATE google_tasks_config SET last_error_code=? WHERE id=1", (error.code,)
                )
            raise unavailable(error) from None


@router.delete("/connection")
def disable(conn: Db, request: Request) -> google_tasks.GoogleTasksStatus:
    runtime = request.app.state.google
    if request.app.state.google_oauth:
        request.app.state.google_oauth.close()
    with runtime.lock, write_tx(conn):
        runtime.revision += 1
        conn.execute("UPDATE google_tasks_config SET enabled=0,last_error_code=NULL WHERE id=1")
    return google_tasks.status(conn)
