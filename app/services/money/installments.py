"""Previsão é compromisso; identidade explícita substitui a previsão pelo realizado."""

import sqlite3
from datetime import date

from app.errors import api_error
from app.models.money_links import InstallmentOut, PurchaseOut, PurchasePatch
from app.services.money import fetch_one, now_iso, require_revision
from app.services.money.invoices import month_date, open_months, safe_cents


def list_installments(
    con: sqlite3.Connection,
    start: str,
    end: str,
    *,
    through: date | None = None,
    unbilled_brl_only: bool = False,
) -> list[InstallmentOut]:
    if end < start:
        raise api_error(422, "month_range", "O fim precisa vir depois do início.")
    rows = con.execute(
        "SELECT i.*, p.cancelled_at, t.id AS transaction_id, t.amount_cents, t.review_state,"
        " t.competence_month FROM installment i JOIN installment_purchase p ON p.id = i.purchase_id"
        " LEFT JOIN [transaction] t ON t.installment_id = i.id AND t.voided_at IS NULL"
        " AND (:through IS NULL OR t.posted_on <= :through)"
        " WHERE i.state <> 'cancelada' AND (p.cancelled_at IS NULL OR t.id IS NOT NULL)"
        " AND (NOT :unbilled_brl_only OR (t.invoice_id IS NULL"
        " AND EXISTS (SELECT 1 FROM account a WHERE a.id = p.account_id"
        " AND a.kind = 'cartao' AND a.currency = 'BRL')"
        " AND NOT EXISTS (SELECT 1 FROM invoice f WHERE f.account_id = p.account_id"
        " AND f.competence_month = i.expected_month AND f.informed_total_cents IS NOT NULL)))"
        " AND i.expected_month BETWEEN :start AND :end ORDER BY i.expected_month, i.id",
        {
            "start": start,
            "end": end,
            "through": through.isoformat() if through else None,
            "unbilled_brl_only": unbilled_brl_only,
        },
    )
    result = []
    for row in rows:
        realized = (
            row["review_state"] == "revisado" and row["competence_month"] == row["expected_month"]
        )
        amount = safe_cents(-row["amount_cents"] if realized else row["expected_amount_cents"])
        result.append(
            InstallmentOut.model_validate(
                {
                    **dict(row),
                    "obligation_cents": amount,
                    "committed_cents": 0 if realized else amount,
                    "source": "realizado" if realized else "previsao",
                }
            )
        )
    return result


def list_purchases(con: sqlite3.Connection, account_id: int | None) -> list[PurchaseOut]:
    rows = con.execute(
        "SELECT * FROM installment_purchase WHERE ? IS NULL OR account_id = ? ORDER BY id",
        (account_id, account_id),
    )
    return [PurchaseOut.model_validate(dict(row)) for row in rows]


def update_purchase(con: sqlite3.Connection, purchase_id: int, body: PurchasePatch) -> PurchaseOut:
    current = require_revision(con, "installment_purchase", purchase_id, body.expected_revision)
    installments = list(
        con.execute("SELECT * FROM installment WHERE purchase_id = ?", (purchase_id,))
    )
    months = {i["expected_month"] for i in installments}
    months.update(
        row[0]
        for row in con.execute(
            "SELECT competence_month FROM [transaction] WHERE installment_id"
            " IN(SELECT id FROM installment WHERE purchase_id = ?) AND voided_at IS NULL",
            (purchase_id,),
        )
    )
    open_months(con, months)
    changes = body.model_dump(
        exclude={"expected_revision", "cancelled", "links"}, exclude_unset=True
    )
    if body.purchased_on is not None:
        changes["purchased_on"] = body.purchased_on.isoformat()
    count = body.total_count if body.total_count is not None else current["total_count"]
    if any(i["number"] > count for i in installments):
        raise api_error(
            422, "installment_total", "O total não pode ficar abaixo de uma parcela existente."
        )
    for link in body.links:
        installment = fetch_one(
            con,
            "SELECT * FROM installment WHERE id = ? AND purchase_id = ?",
            link.installment_id,
            purchase_id,
        )
        target = require_revision(con, "transaction", link.transaction_id, link.expected_revision)
        if (
            installment is None
            or installment["state"] == "cancelada"
            or current["cancelled_at"] is not None
        ):
            raise api_error(422, "installment_unknown", "Parcela não encontrada ou cancelada.")
        if (
            target["account_id"] != current["account_id"]
            or target["kind"] != "despesa"
            or target["voided_at"] is not None
        ):
            raise api_error(
                422, "installment_account", "A parcela precisa de uma compra no mesmo cartão."
            )
        if target["installment_id"] not in (None, link.installment_id):
            # O arquivo novo tem identidade provisória própria; só a revisão explícita a une.
            old = fetch_one(
                con,
                "SELECT p.* FROM installment_purchase p JOIN installment i"
                " ON i.purchase_id = p.id WHERE i.id = ?",
                target["installment_id"],
            )
            assert old is not None
            if (
                old["revision"] != 1
                or old["id"] == purchase_id
                or fetch_one(
                    con,
                    "SELECT 1 FROM [transaction] WHERE installment_id IN(SELECT id"
                    " FROM installment WHERE purchase_id = ?)"
                    " AND id <> ? AND voided_at IS NULL",
                    old["id"],
                    link.transaction_id,
                )
            ):
                raise api_error(
                    409, "installment_taken", "A identidade anterior já foi revisada ou usada."
                )
            open_months(
                con,
                {
                    i[0]
                    for i in con.execute(
                        "SELECT expected_month FROM installment WHERE purchase_id = ?", (old["id"],)
                    )
                },
            )
            con.execute(
                "UPDATE installment_purchase SET cancelled_at = ?, revision ="
                " revision + 1 WHERE id = ?",
                (now_iso(), old["id"]),
            )
            con.execute(
                "UPDATE installment SET state = 'cancelada' WHERE purchase_id = ?", (old["id"],)
            )
        if fetch_one(
            con,
            "SELECT 1 FROM [transaction] WHERE installment_id = ? AND id <> ? AND"
            " voided_at IS NULL",
            link.installment_id,
            link.transaction_id,
        ):
            raise api_error(409, "installment_taken", "A parcela ou o lançamento já tem vínculo.")
        open_months(con, {target["competence_month"]})
        con.execute(
            "UPDATE [transaction] SET installment_id = ?, revision = revision + 1,"
            " updated_at = ? WHERE id = ?",
            (link.installment_id, now_iso(), link.transaction_id),
        )
        con.execute(
            "UPDATE installment SET expected_month = ?, expected_amount_cents = ?,"
            " quality = 'informado', state = 'lancada' WHERE id = ?",
            (target["competence_month"], -target["amount_cents"], link.installment_id),
        )
    if body.cancelled is not None:
        changes["cancelled_at"] = now_iso() if body.cancelled else None
        con.execute(
            "UPDATE installment SET state = ? WHERE purchase_id = ? AND NOT EXISTS"
            "(SELECT 1 FROM [transaction] WHERE installment_id = installment.id AND"
            " voided_at IS NULL)",
            ("cancelada" if body.cancelled else "prevista", purchase_id),
        )
    changes.update(updated_at=now_iso(), revision=current["revision"] + 1)
    con.execute(
        "UPDATE installment_purchase SET "
        + ", ".join(f"{k} = ?" for k in changes)
        + " WHERE id = ?",
        (*changes.values(), purchase_id),
    )
    if body.cancelled is False or body.model_fields_set & {
        "total_count",
        "total_cents",
        "first_month",
        "quality",
    }:
        revalidate_forecasts(con, purchase_id)
    row = fetch_one(con, "SELECT * FROM installment_purchase WHERE id = ?", purchase_id)
    assert row is not None
    return PurchaseOut.model_validate(dict(row))


def revalidate_forecasts(con: sqlite3.Connection, purchase_id: int) -> None:
    purchase = fetch_one(con, "SELECT * FROM installment_purchase WHERE id = ?", purchase_id)
    assert purchase is not None
    if purchase["cancelled_at"] is not None or purchase["first_month"] is None:
        return
    observed = fetch_one(
        con,
        "SELECT * FROM installment WHERE purchase_id = ? AND quality = 'informado'"
        " ORDER BY number DESC LIMIT 1",
        purchase_id,
    )
    total = purchase["total_cents"]
    if total is None and observed is None:
        return
    first = 1
    observed_amount = 0
    if observed is not None:
        observed_amount = observed["expected_amount_cents"]
        if total is None:
            first = observed["number"] + 1
    for number in range(first, purchase["total_count"] + 1):
        existing = fetch_one(
            con,
            "SELECT * FROM installment WHERE purchase_id = ? AND number = ?",
            purchase_id,
            number,
        )
        if existing is not None and (
            existing["quality"] == "informado" or existing["state"] != "prevista"
        ):
            continue
        amount = (
            (total // purchase["total_count"] + int(number <= total % purchase["total_count"]))
            if total is not None
            else observed_amount
        )
        month = month_date(purchase["first_month"], 1, number - 1).strftime("%Y-%m")
        open_months(con, {month})
        if existing is None:
            con.execute(
                "INSERT INTO installment(purchase_id, number, expected_month,"
                " expected_amount_cents, quality, state)"
                " VALUES(?, ?, ?, ?, 'estimado', 'prevista')",
                (purchase_id, number, month, safe_cents(amount)),
            )
        else:
            con.execute(
                "UPDATE installment SET expected_month = ?, expected_amount_cents = ? WHERE id = ?",
                (month, safe_cents(amount), existing["id"]),
            )


def imported_purchase(con: sqlite3.Connection, row: sqlite3.Row, transaction_id: int) -> None:
    """Linha importada ganha identidade própria; descrição/valor não provam mesma compra."""
    target = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", transaction_id)
    assert target is not None
    if row["installment_number"] is None or target["kind"] != "despesa":
        return
    if not fetch_one(
        con, "SELECT 1 FROM account WHERE id = ? AND kind = 'cartao'", target["account_id"]
    ):
        return
    number, count = row["installment_number"], row["installment_total"]
    first_month = month_date(target["competence_month"], 1, 1 - number).strftime("%Y-%m")
    cursor = con.execute(
        "INSERT INTO installment_purchase(account_id, description, total_count,"
        " quality, first_month)"
        " VALUES(?, ?, ?, 'estimado', ?)",
        (target["account_id"], target["description_original"], count, first_month),
    )
    purchase_id = cursor.lastrowid
    assert purchase_id is not None
    cursor = con.execute(
        "INSERT INTO installment(purchase_id, number, expected_month,"
        " expected_amount_cents, quality, state)"
        " VALUES(?, ?, ?, ?, 'informado', 'lancada')",
        (purchase_id, number, target["competence_month"], -target["amount_cents"]),
    )
    con.execute(
        "UPDATE [transaction] SET installment_id = ? WHERE id = ?",
        (cursor.lastrowid, transaction_id),
    )
    revalidate_forecasts(con, purchase_id)


def undo_dependencies(con: sqlite3.Connection, transaction_ids: list[int]) -> tuple[int, set[str]]:
    """Impede desfazer a origem quando a identidade recebeu revisão ou outra parcela."""
    blocked = 0
    months: set[str] = set()
    for transaction_id in transaction_ids:
        purchase = fetch_one(
            con,
            "SELECT p.* FROM installment_purchase p JOIN installment i ON i.purchase_id = p.id"
            " JOIN [transaction] t ON t.installment_id = i.id WHERE t.id = ?",
            transaction_id,
        )
        if purchase is None:
            continue
        linked = {
            r[0]
            for r in con.execute(
                "SELECT t.id FROM [transaction] t JOIN installment i ON i.id = t.installment_id"
                " WHERE i.purchase_id = ? AND t.voided_at IS NULL",
                (purchase["id"],),
            )
        }
        if purchase["revision"] != 1 or not linked.issubset(transaction_ids):
            blocked += 1
        months.update(
            r[0]
            for r in con.execute(
                "SELECT expected_month FROM installment WHERE purchase_id = ?", (purchase["id"],)
            )
        )
    return blocked, months


def cancel_voided_purchase(con: sqlite3.Connection, transaction_id: int) -> None:
    purchase = fetch_one(
        con,
        "SELECT i.purchase_id FROM installment i JOIN [transaction] t ON"
        " t.installment_id = i.id WHERE t.id = ?",
        transaction_id,
    )
    if purchase is None:
        return
    active = fetch_one(
        con,
        "SELECT 1 FROM [transaction] t JOIN installment i ON i.id = t.installment_id"
        " WHERE i.purchase_id = ? AND t.voided_at IS NULL",
        purchase["purchase_id"],
    )
    if active is None:
        con.execute(
            "UPDATE installment_purchase SET cancelled_at = ?, revision = revision +"
            " 1 WHERE id = ?",
            (now_iso(), purchase["purchase_id"]),
        )
        con.execute(
            "UPDATE installment SET state = 'cancelada' WHERE purchase_id = ?",
            (purchase["purchase_id"],),
        )
