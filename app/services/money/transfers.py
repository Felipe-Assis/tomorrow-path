"""Confirmação humana de pontas observadas, sem contrapartida inventada (ADR-04)."""

import re
import sqlite3
import unicodedata
from collections import Counter
from collections.abc import Iterable, Iterator

from app.errors import api_error
from app.models.money_links import (
    InvoiceChoice,
    TransferIn,
    TransferLeg,
    TransferOut,
    TransferSuggestion,
    TransferView,
)
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.invoices import open_months
from core.imports.account_statement import NAMESPACES, NAMESPACES_SQL


def _recognized_operation(description: str) -> str | None:
    text = "".join(
        c for c in unicodedata.normalize("NFD", description.upper()) if not unicodedata.combining(c)
    )
    if re.match(r"^(REMESSA (AO EXTERIOR|INTERNACIONAL|PARA OS EUA)|PIX PARA (A )?OKX)\b", text):
        return "remessa"
    if re.match(r"^(APLICACAO|RESGATE) (DE |EM )?(CDB|RDB|TESOURO|INVESTIMENTO)\b", text):
        return "investimento"
    if re.match(r"^PAGAMENTO (DE FATURA|DA FATURA|RECEBIDO)\b", text):
        return "pagamento_fatura"
    return None


def recognized_reason(description: str) -> str | None:
    operation = _recognized_operation(description)
    return "investimento" if operation == "remessa" else operation


def is_brl_remittance(row: sqlite3.Row, account_kind: str, currency: str) -> bool:
    # ADR-11: a saída observada da conta corrente é o valor guardado em reais.
    return (
        currency == "BRL"
        and account_kind == "corrente"
        and row["kind"] == "transferencia"
        and row["amount_cents"] < 0
        and _recognized_operation(row["description_normalized"]) == "remessa"
    )


def usd_investment_accounts(con: sqlite3.Connection) -> list[int]:
    return [
        row["id"]
        for row in con.execute(
            "SELECT id FROM account WHERE kind = 'investimento' AND currency = 'USD'"
            " AND archived_at IS NULL"
        )
    ]


# Aplicação automática do saldo e Pix devolvido não têm par em outra conta.
_STATEMENT_LEG = (
    " AND NOT ({leg}.external_namespace IS NOT NULL"
    f" AND {{leg}}.external_namespace IN ({NAMESPACES_SQL})"
    " AND ({leg}.description_normalized LIKE 'BB RENDE F%'"
    " OR ({leg}.kind = 'transferencia' AND {leg}.review_state = 'revisado')))"
)

# Saída numa conta e entrada de mesmo valor em outra, com até 3 dias, nenhuma já numa transferência.
_PAIRS = (
    " FROM [transaction] o JOIN [transaction] i ON i.amount_cents = -o.amount_cents"
    " AND i.account_id <> o.account_id AND"
    " ABS(julianday(i.posted_on)-julianday(o.posted_on)) <= 3"
    " JOIN account oa ON oa.id = o.account_id"
    " JOIN account ia ON ia.id = i.account_id AND ia.currency = oa.currency"
    " WHERE o.amount_cents < 0 AND o.voided_at IS NULL AND i.voided_at IS NULL"
    " AND o.installment_id IS NULL AND i.installment_id IS NULL"
    " AND o.iof_of_id IS NULL AND i.iof_of_id IS NULL"
    " AND i.kind <> 'estorno'"
    # O crédito do Pix no crédito tem o valor da compra do cartão, mas a compra segue como gasto.
    f" AND NOT (i.external_namespace IN ({NAMESPACES_SQL})"
    " AND i.description_normalized LIKE 'CR%DITO LIBERADO:%')"
    f"{_STATEMENT_LEG.format(leg='o')}{_STATEMENT_LEG.format(leg='i')}"
    # Os dois extratos dizem com quem foi o Pix: se um lado tem outro nome, ou não é Pix, o valor
    # igual é coincidência. Só o nome em branco deixa a dúvida para a pessoa.
    f" AND (o.external_namespace IS NULL OR o.external_namespace NOT IN ({NAMESPACES_SQL})"
    f" OR i.external_namespace IS NULL OR i.external_namespace NOT IN ({NAMESPACES_SQL})"
    " OR (o.description_normalized LIKE 'PIX%' AND i.description_normalized LIKE 'PIX%'"
    " AND (o.kind = 'transferencia' OR instr(o.description_original, ': ') = 0)"
    " AND (i.kind = 'transferencia' OR instr(i.description_original, ': ') = 0)))"
    " AND NOT EXISTS(SELECT 1 FROM transfer WHERE out_transaction_id IN(o.id, i.id)"
    " OR in_transaction_id IN(o.id, i.id))"
)

_RECOGNIZED = (
    "SELECT t.*, a.kind AS account_kind, a.currency AS account_currency FROM [transaction] t"
    " JOIN account a ON a.id = t.account_id WHERE t.kind = 'transferencia'"
    " AND t.review_state = 'pendente' AND t.voided_at IS NULL"
    # Do extrato da conta, só uma remessa em reais pode sair dos grupos para confirmação avulsa.
    f" AND (t.external_namespace IS NULL OR t.external_namespace NOT IN ({NAMESPACES_SQL})"
    " OR (a.kind = 'corrente' AND a.currency = 'BRL' AND t.amount_cents < 0))"
    " AND NOT EXISTS(SELECT 1 FROM transfer WHERE out_transaction_id = t.id OR"
    " in_transaction_id = t.id)"
)


def _recognized(
    con: sqlite3.Connection, rows: Iterable[sqlite3.Row]
) -> Iterator[TransferSuggestion]:
    # A descrição do extrato reconhece a operação, mas a conta de destino exige escolha.
    usd_accounts = usd_investment_accounts(con)
    for row in rows:
        statement_leg = row["external_namespace"] in NAMESPACES
        remittance_targets = (
            usd_accounts
            if usd_accounts and is_brl_remittance(row, row["account_kind"], row["account_currency"])
            else []
        )
        if statement_leg and not remittance_targets:
            continue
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
        targets = [
            account["id"]
            for account in con.execute(
                "SELECT id FROM account WHERE kind = ? AND archived_at IS NULL AND id <> ?"
                " AND currency = ?",
                (kind, row["account_id"], row["account_currency"]),
            )
        ]
        for account_id in sorted(targets + remittance_targets):
            yield TransferSuggestion.model_validate(
                dict(
                    from_account_id=row["account_id"] if outgoing else account_id,
                    to_account_id=account_id if outgoing else row["account_id"],
                    amount_cents=abs(row["amount_cents"]),
                    out_transaction_id=row["id"] if outgoing else None,
                    in_transaction_id=None if outgoing else row["id"],
                    reason=reason,
                )
            )


def suggestions(con: sqlite3.Connection, limit: int, offset: int) -> list[TransferSuggestion]:
    # Datas próximas só oferecem um candidato; nenhum GET confirma ou cria vínculo.
    stop = offset + limit
    kinds = {row["id"]: row["kind"] for row in con.execute("SELECT id, kind FROM account")}
    result = []
    for row in con.execute(
        "SELECT o.account_id AS from_account_id, i.account_id AS to_account_id,"
        " -o.amount_cents AS amount_cents, o.id AS out_transaction_id,"
        " i.id AS in_transaction_id,"
        f" (o.external_namespace IN ({NAMESPACES_SQL}) AND o.kind = 'transferencia'"
        f" AND i.external_namespace IN ({NAMESPACES_SQL}) AND i.kind = 'transferencia')"
        f" IS TRUE AS between_own_accounts {_PAIRS} ORDER BY o.id, i.id LIMIT ?",
        (stop,),
    ):
        # Dinheiro que sai da corrente e entra no cartão paga uma fatura: a tela pede a fatura.
        kind = (kinds[row["from_account_id"]], kinds[row["to_account_id"]])
        reason = "pagamento_fatura" if kind == ("corrente", "cartao") else "par"
        result.append(TransferSuggestion.model_validate({**dict(row), "reason": reason}))
    for suggestion in _recognized(con, con.execute(f"{_RECOGNIZED} ORDER BY t.id")):
        if len(result) >= stop:
            break
        result.append(suggestion)
    page = result[offset:stop]
    ids = {i for s in page for i in (s.out_transaction_id, s.in_transaction_id) if i is not None}
    legs = _legs(con, ids)
    ambiguous = _ambiguous(con, ids)
    return [
        s.model_copy(
            update={
                "out_leg": legs.get(s.out_transaction_id),
                "in_leg": legs.get(s.in_transaction_id),
                "ambiguous": bool({s.out_transaction_id, s.in_transaction_id} & ambiguous),
                "invoice_candidates": _invoice_candidates(
                    con, s, legs.get(s.out_transaction_id) or legs.get(s.in_transaction_id)
                ),
            }
        )
        for s in page
    ]


def _ambiguous(con: sqlite3.Connection, ids: set[int]) -> set[int]:
    """Pontas que aparecem em mais de uma sugestão, contadas em todas, não só na página."""
    if not ids:
        return set()
    marks = ",".join("?" * len(ids))
    wanted = sorted(ids)
    seen: Counter[int] = Counter()
    for column in ("o.id", "i.id"):
        for row in con.execute(
            f"SELECT {column} AS leg, COUNT(*) AS n {_PAIRS} AND {column} IN ({marks})"
            f" GROUP BY {column}",
            wanted,
        ):
            seen[row["leg"]] += row["n"]
    for s in _recognized(con, con.execute(f"{_RECOGNIZED} AND t.id IN ({marks})", wanted)):
        seen.update(i for i in (s.out_transaction_id, s.in_transaction_id) if i is not None)
    return {leg for leg, n in seen.items() if n > 1}


def _invoice_candidates(
    con: sqlite3.Connection, s: TransferSuggestion, leg: TransferLeg | None
) -> list[InvoiceChoice]:
    # Mais de uma candidata vira escolha da pessoa; o 10 só limita o que aparece.
    if s.reason != "pagamento_fatura" or leg is None:
        return []
    return [
        InvoiceChoice.model_validate(dict(row))
        for row in con.execute(
            "SELECT id, competence_month, due_on, informed_total_cents FROM invoice"
            " WHERE account_id = ? AND (competence_month = ?"
            " OR ABS(julianday(due_on) - julianday(?)) <= 10) ORDER BY due_on, id",
            (s.to_account_id, leg.competence_month, leg.posted_on.isoformat()),
        )
    ]


def _legs(con: sqlite3.Connection, ids: Iterable[int | None]) -> dict[int | None, TransferLeg]:
    wanted = sorted({i for i in ids if i is not None})
    if not wanted:
        return {}
    marks = ",".join("?" * len(wanted))
    rows = con.execute(
        "SELECT id, account_id, posted_on, competence_month, description_original, amount_cents,"
        f" revision FROM [transaction] WHERE id IN ({marks})",
        wanted,
    )
    return {row["id"]: TransferLeg.model_validate(dict(row)) for row in rows}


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
    accounts = []
    for account_id in (body.from_account_id, body.to_account_id):
        # Fatura antiga de cartão já arquivado ainda pode ter o pagamento ligado.
        account = fetch_one(
            con,
            "SELECT kind, currency FROM account WHERE id = ? AND (archived_at IS NULL OR ?)",
            account_id,
            body.invoice_id is not None and account_id == body.to_account_id,
        )
        if account is None:
            raise api_error(422, "account_unknown", "Conta não encontrada ou arquivada.")
        accounts.append(account)
    source, target = accounts
    months: set[str] = set()
    if body.invoice_id is not None:
        invoice = fetch_one(con, "SELECT * FROM invoice WHERE id = ?", body.invoice_id)
        if (
            invoice is None
            or invoice["account_id"] != body.to_account_id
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
    if source["currency"] != target["currency"] and not (
        body.invoice_id is None
        and body.in_transaction_id is None
        and target["kind"] == "investimento"
        and target["currency"] == "USD"
        and is_brl_remittance(legs[0], source["kind"], source["currency"])
    ):
        raise api_error(422, "transfer_currency", "As contas precisam ter a mesma moeda.")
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
    # Mesma regra da confirmação: só os meses das pontas. O mês da fatura não entra, porque o
    # fechamento guarda a foto da fatura; o pagamento muda só o estado derivado, não a foto.
    open_months(con, {t["competence_month"] for t in legs})
    con.execute("DELETE FROM transfer WHERE id = ?", (transfer_id,))
    for leg in legs:
        if _as_imported(con, leg):
            continue
        con.execute(
            "UPDATE [transaction] SET kind = ?, review_state = 'pendente', revision = revision + 1,"
            " updated_at = ? WHERE id = ?",
            ("despesa" if leg["amount_cents"] < 0 else "receita", now_iso(), leg["id"]),
        )


def _as_imported(con: sqlite3.Connection, leg: sqlite3.Row) -> bool:
    """Devolve a ponta ao que a importação gravou: nem investimento volta como gasto, nem o
    recebimento no cartão volta como renda."""
    origin = fetch_one(
        con,
        "SELECT r.batch_id, r.row_number, r.kind, r.after_revision, r.category_source, c.id AS"
        " category_id, b.namespace, b.card_statement_json FROM import_row r"
        " JOIN import_batch b ON b.id = r.batch_id LEFT JOIN category c ON c.id = r.category_id"
        " AND c.archived_at IS NULL WHERE r.transaction_id = ? AND r.effect = 'criar'",
        leg["id"],
    )
    if origin is None:
        return False
    kind = origin["kind"] or ("despesa" if leg["amount_cents"] < 0 else "receita")
    if (
        not origin["card_statement_json"]
        and origin["namespace"] not in NAMESPACES
        and recognized_reason(leg["description_normalized"]) is not None
    ):
        kind = "transferencia"
    category_id = None if kind == "transferencia" else origin["category_id"]
    con.execute(
        "UPDATE [transaction] SET kind = ?, category_id = ?, category_source = ?,"
        " review_state = 'pendente', revision = revision + 1, updated_at = ? WHERE id = ?",
        (
            kind,
            category_id,
            origin["category_source"] if category_id else None,
            now_iso(),
            leg["id"],
        ),
    )
    # Confirmar e desfazer, sem outra edição no meio, deixa o lançamento como a importação criou:
    # a importação continua podendo ser desfeita.
    if leg["revision"] == origin["after_revision"] + 1:
        con.execute(
            "UPDATE import_row SET after_revision = ? WHERE batch_id = ? AND row_number = ?",
            (leg["revision"] + 1, origin["batch_id"], origin["row_number"]),
        )
    return True


def attach_leg(con: sqlite3.Connection, transfer_id: int, leg: sqlite3.Row) -> None:
    """Completa a transferência já confirmada com o lançamento que chegou no outro extrato."""
    con.execute(
        f"UPDATE transfer SET {_side(leg)} = ?, revision = revision + 1, updated_at = ?"
        " WHERE id = ?",
        (leg["id"], now_iso(), transfer_id),
    )
    con.execute(
        "UPDATE [transaction] SET review_state = 'revisado', revision = revision + 1,"
        " updated_at = ? WHERE id = ?",
        (now_iso(), leg["id"]),
    )


def detach_leg(con: sqlite3.Connection, transfer_id: int, leg: sqlite3.Row) -> None:
    con.execute(
        f"UPDATE transfer SET {_side(leg)} = NULL, revision = revision + 1, updated_at = ?"
        " WHERE id = ?",
        (now_iso(), transfer_id),
    )


def _side(leg: sqlite3.Row) -> str:
    return "out_transaction_id" if leg["amount_cents"] < 0 else "in_transaction_id"
