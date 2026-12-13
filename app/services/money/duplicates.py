"""Possíveis repetidos: leitura dos pares, decisão da pessoa e desfazer (03 §4.1)."""

import json
import sqlite3
from collections import defaultdict
from datetime import date

from app.errors import api_error
from app.models.money_duplicates import (
    DuplicateDecisionIn,
    DuplicateDecisionOut,
    DuplicatePairOut,
    DuplicateSide,
    DuplicatesOut,
)
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.invoices import open_months
from app.services.money.transactions import get_transaction
from core.money.duplicates import Entry, find_duplicates

DECIDED_LIMIT = 20


def list_duplicates(con: sqlite3.Connection, limit: int, offset: int) -> DuplicatesOut:
    pairs = find_duplicates(_entries(con), _decided_pairs(con))
    items = []
    for pair in pairs[offset : offset + limit]:
        first, second = _row(con, pair.first_id), _row(con, pair.second_id)
        blocked = {
            row["id"]: _void_blocker(con, row, other)
            for row, other in ((first, second), (second, first))
        }
        # Sugere manter quem não pode ser anulado; depois, o mais completo e o mais antigo.
        keep = max(first, second, key=lambda row: (blocked[row["id"]] is not None, *_detail(row)))
        items.append(
            DuplicatePairOut(
                first=DuplicateSide(
                    transaction=get_transaction(con, first["id"]), void_blocked=blocked[first["id"]]
                ),
                second=DuplicateSide(
                    transaction=get_transaction(con, second["id"]),
                    void_blocked=blocked[second["id"]],
                ),
                level=pair.level,
                reason=pair.reason,
                suggested_keep_id=keep["id"],
            )
        )
    return DuplicatesOut(
        items=items, total=len(pairs), decided=_decided(con), limit=limit, offset=offset
    )


def decide(con: sqlite3.Connection, body: DuplicateDecisionIn) -> DuplicateDecisionOut:
    first, second = sorted(
        (
            require_revision(con, "transaction", item.transaction_id, item.expected_revision)
            for item in body.items
        ),
        key=lambda row: int(row["id"]),
    )
    if (
        first["voided_at"] is not None
        or second["voided_at"] is not None
        or fetch_one(
            con,
            "SELECT 1 FROM duplicate_decision WHERE first_id = ? AND second_id = ?",
            first["id"],
            second["id"],
        )
    ):
        raise api_error(409, "duplicate_decided", "Este par já foi decidido. Atualize a lista.")
    if (first["account_id"], first["amount_cents"]) != (
        second["account_id"],
        second["amount_cents"],
    ):
        raise api_error(
            422, "duplicate_pair", "Só se comparam lançamentos de mesma conta e mesmo valor."
        )
    if body.keep_id is None:
        cursor = con.execute(
            "INSERT INTO duplicate_decision(first_id, second_id) VALUES (?, ?)",
            (first["id"], second["id"]),
        )
    else:
        kept, voided = (first, second) if body.keep_id == first["id"] else (second, first)
        blocked = _void_blocker(con, voided, kept)
        if blocked is not None:
            raise api_error(409, "duplicate_blocked", blocked)
        # A próxima atualização do Pluggy precisa achar o lançamento que ficou.
        moved = con.execute(
            "UPDATE pluggy_link SET transaction_id = ? WHERE transaction_id = ?",
            (kept["id"], voided["id"]),
        ).rowcount
        now = now_iso()
        # Solta a fatura: um lançamento anulado não pode impedir que ela seja apagada.
        con.execute(
            "UPDATE [transaction] SET voided_at = ?, invoice_id = NULL, updated_at = ?,"
            " revision = revision + 1 WHERE id = ?",
            (now, now, voided["id"]),
        )
        cursor = con.execute(
            "INSERT INTO duplicate_decision(first_id, second_id, kept_id, voided_id,"
            " voided_revision, voided_invoice_id, pluggy_moved) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                first["id"],
                second["id"],
                kept["id"],
                voided["id"],
                voided["revision"] + 1,
                voided["invoice_id"],
                moved,
            ),
        )
    row = fetch_one(con, "SELECT * FROM duplicate_decision WHERE id = ?", cursor.lastrowid)
    assert row is not None
    return _decision_out(con, row)


def undo(con: sqlite3.Connection, decision_id: int) -> None:
    row = fetch_one(con, "SELECT * FROM duplicate_decision WHERE id = ?", decision_id)
    if row is None:
        raise api_error(404, "not_found", "Decisão não encontrada.")
    if row["voided_id"] is not None:
        _restore(con, row)
    con.execute("DELETE FROM duplicate_decision WHERE id = ?", (decision_id,))


def _restore(con: sqlite3.Connection, row: sqlite3.Row) -> None:
    voided = require_revision(con, "transaction", row["voided_id"], row["voided_revision"])
    open_months(con, {voided["competence_month"]})
    if _import_undone(con, voided["id"]):
        raise api_error(
            409, "duplicate_blocked", "A importação deste lançamento foi desfeita. Importe de novo."
        )
    invoice = fetch_one(
        con,
        "SELECT * FROM invoice WHERE id = ? AND account_id = ? AND competence_month = ?",
        row["voided_invoice_id"],
        voided["account_id"],
        voided["competence_month"],
    )
    if invoice is not None and invoice["reconciled_at"] is not None:
        raise api_error(
            409,
            "duplicate_blocked",
            "A fatura foi conciliada sem este lançamento. Edite a fatura antes de desfazer.",
        )
    invoice_id = invoice["id"] if invoice is not None else None
    # Igual ao que era, volta à revisão de antes: a importação de origem continua desfazível.
    unchanged = invoice_id == row["voided_invoice_id"]
    try:
        con.execute(
            "UPDATE [transaction] SET voided_at = NULL, invoice_id = ?, updated_at = ?,"
            " revision = ? WHERE id = ?",
            (
                invoice_id,
                now_iso(),
                row["voided_revision"] + (-1 if unchanged else 1),
                voided["id"],
            ),
        )
    except sqlite3.IntegrityError:
        raise api_error(
            409,
            "duplicate_blocked",
            "Outra importação já ligou este lançamento ao que ficou. Desfaça a importação antes.",
        ) from None
    if row["pluggy_moved"]:
        con.execute(
            "UPDATE pluggy_link SET transaction_id = ? WHERE transaction_id = ?",
            (voided["id"], row["kept_id"]),
        )


def undo_dependencies(con: sqlite3.Connection, batch_id: int, void_ids: list[int]) -> int:
    """Repetidos de outra origem que sumiriam de vez se o lançamento que ficou fosse anulado."""
    marks = ",".join("?" * len(void_ids))
    rows = con.execute(
        f"SELECT voided_id FROM duplicate_decision WHERE kept_id IN ({marks})"
        " AND NOT EXISTS (SELECT 1 FROM import_row WHERE transaction_id = voided_id"
        " AND effect = 'criar' AND batch_id = ?)",
        (*void_ids, batch_id),
    ).fetchall()
    return sum(not _import_undone(con, row["voided_id"]) for row in rows)


def _import_undone(con: sqlite3.Connection, transaction_id: int) -> bool:
    row = con.execute(
        "SELECT COUNT(*) > 0 AND COALESCE(SUM(b.state = 'committed'), 0) = 0"
        " FROM import_row r JOIN import_batch b ON b.id = r.batch_id WHERE r.transaction_id = ?"
        " AND EXISTS (SELECT 1 FROM import_row c WHERE c.transaction_id = r.transaction_id"
        " AND c.effect = 'criar')",
        (transaction_id,),
    ).fetchone()
    return bool(row[0])


def _void_blocker(con: sqlite3.Connection, row: sqlite3.Row, other: sqlite3.Row) -> str | None:
    """Por que anular `row` e ficar com `other` quebraria um vínculo."""
    target = row["id"]

    def exists(sql: str, *params: object) -> bool:
        return fetch_one(con, sql, *params) is not None

    if exists(
        "SELECT 1 FROM month_close WHERE month = ? AND state = 'fechado'", row["competence_month"]
    ):
        year, month = row["competence_month"].split("-")
        return f"O mês {month}/{year} está fechado. Reabra o mês antes."
    if row["kind"] == "transferencia" or exists(
        "SELECT 1 FROM transfer WHERE out_transaction_id = ? OR in_transaction_id = ?",
        target,
        target,
    ):
        return "É uma transferência entre contas suas."
    if row["installment_id"] is not None:
        return "É parcela de uma compra parcelada, e as próximas parcelas dependem dela."
    if row["iof_of_id"] is not None or row["reversal_of_id"] is not None:
        return "Está ligado a uma compra. Desligue antes."
    if exists(
        "SELECT 1 FROM [transaction] WHERE voided_at IS NULL"
        " AND (reversal_of_id = ? OR iof_of_id = ?)",
        target,
        target,
    ):
        return "Tem estorno ou IOF ligado. Desligue antes."
    if exists("SELECT 1 FROM fixed_bill_link WHERE transaction_id = ?", target):
        return "Está ligado a uma conta fixa. Desligue antes."
    if row["invoice_id"] is not None:
        if row["invoice_id"] != other["invoice_id"]:
            return "Está numa fatura, e o outro não está nela."
        if exists(
            "SELECT 1 FROM invoice WHERE id = ? AND reconciled_at IS NOT NULL", row["invoice_id"]
        ):
            return "A fatura já confere com o total do banco contando os dois."
    if exists("SELECT 1 FROM duplicate_decision WHERE kept_id = ?", target):
        return "Já ficou no lugar de outro repetido."
    if (
        con.execute(
            "SELECT COUNT(*) FROM pluggy_link WHERE transaction_id IN (?, ?)", (target, other["id"])
        ).fetchone()[0]
        == 2
    ):
        return "Os dois vêm do Meu Pluggy, que traria este de volta."
    return None


def _detail(row: sqlite3.Row) -> tuple[bool, bool, bool, bool, int]:
    return (
        row["review_state"] == "revisado",
        row["category_source"] == "manual",
        row["invoice_id"] is not None or row["installment_id"] is not None,
        row["category_id"] is not None,
        -row["id"],
    )


def _row(con: sqlite3.Connection, transaction_id: int) -> sqlite3.Row:
    row = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", transaction_id)
    assert row is not None
    return row


def _entries(con: sqlite3.Connection) -> list[Entry]:
    batches: dict[int, list[str]] = defaultdict(list)
    for row in con.execute(
        "SELECT r.transaction_id, r.batch_id FROM import_row r"
        " JOIN import_batch b ON b.id = r.batch_id"
        " WHERE b.state = 'committed' AND r.transaction_id IS NOT NULL"
        " ORDER BY r.effect = 'criar' DESC, r.batch_id"
    ):
        batches[row["transaction_id"]].append(f"lote:{row['batch_id']}")
    entries = []
    for row in con.execute(
        "SELECT t.id, t.account_id, t.posted_on, t.amount_cents, t.description_normalized,"
        " t.source, t.external_namespace, t.fitid, i.number, p.total_count"
        " FROM [transaction] t LEFT JOIN installment i ON i.id = t.installment_id"
        " LEFT JOIN installment_purchase p ON p.id = i.purchase_id"
        " WHERE t.voided_at IS NULL AND t.kind <> 'transferencia'"
    ):
        imported = batches.get(row["id"], [])
        created_here = [] if imported and row["source"] != "manual" else [row["source"]]
        entries.append(
            Entry(
                id=row["id"],
                account_id=row["account_id"],
                posted_on=date.fromisoformat(row["posted_on"]),
                amount_cents=row["amount_cents"],
                description=row["description_normalized"],
                origins=(*created_here, *imported),
                installment=(row["number"], row["total_count"]) if row["number"] else None,
                bank_id=(row["external_namespace"], row["fitid"]) if row["fitid"] else None,
            )
        )
    return entries


def _decided_pairs(con: sqlite3.Connection) -> set[tuple[int, int]]:
    pairs = {
        (row["first_id"], row["second_id"])
        for row in con.execute("SELECT first_id, second_id FROM duplicate_decision")
    }
    # "São lançamentos diferentes" na prévia da importação já é uma resposta.
    for row in con.execute(
        "SELECT transaction_id, candidates_json FROM import_row"
        " WHERE decision = 'distinta' AND transaction_id IS NOT NULL"
    ):
        for item in json.loads(row["candidates_json"]):
            pair = sorted((int(row["transaction_id"]), int(item["transaction_id"])))
            pairs.add((pair[0], pair[1]))
    return pairs


def _decided(con: sqlite3.Connection) -> list[DuplicateDecisionOut]:
    rows = con.execute("SELECT * FROM duplicate_decision ORDER BY id DESC").fetchall()
    result: list[DuplicateDecisionOut] = []
    for row in rows:
        if len(result) == DECIDED_LIMIT:
            break
        # Com a importação desfeita, não há mais o que trazer de volta.
        if row["voided_id"] is None or not _import_undone(con, row["voided_id"]):
            result.append(_decision_out(con, row))
    return result


def _decision_out(con: sqlite3.Connection, row: sqlite3.Row) -> DuplicateDecisionOut:
    return DuplicateDecisionOut(
        id=row["id"],
        same=row["kept_id"] is not None,
        first=get_transaction(con, row["kept_id"] or row["first_id"]),
        second=get_transaction(con, row["voided_id"] or row["second_id"]),
        decided_at=row["decided_at"],
    )
