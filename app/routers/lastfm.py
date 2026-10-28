import re
import secrets

import keyring
from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator

from app.db import write_tx
from app.errors import api_error
from app.jobs.lastfm import make_work
from app.routers.money_core import Db
from app.services.lastfm import LastFmStatus, status

router = APIRouter(prefix="/api/lastfm", tags=["lastfm"])
VAULT_NAME = "lastfm.api_key"


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    username: str = Field(pattern=r"^[A-Za-z0-9_-]{2,15}$")
    api_key: SecretStr = Field(min_length=1, max_length=512)

    @field_validator("api_key")
    @classmethod
    def visible(cls, key: SecretStr) -> SecretStr:
        if not re.fullmatch(r"[\x21-\x7e]+", key.get_secret_value()):
            raise ValueError("A chave deve conter apenas caracteres visíveis, sem espaços.")
        return key


class JobAccepted(BaseModel):
    job_id: int


@router.get("")
def read(conn: Db, response: Response) -> LastFmStatus:
    response.headers["Cache-Control"] = "no-store"
    return status(conn)


@router.put("/credentials")
def connect(body: Credentials, conn: Db, response: Response) -> LastFmStatus:
    response.headers["Cache-Control"] = "no-store"
    stored = False
    try:
        with write_tx(conn):
            if status(conn).enabled:
                raise api_error(
                    409, "lastfm_connected", "Desconecte o Last.fm antes de trocar a chave."
                )
            try:
                keyring.set_password("tomorrowpath", VAULT_NAME, body.api_key.get_secret_value())
                stored = True
                conn.execute(
                    "INSERT INTO lastfm_config(id,username,connection) VALUES(1,?,?)",
                    (body.username, secrets.token_hex(8)),
                )
                conn.execute(
                    "UPDATE integration_state SET status='atrasada',last_success_at=NULL,"
                    "last_error_code=NULL WHERE name='lastfm'"
                )
            except Exception:
                if stored:
                    try:
                        keyring.delete_password("tomorrowpath", VAULT_NAME)
                    except Exception:
                        pass
                raise
    except Exception as error:
        if getattr(error, "status_code", None):
            raise
        raise api_error(
            503, "lastfm_vault", "Não foi possível guardar a chave no cofre do Windows."
        ) from None
    return status(conn)


@router.delete("/credentials")
def disconnect(conn: Db, response: Response) -> LastFmStatus:
    response.headers["Cache-Control"] = "no-store"
    with write_tx(conn):
        conn.execute("DELETE FROM lastfm_config")
        conn.execute("DELETE FROM lastfm_year")
        conn.execute(
            "UPDATE integration_state SET status='desligada',last_success_at=NULL,"
            "last_error_code=NULL WHERE name='lastfm'"
        )
    try:
        if keyring.get_password("tomorrowpath", VAULT_NAME) is not None:
            keyring.delete_password("tomorrowpath", VAULT_NAME)
    except Exception:
        raise api_error(
            503,
            "lastfm_vault",
            "O Last.fm foi desligado, mas não foi possível remover a chave do cofre."
            " Tente de novo.",
        ) from None
    return status(conn)


@router.post("/sync", status_code=202)
def refresh(conn: Db, request: Request) -> JobAccepted:
    if not status(conn).enabled:
        raise api_error(409, "lastfm_disabled", "Conecte o Last.fm em Ajustes.")
    work = make_work(request.app)
    return JobAccepted(job_id=request.app.state.jobs.submit("lastfm_sync", "lastfm", work))
