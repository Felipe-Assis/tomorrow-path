"""Contas próprias (F-10, F-14, F-15; ADR-11 item 1).

Saldo inicial não é receita. O saldo usa a data de lançamento e inclui as transferências
observadas, sem inventar contrapartida; `balance_as_of` é a cobertura: a última data lançada
ou a data de abertura.
"""

import sqlite3

from app.errors import api_error
from app.models.money import AccountIn, AccountOut, AccountPatch
from app.services.money import now_iso, require_revision
from core.money.cents import ensure_cents

SELECT = """
SELECT a.*,
    a.opening_balance_cents + COALESCE((
        SELECT SUM(t.amount_cents) FROM [transaction] t
        WHERE t.account_id = a.id AND t.voided_at IS NULL), 0) AS balance_cents,
    MAX(COALESCE((
        SELECT MAX(t.posted_on) FROM [transaction] t
        WHERE t.account_id = a.id AND t.voided_at IS NULL), a.opening_date),
        a.opening_date) AS balance_as_of
FROM account a
"""


def to_out(row: sqlite3.Row) -> AccountOut:
    try:
        ensure_cents(row["balance_cents"])
    except (ValueError, TypeError):
        raise api_error(422, "out_of_range", "Saldo fora da faixa suportada.") from None
    return AccountOut.model_validate(dict(row))


def get_account(con: sqlite3.Connection, account_id: int) -> AccountOut:
    row = con.execute(SELECT + " WHERE a.id = ?", (account_id,)).fetchone()
    if row is None:
        raise api_error(404, "not_found", "Conta não encontrada.")
    return to_out(row)


def list_accounts(con: sqlite3.Connection) -> list[AccountOut]:
    return [to_out(row) for row in con.execute(SELECT + " ORDER BY a.id")]


def create_account(con: sqlite3.Connection, body: AccountIn) -> AccountOut:
    cursor = con.execute(
        "INSERT INTO account(name, institution, kind, currency, custodian, opening_balance_cents,"
        " opening_date, closing_day, due_day) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            body.name,
            body.institution,
            body.kind,
            body.currency,
            body.custodian,
            body.opening_balance_cents,
            body.opening_date.isoformat(),
            body.closing_day,
            body.due_day,
        ),
    )
    assert cursor.lastrowid is not None
    return get_account(con, cursor.lastrowid)


def update_account(con: sqlite3.Connection, account_id: int, body: AccountPatch) -> AccountOut:
    current = require_revision(con, "account", account_id, body.expected_revision)
    changes = body.model_dump(exclude={"expected_revision", "archived"}, exclude_unset=True)
    effective = {**dict(current), **changes}
    if effective["kind"] != "cartao" and (
        effective["closing_day"] is not None or effective["due_day"] is not None
    ):
        raise api_error(422, "card_days", "Fechamento e vencimento pertencem ao cartão.")
    if "opening_date" in changes:
        changes["opening_date"] = body.opening_date.isoformat() if body.opening_date else None
    if body.archived is not None:
        changes["archived_at"] = now_iso() if body.archived else None
    changes["updated_at"] = now_iso()
    changes["revision"] = current["revision"] + 1
    assignments = ", ".join(f"{column} = ?" for column in changes)
    con.execute(
        f"UPDATE account SET {assignments} WHERE id = ? AND revision = ?",
        (*changes.values(), account_id, body.expected_revision),
    )
    return get_account(con, account_id)
