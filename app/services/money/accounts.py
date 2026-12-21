"""Contas próprias (F-10, F-14, F-15; ADR-11 item 1).

Saldo inicial não é receita. O saldo soma os lançamentos ativos a partir da abertura,
inclusive as transferências observadas, sem inventar contrapartida; `balance_as_of` é a
cobertura: a última data lançada ou a data de abertura.
"""

import sqlite3
from datetime import date

from app.errors import api_error
from app.models.money import AccountIn, AccountOut, AccountPatch, OpeningPreviewOut
from app.services.money import now_iso, require_revision
from app.services.money.cents_sum import query_cents_sum, read_cents_sum
from core.money.cents import ensure_cents

SELECT = """
SELECT a.*,
    COALESCE((
        SELECT {sum_cents}(t.amount_cents) FROM [transaction] t
        WHERE t.account_id = a.id AND t.voided_at IS NULL
            AND t.posted_on >= a.opening_date), 0) AS movement_cents,
    MAX(COALESCE((
        SELECT MAX(t.posted_on) FROM [transaction] t
        WHERE t.account_id = a.id AND t.voided_at IS NULL
            AND t.posted_on >= a.opening_date), a.opening_date),
        a.opening_date) AS balance_as_of
FROM account a
"""


def to_out(row: sqlite3.Row) -> AccountOut:
    try:
        balance = ensure_cents(row["opening_balance_cents"] + read_cents_sum(row["movement_cents"]))
    except (ValueError, TypeError):
        raise api_error(422, "out_of_range", "Saldo fora da faixa suportada.") from None
    return AccountOut.model_validate({**dict(row), "balance_cents": balance})


def get_account(con: sqlite3.Connection, account_id: int) -> AccountOut:
    rows = query_cents_sum(con, SELECT + " WHERE a.id = ?", (account_id,))
    if not rows:
        raise api_error(404, "not_found", "Conta não encontrada.")
    return to_out(rows[0])


def list_accounts(con: sqlite3.Connection) -> list[AccountOut]:
    return [to_out(row) for row in query_cents_sum(con, SELECT + " ORDER BY a.id")]


def checking_balances_on(con: sqlite3.Connection, day: date) -> list[int]:
    return [
        opening + read_cents_sum(movements)
        for opening, movements in query_cents_sum(
            con,
            "SELECT a.opening_balance_cents, COALESCE(("
            " SELECT {sum_cents}(t.amount_cents) FROM [transaction] t WHERE t.account_id = a.id"
            " AND t.voided_at IS NULL AND t.posted_on BETWEEN a.opening_date AND :day), 0)"
            " FROM account a WHERE a.kind = 'corrente' AND a.currency = 'BRL'"
            " AND a.archived_at IS NULL AND a.opening_date <= :day",
            {"day": day.isoformat()},
        )
    ]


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


def opening_preview(
    con: sqlite3.Connection, account_id: int, opening_date: date
) -> OpeningPreviewOut:
    """Preserva o saldo atual ao trocar a abertura: recuar subtrai o intervalo que passa a
    contar; avançar soma o intervalo que deixa de contar. O limite final fica de fora."""
    account = get_account(con, account_id)
    start, end = sorted((opening_date, account.opening_date))
    ((count, movements),) = query_cents_sum(
        con,
        "SELECT COUNT(*), COALESCE({sum_cents}(amount_cents), 0) FROM [transaction]"
        " WHERE account_id = ? AND voided_at IS NULL AND posted_on >= ? AND posted_on < ?",
        (account_id, start.isoformat(), end.isoformat()),
    )
    try:
        total = ensure_cents(read_cents_sum(movements))
        adjustment = -total if opening_date < account.opening_date else total
        suggested = ensure_cents(account.opening_balance_cents + adjustment)
    except (ValueError, TypeError):
        raise api_error(422, "out_of_range", "Saldo fora da faixa suportada.") from None
    return OpeningPreviewOut(
        opening_date=opening_date,
        opening_balance_cents=suggested,
        transactions_count=count,
        transactions_sum_cents=total,
    )


def _has_financial_history(con: sqlite3.Connection, account_id: int) -> bool:
    # A moeda também vale para registros anulados e anteriores à abertura. Lotes em prévia
    # ou com falha e vínculos de configuração ainda não registram histórico financeiro.
    row = con.execute(
        """
        SELECT EXISTS (SELECT 1 FROM [transaction] WHERE account_id = :id)
            OR EXISTS (SELECT 1 FROM invoice WHERE account_id = :id)
            OR EXISTS (SELECT 1 FROM installment_purchase WHERE account_id = :id)
            OR EXISTS (SELECT 1 FROM transfer WHERE from_account_id = :id OR to_account_id = :id)
            OR EXISTS (SELECT 1 FROM position WHERE account_id = :id)
            OR EXISTS (SELECT 1 FROM investment_movement WHERE account_id = :id)
            OR EXISTS (SELECT 1 FROM import_batch WHERE account_id = :id
                       AND state IN ('committed', 'undone'))
            OR EXISTS (SELECT 1 FROM b3_annual_import WHERE account_id = :id)
            OR EXISTS (SELECT 1 FROM okx_import_record WHERE account_id = :id)
            OR EXISTS (SELECT 1 FROM okx_api_event WHERE account_id = :id)
            OR EXISTS (
                SELECT 1
                FROM (
                    SELECT snapshot_json FROM month_close WHERE snapshot_json IS NOT NULL
                    UNION ALL
                    SELECT snapshot_json FROM month_event WHERE to_state = 'fechado'
                ) AS closed
                WHERE EXISTS (SELECT 1 FROM json_each(closed.snapshot_json, '$.account_ids')
                              WHERE value = :id)
                    OR EXISTS (
                        SELECT 1 FROM json_each(closed.snapshot_json, '$.investments.accounts')
                        WHERE json_extract(value, '$.account_id') = :id
                    )
            )
        """,
        {"id": account_id},
    ).fetchone()
    return bool(row[0])


def update_account(con: sqlite3.Connection, account_id: int, body: AccountPatch) -> AccountOut:
    current = require_revision(con, "account", account_id, body.expected_revision)
    changes = body.model_dump(
        exclude={"expected_revision", "archived", "transactions_sum_cents", "transactions_count"},
        exclude_unset=True,
    )
    # O BEGIN IMMEDIATE do PATCH cobre as consultas de histórico e prévia até o UPDATE.
    new_currency = changes.get("currency", current["currency"])
    if new_currency != current["currency"]:
        if _has_financial_history(con, account_id):
            raise api_error(
                422,
                "account_currency_has_history",
                "Esta conta já tem histórico financeiro. Mantenha a moeda atual ou crie outra "
                "conta na moeda desejada.",
            )
        # As linhas da prévia guardam os centavos sem registrar a moeda da conta.
        if con.execute(
            "SELECT 1 FROM import_batch WHERE account_id = ? AND state = 'preview' LIMIT 1",
            (account_id,),
        ).fetchone():
            raise api_error(
                422,
                "account_currency_has_open_preview",
                "Esta conta tem uma prévia de importação aberta. Em Mês › Importação, vá a "
                "Últimas importações e use Descartar prévia para esta conta. Depois, tente "
                "mudar a moeda novamente.",
            )
    if body.opening_date is not None and body.opening_date.isoformat() != current["opening_date"]:
        if (
            body.opening_balance_cents is None
            or body.transactions_sum_cents is None
            or body.transactions_count is None
        ):
            raise api_error(
                422, "opening_preview_required", "Confira uma prévia antes de mudar a abertura."
            )
        # O router mantém BEGIN IMMEDIATE desde a leitura até a escrita: outro lançamento
        # não pode entrar entre esta conferência e a atualização da abertura.
        preview = opening_preview(con, account_id, body.opening_date)
        if (
            preview.transactions_sum_cents != body.transactions_sum_cents
            or preview.transactions_count != body.transactions_count
        ):
            raise api_error(
                409,
                "opening_preview_changed",
                "Os lançamentos desse intervalo mudaram. "
                "Calcule uma nova prévia antes de confirmar.",
            )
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
