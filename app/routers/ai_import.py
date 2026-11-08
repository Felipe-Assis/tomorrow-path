"""Prévia e confirmação por arquivo. A sugestão não grava perfil nem lançamento."""

import hashlib
from collections.abc import Iterator
from typing import Annotated

from fastapi import APIRouter, Depends, Query, Request

from app.errors import api_error
from app.models.ai import (
    AIRequestPage,
    ImportSample,
    MappingPreview,
    MappingSend,
    MappingSuggestion,
)
from app.routers.ai_settings import Clock, serialize_ai_operation
from app.routers.money_core import Db
from app.routers.money_suggest import pc_only
from app.services.ai import storage
from app.services.ai.openai_client import AIError, OpenAIClient
from app.services.ai.settings import vault_get
from core.ai.import_mapping import build_payload, restore_mapping_columns

router = APIRouter(prefix="/api/ai", tags=["ai"], dependencies=[Depends(pc_only)])


def get_client() -> Iterator[OpenAIClient]:
    with OpenAIClient() as client:
        yield client


Client = Annotated[OpenAIClient, Depends(get_client)]


def payload_for(body: ImportSample, model: str, revision: int) -> tuple[str, str]:
    fields = body.model_dump(exclude={"payload_sha256"})
    payload = f"Modelo: {model}. Revisão dos ajustes: {revision}.\n" + build_payload(**fields)
    return payload, hashlib.sha256(payload.encode("utf-8")).hexdigest()


@router.post("/import-mapping/preview")
def preview(body: ImportSample, con: Db, request: Request) -> MappingPreview:
    row = storage.settings(con)
    payload, sha = payload_for(body, row["model"], row["revision"])
    previews = request.app.state.ai_previews
    if len(previews) >= 128:
        previews.pop(next(iter(previews)), None)
    previews[sha] = True
    observation = "Confira o texto antes de confirmar o envio. A sugestão precisa de revisão."
    if not row["enabled"]:
        observation += " A IA está desligada; esta prévia não envia dados."
    estimated = storage.estimate(row["model"], payload)
    if estimated is None:
        observation += " Custo estimado indisponível para este modelo."
    return MappingPreview(
        payload_text=payload,
        payload_sha256=sha,
        destino=storage.DESTINATION,
        retencao=storage.RETENTION,
        modelo=row["model"],
        custo_estimado_usd=estimated,
        linhas=len(body.rows),
        observacao=observation,
    )


@router.post("/import-mapping/send", dependencies=[Depends(serialize_ai_operation)])
def send(
    body: MappingSend, con: Db, request: Request, client: Client, clock: Clock
) -> MappingSuggestion:
    row = storage.settings(con)
    payload, sha = payload_for(body, row["model"], row["revision"])
    if (
        not body.payload_sha256
        or sha != body.payload_sha256
        or sha not in request.app.state.ai_previews
    ):
        raise api_error(409, "previa_mudou", "Abra a prévia novamente antes de confirmar o envio.")
    if not row["enabled"]:
        raise api_error(409, "ia_desligada", "A IA está desligada nos ajustes.")
    key = vault_get()
    if not key:
        raise api_error(409, "ia_sem_chave", "Guarde a chave da OpenAI antes de enviar.")
    # Consumir uma confirmação evita que clique repetido envie o mesmo lote duas vezes.
    if request.app.state.ai_previews.pop(sha, None) is None:
        raise api_error(409, "previa_mudou", "Abra a prévia novamente antes de confirmar o envio.")
    request_id = storage.begin_request(
        con, now=clock(), model=row["model"], rows=len(body.rows), sha=sha, payload=payload
    )
    try:
        answer = client.suggest(payload, key, row["model"])
        try:
            mapping = restore_mapping_columns(answer.mapping, body.headers)
        except ValueError:
            raise AIError(
                "ia_resposta_invalida",
                input_tokens=answer.input_tokens,
                output_tokens=answer.output_tokens,
            ) from None
    except AIError as error:
        storage.finish_request(
            con,
            request_id,
            model=row["model"],
            input_tokens=error.input_tokens,
            output_tokens=error.output_tokens,
            code=error.code,
        )
        messages = {
            "ia_recusou": "A OpenAI recusou o pedido.",
            "ia_indisponivel": "A OpenAI está indisponível. Tente de novo depois.",
            "ia_resposta_invalida": "Não consegui validar a sugestão da OpenAI.",
        }
        raise api_error(503, error.code, messages[error.code]) from None
    storage.finish_request(
        con,
        request_id,
        model=row["model"],
        input_tokens=answer.input_tokens,
        output_tokens=answer.output_tokens,
        code=None,
    )
    return MappingSuggestion(
        mapping=mapping,
        observacao="Confira o mapeamento na prévia da importação. Nenhum perfil foi salvo.",
    )


@router.get("/requests")
def requests(
    con: Db,
    clock: Clock,
    limit: Annotated[int, Query(ge=1, le=100)] = 20,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> AIRequestPage:
    storage.purge_payloads(con, clock())
    return storage.requests(con, limit=limit, offset=offset)
