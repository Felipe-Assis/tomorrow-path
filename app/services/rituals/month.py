"""F-17: revisão explícita e fechamento atômico, com foto preservada (03 §4.1)."""

import calendar
import hashlib
import json
import re
import sqlite3
from dataclasses import asdict
from datetime import date
from typing import Annotated, Literal
from uuid import uuid4
from zoneinfo import ZoneInfo

from pydantic import BaseModel, Field, StrictInt, StringConstraints

from app.db import write_tx
from app.errors import api_error
from app.models.investments import CurrentPositionOut, SummaryOut
from app.models.money import Month, Strict
from app.models.money_limits import FlowOut, LimitOut
from app.models.money_links import InstallmentOut, InvoiceOut
from app.services.investments import numeric_errors, valuation
from app.services.money import fetch_one, now_iso
from app.services.money.duplicates import decided_pairs, payments_already_typed
from app.services.money.installments import list_installments
from app.services.money.invoices import get_invoice
from app.services.money.limits import month_limits
from app.services.money.statement_transfers import list_payments
from core import clock as wall_clock
from core.money.alerts import month_alerts
from core.money.cents import card_competence_month
from core.money.consolidation import FlowEntry, month_totals
from core.money.types import ReviewState, TransactionKind

State = Literal["importado", "revisado", "fechado"]
Revision = Annotated[StrictInt, Field(ge=0, le=2**31)]
RecordId = Annotated[StrictInt, Field(gt=0, le=2**53 - 1)]
Reason = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=500)]


class MonthRevisionIn(Strict):
    expected_revision: Revision


class MonthReviewIn(MonthRevisionIn):
    account_ids: list[RecordId] = Field(max_length=2000)
    invoice_ids: list[RecordId] = Field(max_length=2000)


class MonthReopenIn(MonthRevisionIn):
    reason: Reason


class MonthPending(BaseModel):
    kind: Literal["sem_categoria", "fatura_sem_conciliar", "importacao_aberta"]
    transaction_id: int | None = None
    invoice_id: int | None = None
    batch_id: int | None = None


class MonthAlert(BaseModel):
    kind: str
    message: str


class CategoryTotal(BaseModel):
    category_id: int | None
    flow: FlowOut


class MonthPurchase(BaseModel):
    id: int
    description_original: str
    posted_on: date
    category_id: int | None
    net_cents: int
    installment_count: int | None


class MonthSnapshot(BaseModel):
    formula_version: Literal["month-v1"] = "month-v1"
    month: Month
    as_of: date
    flow: FlowOut
    categories: list[CategoryTotal]
    limits: list[LimitOut]
    installments: list[InstallmentOut]
    invoices: list[InvoiceOut]
    account_ids: list[int]
    invoice_ids: list[int]
    investments: SummaryOut
    # Cada par conserva classe, moeda, valor nativo e câmbio com fonte e data.
    investment_positions: list[CurrentPositionOut]
    # Gravados só no fechamento; snapshots anteriores a F-45 não têm o campo e leem como vazio.
    alerts: list[MonthAlert] = Field(default_factory=list)
    biggest_purchases: list[MonthPurchase] = Field(default_factory=list)


class MonthView(MonthSnapshot):
    state: State
    revision: int
    closed_at: str | None
    pending: list[MonthPending]


def _today() -> date:
    return wall_clock.now(ZoneInfo("America/Sao_Paulo")).date()


def _end(month: str) -> date:
    if not re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", month) or month.startswith("0000"):
        raise api_error(422, "invalid_month", "Informe um mês válido.")
    year, number = map(int, month.split("-"))
    return date(year, number, calendar.monthrange(year, number)[1])


def _row(con: sqlite3.Connection, month: str) -> sqlite3.Row | None:
    return fetch_one(con, "SELECT * FROM month_close WHERE month=?", month)


def _accounts(con: sqlite3.Connection, month: str) -> list[int]:
    return [
        row[0]
        for row in con.execute(
            "SELECT id FROM account WHERE archived_at IS NULL AND opening_date<=? ORDER BY id",
            (_end(month).isoformat(),),
        )
    ]


def _invoice_ids(con: sqlite3.Connection, month: str) -> list[int]:
    return [
        r[0]
        for r in con.execute(
            "SELECT id FROM invoice WHERE competence_month=? ORDER BY id", (month,)
        )
    ]


def _selection(con: sqlite3.Connection, month: str, row: sqlite3.Row | None) -> list[int]:
    if row is not None and row["state"] != "importado":
        return list(json.loads(row["invoice_ids_json"]))
    return _invoice_ids(con, month)


def _pending(con: sqlite3.Connection, month: str, invoice_ids: list[int]) -> list[MonthPending]:
    result = [
        MonthPending(kind="sem_categoria", transaction_id=r[0])
        for r in con.execute(
            "SELECT id FROM [transaction] WHERE competence_month=? AND voided_at IS NULL"
            " AND (review_state<>'revisado' OR (category_id IS NULL AND kind<>'transferencia'))"
            " ORDER BY id",
            (month,),
        )
    ]
    for invoice_id in invoice_ids:
        row = fetch_one(con, "SELECT reconciled_at FROM invoice WHERE id=?", invoice_id)
        if row is not None and row["reconciled_at"] is None:
            result.append(MonthPending(kind="fatura_sem_conciliar", invoice_id=invoice_id))
    # Antes de o parser identificar o período, a prévia não prova cobertura de nenhum mês.
    for row in con.execute(
        "SELECT b.id, coalesce(b.competence_month,b.period_key) AS known, a.kind, a.closing_day"
        " FROM import_batch b JOIN account a ON a.id=b.account_id"
        " WHERE b.state='preview' ORDER BY abs(b.id)"
    ):
        if row["known"] is not None:
            covers = row["known"] == month
        else:
            days = [
                r[0]
                for r in con.execute(
                    "SELECT DISTINCT posted_on FROM import_row WHERE batch_id=?", (row["id"],)
                )
            ]
            # O cartão entra pelo ciclo da fatura, como a gravação do lote fará.
            covers = not days or any(
                (
                    card_competence_month(date.fromisoformat(d), row["closing_day"])
                    if row["kind"] == "cartao"
                    else d[:7]
                )
                == month
                for d in days
            )
        if covers:
            result.append(MonthPending(kind="importacao_aberta", batch_id=row["id"]))
    return result


def _biggest_purchases(con: sqlite3.Connection, month: str) -> list[MonthPurchase]:
    rows = con.execute(
        """
        SELECT t.id, t.description_original, t.posted_on, t.category_id,
               -t.amount_cents - COALESCE(SUM(r.amount_cents), 0) AS net_cents,
               p.total_count AS installment_count
        FROM [transaction] t
        JOIN account a ON a.id=t.account_id AND a.currency='BRL'
        LEFT JOIN installment i ON i.id=t.installment_id
        LEFT JOIN installment_purchase p ON p.id=i.purchase_id
        LEFT JOIN [transaction] r ON r.reversal_of_id=t.id AND r.kind='estorno'
                                 AND r.voided_at IS NULL
        WHERE t.competence_month=? AND t.kind='despesa' AND t.voided_at IS NULL
          AND t.iof_of_id IS NULL
          AND (t.installment_id IS NULL OR (i.number=1 AND i.state<>'cancelada'))
        GROUP BY t.id HAVING net_cents > 0
        ORDER BY net_cents DESC, t.posted_on, t.id LIMIT 5
        """,
        (month,),
    )
    return [MonthPurchase.model_validate(dict(row)) for row in rows]


def _snapshot(
    con: sqlite3.Connection, month: str, account_ids: list[int], invoice_ids: list[int]
) -> MonthSnapshot:
    end = _end(month)
    as_of = min(_today(), end)
    limits = month_limits(con, month)
    grouped: dict[int | None, list[FlowEntry]] = {}
    for row in con.execute(
        "SELECT t.category_id,t.kind,t.amount_cents,t.review_state FROM [transaction] t"
        " JOIN account a ON a.id=t.account_id"
        " WHERE t.competence_month=? AND t.voided_at IS NULL AND a.currency='BRL'"
        " AND t.kind<>'transferencia' ORDER BY t.category_id,t.id",
        (month,),
    ):
        grouped.setdefault(row["category_id"], []).append(
            FlowEntry(
                TransactionKind(row["kind"]), row["amount_cents"], ReviewState(row["review_state"])
            )
        )
    try:
        categories = [
            CategoryTotal(category_id=key, flow=FlowOut(**asdict(month_totals(entries))))
            for key, entries in grouped.items()
        ]
    except ValueError:
        raise api_error(422, "out_of_range", "Total fora da faixa suportada.") from None
    # O fechamento soma as parcelas futuras em reais.
    brl_purchases = {
        row[0]
        for row in con.execute(
            "SELECT p.id FROM installment_purchase p JOIN account a ON a.id=p.account_id"
            " WHERE a.currency='BRL'"
        )
    }
    with numeric_errors():
        investments = valuation.summary(con, on=as_of)
        account_ids_with_positions = {account.account_id for account in investments.accounts}
        positions = [
            position
            for position in valuation.valued_positions(con, on=as_of)
            if position.account_id in account_ids_with_positions
        ]
    return MonthSnapshot(
        month=month,
        as_of=as_of,
        flow=limits.flow,
        categories=categories,
        limits=limits.items,
        installments=[
            item
            for item in list_installments(con, month, f"{min(end.year + 1, 9999):04d}-12")
            if item.purchase_id in brl_purchases
        ],
        invoices=[get_invoice(con, key) for key in invoice_ids],
        account_ids=account_ids,
        invoice_ids=invoice_ids,
        investments=investments,
        investment_positions=positions,
        biggest_purchases=_biggest_purchases(con, month),
    )


def _alerts(con: sqlite3.Connection, month: str) -> list[MonthAlert]:
    found = month_alerts(con, month, decided_pairs(con))
    alerts = [MonthAlert(kind=a.kind, message=a.message) for a in found]
    typed = payments_already_typed(con, month)
    if typed:
        alerts.append(
            MonthAlert(
                kind="fatura_em_dobro",
                message=(
                    "Um pagamento de fatura do extrato conta"
                    if len(typed) == 1
                    else f"{len(typed)} pagamentos de fatura do extrato contam"
                )
                + " como gasto, e já há um igual, digitado, ligado à fatura. Em Dinheiro ›"
                " Transferências, desfaça a do digitado; o par aparece em Dinheiro › Lançamentos,"
                " em Possíveis repetidos.",
            )
        )
    double = sum(
        item.counts_as_expense and item.leg.id not in typed for item in list_payments(con, month)
    )
    if double:
        payments = "Um pagamento" if double == 1 else f"{double} pagamentos"
        alerts.append(
            MonthAlert(
                kind="fatura_em_dobro",
                message=f"{payments} de fatura {'pode' if double == 1 else 'podem'} estar contando"
                " em dobro com as compras do cartão. Confira em Dinheiro › Transferências.",
            )
        )
    return alerts


def get_month(conn: sqlite3.Connection, month: str) -> MonthView:
    _end(month)
    row = _row(conn, month)
    if row is not None and row["state"] == "fechado":
        snapshot = MonthSnapshot.model_validate_json(row["snapshot_json"])
        if "biggest_purchases" not in snapshot.model_fields_set:
            # Fechamento anterior à lista: calcula só para mostrar, sem tocar no registro.
            snapshot.biggest_purchases = _biggest_purchases(conn, month)
        pending: list[MonthPending] = []
    else:
        invoices = _selection(conn, month, row)
        snapshot = _snapshot(conn, month, _accounts(conn, month), invoices)
        pending = _pending(conn, month, invoices)
        snapshot.alerts = _alerts(conn, month)
    return MonthView(
        **snapshot.model_dump(),
        state=row["state"] if row else "importado",
        revision=row["revision"] if row else 0,
        closed_at=row["closed_at"] if row else None,
        pending=pending,
    )


def _check_revision(row: sqlite3.Row | None, expected: int) -> None:
    if (row["revision"] if row else 0) != expected:
        raise api_error(409, "revision_conflict", "O mês mudou. Atualize a tela.")


def _require_no_pending(con: sqlite3.Connection, month: str, invoices: list[int]) -> None:
    if _pending(con, month, invoices):
        raise api_error(409, "month_pending", "Resolva as pendências do mês antes de continuar.")


def _coverage(
    con: sqlite3.Connection, month: str, accounts: list[int], invoices: list[int]
) -> None:
    selected_accounts = set(accounts)
    selected_invoices = set(invoices)
    if len(selected_accounts) != len(accounts) or len(selected_invoices) != len(invoices):
        raise api_error(422, "month_selection", "A seleção contém itens repetidos.")
    eligible = set(_accounts(con, month))
    if selected_accounts - eligible:
        raise api_error(422, "month_selection", "Selecione contas disponíveis neste mês.")
    if eligible != selected_accounts:
        raise api_error(409, "month_coverage", "Confirme a cobertura de todas as contas do mês.")
    # A competência define quais documentos entram, inclusive faturas do histórico importado.
    if selected_invoices and selected_invoices.difference(_invoice_ids(con, month)):
        raise api_error(422, "month_selection", "Selecione faturas do mês informado.")


def _event(
    con: sqlite3.Connection,
    month: str,
    before: str,
    after: str,
    *,
    snapshot: str | None = None,
    reason: str | None = None,
) -> None:
    con.execute(
        "INSERT INTO month_event(month,from_state,to_state,reason,snapshot_json,operation_id)"
        " VALUES(?,?,?,?,?,?)",
        (month, before, after, reason, snapshot, str(uuid4())),
    )


def _hash(con: sqlite3.Connection, snapshot: MonthSnapshot) -> str:
    # Totais iguais não provam que os lançamentos continuam sendo os mesmos da revisão.
    transactions = [
        (row["id"], row["revision"])
        for row in con.execute(
            "SELECT id,revision FROM [transaction]"
            " WHERE competence_month=? AND voided_at IS NULL ORDER BY id",
            (snapshot.month,),
        )
    ]
    # Alertas e compras líquidas também dependem de outros meses; a foto os fixa ao fechar.
    # A fonte da cotação só é usada na leitura e não entra na revisão do mês.
    content = {
        "snapshot": snapshot.model_dump(
            mode="json",
            exclude={
                "alerts": True,
                "biggest_purchases": True,
                "investment_positions": {"__all__": {"fx_price_source"}},
            },
        ),
        "transactions": transactions,
    }
    return hashlib.sha256(json.dumps(content, separators=(",", ":")).encode()).hexdigest()


def review_month(conn: sqlite3.Connection, month: str, body: MonthReviewIn) -> MonthView:
    _end(month)
    with write_tx(conn):
        row = _row(conn, month)
        _check_revision(row, body.expected_revision)
        if row is not None and row["state"] == "fechado":
            raise api_error(409, "month_closed", "Reabra o mês antes de revisar.")
        _require_no_pending(conn, month, body.invoice_ids)
        _coverage(conn, month, body.account_ids, body.invoice_ids)
        accounts, invoices = sorted(body.account_ids), sorted(body.invoice_ids)
        digest = _hash(conn, _snapshot(conn, month, accounts, invoices))
        conn.execute(
            "INSERT INTO month_close(month,state,account_ids_json,invoice_ids_json,review_hash)"
            " VALUES(?,'revisado',?,?,?) ON CONFLICT(month) DO UPDATE SET state='revisado',"
            " account_ids_json=excluded.account_ids_json,"
            " invoice_ids_json=excluded.invoice_ids_json,"
            " review_hash=excluded.review_hash,revision=month_close.revision+1,updated_at=?",
            (month, json.dumps(accounts), json.dumps(invoices), digest, now_iso()),
        )
        _event(conn, month, row["state"] if row else "importado", "revisado")
        return get_month(conn, month)


def close_month(conn: sqlite3.Connection, month: str, expected_revision: int) -> MonthView:
    _end(month)
    # Decisão 70: o mês corrente pode fechar antes do fim (o fechamento é puxado pelo dia 24);
    # mês que ainda não começou gravaria uma foto vazia.
    if month > _today().strftime("%Y-%m"):
        raise api_error(422, "month_future", "Este mês ainda não começou. Feche depois do dia 1.")
    with write_tx(conn):
        row = _row(conn, month)
        _check_revision(row, expected_revision)
        invoices = _selection(conn, month, row)
        _require_no_pending(conn, month, invoices)
        if row is None or row["state"] != "revisado":
            raise api_error(409, "month_not_reviewed", "Revise o mês antes de fechar.")
        accounts = list(json.loads(row["account_ids_json"]))
        _coverage(conn, month, accounts, invoices)
        snapshot = _snapshot(conn, month, accounts, invoices)
        if _hash(conn, snapshot) != row["review_hash"]:
            raise api_error(
                409, "month_changed", "Os dados do mês mudaram. Revise antes de fechar."
            )
        # Fora do hash da revisão: os alertas também dependem de meses anteriores.
        snapshot.alerts = _alerts(conn, month)
        encoded = snapshot.model_dump_json(
            exclude={"investment_positions": {"__all__": {"fx_price_source"}}}
        )
        timestamp = now_iso()
        conn.execute(
            "UPDATE month_close SET state='fechado',snapshot_json=?,closed_at=?,updated_at=?,"
            " revision=revision+1 WHERE month=?",
            (encoded, timestamp, timestamp, month),
        )
        _event(conn, month, "revisado", "fechado", snapshot=encoded)
        return get_month(conn, month)


def reopen_month(
    conn: sqlite3.Connection, month: str, reason: str, expected_revision: int
) -> MonthView:
    _end(month)
    if not reason.strip() or len(reason.strip()) > 500:
        raise api_error(422, "month_reason", "Informe o motivo da reabertura.")
    with write_tx(conn):
        row = _row(conn, month)
        _check_revision(row, expected_revision)
        if row is None or row["state"] != "fechado":
            raise api_error(409, "month_not_closed", "Só um mês fechado pode ser reaberto.")
        conn.execute(
            "UPDATE month_close SET state='importado',review_hash=NULL,closed_at=NULL,"
            " revision=revision+1,updated_at=? WHERE month=?",
            (now_iso(), month),
        )
        _event(conn, month, "fechado", "importado", reason=reason.strip())
        return get_month(conn, month)
