"""Política da fatura PDF; o leitor puro não cria documentos nem vínculos."""

from __future__ import annotations

import json
import sqlite3
from datetime import date
from typing import TYPE_CHECKING

from pydantic import ValidationError

from app.errors import api_error
from app.models.imports import CardStatementOut, StatementPaymentOut
from app.models.money_links import InvoiceIn
from app.services.imports.readers import ReaderError
from app.services.money import fetch_one, invoices, now_iso
from core.imports.normalized import NormalizedRow
from core.money.cents import ensure_cents
from core.money.types import TransactionKind

if TYPE_CHECKING:
    from app.services.imports.batches import UndoPlan
    from core.imports.pdf.card_statement import CardStatementMetadata


def from_metadata(metadata: CardStatementMetadata) -> CardStatementOut:
    try:
        return CardStatementOut(
            bank=metadata.bank,
            competence_month=metadata.competence_month,
            closes_on=metadata.closes_on,
            due_on=metadata.due_on,
            informed_total_cents=metadata.informed_total_cents,
            parsed_total_cents=metadata.parsed_total_cents,
            difference_cents=metadata.difference_cents,
            previous_payments=[
                StatementPaymentOut(posted_on=p.posted_on, amount_cents=p.amount_cents)
                for p in metadata.previous_payments
            ],
        )
    except ValidationError:
        raise ReaderError("pdf_invalid") from None


def validate_total(statement: CardStatementOut, rows: list[NormalizedRow]) -> None:
    try:
        total = ensure_cents(-sum(row.amount_cents for row in rows))
    except (ValueError, TypeError):
        raise ReaderError("total_divergente") from None
    if (
        not rows
        or total != statement.parsed_total_cents
        or statement.difference_cents != total - statement.informed_total_cents
        or statement.difference_cents != 0
    ):
        raise ReaderError("total_divergente")
    if any(row.kind not in (TransactionKind.despesa, TransactionKind.estorno) for row in rows):
        raise ReaderError("pdf_invalid")


def require_account(con: sqlite3.Connection, account_id: int) -> None:
    if not fetch_one(
        con,
        "SELECT 1 FROM account WHERE id=? AND kind='cartao'"
        " AND currency='BRL' AND archived_at IS NULL",
        account_id,
    ):
        raise api_error(422, "invoice_account", "Escolha uma conta de cartão ativa em reais.")


def load(batch: sqlite3.Row) -> CardStatementOut:
    if batch["card_statement_json"] is None:
        raise api_error(409, "card_statement_missing", "Este lote não contém uma fatura de cartão.")
    return CardStatementOut.model_validate_json(batch["card_statement_json"])


def save(con: sqlite3.Connection, batch_id: int, statement: CardStatementOut) -> None:
    con.execute(
        "UPDATE import_batch SET card_statement_json=? WHERE id=?",
        (statement.model_dump_json(), batch_id),
    )


def validate_dates(statement: CardStatementOut) -> None:
    try:
        date.fromisoformat(f"{statement.competence_month}-01")
    except (ValueError, TypeError):
        raise api_error(422, "competence_invalid", "Confira o mês da fatura.") from None
    if statement.closes_on is None or statement.closes_on > statement.due_on:
        raise api_error(422, "invoice_dates", "Confira as datas da fatura.")


def target_invoice(
    con: sqlite3.Connection, account_id: int, month: str | None
) -> sqlite3.Row | None:
    return fetch_one(
        con, "SELECT * FROM invoice WHERE account_id=? AND competence_month=?", account_id, month
    )


def validate_invoice(target: sqlite3.Row, statement: CardStatementOut) -> None:
    assert statement.closes_on is not None
    if (
        target["closes_on"] != statement.closes_on.isoformat()
        or target["due_on"] != statement.due_on.isoformat()
        or target["informed_total_cents"] != statement.informed_total_cents
        or target["previous_balance_cents"] not in (None, 0)
        or target["informed_adjustments_cents"] not in (None, 0)
    ):
        raise api_error(
            409,
            "card_statement_invoice_conflict",
            "Os dados divergem da fatura existente. Corrija a fatura e confirme de novo.",
        )
    if target["statement_status"] != "aberta":
        raise api_error(409, "invoice_closed", "Reabra a fatura antes de importar itens.")


def validate_link(
    con: sqlite3.Connection,
    batch: sqlite3.Row,
    transaction_id: int,
    statement: CardStatementOut,
    kind: str,
) -> sqlite3.Row:
    target = fetch_one(
        con, "SELECT * FROM [transaction] WHERE id=? AND voided_at IS NULL", transaction_id
    )
    if target is None or target["account_id"] != batch["account_id"]:
        raise api_error(409, "preview_stale", "Um lançamento mudou; confirme a prévia de novo.")
    if target["competence_month"] != statement.competence_month:
        raise api_error(
            409,
            "card_statement_competence_conflict",
            "Uma duplicata pertence a outro mês. Corrija a competência antes de continuar.",
        )
    if target["invoice_id"] not in (None, statement.invoice_id):
        raise api_error(
            409, "card_statement_link_conflict", "Uma duplicata pertence a outra fatura."
        )
    if target["kind"] == "transferencia":
        raise api_error(
            409, "card_statement_link_conflict", "Uma duplicata está vinculada a pagamento."
        )
    if target["kind"] != kind:
        raise api_error(
            409,
            "card_statement_kind_conflict",
            "Uma duplicata tem outro tipo de lançamento. Corrija o tipo antes de continuar.",
        )
    return target


def validate_links(
    con: sqlite3.Connection, batch: sqlite3.Row, statement: CardStatementOut
) -> None:
    for row in con.execute(
        "SELECT * FROM import_row WHERE batch_id=? AND transaction_id IS NOT NULL", (batch["id"],)
    ).fetchall():
        target = validate_link(con, batch, row["transaction_id"], statement, row["kind"])
        candidate = next(
            (
                item
                for item in json.loads(row["candidates_json"])
                if item["transaction_id"] == target["id"]
            ),
            None,
        )
        if candidate is None or candidate.get("revision") != target["revision"]:
            raise api_error(409, "preview_stale", "Um lançamento mudou; confirme a prévia de novo.")


def normalized_rows(con: sqlite3.Connection, batch_id: int) -> list[NormalizedRow]:
    return [
        NormalizedRow(
            posted_on=date.fromisoformat(row["posted_on"]),
            amount_cents=row["amount_cents"],
            description_original=row["description_original"],
            description_normalized=row["description_normalized"],
            kind=TransactionKind(row["kind"]) if row["kind"] else None,
            fitid=row["fitid"],
            original_currency=row["original_currency"],
            original_minor_units=row["original_minor_units"],
            original_scale=row["original_scale"],
            exchange_rate_decimal=row["exchange_rate_decimal"],
            installment_number=row["installment_number"],
            installment_total=row["installment_total"],
            category_hint=row["category_hint"],
        )
        for row in con.execute(
            "SELECT * FROM import_row WHERE batch_id=? ORDER BY row_number", (batch_id,)
        )
    ]


def payment_snapshot(con: sqlite3.Connection, invoice_id: int) -> list[dict]:
    return [
        dict(row)
        for row in con.execute(
            "SELECT id,revision,state FROM transfer WHERE invoice_id=? ORDER BY id", (invoice_id,)
        )
    ]


def before_commit(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    statement = load(batch)
    require_account(con, batch["account_id"])
    if not statement.confirmed:
        raise api_error(
            409, "card_statement_unconfirmed", "Confirme as datas da fatura antes de importar."
        )
    validate_dates(statement)
    assert statement.competence_month is not None
    invoices.open_months(con, {statement.competence_month})
    try:
        validate_total(statement, normalized_rows(con, batch["id"]))
    except ReaderError:
        raise api_error(
            409, "total_divergente", "O total do PDF não confere com os itens."
        ) from None
    target = target_invoice(con, batch["account_id"], statement.competence_month)
    if (None if target is None else target["id"]) != statement.invoice_id or (
        target is not None and target["revision"] != statement.invoice_revision
    ):
        raise api_error(
            409, "invoice_revision_conflict", "A fatura mudou; confirme a prévia de novo."
        )
    if target is not None:
        validate_invoice(target, statement)
    validate_links(con, batch, statement)
    # Um documento regenerado pode ter sido aplicado depois desta prévia.
    for row in con.execute(
        "SELECT * FROM import_row WHERE batch_id=? AND effect='criar'", (batch["id"],)
    ).fetchall():
        known = {item["transaction_id"] for item in json.loads(row["candidates_json"])}
        if any(
            found["id"] not in known
            for found in con.execute(
                "SELECT id FROM [transaction] WHERE account_id=? AND content_key=?"
                " AND voided_at IS NULL",
                (batch["account_id"], row["content_key"]),
            )
        ):
            raise api_error(
                409, "preview_stale", "Uma possível duplicata mudou; confirme a prévia de novo."
            )
    created = target is None
    if created:
        view = invoices.create_invoice(
            con,
            InvoiceIn(
                account_id=batch["account_id"],
                competence_month=statement.competence_month,
                closes_on=statement.closes_on,
                due_on=statement.due_on,
                informed_total_cents=statement.informed_total_cents,
            ),
            attach_unassigned=False,
        )
        target = fetch_one(con, "SELECT * FROM invoice WHERE id=?", view.id)
    assert target is not None
    snapshot = dict(
        invoice_id=target["id"],
        created=created,
        reconciled_at=target["reconciled_at"],
        payments=payment_snapshot(con, target["id"]),
        prior_batch_ids=[
            row[0]
            for row in con.execute(
                "SELECT DISTINCT r.batch_id FROM import_row r"
                " JOIN import_batch b ON b.id=r.batch_id"
                " WHERE b.state='committed' AND r.transaction_id IN"
                " (SELECT transaction_id FROM import_row WHERE batch_id=?)",
                (batch["id"],),
            )
        ],
    )
    con.execute(
        "UPDATE import_batch SET card_statement_undo_json=? WHERE id=?",
        (json.dumps(snapshot), batch["id"]),
    )
    statement.invoice_id = target["id"]
    save(con, batch["id"], statement)


def after_commit(con: sqlite3.Connection, batch_id: int) -> None:
    batch = fetch_one(con, "SELECT * FROM import_batch WHERE id=?", batch_id)
    assert batch is not None
    statement = load(batch)
    for row in con.execute(
        "SELECT * FROM import_row WHERE batch_id=? AND effect IN ('vincular','alterar')",
        (batch_id,),
    ).fetchall():
        target = validate_link(con, batch, row["transaction_id"], statement, row["kind"])
        if target["invoice_id"] is None:
            before = json.loads(row["before_json"] or "{}")
            before["invoice_id"] = None
            con.execute(
                "UPDATE [transaction] SET invoice_id=?, revision=revision+1, updated_at=?"
                " WHERE id=?",
                (statement.invoice_id, now_iso(), target["id"]),
            )
            con.execute(
                "UPDATE import_row SET before_json=?, after_revision=?"
                " WHERE batch_id=? AND row_number=?",
                (json.dumps(before), target["revision"] + 1, batch_id, row["row_number"]),
            )
    invoice_row = fetch_one(con, "SELECT * FROM invoice WHERE id=?", statement.invoice_id)
    assert invoice_row is not None
    statement.invoice_revision = invoice_row["revision"]
    snapshot = json.loads(batch["card_statement_undo_json"])
    snapshot["after_revision"] = invoice_row["revision"]
    con.execute(
        "UPDATE import_batch SET card_statement_undo_json=? WHERE id=?",
        (json.dumps(snapshot), batch_id),
    )
    save(con, batch_id, statement)


def undo_dependencies(con: sqlite3.Connection, batch: sqlite3.Row, plan: UndoPlan) -> None:
    from app.services.imports.batches import closed_months

    snapshot = json.loads(batch["card_statement_undo_json"])
    statement = load(batch)
    if statement.competence_month:
        plan.closed_months = sorted(
            set(plan.closed_months) | set(closed_months(con, {statement.competence_month}))
        )
    invoice_id = snapshot["invoice_id"]
    released = {row["id"] for row in plan.released}
    target = fetch_one(con, "SELECT * FROM invoice WHERE id=?", invoice_id)
    if target is None or target["revision"] != snapshot["after_revision"]:
        plan.edited += 1
    if (
        target is not None
        and target["statement_status"] != "aberta"
        or [item for item in payment_snapshot(con, invoice_id) if item["id"] not in released]
        != snapshot["payments"]
    ):
        plan.dependent += 1
    restoring = {transaction_id for _, transaction_id, _ in plan.restore_rows}
    for row in con.execute(
        "SELECT r.transaction_id,t.invoice_id,r.batch_id FROM import_row r"
        " JOIN import_batch b ON b.id=r.batch_id JOIN [transaction] t ON t.id=r.transaction_id"
        " WHERE b.state='committed' AND b.id<>? AND t.voided_at IS NULL",
        (batch["id"],),
    ):
        if row["batch_id"] not in snapshot["prior_batch_ids"] and (
            row["transaction_id"] in restoring
            or (snapshot["created"] and row["invoice_id"] == invoice_id)
        ):
            plan.dependent += 1


def after_undo(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    snapshot = json.loads(batch["card_statement_undo_json"])
    invoice_id = snapshot["invoice_id"]
    statement = load(batch)
    if snapshot["created"]:
        # As transações anuladas conservam sua proveniência, mas não podem reter a FK apagada.
        con.execute(
            "UPDATE [transaction] SET invoice_id=NULL WHERE invoice_id=? AND voided_at IS NOT NULL"
            " AND id IN (SELECT transaction_id FROM import_row"
            " WHERE batch_id=? AND effect='criar')",
            (invoice_id, batch["id"]),
        )
        con.execute("DELETE FROM invoice WHERE id=?", (invoice_id,))
        statement.invoice_id = None
        statement.invoice_revision = None
    else:
        invoice_row = fetch_one(con, "SELECT * FROM invoice WHERE id=?", invoice_id)
        assert invoice_row is not None
        if (
            snapshot["reconciled_at"] is not None
            and invoice_row["reconciled_at"] != snapshot["reconciled_at"]
        ):
            con.execute(
                "UPDATE invoice SET reconciled_at=?, revision=revision+1, updated_at=? WHERE id=?",
                (snapshot["reconciled_at"], now_iso(), invoice_id),
            )
        invoice_row = fetch_one(con, "SELECT revision FROM invoice WHERE id=?", invoice_id)
        assert invoice_row is not None
        statement.invoice_revision = invoice_row[0]
    statement.confirmed = False
    save(con, batch["id"], statement)
