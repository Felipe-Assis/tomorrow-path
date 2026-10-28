"""X-7: sugestão de categoria sob demanda. Nada é gravado; o aceite é o PATCH de sempre."""

import sqlite3

from app.errors import api_error
from app.models.money_suggest import CategorySuggestion
from app.services.money import fetch_one
from app.services.money.rules import closed_months, eligible, load_rules, match_row
from core.money.suggest import LocalClient, LocalLlmError, suggest_category


def suggest(
    con: sqlite3.Connection, transaction_id: int, client: LocalClient
) -> CategorySuggestion:
    row = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", transaction_id)
    if row is None:
        raise api_error(404, "not_found", "Lançamento não encontrado.")
    # Só o que sobrou: para revisar, sem categoria e sem regra que o pegue.
    if (
        not eligible(con, row, closed_months(con))
        or row["category_id"] is not None
        or match_row(load_rules(con), row, int(row["account_id"])) is not None
    ):
        raise api_error(
            422, "suggestion_not_applicable", "Este lançamento não precisa de sugestão."
        )
    category_type = "receita" if row["kind"] == "receita" else "despesa"
    categories = [
        (int(item["id"]), str(item["name"]))
        for item in con.execute(
            "SELECT id, name FROM category WHERE type = ? AND archived_at IS NULL ORDER BY name",
            (category_type,),
        )
    ]
    try:
        chosen = suggest_category(
            client,
            description=row["description_normalized"],
            kind=category_type,
            categories=categories,
        )
    except LocalLlmError:
        raise api_error(503, "llm_unavailable", "O modelo local não respondeu.") from None
    names = dict(categories)
    return CategorySuggestion(
        category_id=chosen, category_name=names[chosen] if chosen is not None else None
    )
