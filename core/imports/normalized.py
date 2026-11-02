"""Linha normalizada: o contrato entre os leitores (OFX, CSV, XLSX, PDF) e a importação.

Fonte: 03-arquitetura §4.1 (`import_row`, "dados normalizados"), ADR-03 e ADR-05. O leitor
entrega o que o documento diz, sem decidir duplicata nem categoria: o BRL do documento com
sinal, a descrição original intocada, a normalizada conservadora e, quando houver, FITID,
moeda original, cotação informada e número/total da parcela.
"""

import hashlib
import re
from dataclasses import dataclass
from datetime import date

from core.money.cents import ensure_cents, exchange_rate_text, infer_exchange_rate
from core.money.types import ExchangeRateSource, TransactionKind

CONTENT_KEY_VERSION = 1
_SPACES = re.compile(r"\s+")


@dataclass(frozen=True, slots=True)
class NormalizedRow:
    posted_on: date
    amount_cents: int
    description_original: str
    description_normalized: str
    kind: TransactionKind | None = None
    fitid: str | None = None
    original_currency: str | None = None
    original_minor_units: int | None = None
    original_scale: int | None = None
    exchange_rate_decimal: str | None = None
    installment_number: int | None = None
    installment_total: int | None = None
    category_hint: str | None = None

    def __post_init__(self) -> None:
        ensure_cents(self.amount_cents)
        if self.kind is not None and (
            (self.kind == TransactionKind.despesa and self.amount_cents >= 0)
            or (
                self.kind in (TransactionKind.receita, TransactionKind.estorno)
                and self.amount_cents <= 0
            )
            or (self.kind == TransactionKind.transferencia and self.amount_cents == 0)
        ):
            raise ValueError("Sinal incompatível com o tipo de lançamento.")
        if not self.description_original.strip():
            raise ValueError("Linha sem descrição.")
        foreign = (self.original_currency, self.original_minor_units, self.original_scale)
        if any(part is None for part in foreign) != all(part is None for part in foreign):
            raise ValueError("Moeda original exige código, valor em unidades menores e escala.")
        if self.original_currency is not None and len(self.original_currency) != 3:
            raise ValueError("Código de moeda com três letras.")
        if self.original_minor_units is not None:
            ensure_cents(self.original_minor_units)
        if self.original_scale is not None and not 0 <= self.original_scale <= 8:
            raise ValueError("Escala da moeda original entre 0 e 8.")
        if self.exchange_rate_decimal is not None:
            if self.original_currency is None:
                raise ValueError("Cotação só acompanha valor em moeda original.")
            exchange_rate_text(self.exchange_rate_decimal)
        if (self.installment_number is None) != (self.installment_total is None):
            raise ValueError("Parcela exige número e total.")
        if self.installment_number is not None and self.installment_total is not None:
            if not 1 <= self.installment_number <= self.installment_total:
                raise ValueError("Número da parcela fora do total.")


def normalize_description(text: str) -> str:
    """Normalização conservadora: só espaços e caixa. Mantém `PARC 02/03` e acentos."""
    return _SPACES.sub(" ", text).strip().upper()


def content_key(*, account_id: int, row: NormalizedRow) -> str:
    """Chave versionada de conteúdo (ADR-05): conta, data, BRL, descrição normalizada e parcela.

    Mesma chave em documentos distintos é sugestão de duplicata, nunca prova: duas compras
    idênticas são possíveis. O FITID fica fora, porque tem escopo próprio por conta e namespace.
    """
    installment = ""
    if row.installment_number is not None:
        installment = f"{row.installment_number}/{row.installment_total}"
    material = "\x1f".join(
        [
            str(account_id),
            row.posted_on.isoformat(),
            str(row.amount_cents),
            row.description_normalized,
            installment,
        ]
    )
    digest = hashlib.sha256(material.encode("utf-8")).hexdigest()
    return f"v{CONTENT_KEY_VERSION}:{digest}"


def effective_exchange_rate(row: NormalizedRow) -> tuple[str, ExchangeRateSource] | None:
    """Cotação informada pelo documento; na falta dela, a inferida por divisão (ADR-03)."""
    if row.original_minor_units is None or row.original_scale is None:
        return None
    if row.exchange_rate_decimal is not None:
        return row.exchange_rate_decimal, ExchangeRateSource.informada
    if row.original_minor_units == 0:
        return None
    rate = infer_exchange_rate(
        amount_cents=row.amount_cents,
        original_minor_units=row.original_minor_units,
        original_scale=row.original_scale,
    )
    return str(rate), ExchangeRateSource.inferida
