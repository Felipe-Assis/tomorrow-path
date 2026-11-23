"""Regras determinísticas de categoria (03 §4.1, F-16). Sem regex do usuário."""

from collections.abc import Iterable
from dataclasses import dataclass

from core.imports.normalized import normalize_description


@dataclass(frozen=True)
class Rule:
    id: int
    priority: int
    active: bool
    account_id: int | None
    description: str
    match_mode: str
    min_amount_cents: int | None
    max_amount_cents: int | None
    category_id: int
    category_type: str
    revision: int


def first_match(
    rules: Iterable[Rule], *, account_id: int, description: str, amount_cents: int, kind: str
) -> Rule | None:
    if kind == "transferencia":
        return None
    category_type = "despesa" if kind == "estorno" else kind
    # O estorno chega positivo, mas a faixa da despesa é gravada com sinal de saída.
    amount = -amount_cents if kind == "estorno" else amount_cents
    text = normalize_description(description)
    for rule in sorted(rules, key=lambda item: (item.priority, item.id)):
        if not rule.active or rule.category_type != category_type:
            continue
        if rule.account_id is not None and rule.account_id != account_id:
            continue
        if rule.min_amount_cents is not None and amount < rule.min_amount_cents:
            continue
        if rule.max_amount_cents is not None and amount > rule.max_amount_cents:
            continue
        pattern = normalize_description(rule.description)
        if not pattern:
            continue
        if (rule.match_mode == "exact" and text == pattern) or (
            rule.match_mode == "contains" and pattern in text
        ):
            return rule
    return None
