import sqlite3

import keyring
from fastapi import APIRouter, Request, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr

from app.db import write_tx
from app.errors import api_error
from app.jobs.okx_sync import NAMES, enqueue
from app.routers.money_core import Db
from app.services.investments.okx_sync import SyncResult, status

router = APIRouter(prefix="/api/okx", tags=["okx"])


class Credentials(BaseModel):
    model_config = ConfigDict(extra="forbid")
    api_key: SecretStr = Field(min_length=1, max_length=512)
    secret_key: SecretStr = Field(min_length=1, max_length=512)
    passphrase: SecretStr = Field(min_length=1, max_length=512)
    account_id: int | None = Field(default=None, gt=0, strict=True)


class JobAccepted(BaseModel):
    job_id: int


@router.get("")
def read(conn: Db, response: Response) -> SyncResult:
    response.headers["Cache-Control"] = "no-store"
    return status(conn)


def _account(conn: sqlite3.Connection, requested: int | None) -> int:
    accounts = conn.execute(
        "SELECT id FROM account WHERE kind='investimento' AND custodian='OKX'"
        " AND archived_at IS NULL"
    ).fetchall()
    if requested is not None:
        if requested not in {row[0] for row in accounts}:
            raise api_error(
                422, "okx_account_required", "Escolha uma conta de investimento da OKX."
            )
        return requested
    if len(accounts) > 1:
        raise api_error(422, "okx_account_required", "Escolha uma conta de investimento da OKX.")
    if accounts:
        return int(accounts[0][0])
    row = conn.execute(
        "INSERT INTO account(name,kind,currency,custodian,opening_date)"
        " VALUES('OKX','investimento','BRL','OKX','2021-01-01')"
    )
    assert row.lastrowid is not None
    return row.lastrowid


@router.put("/credentials")
def connect(body: Credentials, conn: Db, response: Response) -> SyncResult:
    response.headers["Cache-Control"] = "no-store"
    written = []
    try:
        with write_tx(conn):
            previous = conn.execute("SELECT * FROM okx_connection WHERE id=1").fetchone()
            if previous and previous["enabled"]:
                raise api_error(409, "okx_connected", "Desconecte a OKX antes de trocar a chave.")
            account_id = _account(conn, body.account_id)
            try:
                for name in NAMES:
                    keyring.set_password(
                        "tomorrowpath", f"okx.{name}", getattr(body, name).get_secret_value()
                    )
                    written.append(name)
                conn.execute(
                    "INSERT INTO okx_connection(id,account_id,enabled) VALUES(1,?,1)"
                    " ON CONFLICT(id) DO UPDATE SET enabled=1,revision=revision+1,"
                    "funding_ts=CASE WHEN account_id=excluded.account_id THEN funding_ts END,"
                    "fills_id=CASE WHEN account_id=excluded.account_id THEN fills_id END,"
                    "last_success_at=CASE WHEN account_id=excluded.account_id"
                    " THEN last_success_at END,"
                    "account_id=excluded.account_id,last_attempt_at=NULL,"
                    "history_gap_start=CASE WHEN account_id=excluded.account_id"
                    " THEN history_gap_start END,"
                    "history_gap_end=CASE WHEN account_id=excluded.account_id"
                    " THEN history_gap_end END,"
                    "warnings_json=CASE WHEN account_id=excluded.account_id"
                    " THEN warnings_json ELSE '[]' END,"
                    "error_code=NULL",
                    (account_id,),
                )
                conn.execute(
                    "UPDATE integration_state SET status='atrasada',last_error_code=NULL"
                    " WHERE name='okx'"
                )
            except Exception:
                for name in written:
                    try:
                        keyring.delete_password("tomorrowpath", f"okx.{name}")
                    except Exception:
                        pass
                raise
    except Exception as error:
        if getattr(error, "status_code", None):
            raise
        raise api_error(
            503, "okx_vault", "Não foi possível guardar a chave no cofre do Windows."
        ) from None
    return status(conn)


@router.delete("/credentials")
def disconnect(conn: Db, response: Response) -> SyncResult:
    response.headers["Cache-Control"] = "no-store"
    vault_failed = False
    with write_tx(conn):
        conn.execute("UPDATE okx_connection SET enabled=0,revision=revision+1 WHERE id=1")
        conn.execute(
            "UPDATE integration_state SET status='desligada',last_error_code=NULL WHERE name='okx'"
        )
        try:
            for name in NAMES:
                if keyring.get_password("tomorrowpath", f"okx.{name}") is not None:
                    keyring.delete_password("tomorrowpath", f"okx.{name}")
        except Exception:
            vault_failed = True
        conn.execute(
            "UPDATE okx_connection SET error_code=? WHERE id=1",
            ("okx_vault_cleanup" if vault_failed else None,),
        )
    if vault_failed:
        raise api_error(
            503,
            "okx_vault",
            "A OKX foi desligada, mas não foi possível remover a chave do cofre. Tente de novo.",
        ) from None
    return status(conn)


@router.post("/sync", status_code=202)
def refresh(conn: Db, request: Request) -> JobAccepted:
    if not status(conn).enabled:
        raise api_error(409, "okx_disabled", "Conecte a OKX em Ajustes.")
    return JobAccepted(job_id=enqueue(request.app))
