"""Schemas de saída das consultas MCP; campos internos nunca são inferidos do SQLite."""

from typing import Any, NotRequired, TypedDict


class Day(TypedDict):
    data: str
    eventos: list[dict[str, Any]]
    cobertura_agenda: bool
    capacidade: dict[str, Any] | None
    motivo: str


class Tasks(TypedDict):
    tarefas: list[dict[str, Any]]


class Categories(TypedDict):
    mes: str
    categorias: list[dict[str, Any]]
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
    categorias: list[dict[str, Any]]
    metas: list[dict[str, Any]]
    faturas: list[dict[str, Any]]
    parcelas: list[dict[str, Any]]
    motivo: NotRequired[str]


class AgendaWeek(TypedDict):
    inicio: str
    dias: list[Day]
    tarefas: list[dict[str, Any]]
