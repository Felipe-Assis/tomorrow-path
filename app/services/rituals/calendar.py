"""Calendário por data do lançamento; vencimentos não viram novas despesas (F-55)."""

import calendar
import sqlite3
from datetime import date, timedelta
from typing import Annotated, Literal
from zoneinfo import ZoneInfo

from pydantic import BaseModel, Field, StrictInt, field_validator, model_validator

from app.errors import api_error
from app.models.money import Cents, Month, Name, Strict, not_null
from app.services.money import fetch_one
from app.services.money.invoices import get_invoice, month_date, open_months, safe_cents
from app.services.money.transactions import active_category_or_422
from core import clock as wall_clock
from core.money.cents import JS_SAFE_MAX

PositiveId = Annotated[StrictInt, Field(ge=1, le=JS_SAFE_MAX)]
BillDay = Annotated[StrictInt, Field(ge=1, le=31)]
Amount = Annotated[Cents, Field(ge=0)]


class FixedBillIn(Strict):
    name: Name
    day_of_month: BillDay
    amount_cents: Amount
    category_id: PositiveId | None = None
    # IPVA e IPTU: months_count meses seguidos a partir de first_month, todo ano.
    # Os dois nulos = todo mês.
    first_month: Month | None = None
    months_count: Annotated[StrictInt, Field(ge=1, le=12)] | None = None

    @field_validator("name")
    @classmethod
    def trim_name(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Escreva o nome da conta.")
        return value.strip()

    @model_validator(mode="after")
    def schedule_is_whole(self) -> "FixedBillIn":
        if (self.first_month is None) != (self.months_count is None):
            raise ValueError("Informe o primeiro mês e o número de meses.")
        return self


class FixedBillPatch(Strict):
    expected_revision: PositiveId
    name: Name | None = None
    day_of_month: BillDay | None = None
    amount_cents: Amount | None = None
    category_id: PositiveId | None = None

    _required = field_validator("name", "day_of_month", "amount_cents", mode="before")(not_null)


class FixedBillOut(FixedBillIn):
    id: int
    active: bool
    revision: int
    created_on: date
    deactivated_on: date | None


class BillLinkIn(Strict):
    transaction_id: PositiveId | None
    expected_revision: PositiveId


class CalendarEntry(BaseModel):
    id: int
    description: str
    amount_cents: Cents
    kind: str
    reviewed: bool
    fixed_bill_id: int | None


class CalendarDay(BaseModel):
    date: date
    spent_cents: Cents = 0
    variable_cents: Cents = 0
    fixed_cents: Cents = 0
    income_cents: Cents = 0
    pending_cents: Cents = 0
    heat: int = 0
    entries: list[CalendarEntry] = Field(default_factory=list)


class CalendarDue(BaseModel):
    date: date
    name: str
    kind: Literal["fixed", "invoice"]
    amount_cents: Cents | None
    status: Literal["paga", "parcial", "em_aberto", "desconhecido"]
    fixed_bill_id: int | None = None
    invoice_id: int | None = None
    transaction_id: int | None = None
    provisional: bool = False


class InvoiceCycle(BaseModel):
    account_id: int
    name: str
    starts_on: date
    closes_on: date
    due_on: date
    next_closes_on: date
    next_due_on: date
    amount_cents: Cents | None
    statement_status: str | None


class CalendarOut(BaseModel):
    month: Month
    today: date
    leading_empty: int
    trailing_empty: int
    days: list[CalendarDay]
    cycles: list[InvoiceCycle]
    dues: list[CalendarDue]
    fixed_bills: list[FixedBillOut]
    total_spent_cents: Cents
    pending_count: int
    heat_cuts_cents: list[int]
    basis: Literal["posted_on"] = "posted_on"


def today() -> date:
    return wall_clock.now(ZoneInfo("America/Sao_Paulo")).date()


def check_month(month: str) -> date:
    # Um mês de cada lado é necessário para representar o ciclo completo.
    if not 2 <= int(month[:4]) <= 9998:
        raise api_error(422, "date_range", "Escolha um ano entre 2 e 9998.")
    return month_date(month, 1)


def list_bills(con: sqlite3.Connection) -> list[FixedBillOut]:
    return [
        FixedBillOut.model_validate(dict(row))
        for row in con.execute("SELECT * FROM fixed_bill WHERE active=1 ORDER BY day_of_month,id")
    ]


def get_bill(
    con: sqlite3.Connection,
    bill_id: int,
    revision: int | None = None,
    *,
    include_inactive: bool = False,
) -> FixedBillOut:
    row = fetch_one(con, "SELECT * FROM fixed_bill WHERE id=?", bill_id)
    if row is None or (not row["active"] and not include_inactive):
        raise api_error(404, "not_found", "Conta fixa não encontrada.")
    if revision is not None and row["revision"] != revision:
        raise api_error(
            409,
            "revision_conflict",
            "A conta mudou. Atualize o calendário antes de tentar de novo.",
        )
    return FixedBillOut.model_validate(dict(row))


def create_bill(con: sqlite3.Connection, body: FixedBillIn) -> FixedBillOut:
    if body.category_id is not None:
        active_category_or_422(con, body.category_id, "despesa")
    if body.first_month is not None:
        check_month(body.first_month)
    cursor = con.execute(
        "INSERT INTO fixed_bill(name,day_of_month,amount_cents,category_id,created_on,"
        "first_month,months_count) VALUES(?,?,?,?,?,?,?)",
        (
            body.name,
            body.day_of_month,
            body.amount_cents,
            body.category_id,
            today().isoformat(),
            body.first_month,
            body.months_count,
        ),
    )
    assert cursor.lastrowid is not None
    return get_bill(con, cursor.lastrowid)


def update_bill(con: sqlite3.Connection, bill_id: int, body: FixedBillPatch) -> FixedBillOut:
    old = get_bill(con, bill_id, body.expected_revision)
    values = {
        **old.model_dump(),
        **body.model_dump(exclude_unset=True, exclude={"expected_revision"}),
    }
    if not str(values["name"]).strip():
        raise api_error(422, "bill_name", "Escreva o nome da conta.")
    if values["category_id"] is not None:
        active_category_or_422(con, values["category_id"], "despesa")
    con.execute(
        "UPDATE fixed_bill SET name=?,day_of_month=?,amount_cents=?,category_id=?,"
        "revision=revision+1 WHERE id=?",
        (
            values["name"].strip(),
            values["day_of_month"],
            values["amount_cents"],
            values["category_id"],
            bill_id,
        ),
    )
    return get_bill(con, bill_id)


def deactivate_bill(con: sqlite3.Connection, bill_id: int, revision: int) -> None:
    get_bill(con, bill_id, revision)
    con.execute(
        "UPDATE fixed_bill SET active=0,deactivated_on=?,revision=revision+1 WHERE id=?",
        (today().isoformat(), bill_id),
    )


def bill_paid(con: sqlite3.Connection, bill: FixedBillOut, month: str) -> bool:
    return (
        fetch_one(
            con,
            "SELECT 1 FROM fixed_bill_link WHERE fixed_bill_id=? AND month=?"
            " AND transaction_id IS NOT NULL",
            bill.id,
            month,
        )
        is not None
    )


def bill_occurs(con: sqlite3.Connection, bill: FixedBillOut, month: str) -> bool:
    created = bill.created_on.isoformat()[:7]
    if bill.first_month is None or bill.months_count is None:
        if month < created:
            return False
    else:
        # Vale desde o primeiro mês informado, mesmo antes da criação, e repete todo ano.
        offset = (int(month[:4]) - int(bill.first_month[:4])) * 12 + (
            int(month[5:]) - int(bill.first_month[5:])
        )
        if offset < 0 or offset % 12 >= bill.months_count:
            return False
        # Mês que já estava fechado quando a conta nasceu não ganha vencimento novo;
        # só continua lá o que já tinha pagamento vinculado.
        if month < created and fetch_one(
            con, "SELECT 1 FROM month_close WHERE month=? AND state='fechado'", month
        ):
            return bill_paid(con, bill, month)
    if bill.deactivated_on is None or month_date(month, bill.day_of_month) <= bill.deactivated_on:
        return True
    # Um pagamento antecipado continua acessível mesmo depois da desativação.
    return bill_paid(con, bill, month)


def link_bill(con: sqlite3.Connection, bill_id: int, month: str, body: BillLinkIn) -> FixedBillOut:
    check_month(month)
    bill = get_bill(con, bill_id, body.expected_revision, include_inactive=True)
    if not bill_occurs(con, bill, month):
        raise api_error(422, "bill_month", "A conta fixa não tem vencimento neste mês.")
    open_months(con, {month})
    previous = fetch_one(
        con,
        "SELECT t.competence_month FROM fixed_bill_link l"
        " JOIN [transaction] t ON t.id=l.transaction_id WHERE l.fixed_bill_id=? AND l.month=?",
        bill_id,
        month,
    )
    if previous:
        open_months(con, {previous["competence_month"]})
    if body.transaction_id is not None:
        row = fetch_one(
            con,
            "SELECT t.*,a.currency FROM [transaction] t JOIN account a ON a.id=t.account_id"
            " WHERE t.id=?",
            body.transaction_id,
        )
        if (
            row is None
            or row["voided_at"]
            or row["kind"] != "despesa"
            or row["review_state"] != "revisado"
            or row["currency"] != "BRL"
            or row["posted_on"][:7] != month
            or row["posted_on"] > today().isoformat()
        ):
            raise api_error(422, "bill_transaction", "Escolha uma saída revisada deste mês.")
        open_months(con, {row["competence_month"]})
        existing = fetch_one(
            con,
            "SELECT fixed_bill_id,month FROM fixed_bill_link WHERE transaction_id=?",
            body.transaction_id,
        )
        if existing and (existing["fixed_bill_id"] != bill_id or existing["month"] != month):
            raise api_error(409, "bill_link_exists", "Este lançamento já paga outra conta fixa.")
    con.execute(
        "INSERT INTO fixed_bill_link(fixed_bill_id,month,transaction_id) VALUES(?,?,?)"
        " ON CONFLICT(fixed_bill_id,month) DO UPDATE SET transaction_id=excluded.transaction_id",
        (bill_id, month, body.transaction_id),
    )
    con.execute("UPDATE fixed_bill SET revision=revision+1 WHERE id=?", (bill_id,))
    return get_bill(con, bill_id, include_inactive=True)


def invoice_dates(con: sqlite3.Connection, account: sqlite3.Row, month: str) -> tuple[date, date]:
    row = fetch_one(
        con,
        "SELECT closes_on,due_on FROM invoice WHERE account_id=? AND competence_month=?",
        account["id"],
        month,
    )
    if row:
        return date.fromisoformat(row["closes_on"]), date.fromisoformat(row["due_on"])
    closes = month_date(month, account["closing_day"])
    due = month_date(month, account["due_day"])
    if due <= closes:
        due = month_date(month, account["due_day"], 1)
    return closes, due


def month_calendar(con: sqlite3.Connection, month: str) -> CalendarOut:
    first = check_month(month)
    now = today()
    count = calendar.monthrange(first.year, first.month)[1]
    last = month_date(month, count)
    days = [CalendarDay(date=first + timedelta(days=i)) for i in range(count)]
    history_start = month_date(month, 1, -3)
    rows = list(
        con.execute(
            "SELECT t.*,l.fixed_bill_id FROM [transaction] t JOIN account a ON a.id=t.account_id"
            " LEFT JOIN fixed_bill_link l ON l.transaction_id=CASE WHEN t.kind='estorno'"
            " THEN t.reversal_of_id ELSE t.id END WHERE t.voided_at IS NULL"
            " AND a.currency='BRL' AND t.kind<>'transferencia' AND t.posted_on BETWEEN ? AND ?"
            " ORDER BY t.posted_on,t.id",
            (history_start.isoformat(), min(last, now).isoformat()),
        )
    )
    historical: dict[str, int] = {}
    pending_count = 0
    for row in rows:
        reviewed = row["review_state"] == "revisado"
        fixed = row["fixed_bill_id"] if reviewed and row["kind"] in ("despesa", "estorno") else None
        spent = -row["amount_cents"] if row["kind"] in ("despesa", "estorno") else 0
        if row["posted_on"] < first.isoformat():
            if reviewed and fixed is None:
                historical[row["posted_on"]] = safe_cents(
                    historical.get(row["posted_on"], 0) + spent
                )
            continue
        day = days[int(row["posted_on"][8:10]) - 1]
        day.entries.append(
            CalendarEntry(
                id=row["id"],
                description=row["description_original"],
                amount_cents=row["amount_cents"],
                kind=row["kind"],
                reviewed=reviewed,
                fixed_bill_id=fixed,
            )
        )
        if reviewed:
            day.spent_cents = safe_cents(day.spent_cents + spent)
            day.fixed_cents = safe_cents(day.fixed_cents + (spent if fixed is not None else 0))
            day.variable_cents = safe_cents(day.spent_cents - day.fixed_cents)
            if row["kind"] == "receita":
                day.income_cents = safe_cents(day.income_cents + row["amount_cents"])
        else:
            day.pending_cents = safe_cents(day.pending_cents + spent)
            pending_count += 1
    # Sem três meses de histórico, usa os dias observados do mês, nunca uma escala fictícia.
    sample = sorted(value for value in historical.values() if value > 0) or sorted(
        day.variable_cents for day in days if day.variable_cents > 0
    )
    cuts = (
        [
            sample[max(0, (len(sample) * percentile + 99) // 100 - 1)]
            for percentile in (40, 65, 85, 95)
        ]
        if sample
        else []
    )
    for day in days:
        day.heat = (
            0 if day.variable_cents <= 0 else 1 + sum(day.variable_cents > cut for cut in cuts)
        )
    bills = [
        bill
        for row in con.execute("SELECT * FROM fixed_bill ORDER BY day_of_month,id")
        if bill_occurs(con, bill := FixedBillOut.model_validate(dict(row)), month)
    ]
    dues = []
    for bill in bills:
        linked = fetch_one(
            con,
            "SELECT t.* FROM fixed_bill_link l JOIN [transaction] t ON t.id=l.transaction_id"
            " WHERE l.fixed_bill_id=? AND l.month=? AND t.voided_at IS NULL"
            " AND t.review_state='revisado' AND t.kind='despesa' AND t.posted_on<=?",
            bill.id,
            month,
            now.isoformat(),
        )
        dues.append(
            CalendarDue(
                date=month_date(month, bill.day_of_month),
                name=bill.name,
                kind="fixed",
                amount_cents=bill.amount_cents,
                status="paga" if linked else "em_aberto",
                fixed_bill_id=bill.id,
                transaction_id=linked["id"] if linked else None,
            )
        )
    cycles = []
    for account in con.execute(
        "SELECT * FROM account WHERE kind='cartao' AND currency='BRL' AND archived_at IS NULL"
        " AND closing_day IS NOT NULL AND due_day IS NOT NULL ORDER BY id"
    ):
        closes, due = invoice_dates(con, account, month)
        previous, _ = invoice_dates(con, account, month_date(month, 1, -1).strftime("%Y-%m"))
        next_close, next_due = invoice_dates(
            con, account, month_date(month, 1, 1).strftime("%Y-%m")
        )
        invoice = fetch_one(
            con,
            "SELECT * FROM invoice WHERE account_id=? AND competence_month=?",
            account["id"],
            month,
        )
        cycles.append(
            InvoiceCycle(
                account_id=account["id"],
                name=account["name"],
                starts_on=previous + timedelta(days=1),
                closes_on=closes,
                due_on=due,
                next_closes_on=next_close,
                next_due_on=next_due,
                amount_cents=invoice["informed_total_cents"] if invoice else None,
                statement_status=invoice["statement_status"] if invoice else None,
            )
        )
    for row in con.execute(
        "SELECT i.id,a.name FROM invoice i JOIN account a ON a.id=i.account_id"
        " WHERE a.currency='BRL' AND (i.due_on BETWEEN ? AND ? OR i.competence_month=?)"
        " ORDER BY i.due_on,i.id",
        (first.isoformat(), last.isoformat(), month),
    ):
        document = get_invoice(con, row["id"])
        dues.append(
            CalendarDue(
                date=document.due_on,
                name=f"Fatura do {row['name']}",
                kind="invoice",
                amount_cents=document.informed_total_cents,
                status=document.payment_status,
                invoice_id=document.id,
                provisional=document.statement_status == "aberta",
            )
        )
    return CalendarOut(
        month=month,
        today=now,
        leading_empty=first.weekday(),
        trailing_empty=(-(first.weekday() + count)) % 7,
        days=days,
        cycles=cycles,
        dues=sorted(dues, key=lambda due: due.date),
        fixed_bills=bills,
        total_spent_cents=safe_cents(sum(day.spent_cents for day in days)),
        pending_count=pending_count,
        heat_cuts_cents=cuts,
    )
