"""Faturas e vínculos explícitos (03 §4.1 e §6; ADR-04)."""

from datetime import date
from typing import Annotated, Literal, Self

from pydantic import BaseModel, Field, StrictInt, field_validator, model_validator

from app.models.money import Cents, Month, Strict, TransactionOut, not_null
from core.money.types import Currency

PositiveCents = Annotated[Cents, Field(gt=0)]
PositiveId = Annotated[StrictInt, Field(gt=0)]


class InvoiceIn(Strict):
    account_id: PositiveId
    competence_month: Month
    closes_on: date | None = None
    due_on: date | None = None
    informed_total_cents: Cents | None = None
    previous_balance_cents: Cents | None = None
    informed_adjustments_cents: Cents | None = None
    statement_status: Literal["aberta", "fechada"] = "aberta"


class InvoicePatch(Strict):
    expected_revision: PositiveId
    closes_on: date | None = None
    due_on: date | None = None
    informed_total_cents: Cents | None = None
    previous_balance_cents: Cents | None = None
    informed_adjustments_cents: Cents | None = None
    statement_status: Literal["aberta", "fechada"] | None = None
    reconcile: bool = False

    _required = field_validator("closes_on", "due_on", "statement_status", mode="before")(not_null)


class TransferIn(Strict):
    from_account_id: PositiveId
    to_account_id: PositiveId
    amount_cents: PositiveCents
    out_transaction_id: PositiveId | None = None
    in_transaction_id: PositiveId | None = None
    invoice_id: PositiveId | None = None
    kind: Literal["propria", "pagamento_fatura"] = "propria"
    transfer_id: PositiveId | None = None
    expected_revision: PositiveId | None = None
    leg_revisions: dict[int, PositiveId]

    @model_validator(mode="after")
    def links(self) -> Self:
        if self.from_account_id == self.to_account_id:
            raise ValueError("Contas distintas são necessárias.")
        legs = {i for i in (self.out_transaction_id, self.in_transaction_id) if i is not None}
        if not legs or not legs.issubset(self.leg_revisions):
            raise ValueError("Informe ao menos uma ponta e suas revisões.")
        if self.transfer_id is not None and self.expected_revision is None:
            raise ValueError("Informe a revisão da transferência.")
        if (self.kind == "pagamento_fatura") != (self.invoice_id is not None):
            raise ValueError("Pagamento precisa identificar a fatura.")
        return self


class TransferOut(BaseModel):
    id: int
    from_account_id: int
    to_account_id: int
    amount_cents: Cents
    out_transaction_id: int | None
    in_transaction_id: int | None
    invoice_id: int | None
    kind: Literal["propria", "pagamento_fatura"]
    state: Literal["proposta", "confirmada"]
    revision: int


class TransferLeg(BaseModel):
    """Só o que a tela de transferências mostra e o POST exige: sem metadados de importação."""

    id: int
    account_id: int
    posted_on: date
    competence_month: str
    description_original: str
    amount_cents: Cents
    revision: int


class TransferView(TransferOut):
    """Transferência com as pontas, para a tela mostrar e desfazer sem outra leitura."""

    out_leg: TransferLeg | None = None
    in_leg: TransferLeg | None = None


class InvoiceChoice(BaseModel):
    """Fatura que um pagamento pode quitar, para a pessoa conferir ou escolher."""

    id: int
    competence_month: str
    due_on: date
    informed_total_cents: Cents | None


class TransferSuggestion(BaseModel):
    from_account_id: int
    to_account_id: int
    amount_cents: Cents
    out_transaction_id: int | None
    in_transaction_id: int | None
    reason: Literal["par", "investimento", "pagamento_fatura"]
    # Data, descrição e revisão das pontas: o POST exige leg_revisions.
    out_leg: TransferLeg | None = None
    in_leg: TransferLeg | None = None
    # Os extratos dos dois bancos trazem o nome do titular: o par pode ter até 3 dias no lote.
    between_own_accounts: bool = False
    # Alguma ponta está em outra sugestão, contada em todas, antes da paginação.
    ambiguous: bool = False
    # Só em pagamento de fatura: faturas do cartão com a competência da ponta ou vencimento a até
    # 10 dias da data dela.
    invoice_candidates: list[InvoiceChoice] = Field(default_factory=list)


class GroupLeg(TransferLeg):
    # Contas com um lançamento oposto de mesmo valor até 3 dias: ali o par se confirma inteiro.
    pair_account_ids: list[int] = Field(default_factory=list)


class TransferGroup(BaseModel):
    """Transferências do extrato da conta com o mesmo motivo, à espera da conta da outra ponta.

    Subtotais acima da faixa inteira segura do JavaScript são nulos. As pontas mantêm seus valores.
    """

    account_id: int
    reason: Literal["propria", "investimento", "automatica", "pix_credito", "escolha"]
    # Só nas que a pessoa marcou: cada contraparte pode ter um destino.
    party: str | None
    target_kinds: list[str]
    in_cents: Cents | None
    out_cents: Cents | None
    legs: list[GroupLeg]


class ApprovedLeg(Strict):
    transaction_id: PositiveId
    expected_revision: PositiveId


class TransferGroupIn(Strict):
    other_account_id: PositiveId
    legs: Annotated[list[ApprovedLeg], Field(min_length=1, max_length=20_000)]


class TransferRef(Strict):
    id: PositiveId
    expected_revision: PositiveId


class TransferRefs(Strict):
    transfers: Annotated[list[TransferRef], Field(min_length=1, max_length=20_000)]


class InvoiceMatch(BaseModel):
    """Mês de cartão com as compras no app. Sem `invoice_id`, a fatura nasce ao confirmar."""

    account_id: int
    competence_month: Month
    invoice_id: int | None
    due_on: date | None
    total_cents: Cents
    remaining_cents: Cents
    # Parte do total informado que as compras no app não explicam. Só o zero é par certo.
    missing_cents: Cents


class InvoicePayment(BaseModel):
    """Pagamento de fatura ainda sem vínculo, com as faturas detalhadas que ele pode quitar."""

    leg: TransferLeg
    # Enquanto conta como gasto, as compras da fatura podem estar contadas duas vezes.
    counts_as_expense: bool
    candidates: list[InvoiceMatch]
    # Valor igual e único dos dois lados; o resto pede escolha.
    certain: bool


class ApprovedPayment(ApprovedLeg):
    account_id: PositiveId
    competence_month: Month


class InvoicePaymentsIn(Strict):
    payments: Annotated[list[ApprovedPayment], Field(min_length=1, max_length=500)]


class InvoiceOut(BaseModel):
    id: int
    account_id: int
    # Fotos mensais antigas guardaram a fatura sem a moeda da conta.
    currency: Currency | None = Field(default=None, exclude_if=lambda value: value is None)
    competence_month: str
    closes_on: date
    due_on: date
    informed_total_cents: Cents | None
    previous_balance_cents: Cents | None
    informed_adjustments_cents: Cents | None
    statement_status: Literal["aberta", "fechada"]
    reconciled_at: str | None
    revision: int
    paid_cents: Cents
    remaining_cents: Cents | None
    payment_status: Literal["desconhecido", "em_aberto", "parcial", "paga"]
    items_total_cents: Cents
    old_installments_cents: Cents
    new_purchases_cents: Cents
    other_items_cents: Cents
    items: list[TransactionOut]
    payments: list[TransferOut]


class InstallmentLink(Strict):
    installment_id: PositiveId
    transaction_id: PositiveId
    expected_revision: PositiveId


class PurchasePatch(Strict):
    expected_revision: PositiveId
    description: Annotated[str, Field(min_length=1, max_length=500)] | None = None
    purchased_on: date | None = None
    total_count: Annotated[StrictInt, Field(ge=1, le=600)] | None = None
    total_cents: PositiveCents | None = None
    quality: Literal["informado", "estimado"] | None = None
    first_month: Month | None = None
    cancelled: bool | None = None
    links: list[InstallmentLink] = Field(default_factory=list)

    _required = field_validator("description", "total_count", "quality", mode="before")(not_null)


class PurchaseOut(BaseModel):
    id: int
    account_id: int
    description: str
    purchased_on: date | None
    total_count: int
    total_cents: Cents | None
    quality: Literal["informado", "estimado"]
    first_month: str | None
    cancelled_at: str | None
    revision: int


class InstallmentOut(BaseModel):
    id: int
    purchase_id: int
    number: int
    expected_month: str
    expected_amount_cents: Cents
    quality: Literal["informado", "estimado"]
    state: Literal["prevista", "lancada", "cancelada"]
    transaction_id: int | None
    obligation_cents: Cents
    committed_cents: Cents
    source: Literal["realizado", "previsao"]
