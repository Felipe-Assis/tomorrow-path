"""Categorias (F-10, F-16, F-18): no máximo dois níveis, sem ciclos; arquivar, nunca apagar."""

import sqlite3

from app.errors import api_error
from app.models.money import CategoryIn, CategoryOut, CategoryPatch
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.invoices import open_months


def sync_reversal_categories(
    con: sqlite3.Connection,
    purchase: sqlite3.Row,
    category_id: int | None,
    category_source: str | None,
) -> None:
    """Propaga na transação do chamador; um mês fechado impede toda a alteração."""
    if purchase["kind"] != "despesa" or (
        purchase["category_id"] == category_id and purchase["category_source"] == category_source
    ):
        return
    reversals = con.execute(
        "SELECT competence_month FROM [transaction] WHERE reversal_of_id = ? AND voided_at IS NULL",
        (purchase["id"],),
    ).fetchall()
    open_months(con, {row["competence_month"] for row in reversals})
    con.execute(
        "UPDATE [transaction] SET category_id = ?, category_source = ?,"
        " revision = revision + 1, updated_at = ?"
        " WHERE reversal_of_id = ? AND voided_at IS NULL",
        (category_id, category_source, now_iso(), purchase["id"]),
    )


def to_out(row: sqlite3.Row) -> CategoryOut:
    return CategoryOut.model_validate(dict(row))


def get_category(con: sqlite3.Connection, category_id: int) -> CategoryOut:
    row = fetch_one(con, "SELECT * FROM category WHERE id = ?", category_id)
    if row is None:
        raise api_error(404, "not_found", "Categoria não encontrada.")
    return to_out(row)


def list_categories(con: sqlite3.Connection) -> list[CategoryOut]:
    return [to_out(row) for row in con.execute("SELECT * FROM category ORDER BY id")]


def check_parent(con: sqlite3.Connection, parent_id: int, child_type: str) -> None:
    parent = fetch_one(con, "SELECT * FROM category WHERE id = ?", parent_id)
    if parent is None or parent["archived_at"] is not None:
        raise api_error(422, "category_unknown", "Categoria mãe não encontrada.")
    if parent["parent_id"] is not None:
        raise api_error(422, "category_depth", "Categorias têm no máximo dois níveis.")
    if parent["type"] != child_type:
        raise api_error(422, "category_type", "Categoria mãe e filha precisam ter o mesmo tipo.")


def create_category(con: sqlite3.Connection, body: CategoryIn) -> CategoryOut:
    if body.parent_id is not None:
        check_parent(con, body.parent_id, body.type)
    cursor = con.execute(
        "INSERT INTO category(name, type, parent_id) VALUES (?, ?, ?)",
        (body.name, body.type, body.parent_id),
    )
    assert cursor.lastrowid is not None
    return get_category(con, cursor.lastrowid)


def update_category(con: sqlite3.Connection, category_id: int, body: CategoryPatch) -> CategoryOut:
    current = require_revision(con, "category", category_id, body.expected_revision)
    changes: dict[str, object] = {}
    if body.name is not None:
        changes["name"] = body.name
    if "parent_id" in body.model_fields_set:
        if body.parent_id is not None:
            if body.parent_id == category_id:
                raise api_error(
                    422, "category_cycle", "Uma categoria não pode ser mãe de si mesma."
                )
            has_children = fetch_one(
                con, "SELECT 1 FROM category WHERE parent_id = ? LIMIT 1", category_id
            )
            if has_children is not None:
                raise api_error(422, "category_depth", "Categorias têm no máximo dois níveis.")
            check_parent(con, body.parent_id, current["type"])
            if fetch_one(
                con,
                "SELECT 1 FROM monthly_limit child JOIN monthly_limit parent"
                " ON parent.month = child.month WHERE child.category_id = ?"
                " AND parent.category_id = ?"
                " AND child.deleted_at IS NULL AND parent.deleted_at IS NULL",
                category_id,
                body.parent_id,
            ):
                raise api_error(
                    409, "limit_overlap", "Defina o limite na categoria mãe ou nas filhas."
                )
        changes["parent_id"] = body.parent_id
    if body.archived is not None:
        changes["archived_at"] = now_iso() if body.archived else None
        if body.archived:
            con.execute(
                "UPDATE category SET archived_at = ?, updated_at = ?, revision = revision + 1"
                " WHERE parent_id = ? AND archived_at IS NULL",
                (changes["archived_at"], changes["archived_at"], category_id),
            )
    changes["updated_at"] = now_iso()
    changes["revision"] = current["revision"] + 1
    assignments = ", ".join(f"{column} = ?" for column in changes)
    con.execute(
        f"UPDATE category SET {assignments} WHERE id = ? AND revision = ?",
        (*changes.values(), category_id, body.expected_revision),
    )
    return get_category(con, category_id)
