"""Configuração local e sincronização opcional do Meu Pluggy."""

import time
from collections.abc import Callable, Iterator
from datetime import UTC, datetime
from typing import Annotated, Literal

import httpx
from fastapi import APIRouter, Depends, Request, Response
from pydantic import BaseModel, ConfigDict, Field, SecretStr, StrictBool, StrictInt

from app.errors import api_error
from app.routers.money_core import Db
from app.services.imports import pluggy
from app.services.imports.pluggy import PluggyOut
from core import clock as wall_clock
from core.integrations.pluggy import PluggyClient, PluggyError

router = APIRouter(prefix="/api/pluggy", tags=["pluggy"])


def get_clock() -> Callable[[], datetime]:
    return lambda: wall_clock.now(UTC)


def get_sleep() -> Callable[[float], None]:
    return time.sleep


def get_http_client() -> Iterator[httpx.Client]:
    with httpx.Client(timeout=10, follow_redirects=False, trust_env=False) as client:
        yield client


Clock = Annotated[Callable[[], datetime], Depends(get_clock)]
Sleep = Annotated[Callable[[float], None], Depends(get_sleep)]
Http = Annotated[httpx.Client, Depends(get_http_client)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CredentialsIn(Strict):
    client_id: str = Field(min_length=1, max_length=200, pattern=r"^[a-zA-Z0-9_:-]+$")
    client_secret: SecretStr = Field(min_length=1, max_length=2000)
    expected_revision: StrictInt


class ItemIn(Strict):
    item_id: str = Field(min_length=1, max_length=200, pattern=r"^[a-zA-Z0-9_:-]+$")
    label: str = Field(min_length=1, max_length=100)


class MappingIn(Strict):
    account_id: StrictInt


class SyncIn(Strict):
    force: StrictBool = False


class SyncOut(BaseModel):
    batch_ids: list[int]
    state: PluggyOut


class MissingIn(Strict):
    action: Literal["keep", "delete"]
    expected_revision: StrictInt


MESSAGES = {
    "pluggy_credentials": (
        "A Pluggy recusou as credenciais. Confira o Client ID e o Client Secret no Dashboard."
    ),
    "pluggy_unavailable": "Sem conexão com a Pluggy. A última leitura continua disponível.",
    "pluggy_currency": (
        "Esta integração aceita apenas contas e lançamentos em reais. Importe os "
        "demais por arquivo."
    ),
    "pluggy_item_removed": (
        "O banco não está mais ligado ao TomorrowPath. "
        "Para voltar, copie o novo Item ID no Dashboard."
    ),
    "pluggy_response": (
        "Não consegui ler a resposta do Meu Pluggy. Tente de novo. Os lançamentos continuam aqui."
    ),
    "pluggy_bill_required": (
        "O Meu Pluggy não informou a fatura desse lançamento. Importe a fatura por arquivo."
    ),
}


def failure(con, error: PluggyError) -> None:
    pluggy.record_failure(con, error)
    raise api_error(
        503, error.code, MESSAGES.get(error.code, MESSAGES["pluggy_response"])
    ) from None


def make_client(con, request: Request, http: httpx.Client, clock, sleep) -> PluggyClient:
    client_id, secret = pluggy.client_credentials(con, request.app.state.settings.pluggy_client_id)
    return PluggyClient(http, client_id=client_id, client_secret=secret, clock=clock, sleep=sleep)


def state(con, request: Request, response: Response) -> PluggyOut:
    response.headers["Cache-Control"] = "no-store"
    return pluggy.view(con, request.app.state.settings.pluggy_client_id)


@router.get("")
def get_state(con: Db, request: Request, response: Response) -> PluggyOut:
    return state(con, request, response)


@router.put("/credentials")
def save_credentials(
    body: CredentialsIn, con: Db, request: Request, response: Response
) -> PluggyOut:
    pluggy.credentials(
        con, body.client_id, body.client_secret.get_secret_value(), body.expected_revision
    )
    return state(con, request, response)


@router.post("/disconnect")
def disconnect(con: Db, request: Request, response: Response) -> PluggyOut:
    pluggy.disconnect(con)
    return state(con, request, response)


@router.post("/items")
def add_item(
    body: ItemIn,
    con: Db,
    request: Request,
    response: Response,
    http: Http,
    clock: Clock,
    sleep: Sleep,
) -> PluggyOut:
    client = make_client(con, request, http, clock, sleep)
    try:
        pluggy.add_item(con, client, body.item_id, body.label)
    except PluggyError as error:
        failure(con, error)
    return state(con, request, response)


@router.put("/accounts/{external_id}")
def map_account(
    external_id: str, body: MappingIn, con: Db, request: Request, response: Response
) -> PluggyOut:
    pluggy.map_account(con, external_id, body.account_id)
    return state(con, request, response)


@router.delete("/items/{item_id}")
def remove_item(item_id: str, con: Db, request: Request, response: Response) -> PluggyOut:
    pluggy.remove_item(con, item_id)
    return state(con, request, response)


@router.post("/sync")
def sync(
    body: SyncIn,
    con: Db,
    request: Request,
    response: Response,
    http: Http,
    clock: Clock,
    sleep: Sleep,
) -> SyncOut:
    client = make_client(con, request, http, clock, sleep)
    try:
        ids = pluggy.synchronize(con, client, force=body.force)
    except PluggyError as error:
        failure(con, error)
    return SyncOut(batch_ids=ids, state=state(con, request, response))


@router.post("/missing/{transaction_id}")
def review_missing(
    transaction_id: int, body: MissingIn, con: Db, request: Request, response: Response
) -> PluggyOut:
    pluggy.review_missing(con, transaction_id, body.action, body.expected_revision)
    return state(con, request, response)
