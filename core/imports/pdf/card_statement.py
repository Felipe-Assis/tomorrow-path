"""Metadados de fatura compartilhados pelos leitores e pela importação."""

from dataclasses import dataclass
from datetime import date
from typing import Literal


@dataclass(frozen=True, slots=True)
class StatementPayment:
    posted_on: date
    amount_cents: int


@dataclass(frozen=True, slots=True)
class CardStatementMetadata:
    bank: Literal["inter"]
    competence_month: str | None
    closes_on: date | None
    due_on: date
    informed_total_cents: int
    parsed_total_cents: int
    difference_cents: int
    previous_payments: tuple[StatementPayment, ...]
