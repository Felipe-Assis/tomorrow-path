"""Deduplicação em duas etapas (ADR-05; 03-arquitetura §4.1 "Deduplicação").

Etapa 1: FITID com escopo de conta e namespace do arquivo. Mesmo FITID com o mesmo conteúdo é
duplicata; com conteúdo diferente é conflito e nunca sobrescreve.
Etapa 2, sem FITID confiável: a chave versionada de conteúdo (`content_key`) é índice de
candidatos. Chave igual em documento distinto vira duplicata ligada ao lançamento, porque a
observação é a mesma; o usuário pode marcar como distinta. Mesma data aproximada (até três dias)
com valor e descrição iguais é só sugestão: vai para revisão sem decisão automática.

Função pura: quem chama traz os lançamentos ativos candidatos e o conjunto dos já consumidos
por outras linhas do mesmo lote (um lançamento recebe no máximo uma linha por lote).
"""

from collections.abc import Sequence, Set
from dataclasses import dataclass
from datetime import date, timedelta
from enum import StrEnum

from core.imports.normalized import NormalizedRow, content_key
from core.money.types import Source

DATE_TOLERANCE = timedelta(days=3)


class MatchKind(StrEnum):
    fitid = "fitid"
    conteudo = "conteudo"
    data = "data"


class Decision(StrEnum):
    nova = "nova"
    duplicata = "duplicata"
    distinta = "distinta"
    conflito = "conflito"
    revisar = "revisar"


@dataclass(frozen=True, slots=True)
class Existing:
    """Lançamento ativo da mesma conta, como está no banco."""

    id: int
    posted_on: date
    amount_cents: int
    description_normalized: str
    content_key: str
    source: Source
    fitid: str | None = None
    external_namespace: str | None = None
    # O repetido anulado que trouxe até aqui; nulo quando é o próprio lançamento.
    via: int | None = None
    # Namespace em que este conteúdo chegou: o do anulado, quando a resposta vem por ele.
    origin: str | None = None


@dataclass(frozen=True, slots=True)
class Candidate:
    transaction_id: int
    match: MatchKind


@dataclass(frozen=True, slots=True)
class Verdict:
    decision: Decision
    candidates: tuple[Candidate, ...]
    linked_id: int | None = None


def decide(
    row: NormalizedRow,
    *,
    account_id: int,
    namespace: str,
    existing: Sequence[Existing],
    consumed: Set[int],
) -> Verdict:
    key = content_key(account_id=account_id, row=row)
    if row.fitid is not None:
        by_fitid = [
            item
            for item in existing
            if item.fitid == row.fitid and item.external_namespace == namespace
        ]
        if by_fitid:
            match = by_fitid[0]
            by_id: tuple[Candidate, ...] = (Candidate(match.id, MatchKind.fitid),)
            if match.content_key != key:
                return Verdict(Decision.conflito, by_id)
            if match.id in consumed or match.source is Source.manual:
                return Verdict(Decision.revisar, by_id)
            return Verdict(Decision.duplicata, by_id, linked_id=match.id)

    exact = sorted((item for item in existing if item.content_key == key), key=lambda i: i.id)
    approximate = sorted(
        (
            item
            for item in existing
            if item.content_key != key
            and item.amount_cents == row.amount_cents
            and item.description_normalized == row.description_normalized
            and abs(item.posted_on - row.posted_on) <= DATE_TOLERANCE
        ),
        key=lambda i: i.id,
    )
    candidates = (
        *(Candidate(item.id, MatchKind.conteudo) for item in exact),
        *(Candidate(item.id, MatchKind.data) for item in approximate),
    )
    if not candidates:
        return Verdict(Decision.nova, ())
    free = [
        item
        for item in exact
        if item.id not in consumed
        and item.source is not Source.manual
        and not (
            row.fitid is not None
            and item.fitid is not None
            and item.fitid != row.fitid
            and item.external_namespace == namespace
        )
    ]
    if free:
        return Verdict(Decision.duplicata, candidates, linked_id=free[0].id)
    return Verdict(Decision.revisar, candidates)
