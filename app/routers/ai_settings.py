"""Configuração de IA no PC. Chave só no cofre; banco guarda apenas preferências."""

from collections.abc import AsyncIterator, Callable
from datetime import datetime
from pathlib import Path
from typing import Annotated

from fastapi import APIRouter, Depends, Request

from app.db import write_tx
from app.errors import api_error
from app.models.ai import AIKeyIn, AISettingsOut, AISettingsPatch, KeyImported, KeySaved
from app.routers.money_core import Db
from app.routers.money_suggest import pc_only
from app.services.ai import settings as keys
from app.services.ai import storage
from app.settings import ROOT

router = APIRouter(prefix="/api/settings/ai", tags=["ai"], dependencies=[Depends(pc_only)])


async def serialize_ai_operation(request: Request) -> AsyncIterator[None]:
    # Revogação confirmada espera o envio em curso terminar; não mantém transação na rede.
    async with request.app.state.ai_operation_lock:
        yield


def get_clock(request: Request) -> Callable[[], datetime]:
    return request.app.state.ai_now


def get_env_path() -> Path | None:
    return ROOT / ".env" if (ROOT / ".git").exists() else None


Clock = Annotated[Callable[[], datetime], Depends(get_clock)]
EnvPath = Annotated[Path | None, Depends(get_env_path)]


def state(con, env_path: Path | None) -> AISettingsOut:
    row = storage.settings(con)
    return AISettingsOut(
        enabled=bool(row["enabled"]),
        model=row["model"],
        key_present=bool(keys.vault_get()),
        env_key_available=bool(keys.read_env_key(env_path)),
        destino=storage.DESTINATION,
        retencao=storage.RETENTION,
        revision=row["revision"],
    )


@router.get("")
def read_settings(con: Db, env_path: EnvPath) -> AISettingsOut:
    return state(con, env_path)


@router.patch("", dependencies=[Depends(serialize_ai_operation)])
def patch_settings(body: AISettingsPatch, con: Db, env_path: EnvPath) -> AISettingsOut:
    with write_tx(con):
        row = storage.settings(con)
        if row["revision"] != body.expected_revision:
            raise api_error(409, "revision_conflict", "Os ajustes mudaram. Atualize a página.")
        enabled = bool(row["enabled"]) if body.enabled is None else body.enabled
        if enabled and not keys.vault_get():
            raise api_error(409, "ia_sem_chave", "Guarde a chave da OpenAI antes de ligar a IA.")
        con.execute(
            "UPDATE ai_settings SET enabled=?,model=?,revision=revision+1 WHERE id=1",
            (enabled, body.model or row["model"]),
        )
    return state(con, env_path)


@router.put("/key", dependencies=[Depends(serialize_ai_operation)])
def put_key(body: AIKeyIn, con: Db) -> KeySaved:
    with write_tx(con):
        keys.vault_set(body.key.get_secret_value())
        con.execute("UPDATE ai_settings SET revision=revision+1 WHERE id=1")
    return KeySaved(key_present=True)


@router.delete("/key", dependencies=[Depends(serialize_ai_operation)])
def delete_key(con: Db) -> KeySaved:
    with write_tx(con):
        keys.vault_delete()
        con.execute("UPDATE ai_settings SET enabled=0,revision=revision+1 WHERE id=1")
    return KeySaved(key_present=False)


@router.post("/key/import-env", dependencies=[Depends(serialize_ai_operation)])
def import_env(con: Db, env_path: EnvPath) -> KeyImported:
    with write_tx(con):
        if keys.vault_get():
            raise api_error(409, "ia_chave_existe", "Já existe uma chave da OpenAI no cofre.")
        key = keys.read_env_key(env_path)
        if not key:
            raise api_error(404, "env_sem_chave", "Não há chave da OpenAI para trazer do .env.")
        keys.vault_set(key)
        con.execute("UPDATE ai_settings SET revision=revision+1 WHERE id=1")
    return KeyImported(
        imported=True,
        aviso="A chave foi para o cofre. Agora apague a linha OPENAI_API_KEY do .env.",
    )
