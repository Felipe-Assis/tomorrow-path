"""Sugestão de categoria por modelo local (X-7). Desligada até `TOMORROW_PATH_LOCAL_LLM_URL`."""

from typing import Annotated

from fastapi import APIRouter, Depends, Path, Request

from app.errors import api_error
from app.models.money_suggest import CategorySuggestion, SuggestionStatus
from app.routers.money_core import Db
from app.services.money import suggest
from app.services.money.local_llm import OllamaClient
from core.money.cents import JS_SAFE_MAX
from core.money.suggest import LocalClient

router = APIRouter(prefix="/api/money", tags=["money"])


def llm_client(request: Request) -> LocalClient | None:
    settings = request.app.state.settings
    if not settings.local_llm_url or not settings.local_llm_model:
        return None
    return OllamaClient(settings.local_llm_url, settings.local_llm_model)


Client = Annotated[LocalClient | None, Depends(llm_client)]


@router.get("/category-suggestions/status")
def status(client: Client) -> SuggestionStatus:
    return SuggestionStatus(enabled=client is not None)


# POST porque o texto do lançamento sai para o modelo local; o banco não muda.
@router.post("/transactions/{transaction_id}/suggest-category")
def suggest_category(
    transaction_id: Annotated[int, Path(ge=1, le=JS_SAFE_MAX)], con: Db, client: Client
) -> CategorySuggestion:
    if client is None:
        raise api_error(503, "llm_off", "A sugestão por modelo local está desligada.")
    return suggest.suggest(con, transaction_id, client)
