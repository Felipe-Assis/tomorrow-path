"""Revisão em lote; a transação do chamador inclui os itens e as regras futuras."""

import sqlite3

from app.errors import api_error
from app.models.money import TransactionPatch
from app.models.money_quick import QuickResolveIn, QuickResolveOut
from app.services.money import fetch_one, require_revision, rules, transactions
from app.services.money.invoices import open_months
from core.money.rules import Rule
from core.money.types import ReviewState


def resolve_quick(con: sqlite3.Connection, body: QuickResolveIn) -> QuickResolveOut:
    selected = {}
    for item in body.items:
        row = require_revision(con, "transaction", item.transaction_id, item.expected_revision)
        if (
            row["voided_at"] is not None
            or row["review_state"] != "pendente"
            or row["kind"] == "transferencia"
            or rules.is_transfer(con, item.transaction_id)
        ):
            raise api_error(
                409,
                "quick_resolve_ineligible",
                "A seleção mudou ou contém uma transferência; confira os lançamentos.",
            )
        open_months(con, {row["competence_month"]})
        transactions.active_category_or_422(con, item.category_id, row["kind"])
        if (
            row["reversal_of_id"] is not None
            or row["iof_of_id"] is not None
            or (
                row["category_id"] != item.category_id
                and fetch_one(
                    con,
                    "SELECT 1 FROM [transaction] WHERE reversal_of_id = ?"
                    " AND voided_at IS NULL LIMIT 1",
                    item.transaction_id,
                )
                is not None
            )
        ):
            # Mudar a compra sincroniza os estornos, inclusive fora da seleção.
            raise api_error(
                409,
                "quick_resolve_linked",
                "Este lançamento tem vínculos que precisam de revisão individual.",
            )
        selected[item.transaction_id] = row

    for proposal in body.rules:
        category_type = rules.validate_references(con, proposal)
        if proposal.account_id is None or not proposal.active:
            raise api_error(
                422,
                "quick_resolve_rule_scope",
                "Escolha uma regra ativa limitada à conta.",
            )
        candidate = Rule(
            id=0,
            revision=1,
            category_type=category_type,
            **proposal.model_dump(exclude={"origin"}),
        )
        if not any(
            item.category_id == proposal.category_id
            and rules.match_row(
                [candidate],
                selected[item.transaction_id],
                int(selected[item.transaction_id]["account_id"]),
            )
            is not None
            for item in body.items
        ):
            raise api_error(
                422,
                "quick_resolve_rule_scope",
                "A regra precisa corresponder a um item selecionado com a mesma categoria.",
            )

    # Omitir category_id quando igual preserva a origem e evita sincronizar estornos.
    for item in body.items:
        changes = (
            {}
            if selected[item.transaction_id]["category_id"] == item.category_id
            else {
                "category_id": item.category_id,
            }
        )
        transactions.update_transaction(
            con,
            item.transaction_id,
            TransactionPatch(
                expected_revision=item.expected_revision,
                review_state=ReviewState.revisado,
                **changes,
            ),
        )

    # Origem é metadado; a mesma condição ativa não precisa de outra regra.
    fields = set(Rule.__dataclass_fields__) - {"id", "revision", "category_type"}
    existing = {
        tuple(rule.model_dump(include=fields).values())
        for rule in rules.list_rules(con)
        if rule.active
    }
    saved_count = 0
    for proposal in body.rules:
        key = tuple(proposal.model_dump(include=fields).values())
        if key not in existing:
            rules.create_rule(con, proposal)
            existing.add(key)
            saved_count += 1
    return QuickResolveOut(resolved_count=len(body.items), saved_rule_count=saved_count)
