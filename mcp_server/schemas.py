"""Schemas de saída das consultas MCP; campos internos nunca são inferidos do SQLite."""

from typing import Annotated, Any, NotRequired, TypedDict

from pydantic import Field


class Proposal(TypedDict):
    id: str
    status: str


class AgendaEvent(TypedDict):
    inicio: str
    fim: str | None
    dia_inteiro: bool
    ocupado: bool
    titulo: str


class Day(TypedDict):
    data: str
    eventos: list[AgendaEvent]
    cobertura_agenda: bool
    capacidade: dict[str, Any] | None
    motivo: str


class Tasks(TypedDict):
    tarefas: list[dict[str, Any]]


class Category(TypedDict):
    categoria: str
    total_cents: Annotated[
        int, Field(description="Saídas revisadas, sem incluir valores pendentes.")
    ]
    pendente_cents: int
    limite_cents: int | None
    excedido_cents: int | None
    total_formatado: NotRequired[str]
    pendente_formatado: NotRequired[str]
    limite_formatado: NotRequired[str]
    excedido_formatado: NotRequired[str]


class Categories(TypedDict):
    mes: str
    categorias: list[Category]
    motivo: NotRequired[str]


class Transactions(TypedDict):
    mes: str
    lancamentos: list[dict[str, Any]]
    motivo: NotRequired[str]


class Invoices(TypedDict):
    faturas: list[dict[str, Any]]


class Installments(TypedDict):
    parcelas: list[dict[str, Any]]


class Flow(TypedDict):
    mes: str
    fluxo: dict[str, Any]
    motivo: NotRequired[str]


class Goals(TypedDict):
    metas: list[dict[str, Any]]


class Habits(TypedDict):
    habitos: list[dict[str, Any]]


class Rooms(TypedDict):
    salas: list[dict[str, Any]]


class Week(TypedDict):
    start: str
    end: str
    planned_min: int
    planned_count: int
    unestimated_count: int
    actual_min: int
    reported_count: int
    done_count: int
    spent_cents: int
    pending_cents: int
    areas: list[dict[str, Any]]
    over_limit: list[dict[str, Any]]
    habits: list[dict[str, Any]]
    goals: list[dict[str, Any]]
    upcoming: list[dict[str, Any]]


class Month(TypedDict):
    mes: str
    fluxo: dict[str, Any]
    categorias: list[Category]
    metas: list[dict[str, Any]]
    faturas: list[dict[str, Any]]
    parcelas: list[dict[str, Any]]
    motivo: NotRequired[str]


class AgendaWeek(TypedDict):
    inicio: str
    dias: list[Day]
    tarefas: list[dict[str, Any]]
