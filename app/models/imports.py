"""Contratos HTTP da importação (03 §4.1 `import_batch`/`import_row`, §6 `/imports` e `/jobs`).

Dinheiro em centavos inteiros; nenhum campo traz o conteúdo bruto do arquivo. A prévia expõe a
linha normalizada, os candidatos e a decisão; o lote expõe estado, contagens e revisão.
"""

from datetime import date
from enum import StrEnum
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, StrictBool, StrictInt

from app.models.money import Cents, Month
from app.models.money_links import TransferRef
from core.imports.dedup import Decision, MatchKind
from core.imports.statement_groups import Choice
from core.money.types import CategorySource, Source, TransactionKind


class BatchState(StrEnum):
    preview = "preview"
    committed = "committed"
    undone = "undone"
    failed = "failed"


class Effect(StrEnum):
    criar = "criar"
    vincular = "vincular"
    alterar = "alterar"
    ignorar = "ignorar"


class UserDecision(StrEnum):
    duplicata = "duplicata"
    distinta = "distinta"


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class CandidateOut(BaseModel):
    """Lançamento existente parecido com a linha, com o que a prévia mostra para a decisão."""

    transaction_id: int
    match: MatchKind
    posted_on: date
    description_original: str
    amount_cents: int
    kind: TransactionKind


class RowOut(BaseModel):
    before_opening: bool = False
    category_id: int | None = None
    category_source: CategorySource | None = None
    category_rule_id: int | None = None
    row_number: int
    posted_on: date
    amount_cents: int
    kind: TransactionKind | None
    description_original: str
    description_normalized: str
    fitid: str | None
    original_currency: str | None
    original_minor_units: int | None
    original_scale: int | None
    exchange_rate_decimal: str | None
    installment_number: int | None
    installment_total: int | None
    candidates: list[CandidateOut]
    decision: Decision
    decided_by: str
    effect: Effect | None
    transaction_id: int | None
    error_code: str | None


class MonthOverlap(BaseModel):
    month: str
    active_count: int


class CategoryHintOut(BaseModel):
    text: str
    normalized_text: str
    count: int
    mapped: bool
    category_id: int | None


class StatementPaymentOut(Strict):
    posted_on: date
    amount_cents: Annotated[Cents, Field(gt=0)]


class CardStatementOut(Strict):
    bank: Literal["inter"]
    competence_month: Month | None
    closes_on: date | None
    due_on: date
    informed_total_cents: Cents
    parsed_total_cents: Cents
    difference_cents: Cents
    previous_payments: list[StatementPaymentOut]
    invoice_id: int | None = None
    confirmed: StrictBool = False
    invoice_revision: int | None = None


class StatementPartyOut(BaseModel):
    """Linhas da mesma contraparte num grupo; `choice` é o que a pessoa já disse sobre ela."""

    key: str
    name: str
    histories: list[str]
    first_on: date
    last_on: date
    count: int
    in_cents: Cents
    out_cents: Cents
    choice: Choice | None


class StatementGroupOut(BaseModel):
    key: Literal[
        "fatura_detalhada",
        "fatura_sem_detalhe",
        "propria",
        "investimento",
        "automatica",
        "pix_credito",
        "escolha",
        "devolvido",
        "devolucao",
        "rendimento",
        "taxa",
        "estorno",
        "gasto",
        "entrada",
        "desconhecido",
    ]
    transfer: bool
    count: int
    in_cents: Cents
    out_cents: Cents
    parties: list[StatementPartyOut]


class AccountStatementOut(BaseModel):
    holder_name: str | None
    groups: list[StatementGroupOut]


class AccountStatementIn(Strict):
    """O nome vem sempre; das contrapartes, só as que mudam (nulo tira a escolha)."""

    expected_revision: Annotated[StrictInt, Field(gt=0)]
    holder_name: Annotated[str, Field(max_length=200)] | None
    choices: dict[Annotated[str, Field(min_length=1, max_length=500)], Choice | None] = Field(
        default_factory=dict
    )


class CardStatementIn(Strict):
    expected_revision: Annotated[StrictInt, Field(gt=0)]
    competence_month: Month
    closes_on: date


class BatchOut(BaseModel):
    card_statement: CardStatementOut | None = None
    historical: bool = False
    cutoff_on: date | None = None
    cutoff_excluded_count: int = 0
    first_row_on: date | None = None
    last_row_on: date | None = None
    before_opening_count: int = 0
    overlap_by_month: list[MonthOverlap] = Field(default_factory=list)
    reviewed_count: int = 0
    unreviewed_count: int = 0
    skipped_duplicate_count: int = 0
    id: int
    account_id: int
    profile_id: int | None
    profile_revision: int | None = None
    uncategorized_count: int = 0
    display_name: str
    format: Source
    parser_version: str
    namespace: str
    period_key: str | None
    competence_month: str | None
    state: BatchState
    job_id: int | None
    error_code: str | None
    row_count: int
    created_count: int
    linked_count: int
    changed_count: int
    ignored_count: int
    pending_count: int
    sum_cents: int
    can_undo: bool
    created_at: str
    committed_at: str | None
    undo_at: str | None
    revision: int


class BatchPreview(BaseModel):
    batch: BatchOut
    rows: list[RowOut]
    # Só no extrato da conta e na primeira página: os grupos valem para o lote inteiro.
    statement: AccountStatementOut | None = None
    total: int
    limit: int
    offset: int


class PreviewAccepted(BaseModel):
    """`POST /imports/preview`: 202 com o job de parsing; `reused` quando o arquivo já estava."""

    batch_id: int
    job_id: int | None
    reused: bool


class RowDecisionIn(Strict):
    expected_revision: StrictInt
    decision: UserDecision
    transaction_id: StrictInt | None = None


class CommitIn(Strict):
    expected_revision: StrictInt
    historical: StrictBool = False


class UndoIn(Strict):
    expected_revision: StrictInt


class UndoFirst(BaseModel):
    id: int
    display_name: str
    committed_at: str


class UndoPreviewOut(BaseModel):
    """Simulação do undo (03 §4.1 "Desfazer"): só contagens seguras, sem valor nem descrição."""

    batch_id: int
    can_undo: bool
    void_count: int
    keep_shared_count: int
    restore_count: int
    edited_count: int
    dependent_count: int
    # Pagamentos que voltam a ser gasto único, porque a fatura detalhada sai do app.
    released_payment_count: int = 0
    # Transferências confirmadas sobre o extrato da conta, que precisam ser desfeitas antes.
    transfers: list[TransferRef] = Field(default_factory=list)
    # Importação mais nova que também traz um lado de um Pix devolvido: sai antes desta.
    undo_first: UndoFirst | None = None
    closed_months: list[Annotated[str, Field(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]]


class JobOut(BaseModel):
    id: int
    kind: str
    status: str
    stage: str | None
    result_id: int | None
    error_code: str | None
