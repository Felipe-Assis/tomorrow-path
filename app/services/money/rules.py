"""F-16: regras aprovadas, simulação sem escrita e aplicação aos IDs escolhidos."""

import sqlite3
from decimal import Decimal

from pydantic import ValidationError

from app.errors import api_error
from app.models.money_rules import (
    ApprovedTransaction,
    CategoryCoverage,
    RuleApplied,
    RuleApplyIn,
    RuleIn,
    RuleOrderIn,
    RuleOut,
    RulePatch,
    RulePreviewIn,
    RulePreviewOut,
)
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.categories import sync_reversal_categories
from app.services.money.installments import inherited_categories
from core.money.rules import Rule, first_match


def to_out(row: sqlite3.Row) -> RuleOut:
    return RuleOut.model_validate({**dict(row), "active": bool(row["active"])})


def list_rules(con: sqlite3.Connection) -> list[RuleOut]:
    return [to_out(row) for row in con.execute("SELECT * FROM category_rule ORDER BY priority, id")]


def get_rule(con: sqlite3.Connection, rule_id: int) -> RuleOut:
    row = fetch_one(con, "SELECT * FROM category_rule WHERE id = ?", rule_id)
    if row is None:
        raise api_error(404, "not_found", "Regra não encontrada.")
    return to_out(row)


def validate_references(con: sqlite3.Connection, body: RuleIn) -> str:
    category = fetch_one(
        con, "SELECT type FROM category WHERE id = ? AND archived_at IS NULL", body.category_id
    )
    if category is None:
        raise api_error(422, "category_unknown", "Categoria não encontrada ou arquivada.")
    if (
        body.account_id is not None
        and fetch_one(
            con, "SELECT 1 FROM account WHERE id = ? AND archived_at IS NULL", body.account_id
        )
        is None
    ):
        raise api_error(422, "account_unknown", "Conta não encontrada ou arquivada.")
    return str(category["type"])


DEFAULT_PRIORITY = RuleIn.model_fields["priority"].default


def priority_on_create(con: sqlite3.Connection, priority: int) -> int:
    """Regra com a prioridade padrão entra no fim da lista; a reordenação numera a partir de 100."""
    if priority != DEFAULT_PRIORITY:
        return priority
    last = con.execute("SELECT MAX(priority) FROM category_rule").fetchone()[0]
    return max(DEFAULT_PRIORITY, int(last) + 1) if last is not None else DEFAULT_PRIORITY


def create_rule(con: sqlite3.Connection, body: RuleIn) -> RuleOut:
    validate_references(con, body)
    values = body.model_dump()
    values["priority"] = priority_on_create(con, body.priority)
    columns = ", ".join(values)
    marks = ", ".join("?" for _ in values)
    cursor = con.execute(
        f"INSERT INTO category_rule({columns}) VALUES ({marks})", tuple(values.values())
    )
    assert cursor.lastrowid is not None
    return get_rule(con, cursor.lastrowid)


def update_rule(con: sqlite3.Connection, rule_id: int, body: RulePatch) -> RuleOut:
    row = require_revision(con, "category_rule", rule_id, body.expected_revision)
    current = to_out(row).model_dump(include=set(RuleIn.model_fields))
    changes = body.model_dump(exclude_unset=True, exclude={"expected_revision"})
    try:
        merged = RuleIn.model_validate({**current, **changes})
    except ValidationError:
        raise api_error(422, "invalid_rule", "Confira as condições da regra.") from None
    # Desativar continua possível mesmo se a conta ou categoria tiver sido arquivada.
    if merged.active or {"category_id", "account_id"} & changes.keys():
        validate_references(con, merged)
    values = merged.model_dump()
    values["revision"] = int(row["revision"]) + 1
    values["updated_at"] = now_iso()
    assignments = ", ".join(f"{key} = ?" for key in values)
    con.execute(f"UPDATE category_rule SET {assignments} WHERE id = ?", (*values.values(), rule_id))
    return get_rule(con, rule_id)


def reorder_rules(con: sqlite3.Connection, body: RuleOrderIn) -> list[RuleOut]:
    # Só aceita a lista completa: uma regra criada ou vista com outra revisão no meio vira 409.
    current = {int(row["id"]): row for row in con.execute("SELECT * FROM category_rule")}
    if set(current) != {item.id for item in body.rules}:
        raise api_error(409, "rules_changed", "As regras mudaram. Confira a ordem e tente de novo.")
    for item in body.rules:
        if current[item.id]["revision"] != item.expected_revision:
            raise api_error(409, "revision_conflict", "O registro mudou desde a última leitura.")
    now = now_iso()
    # Começa em 100: a sugestão por correção usa prioridade − 1 e ainda passa à frente do topo.
    for position, item in enumerate(body.rules, start=DEFAULT_PRIORITY):
        if current[item.id]["priority"] != position:
            con.execute(
                "UPDATE category_rule SET priority = ?, revision = revision + 1, updated_at = ?"
                " WHERE id = ?",
                (position, now, item.id),
            )
    return list_rules(con)


def load_rules(con: sqlite3.Connection) -> list[Rule]:
    rows = con.execute(
        "SELECT r.*, c.type AS category_type FROM category_rule r"
        " JOIN category c ON c.id = r.category_id"
        " WHERE r.active = 1 AND c.archived_at IS NULL ORDER BY r.priority, r.id"
    )
    return [Rule(**{key: row[key] for key in Rule.__dataclass_fields__}) for row in rows]


def closed_months(con: sqlite3.Connection) -> set[str]:
    # O fechamento nasce no WP 1.9; a guarda também vale quando sua tabela chegar.
    if (
        fetch_one(con, "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'month_close'")
        is None
    ):
        return set()
    return {
        str(row[0]) for row in con.execute("SELECT month FROM month_close WHERE state = 'fechado'")
    }


def is_transfer(con: sqlite3.Connection, transaction_id: int) -> bool:
    return (
        fetch_one(
            con,
            "SELECT 1 FROM transfer WHERE state = 'confirmada'"
            " AND (out_transaction_id = ? OR in_transaction_id = ?)",
            transaction_id,
            transaction_id,
        )
        is not None
    )


def eligible(con: sqlite3.Connection, row: sqlite3.Row, closed: set[str]) -> bool:
    return (
        row["voided_at"] is None
        and row["reversal_of_id"] is None
        and row["review_state"] == "pendente"
        and row["kind"] != "transferencia"
        and row["competence_month"] not in closed
        and not is_transfer(con, int(row["id"]))
    )


def match_row(rules: list[Rule], row: sqlite3.Row, account_id: int) -> Rule | None:
    kind = row["kind"] or ("despesa" if row["amount_cents"] < 0 else "receita")
    return first_match(
        rules,
        account_id=account_id,
        description=row["description_normalized"],
        amount_cents=int(row["amount_cents"]),
        kind=kind,
    )


def preview_rule(con: sqlite3.Connection, body: RulePreviewIn) -> RulePreviewOut:
    rules = load_rules(con)
    if body.rule is not None:
        category_type = validate_references(con, body.rule)
        # A proposta ocupa a posição que terá após salvar, inclusive em empate.
        new_id = int(
            con.execute("SELECT COALESCE(MAX(id), 0) + 1 FROM category_rule").fetchone()[0]
        )
        proposed = Rule(
            id=new_id,
            revision=1,
            category_type=category_type,
            **{
                **body.rule.model_dump(exclude={"origin"}),
                "priority": priority_on_create(con, body.rule.priority),
            },
        )
        rules.append(proposed)
        rule_id, revision, target_id = None, None, new_id
    else:
        assert body.rule_id is not None
        saved = get_rule(con, body.rule_id)
        rule_id, revision, target_id = saved.id, saved.revision, saved.id
    closed = closed_months(con)
    matches = []
    for row in con.execute(
        "SELECT * FROM [transaction] WHERE review_state = 'pendente'"
        " AND voided_at IS NULL ORDER BY id"
    ):
        if not eligible(con, row, closed):
            continue
        winner = match_row(rules, row, int(row["account_id"]))
        if winner is not None and winner.id == target_id:
            matches.append(
                ApprovedTransaction(transaction_id=row["id"], expected_revision=row["revision"])
            )
    return RulePreviewOut(
        rule_id=rule_id,
        expected_revision=revision,
        items=matches[body.offset : body.offset + body.limit],
        total=len(matches),
        limit=body.limit,
        offset=body.offset,
    )


def apply_rule(con: sqlite3.Connection, body: RuleApplyIn) -> RuleApplied:
    require_revision(con, "category_rule", body.rule_id, body.expected_revision)
    rules, closed = load_rules(con), closed_months(con)
    for approved in body.transactions:
        row = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", approved.transaction_id)
        if (
            row is None
            or row["revision"] != approved.expected_revision
            or not eligible(con, row, closed)
        ):
            raise api_error(409, "preview_stale", "A seleção mudou; confira a prévia de novo.")
        winner = match_row(rules, row, int(row["account_id"]))
        if winner is None or winner.id != body.rule_id:
            raise api_error(409, "preview_stale", "As regras mudaram; confira a prévia de novo.")
        sync_reversal_categories(con, row, winner.category_id, "regra")
        con.execute(
            "UPDATE [transaction] SET category_id = ?, category_source = 'regra',"
            " category_automatic = 0,"
            " revision = revision + 1, updated_at = ? WHERE id = ?",
            (winner.category_id, now_iso(), approved.transaction_id),
        )
    return RuleApplied(applied_count=len(body.transactions))


def coverage(con: sqlite3.Connection, month: str) -> CategoryCoverage:
    row = con.execute(
        "SELECT COUNT(*) AS total, COALESCE(SUM(category_id IS NOT NULL"
        " AND category_source = 'regra'"
        " AND category_automatic = 1), 0) AS automatic FROM [transaction] t"
        " WHERE competence_month = ? AND voided_at IS NULL AND kind <> 'transferencia'"
        " AND NOT EXISTS (SELECT 1 FROM transfer f WHERE f.state = 'confirmada'"
        " AND (f.out_transaction_id = t.id OR f.in_transaction_id = t.id))",
        (month,),
    ).fetchone()
    total, automatic = int(row["total"]), int(row["automatic"])
    percentage = (
        str((Decimal(automatic) * 100 / total).quantize(Decimal("0.01"))) if total else None
    )
    return CategoryCoverage(
        month=month, total_count=total, automatic_count=automatic, percentage=percentage
    )


def categorize_preview(
    con: sqlite3.Connection, batch_id: int, *, row_number: int | None = None
) -> None:
    batch = fetch_one(con, "SELECT * FROM import_batch WHERE id = ?", batch_id)
    assert batch is not None
    rules = load_rules(con)
    inherited = inherited_categories(con, batch_id) if batch["card_statement_json"] else {}
    rows = con.execute(
        "SELECT * FROM import_row WHERE batch_id = ? AND (? IS NULL OR row_number = ?)",
        (batch_id, row_number, row_number),
    ).fetchall()
    for row in rows:
        winner = match_row(rules, row, int(batch["account_id"]))
        category_id = winner.category_id if winner else None
        source = "regra" if winner else None
        if row["row_number"] in inherited:
            category_id, source = inherited[row["row_number"]]
            winner = None
        if row["effect"] in ("vincular", "alterar"):
            target = fetch_one(
                con,
                "SELECT category_id, category_source FROM [transaction] WHERE id = ?",
                row["transaction_id"],
            )
            category_id = target["category_id"] if target else None
            source = target["category_source"] if target else None
            winner = None
        con.execute(
            "UPDATE import_row SET category_id = ?, category_source = ?, category_rule_id = ?,"
            " category_rule_revision = ? WHERE batch_id = ? AND row_number = ?",
            (
                category_id,
                source,
                winner.id if winner else None,
                winner.revision if winner else None,
                batch_id,
                row["row_number"],
            ),
        )


def is_inherited(batch: sqlite3.Row, row: sqlite3.Row) -> bool:
    """Na fatura PDF, categoria sem regra na prévia só pode ter vindo da compra parcelada."""
    return (
        bool(batch["card_statement_json"])
        and row["category_id"] is not None
        and row["category_rule_id"] is None
    )


def check_inherited_categories(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    """Antes de gravar o lote: a herança precisa dar a categoria que a prévia mostrou."""
    inherited = inherited_categories(con, int(batch["id"]))
    for row in con.execute(
        "SELECT * FROM import_row WHERE batch_id = ? AND effect = 'criar'", (batch["id"],)
    ):
        shown = (row["category_id"], row["category_source"])
        expected = inherited.get(row["row_number"])
        changed = is_inherited(batch, row) if expected is None else expected != shown
        if changed:
            raise api_error(
                409, "preview_stale", "A categoria da compra mudou; confirme a prévia de novo."
            )


def apply_import_category(
    con: sqlite3.Connection, batch: sqlite3.Row, row: sqlite3.Row, transaction_id: int
) -> None:
    if is_inherited(batch, row):
        con.execute(
            "UPDATE [transaction] SET category_id = ?, category_source = ?,"
            " category_automatic = ? WHERE id = ?",
            (
                row["category_id"],
                row["category_source"],
                int(row["category_source"] == "regra"),
                transaction_id,
            ),
        )
        return
    winner = match_row(load_rules(con), row, int(batch["account_id"]))
    current = (winner.id, winner.revision, winner.category_id) if winner else (None, None, None)
    expected = (row["category_rule_id"], row["category_rule_revision"], row["category_id"])
    if current != expected:
        raise api_error(409, "preview_stale", "As regras mudaram; gere a prévia de novo.")
    if winner is not None:
        transaction = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", transaction_id)
        assert transaction is not None
        sync_reversal_categories(con, transaction, winner.category_id, "regra")
        con.execute(
            "UPDATE [transaction] SET category_id = ?, category_source = 'regra',"
            " category_automatic = 1 WHERE id = ?",
            (winner.category_id, transaction_id),
        )
