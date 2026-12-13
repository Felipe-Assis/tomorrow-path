"""Grupos e escolhas dos extratos de conta corrente, comuns a todos os bancos."""

from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

from core.imports.tabular import fold

LayoutKey = Literal["inter_conta", "bb_conta"]
UNDETAILED_INVOICE = "Fatura sem detalhe"


class Choice(StrEnum):
    transferencia = "transferencia"
    despesa = "despesa"
    fatura = "fatura"


class StatementConfig(BaseModel):
    """O que a pessoa disse uma vez e vale para os próximos arquivos; mora no perfil."""

    model_config = ConfigDict(extra="forbid")
    layout: LayoutKey = "inter_conta"
    holder_name: (
        Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
        | None
    ) = None
    # Contraparte sem acento e caixa -> o que ela é.
    choices: dict[str, Choice] = Field(default_factory=dict)


class Group(StrEnum):
    propria = "propria"
    investimento = "investimento"
    automatica = "automatica"
    pix_credito = "pix_credito"
    escolha = "escolha"
    devolvido = "devolvido"
    devolucao = "devolucao"
    fatura = "fatura"
    rendimento = "rendimento"
    taxa = "taxa"
    estorno = "estorno"
    gasto = "gasto"
    entrada = "entrada"
    desconhecido = "desconhecido"


TRANSFERS = frozenset(
    {
        Group.propria,
        Group.investimento,
        Group.automatica,
        Group.pix_credito,
        Group.escolha,
        Group.devolvido,
    }
)
# Grupos que a escolha da pessoa por contraparte pode trocar. Taxa, rendimento, estorno, devolução e
# Pix no crédito ficam fora: a mesma loja pode receber um Pix e devolver um estorno.
CHOOSABLE = frozenset(
    {
        Group.propria,
        Group.investimento,
        Group.escolha,
        Group.fatura,
        Group.gasto,
        Group.entrada,
        Group.desconhecido,
    }
)


def clean(text: str) -> str:
    return " ".join(text.split())


def key_of(text: str) -> str:
    return fold(clean(text))


def split_text(text: str) -> tuple[str, str]:
    history, _, party = text.partition(": ")
    return history, party


def party_of(text: str) -> str:
    history, party = split_text(text)
    return party or history
