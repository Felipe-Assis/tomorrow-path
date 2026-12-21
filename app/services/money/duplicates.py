"""Possíveis repetidos: leitura dos pares, decisão da pessoa e desfazer (03 §4.1)."""

import json
import sqlite3
from collections import defaultdict
from collections.abc import Sequence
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
from app.services.money.statement_transfers import (
    restore_undetailed,
    statement_payments,
    unlinked_payments,
)
from app.services.money.transactions import get_transaction
from core.imports.dedup import Existing
from core.money.duplicates import WINDOW_DAYS, Entry, find_duplicates, split_by_bank

DECIDED_LIMIT = 20


def list_duplicates(con: sqlite3.Connection, limit: int, offset: int) -> DuplicatesOut:
    pairs = find_duplicates(_entries(con), decided_pairs(con), _periods(con))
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
        moved = _move_pluggy_link(con, voided["id"], kept["id"])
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
        # A compra anulada pode ser a que detalhava a fatura de um pagamento.
        restore_undetailed(con)
    row = fetch_one(con, "SELECT * FROM duplicate_decision WHERE id = ?", cursor.lastrowid)
    assert row is not None
    return _decision_out(con, row)


def undo(con: sqlite3.Connection, decision_id: int) -> None:
    row = fetch_one(con, "SELECT * FROM duplicate_decision WHERE id = ?", decision_id)
    if row is None:
        raise api_error(404, "not_found", "Decisão não encontrada.")
    if row["ended_at"] is not None:
        raise api_error(
            409, "duplicate_blocked", "A importação deste lançamento foi desfeita. Importe de novo."
        )
    if row["voided_id"] is not None:
        _restore(con, row)
    con.execute("DELETE FROM duplicate_decision WHERE id = ?", (decision_id,))
    restore_undetailed(con)


def _restore(con: sqlite3.Connection, row: sqlite3.Row) -> None:
    voided = require_revision(con, "transaction", row["voided_id"], row["voided_revision"])
    open_months(con, {voided["competence_month"]})
    # A fatura pode ter sido criada ou refeita depois. Fora da que já existia, continua fora.
    invoice = fetch_one(
        con,
        "SELECT * FROM invoice WHERE account_id = ? AND competence_month = ?"
        " AND (? IS NOT NULL OR created_at > ?)",
        voided["account_id"],
        voided["competence_month"],
        row["voided_invoice_id"],
        row["decided_at"],
    )
    if invoice is not None and invoice["reconciled_at"] is not None:
        raise api_error(
            409,
            "duplicate_blocked",
            "A fatura foi conciliada sem este lançamento. Edite a fatura antes de desfazer.",
        )
    invoice_id = invoice["id"] if invoice is not None else None
    # Igual ao que era, volta à revisão de antes: a importação de origem continua desfazível.
    # Entrar na fatura que nasceu depois, ao ligar o pagamento, também não é edição.
    unchanged = row["voided_invoice_id"] in (None, invoice_id)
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
    pluggy = _give_rows_back(con, row["kept_id"], voided["id"])
    if row["pluggy_moved"] or pluggy:
        _move_pluggy_link(con, row["kept_id"], voided["id"])
        # As leituras seguintes chegaram ao que ficou pelo vínculo, não pelo conteúdo.
        con.execute(
            "UPDATE import_row SET transaction_id = ? WHERE transaction_id = ? AND batch_id IN"
            " (SELECT p.batch_id FROM pluggy_batch p JOIN import_batch b ON b.id = p.batch_id,"
            " json_each(p.after_json) link WHERE b.state = 'committed' AND link.key = ?)",
            (voided["id"], row["kept_id"], str(voided["id"])),
        )


def path_to(
    transaction_id: int,
    existing: Sequence[Existing],
    bank_id: tuple[str, str | None],
    key: str,
) -> dict[str, object]:
    """Por quais repetidos anulados a linha chega ao lançamento, e se ele próprio também bate."""

    def rank(item: Existing) -> int:
        if item.fitid is not None and (item.external_namespace, item.fitid) == bank_id:
            return 0
        return 1 if item.content_key == key else 2

    same = [item for item in existing if item.id == transaction_id]
    best = min(map(rank, same))
    via = [item.via for item in same if item.via is not None and rank(item) == best]
    direct = any(item.via is None and rank(item) == best for item in same)
    return {"via": via, "direct": direct} if via else {}


def _came_through(row: sqlite3.Row, kept_id: int, voided_id: int) -> bool:
    """A linha está no que ficou só por causa do anulado, ou foi absorvida como repetida dele."""
    if row["transaction_id"] is None and row["effect"] != "ignorar":
        return False
    if row["transaction_id"] not in (None, kept_id):
        return False
    return any(
        item["transaction_id"] == kept_id
        and voided_id in item.get("via", ())
        and (row["transaction_id"] is None or not item["direct"])
        for item in json.loads(row["candidates_json"])
    )


def _rows_through(con: sqlite3.Connection, kept_id: int, voided_id: int) -> list[sqlite3.Row]:
    return [
        row
        for row in con.execute(
            "SELECT r.*, b.namespace FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
            " WHERE b.state = 'committed' AND (r.transaction_id = ? OR (r.transaction_id IS NULL"
            " AND r.effect = 'ignorar')) ORDER BY r.batch_id, r.transaction_id IS NULL,"
            " r.row_number",
            (kept_id,),
        )
        if _came_through(row, kept_id, voided_id)
    ]


def _give_rows_back(con: sqlite3.Connection, kept_id: int, voided_id: int) -> bool:
    """Religa ao restaurado as linhas que vieram por ele. Devolve se alguma é do Pluggy."""
    batches = {
        row[0]
        for row in con.execute(
            "SELECT batch_id FROM import_row WHERE transaction_id = ?", (voided_id,)
        )
    }
    pluggy = False
    left: set[int] = set()  # lotes em que a linha do que ficou passou para o restaurado

    def relink(row: sqlite3.Row, **changes: object) -> None:
        nonlocal pluggy
        # Um lançamento recebe no máximo uma linha por lote.
        if row["batch_id"] in batches:
            return
        batches.add(row["batch_id"])
        if row["transaction_id"] == kept_id:
            left.add(row["batch_id"])
        pluggy = pluggy or row["namespace"] == "pluggy"
        values = {"transaction_id": voided_id, "effect": row["effect"], **changes}
        con.execute(
            f"UPDATE import_row SET {', '.join(f'{key} = ?' for key in values)}"
            " WHERE batch_id = ? AND row_number = ?",
            (*values.values(), row["batch_id"], row["row_number"]),
        )

    for row in _rows_through(con, kept_id, voided_id):
        before = json.loads(row["before_json"] or "{}")
        if "invoice_id" in before:
            raise api_error(
                409,
                "duplicate_blocked",
                "Uma fatura importada depois usa o que ficou. Desfaça essa importação antes.",
            )
        if "kind" in before:
            raise api_error(
                409,
                "duplicate_blocked",
                "Uma devolução importada depois anulou o que ficou. Desfaça essa importação antes.",
            )
        if row["effect"] == "ignorar":
            relink(row, effect="vincular")
        elif row["effect"] == "alterar":
            _give_bank_id_back(con, row, kept_id, voided_id)
            relink(row, after_revision=_row(con, voided_id)["revision"])
            for later in con.execute(
                "SELECT r.*, b.namespace FROM import_row r JOIN import_batch b"
                " ON b.id = r.batch_id WHERE b.state = 'committed' AND r.transaction_id = ?"
                " AND r.fitid = ? AND b.namespace = ?",
                (kept_id, row["fitid"], row["namespace"]),
            ).fetchall():
                relink(later)
        else:
            relink(row)
    for batch_id in left:
        _hold_kept(con, batch_id, kept_id, voided_id)
    return pluggy


def _hold_kept(con: sqlite3.Connection, batch_id: int, kept_id: int, voided_id: int) -> None:
    """A outra linha do lote, absorvida pelo que ficou, passa a apontar para ele."""
    for row in con.execute(
        "SELECT row_number, candidates_json FROM import_row WHERE batch_id = ?"
        " AND effect = 'ignorar' AND transaction_id IS NULL ORDER BY row_number",
        (batch_id,),
    ).fetchall():
        for item in json.loads(row["candidates_json"]):
            direct = item.get("direct", True) or item["via"] != [voided_id]
            if item["transaction_id"] == kept_id and direct:
                con.execute(
                    "UPDATE import_row SET transaction_id = ?, effect = 'vincular'"
                    " WHERE batch_id = ? AND row_number = ?",
                    (kept_id, batch_id, row["row_number"]),
                )
                return


def _give_bank_id_back(
    con: sqlite3.Connection, row: sqlite3.Row, kept_id: int, voided_id: int
) -> None:
    """A importação gravou no que ficou o FITID que era do anulado."""
    kept = _row(con, kept_id)
    open_months(con, {kept["competence_month"]})
    before = json.loads(row["before_json"])
    # Sem edição depois, volta à revisão de antes: a importação de origem continua desfazível.
    untouched = kept["revision"] == row["after_revision"]
    update = (
        "UPDATE [transaction] SET fitid = ?, external_namespace = ?, revision = ?,"
        " updated_at = ? WHERE id = ?"
    )
    revision = kept["revision"] + (-1 if untouched else 1)
    con.execute(
        update, (before["fitid"], before["external_namespace"], revision, now_iso(), kept_id)
    )
    voided = _row(con, voided_id)
    con.execute(
        update, (row["fitid"], row["namespace"], voided["revision"] + 1, now_iso(), voided_id)
    )
    con.execute(
        "UPDATE import_row SET before_json = ? WHERE batch_id = ? AND row_number = ?",
        (
            json.dumps(
                {"fitid": voided["fitid"], "external_namespace": voided["external_namespace"]}
            ),
            row["batch_id"],
            row["row_number"],
        ),
    )


def stale_preview(con: sqlite3.Connection, batch: sqlite3.Row) -> bool:
    """A prévia ligou uma linha pelo repetido anulado, e a decisão não vale mais."""
    for row in con.execute(
        "SELECT transaction_id, effect, fitid, candidates_json FROM import_row"
        " WHERE batch_id = ? AND decision = 'duplicata'",
        (batch["id"],),
    ):
        for item in json.loads(row["candidates_json"]):
            if row["transaction_id"] not in (None, item["transaction_id"]):
                continue
            if item.get("via") and (row["effect"] == "ignorar" or not item["direct"]):
                marks = ",".join("?" * len(item["via"]))
                valid = con.execute(
                    f"SELECT COUNT(*) FROM duplicate_decision WHERE voided_id IN ({marks})"
                    " AND kept_id = ? AND ended_at IS NULL",
                    (*item["via"], item["transaction_id"]),
                ).fetchone()[0]
                if valid != len(item["via"]):
                    return True
            elif item["match"] == "fitid" and batch["namespace"] != "pluggy":
                if _row(con, item["transaction_id"])["fitid"] != row["fitid"]:
                    return True
    return False


def _move_pluggy_link(con: sqlite3.Connection, source: int, target: int) -> int:
    """Passa o vínculo e as cópias que os lotes guardam: eles seguem podendo ser desfeitos."""
    moved = con.execute(
        "UPDATE pluggy_link SET transaction_id = ? WHERE transaction_id = ?", (target, source)
    ).rowcount
    if not moved:
        return 0

    def rekey(links: dict[str, dict | None]) -> dict[str, dict | None]:
        return {
            str(target) if key == str(source) else key: {**link, "transaction_id": target}
            if link and key == str(source)
            else link
            for key, link in links.items()
        }

    for row in con.execute(
        "SELECT p.batch_id, p.before_json, p.after_json FROM pluggy_batch p"
        " JOIN import_batch b ON b.id = p.batch_id WHERE b.state = 'committed'"
    ).fetchall():
        before, after = json.loads(row["before_json"]), json.loads(row["after_json"])
        if str(source) in after:
            before["links"] = rekey(before["links"])
            con.execute(
                "UPDATE pluggy_batch SET before_json = ?, after_json = ? WHERE batch_id = ?",
                (json.dumps(before), json.dumps(rekey(after)), row["batch_id"]),
            )
    return moved


def undo_dependencies(con: sqlite3.Connection, batch_id: int, void_ids: list[int]) -> int:
    """Repetidos de outra origem que sumiriam de vez se o lançamento que ficou fosse anulado."""
    marks = ",".join("?" * len(void_ids))
    return int(
        con.execute(
            f"SELECT COUNT(*) FROM duplicate_decision WHERE kept_id IN ({marks})"
            " AND ended_at IS NULL AND (NOT EXISTS (SELECT 1 FROM import_row"
            " WHERE transaction_id = voided_id AND effect = 'criar') OR EXISTS (SELECT 1"
            " FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
            " WHERE r.transaction_id = voided_id AND b.state = 'committed' AND b.id <> ?))",
            (*void_ids, batch_id),
        ).fetchone()[0]
    )


def after_import_undo(con: sqlite3.Connection) -> None:
    """Encerra a decisão quando nenhuma importação traz mais o anulado: a próxima pergunta."""
    for row in con.execute(
        "SELECT id, kept_id, voided_id FROM duplicate_decision WHERE voided_id IS NOT NULL"
        " AND ended_at IS NULL AND EXISTS (SELECT 1 FROM import_row"
        " WHERE transaction_id = voided_id AND effect = 'criar') AND NOT EXISTS (SELECT 1"
        " FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
        " WHERE r.transaction_id = voided_id AND b.state = 'committed')"
    ).fetchall():
        if not _rows_through(con, row["kept_id"], row["voided_id"]):
            con.execute(
                "UPDATE duplicate_decision SET ended_at = ? WHERE id = ?", (now_iso(), row["id"])
            )


def represents_another(con: sqlite3.Connection, transaction_id: int) -> bool:
    return (
        fetch_one(
            con,
            "SELECT 1 FROM duplicate_decision WHERE kept_id = ? AND ended_at IS NULL",
            transaction_id,
        )
        is not None
    )


def _bank_ids(con: sqlite3.Connection, transaction_id: int) -> list[tuple[str, str]]:
    """Identificadores do banco do lançamento e dos repetidos que ele já representa."""
    return [
        (row["external_namespace"], row["fitid"])
        for row in con.execute(
            "SELECT external_namespace, fitid FROM [transaction] WHERE fitid IS NOT NULL"
            " AND (id = ? OR id IN (SELECT voided_id FROM duplicate_decision"
            " WHERE kept_id = ? AND ended_at IS NULL))",
            (transaction_id, transaction_id),
        )
    ]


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
    payments = {item["id"] for item in unlinked_payments(con)}
    if target in payments and other["id"] not in payments:
        return "É o pagamento de fatura do extrato, que o app confere com as compras do cartão."
    if represents_another(con, target):
        return "Já ficou no lugar de outro repetido."
    if (
        con.execute(
            "SELECT COUNT(*) FROM pluggy_link WHERE transaction_id IN (?, ?)", (target, other["id"])
        ).fetchone()[0]
        == 2
    ):
        return "Os dois vêm do Meu Pluggy, que traria este de volta."
    if split_by_bank(_bank_ids(con, target), _bank_ids(con, other["id"])):
        return (
            "O banco deu um identificador para cada um, e o próximo arquivo traria este de volta."
        )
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
        " ORDER BY r.effect = 'criar' DESC, abs(r.batch_id)"
    ):
        batches[row["transaction_id"]].append(f"lote:{row['batch_id']}")
    # Quem ficou responde pelo anulado: herda as importações e o identificador do banco.
    inherited: dict[int, list[sqlite3.Row]] = defaultdict(list)
    for row in con.execute(
        "SELECT d.kept_id, t.id, t.external_namespace, t.fitid FROM duplicate_decision d"
        " JOIN [transaction] t ON t.id = d.voided_id WHERE d.ended_at IS NULL ORDER BY d.id"
    ):
        inherited[row["kept_id"]].append(row)
    # Mesmo já fora dos gastos, o pagamento do extrato pode ter um digitado contando em dobro.
    payments = statement_payments(con)
    entries = []
    for row in con.execute(
        "SELECT t.id, t.account_id, t.posted_on, t.amount_cents, t.description_normalized,"
        " t.kind, t.source, t.external_namespace, t.fitid, i.number, p.total_count"
        " FROM [transaction] t LEFT JOIN installment i ON i.id = t.installment_id"
        " LEFT JOIN installment_purchase p ON p.id = i.purchase_id"
        " WHERE t.voided_at IS NULL"
    ):
        if row["kind"] == "transferencia" and row["id"] not in payments:
            continue
        imported, voided = batches.get(row["id"], []), inherited.get(row["id"], [])
        created_here = [] if imported and row["source"] != "manual" else [row["source"]]
        entries.append(
            Entry(
                id=row["id"],
                account_id=row["account_id"],
                posted_on=date.fromisoformat(row["posted_on"]),
                amount_cents=row["amount_cents"],
                description=row["description_normalized"],
                income=row["kind"] == "receita",
                payment=row["id"] in payments,
                transfer=row["kind"] == "transferencia",
                origins=(
                    *created_here,
                    *imported,
                    *(origin for item in voided for origin in batches.get(item["id"], [])),
                ),
                installment=(row["number"], row["total_count"]) if row["number"] else None,
                bank_ids=tuple(
                    (item["external_namespace"], item["fitid"])
                    for item in (row, *voided)
                    if item["fitid"]
                ),
            )
        )
    return entries


def _periods(con: sqlite3.Connection) -> dict[str, tuple[str, date, date]]:
    """Fonte e período de cada importação. A parcela traz a data da compra, meses antes."""
    return {
        f"lote:{row['batch_id']}": (
            f"{row['format']}:{row['namespace']}",
            date.fromisoformat(row["first"]),
            date.fromisoformat(row["last"]),
        )
        for row in con.execute(
            "SELECT r.batch_id, b.format, b.namespace, MIN(r.posted_on) AS first,"
            " MAX(r.posted_on) AS last FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
            " WHERE COALESCE(r.installment_number, 1) = 1 GROUP BY r.batch_id"
        )
    }


def payments_already_typed(con: sqlite3.Connection, month: str) -> set[int]:
    """Pagamentos do extrato que contam como gasto e têm um digitado igual já ligado à fatura.

    A fatura quitada não aparece como candidata, e o digitado, como transferência, não forma par.
    """
    typed = con.execute(
        "SELECT t.id, t.account_id, t.amount_cents, t.posted_on FROM transfer f"
        " JOIN [transaction] t ON t.id = f.out_transaction_id"
        " WHERE f.kind = 'pagamento_fatura' AND t.source = 'manual' AND NOT EXISTS (SELECT 1"
        " FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
        " WHERE r.transaction_id = t.id AND b.state = 'committed')"
    ).fetchall()
    if not typed:
        return set()
    decided = decided_pairs(con)
    return {
        row["id"]
        for row in unlinked_payments(con)
        if row["kind"] == "despesa" and row["competence_month"] == month
        for item in typed
        if (item["account_id"], item["amount_cents"]) == (row["account_id"], row["amount_cents"])
        and abs(date.fromisoformat(item["posted_on"]) - date.fromisoformat(row["posted_on"])).days
        <= WINDOW_DAYS
        and (min(item["id"], row["id"]), max(item["id"], row["id"])) not in decided
    }


def decided_pairs(con: sqlite3.Connection) -> set[tuple[int, int]]:
    """Pares (menor id, maior id) que a pessoa já respondeu."""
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
    rows = con.execute(
        "SELECT * FROM duplicate_decision ORDER BY id DESC LIMIT ?", (DECIDED_LIMIT,)
    ).fetchall()
    return [_decision_out(con, row) for row in rows]


def _decision_out(con: sqlite3.Connection, row: sqlite3.Row) -> DuplicateDecisionOut:
    return DuplicateDecisionOut(
        id=row["id"],
        same=row["kept_id"] is not None,
        ended=row["ended_at"] is not None,
        first=get_transaction(con, row["kept_id"] or row["first_id"]),
        second=get_transaction(con, row["voided_id"] or row["second_id"]),
        decided_at=row["decided_at"],
    )
