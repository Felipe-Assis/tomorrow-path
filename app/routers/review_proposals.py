"""Aplicação de propostas só por toque explícito na API local protegida."""

import sqlite3
from typing import Literal

from fastapi import APIRouter, Depends
from pydantic import ValidationError

from app.db import write_tx
from app.errors import api_error
from app.routers.money_core import Db
from app.routers.reviews import Clock, Root
from app.routers.rituals_day import no_store
from app.services.reviews import inbox

router = APIRouter(
    prefix="/api/review-proposals", tags=["proposals"], dependencies=[Depends(no_store)]
)


class ProposalDecision(inbox.Strict):
    digest: inbox.Digest


class Decided(inbox.Strict):
    status: Literal["aplicada", "descartada"]


@router.get("")
def index(
    conn: Db,
    folder: Root,
    kind: inbox.ProposalKind,
    goal_id: int | None = None,
    month: str | None = None,
) -> list[inbox.ProposalView]:
    try:
        conn.execute("BEGIN")
        return inbox.list_proposals(folder, conn, kind, goal_id=goal_id, month=month)
    except (OSError, ValueError, inbox.ProposalError, inbox.DraftError):
        raise api_error(
            503, "proposal_file", "Não foi possível ler as propostas. Atualize e tente de novo."
        ) from None


@router.post("/{identifier}/{action}")
def decide(
    identifier: inbox.ProposalId,
    action: Literal["apply", "discard"],
    body: ProposalDecision,
    conn: Db,
    folder: Root,
    now: Clock,
) -> Decided:
    try:
        inbox.proposal_directory(folder)
        with inbox.review_lock(folder, now):
            item, digest = inbox.load_proposal(folder, identifier)
            if digest != body.digest:
                raise inbox.ProposalError
            with write_tx(conn):
                if conn.execute(
                    "SELECT 1 FROM proposal_application WHERE id=?", (identifier,)
                ).fetchone():
                    raise inbox.ProposalError
                if action == "apply":
                    inbox.apply_proposal(conn, item, now)
                    conn.execute(
                        "INSERT INTO proposal_application(id,digest,applied_at) VALUES(?,?,?)",
                        (identifier, digest, now.isoformat()),
                    )
                else:
                    file = inbox.proposal_directory(folder) / f"{identifier}.json"
                    file.replace(file.with_suffix(".descartada.json"))
            # O recibo garante idempotência mesmo se o arquivamento falhar após o commit.
            if action == "apply":
                try:
                    file = inbox.proposal_directory(folder) / f"{identifier}.json"
                    file.replace(file.with_suffix(".aplicada.json"))
                except OSError:
                    pass
    except (FileNotFoundError, inbox.ProposalError, ValidationError, inbox.DraftError):
        raise api_error(
            409, "proposal_changed", "A proposta ou os dados mudaram. Atualize antes de aplicar."
        ) from None
    except inbox.LockBusy:
        raise api_error(
            409, "proposal_busy", "A caixa de entrada está em uso. Aguarde e atualize."
        ) from None
    except (OSError, sqlite3.Error):
        raise api_error(
            503, "proposal_file", "Não foi possível salvar a escolha. Atualize e tente de novo."
        ) from None
    return Decided(status="aplicada" if action == "apply" else "descartada")
