"""Sugestão de categoria por modelo local (X-7). Desligada até `TOMORROW_PATH_LOCAL_LLM_URL`."""

from collections.abc import Iterator
from typing import Annotated
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, Path, Request

from app.errors import api_error
from app.models.money_suggest import CategorySuggestion, SuggestionStatus
from app.routers.money_core import Db
from app.services.money import suggest
from app.services.money.local_llm import OllamaClient
from core.money.cents import JS_SAFE_MAX
from core.money.suggest import LocalClient

LOCAL_HOSTS = ("127.0.0.1", "localhost")

router = APIRouter(prefix="/api/money", tags=["money"])


def on_pc(request: Request) -> bool:
    # R09 §5.1: IA nunca é disparada pelo celular. Pedido que chega por outro Host (Tailscale,
    # rede local) não aciona o modelo.
    try:
        return urlsplit(f"//{request.headers.get('host', '')}").hostname in LOCAL_HOSTS
    except ValueError:
        return False


def pc_only(request: Request) -> None:
    if not on_pc(request):
        raise api_error(403, "not_on_mobile", "A sugestão por modelo local só é pedida no PC.")


def llm_client(request: Request) -> Iterator[LocalClient | None]:
    settings = request.app.state.settings
    if not settings.local_llm_url or not settings.local_llm_model:
        yield None
        return
    client = OllamaClient(settings.local_llm_url, settings.local_llm_model)
    try:
        yield client
    finally:
        client.close()


Client = Annotated[LocalClient | None, Depends(llm_client)]


@router.get("/category-suggestions/status")
def status(request: Request) -> SuggestionStatus:
    settings = request.app.state.settings
    enabled = bool(settings.local_llm_url and settings.local_llm_model) and on_pc(request)
    return SuggestionStatus(
        enabled=enabled,
        url=settings.local_llm_url if enabled else None,
        model=settings.local_llm_model if enabled else None,
    )


# POST porque o texto do lançamento sai para o modelo local; o banco não muda.
@router.post("/transactions/{transaction_id}/suggest-category", dependencies=[Depends(pc_only)])
def suggest_category(
    transaction_id: Annotated[int, Path(ge=1, le=JS_SAFE_MAX)], con: Db, client: Client
) -> CategorySuggestion:
    if client is None:
        raise api_error(503, "llm_off", "A sugestão por modelo local está desligada.")
    return suggest.suggest(con, transaction_id, client)
