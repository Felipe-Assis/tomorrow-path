"""Totais em BRL pela conta, com cobertura e histórico em todas as moedas."""

from contextlib import closing
from datetime import date

import pytest
from fastapi import HTTPException

from app.db import get_conn
from app.models.money_limits import FlowOut, LimitIn
from app.services.money.limits import month_limits, set_limit
from app.services.rituals import month, year
from tests.test_money_api import db_path as money_db_path
from tests.year_ledger import add

db_path = money_db_path
TODAY = date(2026, 11, 1)
MONTH = "2026-10"


@pytest.fixture
def con(db_path, monkeypatch):
    monkeypatch.setattr(month, "_today", lambda: TODAY)
    monkeypatch.setattr(year, "_providers", {})
    with closing(get_conn(db_path)) as con:
        yield con


def account(con, currency, *, kind="corrente"):
    return con.execute(
        "INSERT INTO account(name,kind,currency,opening_date,closing_day,due_day)"
        " VALUES(?,?,?,'2025-01-01',?,?)",
        (
            f"Conta fictícia {currency}",
            kind,
            currency,
            24 if kind == "cartao" else None,
            1 if kind == "cartao" else None,
        ),
    ).lastrowid


def category(con, name, kind="despesa", parent=None):
    return con.execute(
        "INSERT INTO category(name,type,parent_id) VALUES(?,?,?)", (name, kind, parent)
    ).lastrowid


def review(con, period, accounts, *, invoices=(), revision=0):
    return month.review_month(
        con,
        period,
        month.MonthReviewIn(
            expected_revision=revision, account_ids=list(accounts), invoice_ids=list(invoices)
        ),
    )


def test_limits_and_new_closing_use_document_brl_and_keep_usd_pending_and_coverage(con):
    with con:
        brl = account(con, "BRL", kind="cartao")
        usd = account(con, "USD", kind="cartao")
        parent = category(con, "Compras de teste")
        child = category(con, "Jogos de teste", parent=parent)
        income = category(con, "Renda de teste", "receita")
        invoice = con.execute(
            "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,"
            "informed_total_cents,statement_status) VALUES(?,?,'2026-10-24',"
            "'2026-11-01',2000,'fechada')",
            (usd, MONTH),
        ).lastrowid
        purchase = add(
            con,
            MONTH,
            28,
            -4000,
            text="JOGO IMPORTADO",
            category=child,
            account_id=brl,
            posted_on="2026-09-28",
            original_currency="USD",
            original_minor_units=799,
            original_scale=2,
        )
        add(
            con,
            MONTH,
            10,
            500,
            kind="estorno",
            text="REEMBOLSO",
            category=child,
            account_id=brl,
            reversal_of_id=purchase,
        )
        foreign = add(
            con,
            MONTH,
            9,
            -2000,
            text="JOGO EM DÓLAR",
            category=child,
            account_id=usd,
            invoice_id=invoice,
        )
        add(
            con,
            MONTH,
            11,
            200,
            kind="estorno",
            text="REEMBOLSO USD",
            category=child,
            account_id=usd,
            reversal_of_id=foreign,
            invoice_id=invoice,
        )
        foreign_pending = add(
            con,
            MONTH,
            12,
            -3000,
            text="EM REVISÃO",
            category=child,
            account_id=usd,
            state="pendente",
            invoice_id=invoice,
        )
        for owner, cents in ((brl, 10000), (usd, 5000)):
            add(
                con,
                MONTH,
                8,
                cents,
                kind="receita",
                text="CRÉDITO",
                category=income,
                account_id=owner,
            )
        set_limit(con, MONTH, parent, LimitIn(expected_revision=0, limit_cents=5000))

    live = month.get_month(con, MONTH)
    limits = month_limits(con, MONTH)
    assert (
        live.flow
        == limits.flow
        == FlowOut(
            entradas_cents=10000,
            saidas_cents=3500,
            fluxo_cents=6500,
            entradas_pendentes_cents=0,
            saidas_pendentes_cents=0,
        )
    )
    limit = limits.items[0]
    assert (
        limit.spent_cents,
        limit.pending_cents,
        limit.remaining_cents,
        limit.exceeded_cents,
    ) == (3500, 0, 1500, 0)
    assert [(item.category_id, item.flow.saidas_cents) for item in live.categories] == [
        (child, 3500),
        (income, 0),
    ]
    assert [(item.kind, item.transaction_id, item.invoice_id) for item in live.pending] == [
        ("sem_categoria", foreign_pending, None),
        ("fatura_sem_conciliar", None, invoice),
    ]
    assert live.account_ids == [brl, usd]
    assert live.invoice_ids == [invoice]
    with pytest.raises(HTTPException) as exc:
        review(con, MONTH, (brl, usd), invoices=(invoice,))
    assert exc.value.detail["code"] == "month_pending"

    with con:
        con.execute(
            "UPDATE [transaction] SET review_state='revisado' WHERE id=?", (foreign_pending,)
        )
        con.execute("UPDATE invoice SET reconciled_at='2026-10-31' WHERE id=?", (invoice,))
    with pytest.raises(HTTPException) as exc:
        review(con, MONTH, (brl,), invoices=(invoice,))
    assert exc.value.detail["code"] == "month_coverage"
    reviewed = review(con, MONTH, (brl, usd), invoices=(invoice,))
    closed = month.close_month(con, MONTH, reviewed.revision)
    assert closed.state == "fechado"
    assert (closed.flow, closed.categories, closed.limits) == (
        live.flow,
        live.categories,
        live.limits,
    )
    assert [item.id for item in closed.invoices] == [invoice]
    assert [(item.id, item.net_cents) for item in closed.biggest_purchases] == [(purchase, 3500)]
    assert tuple(
        con.execute(
            "SELECT amount_cents,original_currency,original_minor_units"
            " FROM [transaction] WHERE id=?",
            (purchase,),
        ).fetchone()
    ) == (-4000, "USD", 799)


def test_year_filters_live_comparisons_and_details_but_keeps_pending_count(con):
    with con:
        brl, usd = account(con, "BRL"), account(con, "USD")
        expense = category(con, "Mercado de teste")
        income = category(con, "Renda de teste", "receita")
        add(con, "2025-10", 12, -8000, text="MERCADO", category=expense, account_id=brl)
        add(con, "2025-10", 14, -2000, text="MERCADO USD", category=expense, account_id=usd)
        add(con, MONTH, 12, -4000, text="MERCADO", category=expense, account_id=brl)
        add(con, MONTH, 14, -2000, text="MERCADO USD", category=expense, account_id=usd)
        add(
            con,
            "2026-11",
            1,
            10000,
            kind="receita",
            text="SALÁRIO",
            category=income,
            account_id=brl,
        )
        add(
            con,
            "2026-11",
            1,
            -2000,
            text="PENDENTE USD",
            category=expense,
            account_id=usd,
            state="pendente",
        )

    result = year.year_view(con, 2026, TODAY)
    assert [item.saidas_cents for item in result.previous_categories] == [8000]
    assert [item.saidas_cents for item in result.categories] == [4000]
    assert (result.months[9].saidas_cents, result.months[10].saidas_cents) == (4000, 0)
    assert [(place.count, place.saidas_cents) for place in result.details[0].places] == [(1, 4000)]
    assert (result.months[10].spending, result.months[10].pending_count) == ("faltando", 1)


def test_usd_only_month_keeps_activity_without_creating_a_brl_flow(con):
    with con:
        usd = account(con, "USD")
        expense = category(con, "Compras de teste")
        add(con, MONTH, 12, -2000, text="AVULSO USD", category=expense, account_id=usd)
        add(
            con,
            MONTH,
            13,
            -2000,
            text="PENDENTE USD",
            category=expense,
            account_id=usd,
            state="pendente",
        )
    live = month.get_month(con, MONTH)
    assert live.account_ids == [usd]
    assert (live.flow.saidas_cents, live.flow.saidas_pendentes_cents) == (0, 0)
    assert live.categories == []
    annual = year.year_view(con, 2026, TODAY).months[9]
    assert (annual.state, annual.saidas_cents, annual.pending_count) == ("importado", 0, 1)


def test_old_review_requires_review_again_and_closed_snapshot_is_preserved(con, monkeypatch):
    with con:
        usd = account(con, "USD")
        expense = category(con, "Compras de teste")
        for period in ("2026-09", MONTH):
            add(con, period, 12, -2000, text="AVULSO USD", category=expense, account_id=usd)

    snapshot = month._snapshot
    legacy_flow = FlowOut(
        entradas_cents=0,
        saidas_cents=2000,
        fluxo_cents=-2000,
        entradas_pendentes_cents=0,
        saidas_pendentes_cents=0,
    )

    def legacy_snapshot(con, period, accounts, invoices):
        # Materializa o resultado da fórmula antiga, inclusive para o hash da revisão.
        return snapshot(con, period, accounts, invoices).model_copy(
            update={
                "flow": legacy_flow,
                "categories": [month.CategoryTotal(category_id=expense, flow=legacy_flow)],
            }
        )

    with monkeypatch.context() as old:
        old.setattr(month, "_snapshot", legacy_snapshot)
        reviewed = review(con, "2026-09", (usd,))
        month.close_month(con, "2026-09", reviewed.revision)
        old_review = review(con, MONTH, (usd,))
    original = con.execute(
        "SELECT snapshot_json FROM month_close WHERE month='2026-09'"
    ).fetchone()[0]
    history = month.get_month(con, "2026-09")
    assert (history.state, history.flow, history.categories[0].flow) == (
        "fechado",
        legacy_flow,
        legacy_flow,
    )
    annual = year.year_view(con, 2026, TODAY)
    assert annual.months[8].saidas_cents == 2000
    assert annual.months[8].categories[0].saidas_cents == 2000
    with pytest.raises(HTTPException) as exc:
        month.close_month(con, MONTH, old_review.revision)
    assert exc.value.detail["code"] == "month_changed"
    reviewed = review(con, MONTH, (usd,), revision=old_review.revision)
    assert month.close_month(con, MONTH, reviewed.revision).flow.saidas_cents == 0

    reopened = month.reopen_month(con, "2026-09", "Conferir a moeda", history.revision)
    assert reopened.flow.saidas_cents == 0
    reviewed = review(con, "2026-09", (usd,), revision=reopened.revision)
    assert month.close_month(con, "2026-09", reviewed.revision).flow.saidas_cents == 0
    first_event = con.execute(
        "SELECT snapshot_json FROM month_event WHERE month='2026-09' AND to_state='fechado'"
        " ORDER BY id LIMIT 1"
    ).fetchone()[0]
    assert first_event == original


def test_installment_values_in_brl_views_do_not_include_usd_cents(con):
    with con:
        brl, usd = account(con, "BRL"), account(con, "USD")
        expense = category(con, "Compras de teste")
        purchases = {}
        for owner, title, cents in ((brl, "Parcela BRL", 4000), (usd, "Parcela USD", 2000)):
            purchase = con.execute(
                "INSERT INTO installment_purchase(account_id,description,total_count,quality)"
                " VALUES(?,?,2,'informado')",
                (owner, title),
            ).lastrowid
            purchases[owner] = purchase
            con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(?,1,'2026-10',?,'informado','prevista')",
                (purchase, cents),
            )
            last = con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(?,2,'2026-11',?,'informado','lancada')",
                (purchase, cents),
            ).lastrowid
            add(
                con,
                "2026-11",
                1,
                -cents,
                text=title,
                category=expense,
                account_id=owner,
                installment_id=last,
            )

    view = month.get_month(con, MONTH)
    assert [(item.purchase_id, item.obligation_cents) for item in view.installments] == [
        (purchases[brl], 4000),
        (purchases[brl], 4000),
    ]
    annual = year.year_view(con, 2026, TODAY)
    assert [(item.title, item.amount_cents) for item in annual.events] == [
        ("Parcela BRL", 4000),
        ("Parcela USD", None),
    ]
