"""Confirmação humana de pontas observadas, sem contrapartida inventada (ADR-04)."""

import re
import sqlite3
import unicodedata

from app.errors import api_error
from app.models.money import TransactionOut
from app.models.money_links import TransferIn, TransferOut, TransferSuggestion, TransferView
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.invoices import open_months


def recognized_reason(description: str) -> str | None:
    text = "".join(
        c for c in unicodedata.normalize("NFD", description.upper()) if not unicodedata.combining(c)
    )
    if (
        re.match(r"^(APLICACAO|RESGATE) (DE |EM )?(CDB|RDB|TESOURO|INVESTIMENTO)\b", text)
        or re.match(r"^REMESSA (AO EXTERIOR|INTERNACIONAL|PARA OS EUA)\b", text)
        or re.match(r"^PIX PARA (A )?OKX\b", text)
    ):
        return "investimento"
    if re.match(r"^PAGAMENTO (DE FATURA|DA FATURA|RECEBIDO)\b", text):
        return "pagamento_fatura"
    return None


def suggestions(con: sqlite3.Connection, limit: int, offset: int) -> list[TransferSuggestion]:
    # Datas próximas só oferecem um candidato; nenhum GET confirma ou cria vínculo.
    stop = offset + limit
    rows = con.execute(
        "SELECT o.account_id AS from_account_id, i.account_id AS to_account_id,"
        " -o.amount_cents AS amount_cents, o.id AS out_transaction_id, i.id AS"
        " in_transaction_id, 'par' AS reason"
        " FROM [transaction] o JOIN [transaction] i ON i.amount_cents = -o.amount_cents"
        " AND i.account_id <> o.account_id AND"
        " ABS(julianday(i.posted_on)-julianday(o.posted_on)) <= 3"
        " WHERE o.amount_cents < 0 AND o.voided_at IS NULL AND i.voided_at IS NULL"
        " AND o.installment_id IS NULL AND i.installment_id IS NULL"
        " AND o.iof_of_id IS NULL AND i.iof_of_id IS NULL"
        " AND i.kind <> 'estorno'"
        " AND NOT EXISTS(SELECT 1 FROM transfer WHERE out_transaction_id IN(o.id, i.id)"
        " OR in_transaction_id IN(o.id, i.id)) ORDER BY o.id, i.id LIMIT ?",
        (stop,),
    )
    result = [TransferSuggestion.model_validate(dict(row)) for row in rows]
    # A descrição do extrato reconhece a operação, mas a conta de destino exige escolha.
    pending = con.execute(
        "SELECT t.*, a.kind AS account_kind FROM [transaction] t"
        " JOIN account a ON a.id = t.account_id WHERE t.kind = 'transferencia'"
        " AND t.review_state = 'pendente' AND t.voided_at IS NULL"
        " AND NOT EXISTS(SELECT 1 FROM transfer WHERE out_transaction_id = t.id OR"
        " in_transaction_id = t.id)"
        " ORDER BY t.id",
    )
    for row in pending:
        if len(result) >= stop:
            break
        reason = recognized_reason(row["description_normalized"])
        if reason is None:
            continue
        outgoing = row["amount_cents"] < 0
        if reason == "pagamento_fatura":
            if row["account_kind"] == "cartao" and not outgoing:
                kind = "corrente"
            elif row["account_kind"] == "corrente" and outgoing:
                kind = "cartao"
            else:
                continue
        else:
            kind = "investimento"
        for account in con.execute(
            "SELECT id FROM account WHERE kind = ? AND archived_at IS NULL AND id <> ? ORDER BY id",
            (kind, row["account_id"]),
        ):
            if len(result) >= stop:
                break
            result.append(
                TransferSuggestion.model_validate(
                    dict(
                        from_account_id=row["account_id"] if outgoing else account["id"],
                        to_account_id=account["id"] if outgoing else row["account_id"],
                        amount_cents=abs(row["amount_cents"]),
                        out_transaction_id=row["id"] if outgoing else None,
                        in_transaction_id=None if outgoing else row["id"],
                        reason=reason,
                    )
                )
            )
    page = result[offset:stop]
    legs = _legs(con, [s.out_transaction_id for s in page] + [s.in_transaction_id for s in page])
    return [
        s.model_copy(
            update={
                "out_leg": legs.get(s.out_transaction_id),
                "in_leg": legs.get(s.in_transaction_id),
            }
        )
        for s in page
    ]


def _legs(con: sqlite3.Connection, ids: list[int | None]) -> dict[int | None, TransactionOut]:
    wanted = sorted({i for i in ids if i is not None})
    if not wanted:
        return {}
    marks = ",".join("?" * len(wanted))
    rows = con.execute(f"SELECT * FROM [transaction] WHERE id IN ({marks})", wanted)
    return {row["id"]: TransactionOut.model_validate(dict(row)) for row in rows}


def list_transfers(con: sqlite3.Connection, limit: int, offset: int) -> list[TransferView]:
    rows = [
        dict(row)
        for row in con.execute(
            "SELECT * FROM transfer ORDER BY id DESC LIMIT ? OFFSET ?", (limit, offset)
        )
    ]
    legs = _legs(
        con, [r["out_transaction_id"] for r in rows] + [r["in_transaction_id"] for r in rows]
    )
    return [
        TransferView.model_validate(
            {
                **r,
                "out_leg": legs.get(r["out_transaction_id"]),
                "in_leg": legs.get(r["in_transaction_id"]),
            }
        )
        for r in rows
    ]


def confirm(con: sqlite3.Connection, body: TransferIn) -> TransferOut:
    previous = None
    if body.transfer_id is not None:
        assert body.expected_revision is not None
        previous = require_revision(con, "transfer", body.transfer_id, body.expected_revision)
        for field in ("from_account_id", "to_account_id", "amount_cents", "invoice_id", "kind"):
            if previous[field] != getattr(body, field):
                raise api_error(
                    409, "transfer_changed", "Desfaça o vínculo antes de mudar a transferência."
                )
        for field in ("out_transaction_id", "in_transaction_id"):
            if previous[field] is not None and previous[field] != getattr(body, field):
                raise api_error(
                    409, "transfer_changed", "Uma ponta confirmada não pode ser substituída."
                )
    for account_id in (body.from_account_id, body.to_account_id):
        if not fetch_one(
            con, "SELECT 1 FROM account WHERE id = ? AND archived_at IS NULL", account_id
        ):
            raise api_error(422, "account_unknown", "Conta não encontrada ou arquivada.")
    months: set[str] = set()
    if body.invoice_id is not None:
        invoice = fetch_one(con, "SELECT * FROM invoice WHERE id = ?", body.invoice_id)
        source = fetch_one(con, "SELECT kind FROM account WHERE id = ?", body.from_account_id)
        if (
            invoice is None
            or invoice["account_id"] != body.to_account_id
            or source is None
            or source["kind"] != "corrente"
        ):
            raise api_error(
                422,
                "invoice_account",
                "O pagamento precisa ligar a conta corrente ao cartão da fatura.",
            )
        # Pagar no mês seguinte não altera o fluxo do mês da fatura (ciclo 24 → 1).
    legs = []
    for transaction_id, account_id, amount in (
        (body.out_transaction_id, body.from_account_id, -body.amount_cents),
        (body.in_transaction_id, body.to_account_id, body.amount_cents),
    ):
        if transaction_id is None:
            continue
        row = require_revision(
            con, "transaction", transaction_id, body.leg_revisions[transaction_id]
        )
        if (
            row["voided_at"] is not None
            or row["account_id"] != account_id
            or row["amount_cents"] != amount
        ):
            raise api_error(
                422, "transfer_leg", "A ponta não corresponde à conta e ao valor da transferência."
            )
        if (
            row["kind"] == "estorno"
            or row["installment_id"] is not None
            or row["iof_of_id"] is not None
        ):
            raise api_error(422, "transfer_leg", "Este lançamento já tem outro vínculo.")
        if fetch_one(
            con,
            "SELECT 1 FROM [transaction] WHERE voided_at IS NULL AND (reversal_of_id"
            " = ? OR iof_of_id = ?)",
            transaction_id,
            transaction_id,
        ):
            raise api_error(409, "transfer_dependency", "O lançamento tem vínculos dependentes.")
        if fetch_one(
            con,
            "SELECT 1 FROM transfer WHERE (out_transaction_id = ? OR"
            " in_transaction_id = ?) AND id <> ?",
            transaction_id,
            transaction_id,
            body.transfer_id or 0,
        ):
            raise api_error(409, "transfer_taken", "A ponta já pertence a uma transferência.")
        months.add(row["competence_month"])
        legs.append(row)
    open_months(con, months)
    now = now_iso()
    for row in legs:
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia', category_id = NULL,"
            " category_source = NULL,"
            " review_state = 'revisado', updated_at = ?, revision = revision + 1 WHERE id = ?",
            (now, row["id"]),
        )
    values = (
        body.from_account_id,
        body.to_account_id,
        body.amount_cents,
        body.out_transaction_id,
        body.in_transaction_id,
        body.invoice_id,
        body.kind,
    )
    if previous is None:
        cursor = con.execute(
            "INSERT INTO transfer(from_account_id, to_account_id, amount_cents, out_transaction_id,"
            " in_transaction_id, invoice_id, kind, state) VALUES(?, ?, ?, ?, ?, ?, ?,"
            " 'confirmada')",
            values,
        )
        transfer_id = cursor.lastrowid
    else:
        transfer_id = previous["id"]
        con.execute(
            "UPDATE transfer SET out_transaction_id = ?, in_transaction_id = ?, "
            "state = 'confirmada', revision = revision + 1, updated_at = ? WHERE id = ?",
            (body.out_transaction_id, body.in_transaction_id, now, transfer_id),
        )
    result = fetch_one(con, "SELECT * FROM transfer WHERE id = ?", transfer_id)
    assert result is not None
    return TransferOut.model_validate(dict(result))


def unlink(con: sqlite3.Connection, transfer_id: int, expected_revision: int) -> None:
    row = require_revision(con, "transfer", transfer_id, expected_revision)
    if fetch_one(con, "SELECT 1 FROM investment_movement WHERE transfer_id = ?", transfer_id):
        raise api_error(
            409,
            "transfer_dependency",
            "Há uma movimentação de investimento ligada à transferência.",
        )
    legs = list(
        con.execute(
            "SELECT * FROM [transaction] WHERE id IN (?, ?)",
            (row["out_transaction_id"], row["in_transaction_id"]),
        )
    )
    months = {t["competence_month"] for t in legs}
    if row["invoice_id"] is not None:
        invoice = fetch_one(
            con, "SELECT competence_month FROM invoice WHERE id = ?", row["invoice_id"]
        )
        assert invoice is not None
        months.add(invoice["competence_month"])
    open_months(con, months)
    con.execute("DELETE FROM transfer WHERE id = ?", (transfer_id,))
    for leg in legs:
        con.execute(
            "UPDATE [transaction] SET kind = ?, review_state = 'pendente', revision = revision + 1,"
            " updated_at = ? WHERE id = ?",
            ("despesa" if leg["amount_cents"] < 0 else "receita", now_iso(), leg["id"]),
        )
