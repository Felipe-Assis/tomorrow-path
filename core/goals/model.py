"""Contratos de metas e listas finitas (F-30, F-33; arquitetura §4.3)."""

from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Annotated, Literal, Self
from uuid import UUID

from pydantic import BaseModel, BeforeValidator, ConfigDict, Field, model_validator


def exact_number(value: object) -> object:
    if isinstance(value, (float, bool)):
        raise ValueError("Use inteiro ou texto decimal.")
    return value


MAX_INTEGER = 9007199254740991
Identifier = Annotated[int, Field(strict=True, ge=1, le=MAX_INTEGER)]
Count = Annotated[int, Field(strict=True, ge=0, le=MAX_INTEGER)]
Title = Annotated[str, Field(min_length=1, max_length=500)]
Number = Annotated[
    Decimal, BeforeValidator(exact_number), Field(ge=0, max_digits=24, decimal_places=6)
]
Unit = Literal["item", "livro", "jogo", "filme", "pagina", "minuto", "BRL"]
GoalState = Literal["ativa", "pausada", "concluida", "desisti"]
ProgressSource = Literal["manual", "lista", "sala", "carteira"]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class AreaCreate(Model):
    name: Title
    position: Count = 0
    archived: bool = False


class AreaPatch(Model):
    expected_revision: Identifier
    name: Title | None = None
    position: Count | None = None
    archived: bool | None = None


class Area(AreaCreate):
    id: int
    revision: int


class GoalCreate(Model):
    area_id: Identifier
    title: Title
    reason: Annotated[str, Field(max_length=2000)] | None = None
    unit: Unit
    target: Number
    initial_value: Number = Decimal(0)
    start_date: date
    pace: Number | None = None
    period_days: Identifier | None = None
    tolerance: Number = Decimal(0)
    due_date: date | None = None
    remaining_minutes: Count | None = None
    remaining_cents: Count | None = None
    effort_minutes: Count | None = None
    contribution_cents: Count | None = None
    progress_source: ProgressSource = "manual"
    state: GoalState = "ativa"

    @model_validator(mode="after")
    def validate_plan(self) -> Self:
        if self.progress_source == "carteira" and self.unit != "BRL":
            raise ValueError("A carteira mede centavos de real.")
        if self.target <= 0 or self.initial_value > self.target:
            raise ValueError("Alvo inválido.")
        if self.due_date is not None and self.due_date < self.start_date:
            raise ValueError("Prazo anterior ao início.")
        if (self.pace is None) != (self.period_days is None):
            raise ValueError("Informe ritmo e período juntos.")
        if self.state == "ativa" and all(
            value is None
            for value in (
                self.remaining_minutes,
                self.remaining_cents,
                self.effort_minutes,
                self.contribution_cents,
            )
        ):
            raise ValueError("Informe ao menos um custo; zero é válido.")
        # BRL usa centavos inteiros também nas medidas de progresso.
        if self.unit == "BRL" and any(
            value != value.to_integral_value() or value > MAX_INTEGER
            for value in (
                self.target,
                self.initial_value,
                self.tolerance,
                *([self.pace] if self.pace is not None else []),
            )
        ):
            raise ValueError("Use centavos inteiros.")
        return self


class GoalPatch(Model):
    expected_revision: Identifier
    operation_id: UUID | None = None
    state_reason: Annotated[str, Field(max_length=2000)] | None = None
    area_id: Identifier | None = None
    title: Title | None = None
    reason: Annotated[str, Field(max_length=2000)] | None = None
    unit: Unit | None = None
    target: Number | None = None
    initial_value: Number | None = None
    start_date: date | None = None
    pace: Number | None = None
    period_days: Identifier | None = None
    tolerance: Number | None = None
    due_date: date | None = None
    remaining_minutes: Count | None = None
    remaining_cents: Count | None = None
    effort_minutes: Count | None = None
    contribution_cents: Count | None = None
    progress_source: ProgressSource | None = None
    state: GoalState | None = None


class Goal(GoalCreate):
    id: int
    revision: int


class MilestoneCreate(Model):
    title: Title
    position: Count = 0
    target: Number | None = None
    due_date: date | None = None
    done_at: datetime | None = None


class MilestonePatch(Model):
    expected_revision: Identifier
    title: Title | None = None
    position: Count | None = None
    target: Number | None = None
    due_date: date | None = None
    done_at: datetime | None = None


class Milestone(MilestoneCreate):
    id: int
    goal_id: int
    revision: int


RoomMeasure = Literal["books_finished", "pages_read", "games_finished", "play_minutes"]


class LinkCreate(Model):
    milestone_id: Identifier | None = None
    kind: Literal["tarefa", "habito", "lista", "item_lista", "investimento", "resumo_sala"]
    task_id: Identifier | None = None
    habit_id: Identifier | None = None
    list_id: Identifier | None = None
    list_item_id: Identifier | None = None
    account_id: Identifier | None = None
    asset_id: Identifier | None = None
    # Resumo anual de uma sala (03 §4.3); o leitor vem de Salas e o ano, por padrão, do início.
    room: Literal["reading", "gaming"] | None = None
    room_year: Annotated[int, Field(strict=True, ge=2000, le=2100)] | None = None
    measure: RoomMeasure | None = None
    role: Literal["apoio", "progresso"] = "apoio"
    fraction: Number = Decimal(1)

    @model_validator(mode="after")
    def one_destination(self) -> Self:
        if not 0 < self.fraction <= 1 or (self.kind != "investimento" and self.fraction != 1):
            raise ValueError("Fração inválida para o vínculo.")
        room_fields = (self.room, self.room_year, self.measure)
        if self.kind == "resumo_sala":
            if (
                self.room is None
                or self.measure is None
                or any(
                    v is not None
                    for v in (
                        self.task_id,
                        self.habit_id,
                        self.list_id,
                        self.list_item_id,
                        self.account_id,
                        self.asset_id,
                    )
                )
            ):
                raise ValueError("Informe a sala e a medida.")
            return self
        if any(value is not None for value in room_fields):
            raise ValueError("Sala e medida exigem vínculo de resumo da sala.")
        if self.kind == "investimento":
            if (
                self.account_id is None
                or self.asset_id is None
                or any(
                    v is not None
                    for v in (self.task_id, self.habit_id, self.list_id, self.list_item_id)
                )
            ):
                raise ValueError("Informe o par conta e ativo.")
            return self
        if self.account_id is not None or self.asset_id is not None:
            raise ValueError("Conta e ativo exigem vínculo de investimento.")
        fields = {
            "tarefa": self.task_id,
            "habito": self.habit_id,
            "lista": self.list_id,
            "item_lista": self.list_item_id,
        }
        if fields[self.kind] is None or sum(value is not None for value in fields.values()) != 1:
            raise ValueError("Informe um único destino.")
        return self


class Link(LinkCreate):
    id: int
    goal_id: int
    room_reader: str | None = None


class ProgressCreate(Model):
    observed_at: datetime
    value: Number | None
    unit: Unit
    source: ProgressSource = "manual"
    quality: Literal["measured", "estimated", "unknown"] = "measured"
    source_key: Annotated[str, Field(min_length=1, max_length=200)]
    supersedes_id: Identifier | None = None

    @model_validator(mode="after")
    def valid_observation(self) -> Self:
        if self.observed_at.tzinfo is None:
            raise ValueError("Informe o fuso da observação.")
        try:
            self.observed_at.astimezone(UTC)
        except OverflowError:
            raise ValueError("Data da observação fora do intervalo permitido.") from None
        if (self.value is None) != (self.quality == "unknown"):
            raise ValueError("Desconhecido exige valor nulo.")
        if (
            self.unit == "BRL"
            and self.value is not None
            and (self.value != self.value.to_integral_value() or self.value > MAX_INTEGER)
        ):
            raise ValueError("Use centavos inteiros.")
        return self


class Progress(ProgressCreate):
    id: int
    goal_id: int


class StateEvent(Model):
    id: int
    goal_id: int
    from_state: GoalState
    to_state: GoalState
    happened_at: datetime
    reason: str | None
    operation_id: UUID


class GoalHistory(Model):
    events: list[StateEvent]
    observations: list[Progress]


class GoalDetail(Goal):
    milestones: list[Milestone]
    links: list[Link]
    current_progress: Progress | None


class ListCreate(Model):
    title: Title
    domain: Literal["filme", "serie", "curso"]
    description: Annotated[str, Field(max_length=2000)] | None = None
    archived: bool = False


class ListPatch(Model):
    expected_revision: Identifier
    title: Title | None = None
    domain: Literal["filme", "serie", "curso"] | None = None
    description: Annotated[str, Field(max_length=2000)] | None = None
    archived: bool | None = None


class FiniteList(ListCreate):
    id: int
    revision: int


class ListItemCreate(Model):
    title: Title
    position: Count = 0
    state: Literal["quero", "em_andamento", "concluido", "desisti"] = "quero"
    progress: Number | None = None
    total: Number | None = None
    unit: Annotated[str, Field(min_length=1, max_length=30)] | None = None

    @model_validator(mode="after")
    def valid_count(self) -> Self:
        if self.progress is not None and self.total is not None and self.progress > self.total:
            raise ValueError("Progresso maior que o total.")
        if (self.progress is not None or self.total is not None) and self.unit is None:
            raise ValueError("Informe a unidade.")
        return self


class ListItemPatch(Model):
    expected_revision: Identifier
    title: Title | None = None
    position: Count | None = None
    state: Literal["quero", "em_andamento", "concluido", "desisti"] | None = None
    progress: Number | None = None
    total: Number | None = None
    unit: Annotated[str, Field(min_length=1, max_length=30)] | None = None


class ListItem(ListItemCreate):
    id: int
    list_id: int
    completed_at: datetime | None
    revision: int
    origin: Literal["letterboxd", "imdb", "trakt"] | None = None
    external_key: str | None = None
    import_batch: str | None = None


class ListImportPreview(Model):
    source: Literal["letterboxd", "imdb", "trakt"]
    new: int
    existing: int
    ignored: int


class ListImportResult(Model):
    source: Literal["letterboxd", "imdb", "trakt"]
    created: int
    existing: int
    ignored: int
    # Só existe quando algo entrou; é o que "Desfazer importação" manda de volta.
    batch: str | None = None


class ListImportUndo(Model):
    removed: int


class ListProgress(Model):
    completed: int
    total: int
    abandoned: int
    percent: Decimal | None


class ListDetail(FiniteList):
    items: list[ListItem]
    progress: ListProgress


def list_progress(states: list[str]) -> ListProgress:
    completed = states.count("concluido")
    return ListProgress(
        completed=completed,
        total=len(states),
        abandoned=states.count("desisti"),
        percent=Decimal(completed) * 100 / len(states) if states else None,
    )
