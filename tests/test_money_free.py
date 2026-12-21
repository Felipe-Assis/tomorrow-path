"""D-13/C-10: livre de verdade e quanto cabe por dia, com dados sintéticos."""

from contextlib import closing
from datetime import date

import pytest
from fastapi import HTTPException

from app.db import get_conn
from app.models.money import TransactionIn
from app.routers.time_habits import get_today
from app.services.money.accounts import (
    checking_balances_on,
    get_account,
    list_accounts,
    opening_preview,
)
from app.services.money.free import free_today
from app.services.money.installments import list_installments
from app.services.money.invoices import get_invoice
from app.services.money.transactions import create_transaction
from core.money.cents import JS_SAFE_MAX
from core.money.types import TransactionKind
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
DAY = date(2026, 11, 9)


@pytest.fixture
def con(db_path):
    with closing(get_conn(db_path)) as con:
        yield con


def account(con, kind="corrente", opening=0, currency="BRL", archived=None, opened="2026-01-01"):
    days = (24, 1) if kind == "cartao" else (None, None)
    return con.execute(
        "INSERT INTO account(name,kind,currency,opening_balance_cents,opening_date,closing_day,"
        "due_day,archived_at) VALUES('Conta',?,?,?,?,?,?,?)",
        (kind, currency, opening, opened, *days, archived),
    ).lastrowid


def entry(
    con, account_id, amount, *, kind="despesa", invoice=None, month="2026-11", key="k", day=5
):
    return con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,review_state,source,content_key,invoice_id)"
        " VALUES(?,?,?,?,?,'SINTETICO','SINTETICO','revisado','manual',?,?)",
        (account_id, f"{month}-{day:02d}", month, amount, kind, key, invoice),
    ).lastrowid


def repeated_large_entries(con, account_id, amount, kind):
    # 1.025 valores individualmente válidos excedem o acumulador inteiro do SQLite.
    for index in range(1025):
        entry(con, account_id, amount, kind=kind, key=f"{kind}-{index}")


def invoice(con, card, month, due, total=None):
    return con.execute(
        "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,informed_total_cents,"
        "statement_status) VALUES(?,?,?,?,?,'fechada')",
        (card, month, f"{month}-01", due, total),
    ).lastrowid


def parcel(con, card, month, cents, number=1):
    purchase = con.execute(
        "INSERT INTO installment_purchase(account_id,description,total_count,quality)"
        " VALUES(?,'COMPRA SINTETICA',3,'informado')",
        (card,),
    ).lastrowid
    con.execute(
        "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,quality,"
        "state) VALUES(?,?,?,?,'informado','prevista')",
        (purchase, number, month, cents),
    )
    return purchase


def test_without_checking_account_there_is_no_number(con):
    account(con, "cartao")
    account(con, "investimento", opening=500000)
    account(con, "corrente", opening=500000, currency="USD")
    account(con, "corrente", opening=500000, archived="2026-02-01T00:00:00Z")
    assert free_today(con, DAY) is None


def test_checking_balance_divided_by_days_left_rounds_down(con):
    checking = account(con, opening=100000)
    entry(con, checking, -20000)
    account(con, "investimento", opening=900000)
    account(con, "carteira", opening=900000)
    result = free_today(con, DAY)
    assert result is not None
    # 09/11 a 30/11, inclusive: 22 dias; 80.000 ÷ 22 = 3.636,36… fica 3.636.
    assert (result.free_cents, result.days_left, result.until_day) == (80000, 22, 30)
    assert result.per_day_cents == 3636
    assert (result.accounts_cents, result.invoices_cents, result.installments_cents) == (
        80000,
        0,
        0,
    )


def test_checking_account_without_opening_yet_is_left_out(con):
    account(con, opening=500000, opened="2026-11-10")
    assert free_today(con, DAY) is None


def test_checking_uses_day_cutoff_and_preserves_account_balance(con):
    checking = account(con, opening=100000, opened="2026-11-09")
    account(con, opening=500000, opened="2026-11-10")
    entry(con, checking, -1000, day=8, key="antes-da-abertura")
    entry(con, checking, -20000, day=9, key="hoje")
    entry(con, checking, 60000, kind="receita", day=10, key="amanha")
    entry(con, checking, -5000, day=10, key="debito-amanha")
    result = free_today(con, DAY)
    assert result is not None
    assert result.accounts_cents == result.free_cents == 80000
    view = get_account(con, checking)
    assert (view.balance_cents, view.balance_as_of) == (135000, date(2026, 11, 10))


def test_compensated_checking_balance_preserves_one_cent(con):
    regular = account(con)
    checking = account(con)
    repeated_large_entries(con, checking, -JS_SAFE_MAX, "despesa")
    repeated_large_entries(con, checking, JS_SAFE_MAX, "estorno")
    entry(con, checking, 1, kind="estorno", key="centavo")

    view = get_account(con, checking)
    assert (view.balance_cents, view.balance_as_of) == (1, date(2026, 11, 5))
    assert [(item.id, item.balance_cents) for item in list_accounts(con)] == [
        (regular, 0),
        (checking, 1),
    ]
    assert sorted(checking_balances_on(con, DAY)) == [0, 1]
    result = free_today(con, DAY)
    assert result is not None
    assert result.accounts_cents == result.free_cents == 1


def test_opening_preview_sums_compensated_history_before_opening(con):
    checking = account(con, opened="2026-11-06")
    repeated_large_entries(con, checking, JS_SAFE_MAX, "estorno")
    repeated_large_entries(con, checking, -JS_SAFE_MAX, "despesa")
    entry(con, checking, -1, key="centavo")

    preview = opening_preview(con, checking, date(2026, 11, 5))
    assert (preview.transactions_count, preview.transactions_sum_cents) == (2051, -1)
    assert preview.opening_balance_cents == 1


def test_genuinely_out_of_range_totals_keep_the_api_error(con):
    checking = account(con)
    repeated_large_entries(con, checking, -JS_SAFE_MAX, "despesa")

    with pytest.raises(HTTPException) as balance:
        get_account(con, checking)
    with pytest.raises(HTTPException) as cash:
        free_today(con, DAY)
    con.execute("UPDATE account SET opening_date = '2026-11-06' WHERE id = ?", (checking,))
    with pytest.raises(HTTPException) as preview:
        opening_preview(con, checking, date(2026, 11, 5))

    for error, message in (
        (balance, "Saldo fora da faixa suportada."),
        (cash, "Total fora da faixa suportada."),
        (preview, "Saldo fora da faixa suportada."),
    ):
        assert error.value.status_code == 422
        assert error.value.detail == {"code": "out_of_range", "message": message}


@pytest.mark.parametrize(
    ("out_day", "in_day", "balance", "remaining"),
    [
        (10, None, 100000, 50000),
        (None, 10, 100000, 50000),
        (9, 10, 80000, 30000),
        (10, 9, 100000, 50000),
    ],
    ids=["future-debit", "future-credit", "debit-first", "credit-first"],
)
def test_invoice_payment_uses_observed_posting_date(con, out_day, in_day, balance, remaining):
    checking = account(con, opening=100000)
    card = account(con, "cartao")
    bill = invoice(con, card, "2026-10", "2026-10-30", total=50000)
    out = entry(con, checking, -20000, kind="transferencia", day=out_day) if out_day else None
    inc = entry(con, card, 20000, kind="transferencia", day=in_day) if in_day else None
    con.execute(
        "INSERT INTO transfer(from_account_id,to_account_id,amount_cents,out_transaction_id,"
        "in_transaction_id,invoice_id,kind,state) VALUES(?,?,20000,?,?,?,'pagamento_fatura',"
        "'confirmada')",
        (checking, card, out, inc, bill),
    )
    assert get_invoice(con, bill).paid_cents == 20000
    result = free_today(con, DAY)
    assert result is not None
    assert (result.accounts_cents, result.invoices_cents) == (balance, remaining)
    assert result.free_cents == 50000


@pytest.mark.parametrize("attached", [False, True], ids=["loose", "invoice-without-total"])
def test_only_card_items_posted_through_today_change_known_debt(con, attached):
    account(con, opening=100000)
    card = account(con, "cartao")
    bill = invoice(con, card, "2026-11", "2026-11-20") if attached else None
    entry(con, card, -25000, invoice=bill, day=9, key="compra-conhecida")
    entry(con, card, 25000, kind="estorno", invoice=bill, day=10, key="estorno-futuro")
    entry(con, card, -5000, invoice=bill, day=10, key="compra-futura")
    result = free_today(con, DAY)
    assert result is not None
    assert (result.invoices_cents, result.free_cents) == (25000, 75000)
    if bill is not None:
        assert get_invoice(con, bill).items_total_cents == 5000


def test_installment_moves_from_forecast_to_invoice_on_posting_date(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    purchase = parcel(con, card, "2026-11", 12000)
    item = con.execute("SELECT id FROM installment WHERE purchase_id=?", (purchase,)).fetchone()[0]
    bill = invoice(con, card, "2026-11", "2026-11-30")
    original = free_today(con, DAY)
    assert original is not None and original.installments_cents == 12000
    posting_day = date(2026, 11, 10)
    create_transaction(
        con,
        TransactionIn(
            account_id=card,
            posted_on=posting_day,
            amount_cents=-17000,
            kind=TransactionKind.despesa,
            description="Parcela sintética",
            invoice_id=bill,
            installment_id=item,
        ),
    )
    today = free_today(con, DAY)
    on_posting = free_today(con, posting_day)
    assert today is not None and on_posting is not None
    assert (today.invoices_cents, today.installments_cents, today.free_cents) == (
        0,
        17000,
        83000,
    )
    assert (on_posting.invoices_cents, on_posting.installments_cents, on_posting.free_cents) == (
        17000,
        0,
        83000,
    )


def test_open_invoices_due_this_month_and_overdue_are_subtracted(con):
    checking = account(con, opening=200000)
    card = account(con, "cartao")
    paid_partly = invoice(con, card, "2026-10", "2026-11-15", total=50000)
    out = entry(con, checking, -20000, kind="transferencia", key="out")
    con.execute(
        "INSERT INTO transfer(from_account_id,to_account_id,amount_cents,out_transaction_id,"
        "invoice_id,kind,state) VALUES(?,?,20000,?,?,'pagamento_fatura','confirmada')",
        (checking, card, out, paid_partly),
    )
    invoice(con, card, "2026-09", "2026-10-01", total=7000)  # vencida e não paga
    invoice(con, card, "2026-11", "2026-12-01", total=99000)  # vence no mês que vem
    no_total = invoice(con, card, "2026-08", "2026-11-20")
    entry(con, card, -3000, invoice=no_total, month="2026-08", key="item")
    old_no_total = invoice(con, card, "2026-07", "2026-08-01")
    entry(con, card, -4000, invoice=old_no_total, month="2026-07", key="old")
    result = free_today(con, DAY)
    assert result is not None
    # 30.000 do restante + 7.000 vencida + 3.000 lançados sem total.
    assert result.invoices_cents == 40000
    assert result.free_cents == 180000 - 40000


def test_month_installments_without_invoice_are_subtracted_once(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    parcel(con, card, "2026-11", 12000)
    parcel(con, card, "2026-12", 5000, number=2)
    other_card = account(con, "cartao")
    parcel(con, other_card, "2026-11", 8000)
    # A fatura de novembro do outro cartão já carrega a parcela; vence em dezembro.
    invoice(con, other_card, "2026-11", "2026-12-01", total=8000)
    result = free_today(con, DAY)
    assert result is not None
    assert result.installments_cents == 12000
    assert result.free_cents == 88000


def test_empty_invoice_does_not_erase_the_month_installment(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    parcel(con, card, "2026-11", 12000)
    invoice(con, card, "2026-11", "2026-11-30")
    result = free_today(con, DAY)
    assert result is not None
    assert result.free_cents == 88000


def test_reviewed_installment_without_invoice_still_counts(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    purchase = parcel(con, card, "2026-11", 12000)
    item = con.execute("SELECT id FROM installment WHERE purchase_id=?", (purchase,)).fetchone()[0]
    transaction = entry(con, card, -12000, key="parcela")
    con.execute("UPDATE [transaction] SET installment_id=? WHERE id=?", (item, transaction))
    result = free_today(con, DAY)
    assert result is not None
    assert result.free_cents == 88000


def test_invoice_linked_installment_is_not_counted_twice(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    purchase = parcel(con, card, "2026-11", 12000)
    item = con.execute("SELECT id FROM installment WHERE purchase_id=?", (purchase,)).fetchone()[0]
    bill = invoice(con, card, "2026-11", "2026-11-30")
    transaction = entry(con, card, -12000, invoice=bill, key="parcela")
    con.execute("UPDATE [transaction] SET installment_id=? WHERE id=?", (item, transaction))
    result = free_today(con, DAY)
    assert result is not None
    assert (result.invoices_cents, result.installments_cents) == (12000, 0)


def test_invoice_without_total_keeps_counting_after_due_day_this_month(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    bill = invoice(con, card, "2026-10", "2026-11-09")
    entry(con, card, -3000, invoice=bill, month="2026-10", key="item")
    on_due = free_today(con, DAY)
    after = free_today(con, date(2026, 11, 10))
    assert on_due is not None and after is not None
    assert (on_due.invoices_cents, after.invoices_cents) == (3000, 3000)


def test_card_spending_without_invoice_this_month_counts(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    entry(con, card, -25000, key="compra")
    entry(con, card, -9000, month="2026-10", key="antiga")
    result = free_today(con, DAY)
    assert result is not None
    assert result.invoices_cents == 25000


def test_compensated_card_spending_without_invoice_preserves_one_cent(con):
    account(con, opening=10)
    card = account(con, "cartao")
    repeated_large_entries(con, card, -JS_SAFE_MAX, "despesa")
    repeated_large_entries(con, card, JS_SAFE_MAX, "estorno")
    entry(con, card, -1, key="centavo")

    result = free_today(con, DAY)
    assert result is not None
    assert (result.invoices_cents, result.free_cents) == (1, 9)


def test_refund_gives_card_spending_back_and_usd_card_stays_out(con):
    account(con, opening=100000)
    card = account(con, "cartao")
    entry(con, card, -25000, key="compra")
    entry(con, card, 25000, kind="estorno", key="volta")
    dollars = account(con, "cartao", currency="USD")
    entry(con, dollars, -25000, key="dolar")
    result = free_today(con, DAY)
    assert result is not None
    assert result.invoices_cents == 0


@pytest.mark.parametrize("informed", [False, True], ids=["without-total", "with-total"])
def test_free_counts_converted_purchase_on_brl_card_and_excludes_usd_invoice(con, informed):
    account(con, opening=100000)
    brl_card = account(con, "cartao")
    brl_bill = invoice(con, brl_card, "2026-11", "2026-11-30")
    purchase = entry(con, brl_card, -12500, invoice=brl_bill)
    con.execute(
        "UPDATE [transaction] SET original_currency='USD', original_minor_units=2500,"
        " original_scale=2, exchange_rate_decimal='5' WHERE id=?",
        (purchase,),
    )
    usd_card = account(con, "cartao", currency="USD")
    usd_bill = invoice(con, usd_card, "2026-11", "2026-11-30", total=6000 if informed else None)
    entry(con, usd_card, -6000, invoice=usd_bill)

    result = free_today(con, DAY)
    assert result is not None
    assert (result.invoices_cents, result.free_cents) == (12500, 87500)
    assert get_invoice(con, usd_bill).items_total_cents == 6000


def test_free_counts_brl_card_installment_and_excludes_usd_installment(con):
    account(con, opening=100000)
    brl_card = account(con, "cartao")
    usd_card = account(con, "cartao", currency="USD")
    parcel(con, brl_card, "2026-11", 12000)
    parcel(con, usd_card, "2026-11", 5000)

    result = free_today(con, DAY)
    assert result is not None
    assert (result.installments_cents, result.free_cents) == (12000, 88000)
    installments = list_installments(con, "2026-11", "2026-11")
    assert [item.obligation_cents for item in installments] == [12000, 5000]


def test_non_positive_free_has_no_per_day(con):
    account(con, opening=10000)
    card = account(con, "cartao")
    invoice(con, card, "2026-10", "2026-11-15", total=22000)
    result = free_today(con, DAY)
    assert result is not None
    assert (result.free_cents, result.per_day_cents) == (-12000, None)
    con.execute("UPDATE invoice SET informed_total_cents=10000")
    assert free_today(con, DAY).per_day_cents is None  # type: ignore[union-attr]


def test_month_turning(con):
    account(con, opening=310000)
    card = account(con, "cartao")
    invoice(con, card, "2026-11", "2026-12-01", total=31000)
    parcel(con, card, "2026-12", 6200)
    last_day = free_today(con, date(2026, 11, 30))
    assert last_day is not None
    assert (last_day.days_left, last_day.until_day, last_day.free_cents) == (1, 30, 310000)
    assert last_day.per_day_cents == 310000
    first_day = free_today(con, date(2026, 12, 1))
    assert first_day is not None
    assert (first_day.days_left, first_day.until_day) == (31, 31)
    assert (first_day.invoices_cents, first_day.installments_cents) == (31000, 6200)
    assert first_day.free_cents == 310000 - 31000 - 6200
    assert first_day.per_day_cents == (310000 - 31000 - 6200) // 31


def test_endpoint_and_today_payload_share_the_number(client, db_path):
    client.app.dependency_overrides[get_today] = lambda: DAY
    assert client.get("/api/money/free-today").json() is None
    assert client.get("/api/rituals/today").json()["free_today"] is None
    with closing(get_conn(db_path)) as con:
        account(con, opening=44000)
        con.commit()
    alone = client.get("/api/money/free-today").json()
    assert alone["free_cents"] == 44000
    assert alone["per_day_cents"] == 2000
    assert client.get("/api/rituals/today").json()["free_today"] == alone
