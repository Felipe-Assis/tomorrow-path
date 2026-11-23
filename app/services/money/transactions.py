"""Lançamentos (F-10 a F-19): exceção manual com prévia de duplicata, listagem e revisão.

Regras aqui são de ligação, não de cálculo: competência pela fatura no cartão e pelo mês de
lançamento nas demais contas; estorno só liga a lançamento da mesma conta; IOF separado é outra
transação vinculada à compra, e a compra guarda o valor só como referência (`iof_mode=separate`).
Transferência não nasce aqui: as pontas vêm do fluxo de transferências (WP 1.6), porque é a
transferência confirmada, e não o `kind`, que tira as pontas do fluxo do mês (ADR-04).
"""

import sqlite3

from app.errors import api_error
from app.models.money import (
    TransactionCreated,
    TransactionIn,
    TransactionOut,
    TransactionPage,
    TransactionPatch,
)
from app.models.money_rules import RuleIn
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.categories import sync_reversal_categories
from app.services.money.invoices import open_months
from app.services.money.rules import is_transfer, load_rules, match_row
from core.imports.normalized import (
    NormalizedRow,
    content_key,
    effective_exchange_rate,
    normalize_description,
)
from core.money.cents import card_competence_month, competence_month
from core.money.types import (
    AccountKind,
    CategorySource,
    IofMode,
    ReviewState,
    Source,
    TransactionKind,
)


def to_out(row: sqlite3.Row) -> TransactionOut:
    return TransactionOut.model_validate(dict(row))


def get_transaction(con: sqlite3.Connection, transaction_id: int) -> TransactionOut:
    row = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", transaction_id)
    if row is None:
        raise api_error(404, "not_found", "Lançamento não encontrado.")
    return to_out(row)


def active_category_or_422(
    con: sqlite3.Connection, category_id: int, kind: str | None = None
) -> None:
    row = fetch_one(
        con, "SELECT type FROM category WHERE id = ? AND archived_at IS NULL", category_id
    )
    if row is None:
        raise api_error(422, "category_unknown", "Categoria não encontrada ou arquivada.")
    if kind is not None and (
        kind == "transferencia" or row["type"] != ("receita" if kind == "receita" else "despesa")
    ):
        raise api_error(422, "category_type", "Categoria incompatível com o lançamento.")


def resolve_competence(con: sqlite3.Connection, body: TransactionIn, account: sqlite3.Row) -> str:
    if body.invoice_id is None:
        posted = competence_month(body.posted_on)
        if body.competence_month is None:
            if account["kind"] == AccountKind.cartao:
                return card_competence_month(body.posted_on, account["closing_day"])
            return posted
        if account["kind"] != AccountKind.cartao and body.competence_month != posted:
            raise api_error(
                422, "competence_month", "Fora do cartão, a competência é o mês do lançamento."
            )
        return body.competence_month
    invoice = fetch_one(con, "SELECT * FROM invoice WHERE id = ?", body.invoice_id)
    if invoice is None:
        raise api_error(422, "invoice_unknown", "Fatura não encontrada.")
    if invoice["account_id"] != body.account_id:
        raise api_error(422, "invoice_account", "A fatura pertence a outra conta.")
    return str(invoice["competence_month"])


def create_transaction(con: sqlite3.Connection, body: TransactionIn) -> TransactionCreated:
    if body.kind is TransactionKind.transferencia:
        raise api_error(
            422, "transfer_manual", "Transferência é criada pelo fluxo de transferências."
        )
    account = fetch_one(con, "SELECT kind, closing_day FROM account WHERE id = ?", body.account_id)
    if account is None:
        raise api_error(422, "account_unknown", "Conta não encontrada.")
    if body.category_id is not None:
        active_category_or_422(con, body.category_id, body.kind)
    if body.installment_id is not None:
        installment = fetch_one(
            con,
            "SELECT p.account_id, p.cancelled_at, i.state, i.expected_month"
            " FROM installment i JOIN installment_purchase p"
            " ON p.id = i.purchase_id WHERE i.id = ?",
            body.installment_id,
        )
        if installment is None:
            raise api_error(422, "installment_unknown", "Parcela não encontrada.")
        if installment["cancelled_at"] is not None or installment["state"] == "cancelada":
            raise api_error(422, "installment_cancelled", "A parcela foi cancelada.")
        open_months(con, {installment["expected_month"]})
        if installment["account_id"] != body.account_id or body.kind != TransactionKind.despesa:
            raise api_error(422, "installment_account", "Parcela incompatível com o lançamento.")
        taken = fetch_one(
            con,
            "SELECT 1 FROM [transaction] WHERE installment_id = ? AND voided_at IS NULL",
            body.installment_id,
        )
        if taken is not None:
            raise api_error(409, "installment_taken", "A parcela já tem lançamento.")
    competence = resolve_competence(con, body, account)
    open_months(con, {competence})
    row = NormalizedRow(
        posted_on=body.posted_on,
        amount_cents=body.amount_cents,
        description_original=body.description,
        description_normalized=normalize_description(body.description),
        kind=body.kind,
        original_currency=body.original_currency,
        original_minor_units=body.original_minor_units,
        original_scale=body.original_scale,
        exchange_rate_decimal=body.exchange_rate_decimal,
    )
    key = content_key(account_id=body.account_id, row=row)
    rate = effective_exchange_rate(row)
    duplicates = [
        int(candidate["id"])
        for candidate in con.execute(
            "SELECT id FROM [transaction] WHERE content_key = ? AND voided_at IS NULL ORDER BY id",
            (key,),
        )
    ]
    cursor = con.execute(
        "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, description_normalized, category_id, category_source,"
        " review_state, invoice_id, installment_id, source, content_key, original_currency,"
        " original_minor_units, original_scale, exchange_rate_decimal, exchange_rate_source,"
        " iof_cents, iof_mode)"
        " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
        (
            body.account_id,
            body.posted_on.isoformat(),
            competence,
            body.amount_cents,
            body.kind,
            row.description_original,
            row.description_normalized,
            body.category_id,
            CategorySource.manual if body.category_id is not None else None,
            ReviewState.pendente,
            body.invoice_id,
            body.installment_id,
            Source.manual,
            key,
            body.original_currency,
            body.original_minor_units,
            body.original_scale,
            rate[0] if rate else None,
            rate[1] if rate else None,
            body.iof_cents,
            body.iof_mode,
        ),
    )
    assert cursor.lastrowid is not None
    if body.installment_id is not None:
        con.execute(
            "UPDATE installment SET state = 'lancada', quality = 'informado',"
            " expected_month = ?, expected_amount_cents = ? WHERE id = ?",
            (competence, -body.amount_cents, body.installment_id),
        )
    return TransactionCreated(
        transaction=get_transaction(con, cursor.lastrowid), possible_duplicate_ids=duplicates
    )


def list_transactions(
    con: sqlite3.Connection,
    *,
    month: str | None,
    account_id: int | None,
    category_id: int | None,
    review_state: ReviewState | None,
    limit: int,
    offset: int,
) -> TransactionPage:
    conditions = ["voided_at IS NULL"]
    params: list[object] = []
    for column, value in (
        ("competence_month", month),
        ("account_id", account_id),
        ("category_id", category_id),
        ("review_state", review_state),
    ):
        if value is not None:
            conditions.append(f"{column} = ?")
            params.append(value)
    where = " AND ".join(conditions)
    total, oldest = con.execute(
        f"SELECT COUNT(*), MIN(competence_month) FROM [transaction] WHERE {where}", params
    ).fetchone()
    rows = con.execute(
        f"SELECT * FROM [transaction] WHERE {where} ORDER BY posted_on, id LIMIT ? OFFSET ?",
        (*params, limit, offset),
    )
    return TransactionPage(
        items=[to_out(row) for row in rows],
        total=total,
        oldest_competence_month=oldest,
        limit=limit,
        offset=offset,
    )


def linked_target(con: sqlite3.Connection, current: sqlite3.Row, target_id: int) -> sqlite3.Row:
    if target_id == current["id"]:
        raise api_error(422, "link_self", "Um lançamento não se liga a si mesmo.")
    target = fetch_one(
        con, "SELECT * FROM [transaction] WHERE id = ? AND voided_at IS NULL", target_id
    )
    if target is None:
        raise api_error(422, "link_unknown", "Lançamento de destino não encontrado.")
    if target["account_id"] != current["account_id"]:
        raise api_error(422, "link_account", "O vínculo precisa ficar na mesma conta.")
    return target


def update_transaction(
    con: sqlite3.Connection, transaction_id: int, body: TransactionPatch
) -> TransactionOut:
    current = require_revision(con, "transaction", transaction_id, body.expected_revision)
    open_months(con, {current["competence_month"]})
    if current["voided_at"] is not None:
        raise api_error(409, "transaction_voided", "O lançamento foi anulado.")
    if (
        current["kind"] == TransactionKind.transferencia
        and body.review_state == ReviewState.revisado
    ):
        if not fetch_one(
            con,
            "SELECT 1 FROM transfer WHERE state = 'confirmada' AND"
            " (out_transaction_id = ? OR in_transaction_id = ?)",
            transaction_id,
            transaction_id,
        ):
            raise api_error(
                422, "transfer_unconfirmed", "Confirme a transferência antes de revisar a ponta."
            )
    changes: dict[str, object] = {}
    if body.review_state is not None:
        changes["review_state"] = body.review_state
    if "category_id" in body.model_fields_set:
        if current["reversal_of_id"] is not None or body.reversal_of_id is not None:
            raise api_error(422, "reversal_category", "O estorno segue a categoria da compra.")
        if body.category_id is not None:
            active_category_or_422(con, body.category_id, current["kind"])
        changes["category_id"] = body.category_id
        changes["category_source"] = CategorySource.manual if body.category_id else None
        changes["category_automatic"] = 0
        sync_reversal_categories(
            con, current, body.category_id, CategorySource.manual if body.category_id else None
        )
    if body.reversal_of_id is not None:
        if current["kind"] != TransactionKind.estorno:
            raise api_error(422, "reversal_kind", "Só um estorno se liga à compra original.")
        target = linked_target(con, current, body.reversal_of_id)
        if target["kind"] != TransactionKind.despesa:
            raise api_error(422, "reversal_kind", "O estorno só se liga a uma compra.")
        changes["reversal_of_id"] = body.reversal_of_id
        changes["category_id"] = target["category_id"]
        changes["category_source"] = target["category_source"]
    # Null explícito desliga (F-1): o estorno fica com a categoria que tinha, agora editável, e a
    # compra anterior volta ao estado sem IOF também quando o vínculo muda de destino.
    if "reversal_of_id" in body.model_fields_set and body.reversal_of_id is None:
        changes["reversal_of_id"] = None
    if "iof_of_id" in body.model_fields_set:
        if current["iof_of_id"] is not None and current["iof_of_id"] != body.iof_of_id:
            purchase = fetch_one(
                con, "SELECT * FROM [transaction] WHERE id = ?", current["iof_of_id"]
            )
            assert purchase is not None
            open_months(con, {purchase["competence_month"]})
            con.execute(
                "UPDATE [transaction] SET iof_cents = NULL, iof_mode = NULL, updated_at = ?,"
                " revision = revision + 1 WHERE id = ?",
                (now_iso(), purchase["id"]),
            )
        changes["iof_of_id"] = body.iof_of_id
    if body.iof_of_id is not None:
        if current["kind"] != TransactionKind.despesa:
            raise api_error(422, "iof_kind", "Só uma despesa pode ser o IOF de uma compra.")
        purchase = linked_target(con, current, body.iof_of_id)
        open_months(con, {purchase["competence_month"]})
        if purchase["kind"] != TransactionKind.despesa:
            raise api_error(422, "iof_kind", "O IOF só se liga a uma compra.")
        if purchase["iof_mode"] == IofMode.included:
            raise api_error(422, "iof_mode_conflict", "A compra já inclui o IOF no valor em reais.")
        if fetch_one(
            con,
            "SELECT 1 FROM [transaction] WHERE iof_of_id = ? AND id <> ? AND voided_at IS NULL",
            body.iof_of_id,
            transaction_id,
        ):
            raise api_error(409, "iof_taken", "A compra já tem uma linha de IOF.")
        changes["iof_of_id"] = body.iof_of_id
        con.execute(
            "UPDATE [transaction] SET iof_cents = ?, iof_mode = ?, updated_at = ?,"
            " revision = revision + 1 WHERE id = ?",
            (abs(int(current["amount_cents"])), IofMode.separate, now_iso(), purchase["id"]),
        )
    changes["updated_at"] = now_iso()
    changes["revision"] = current["revision"] + 1
    assignments = ", ".join(f"{column} = ?" for column in changes)
    con.execute(
        f"UPDATE [transaction] SET {assignments} WHERE id = ? AND revision = ?",
        (*changes.values(), transaction_id, body.expected_revision),
    )
    result = get_transaction(con, transaction_id)
    suggestion_description = normalize_description(current["description_normalized"])
    if (
        "category_id" in body.model_fields_set
        and body.category_id is not None
        and body.category_id != current["category_id"]
        and current["kind"] != TransactionKind.transferencia
        and not is_transfer(con, transaction_id)
        and current["voided_at"] is None
        # Truncar a descrição ampliaria o alcance da regra sugerida.
        and 0 < len(suggestion_description) <= 500
    ):
        winner = match_row(load_rules(con), current, int(current["account_id"]))
        result.rule_suggestion = RuleIn(
            priority=max(0, winner.priority - 1) if winner else 100,
            description=suggestion_description,
            category_id=body.category_id,
            origin="correcao",
        )
    return result
