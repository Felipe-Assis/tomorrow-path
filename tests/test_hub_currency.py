"""Regressões de moeda nas fichas, na revisão e no encaixe de metas."""

import asyncio
import json
from contextlib import closing
from datetime import date, datetime

import pytest
from mcp import Client

from app.db import get_conn, init_db
from app.services.goals.fit import category_costs
from app.services.money.installments import list_installments
from app.services.reviews.inbox import DraftError, review_prompt, validate_draft
from app.services.rituals.month import MonthReviewIn, close_month, get_month, review_month
from app.services.rituals.week import build_sheet
from core.reviews.pending import ReviewPeriod
from core.time.capacity import FUSO
from mcp_server.queries import query
from mcp_server.server import create_server

MONTH = "2026-10"
START = date(2026, 10, 26)
NOW = datetime(2026, 10, 29, 12, tzinfo=FUSO)
CATEGORY = 1000


@pytest.fixture
def conn(tmp_path):
    path = tmp_path / "hub.db"
    init_db(path)
    with closing(get_conn(path)) as con:
        with con:
            con.execute(
                "INSERT INTO account(id,name,kind,currency,opening_date) VALUES"
                " (1,'Cartão em real','cartao','BRL','2026-01-01'),"
                " (2,'Cartão em dólar','cartao','USD','2026-01-01')"
            )
            con.execute(
                "INSERT INTO category(id,name,type) VALUES(?,'Sintética','despesa')", (CATEGORY,)
            )
            con.execute(
                "INSERT INTO monthly_limit(month,category_id,limit_cents) VALUES(?,?,5000)",
                (MONTH, CATEGORY),
            )
        yield con


def entry(con, account, amount, *, category=CATEGORY, state="revisado", original=False):
    return con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,category_id,review_state,source,content_key,"
        "original_currency,original_minor_units,original_scale)"
        " VALUES(?,?,?,?,?,'LOJA TESTE','LOJA TESTE',?,?,'manual','sintetico',?,?,?) RETURNING id",
        (
            account,
            START.isoformat(),
            MONTH,
            amount,
            "despesa" if amount < 0 else "estorno",
            category,
            state,
            "USD" if original else None,
            700 if original else None,
            2 if original else None,
        ),
    ).fetchone()[0]


def installment(con, account, amount):
    purchase = con.execute(
        "INSERT INTO installment_purchase(account_id,description,total_count,quality)"
        " VALUES(?,'Compra sintética',2,'informado') RETURNING id",
        (account,),
    ).fetchone()[0]
    con.execute(
        "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
        "quality,state) VALUES(?,2,?,?,'informado','prevista')",
        (purchase, MONTH, amount),
    )


def add_invoice(con, account, amount):
    return con.execute(
        "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,"
        "statement_status,informed_total_cents,reconciled_at)"
        " VALUES(?,?,'2026-10-28','2026-11-07','fechada',?,?) RETURNING id",
        (account, MONTH, amount, NOW.isoformat()),
    ).fetchone()[0]


@pytest.mark.parametrize("mixed", [True, False], ids=["brl-and-usd", "usd-only"])
def test_brl_aggregates_follow_account_currency_not_original(conn, mixed):
    if mixed:
        entry(conn, 1, -4500, original=True)
        entry(conn, 1, 500)
    entry(conn, 2, -2000)
    pending = entry(conn, 2, -3000, state="pendente")
    expected = 4000 if mixed else 0

    category = query(conn, "gastos_por_categoria", {"mes": MONTH}, NOW)["categorias"][0]
    assert (category["total_cents"], category["pendente_cents"], category["excedido_cents"]) == (
        expected,
        0,
        0,
    )
    sheet = query(conn, "ficha_do_mes", {"mes": MONTH}, NOW)
    assert sheet["fluxo"]["saidas_cents"] == expected
    assert sheet["categorias"] == [category]
    week = build_sheet(conn, START, NOW.date(), None)
    assert (week.spent_cents, week.pending_cents, week.over_limit) == (expected, 0, [])
    assert [item.transaction_id for item in get_month(conn, MONTH).pending] == [pending]


def test_goal_keeps_foreign_coverage_without_adding_native_amounts(conn):
    _, initial_missing, _, _ = category_costs(conn, MONTH)
    entry(conn, 1, -4500, original=True)
    entry(conn, 1, 500)
    entry(conn, 2, -2000)
    entry(conn, 2, -3000, category=None, state="pendente")
    installment(conn, 1, 800)
    installment(conn, 2, 600)

    costs, missing, _, _ = category_costs(conn, MONTH)
    assert missing == [None, *initial_missing]
    relevant = {c.category_id: (c.reviewed_cents, c.installments_cents) for c in costs}
    assert relevant[None] == (0, 800)
    assert relevant[CATEGORY] == (4000, 0)
    assert query(conn, "parcelas_futuras", {}, NOW) == {
        "parcelas": [{"mes": MONTH, "total_cents": 800}]
    }


def draft(period, path, amount):
    return {
        "tipo": period.kind,
        "periodo": period.period,
        "gerado_em": NOW.isoformat(),
        "frases": ["A ficha mostra {{n0}}.", "O período está registrado.", "Confira a ficha."],
        "numeros": [{"ferramenta": "ficha_do_mes", "caminho": path, "valor": amount}],
        "sugestoes": [],
        "modelo": "teste",
    }


def test_review_checks_brl_live_and_frozen_numbers(conn):
    entry(conn, 1, -4000, original=True)
    entry(conn, 2, -2000)
    conn.commit()
    period = ReviewPeriod("mes", MONTH)
    path = "categorias.0.total_cents"

    def verify(amount):
        return validate_draft(draft(period, path, amount), period, conn, today=NOW.date()).frases[0]

    assert verify(4000) == "A ficha mostra R$ 40,00."
    with pytest.raises(DraftError):
        verify(6000)

    reviewed = review_month(
        conn, MONTH, MonthReviewIn(expected_revision=0, account_ids=[1, 2], invoice_ids=[])
    )
    close_month(conn, MONTH, reviewed.revision)
    snapshot = conn.execute("SELECT snapshot_json FROM month_close").fetchone()[0]
    with conn:
        entry(conn, 1, -1000)
    sheet = query(conn, "ficha_do_mes", {"mes": MONTH}, NOW)
    assert sheet["fluxo"]["saidas_cents"] == 4000
    assert sheet["categorias"][0]["total_cents"] == 4000
    assert verify(4000) == "A ficha mostra R$ 40,00."
    with pytest.raises(DraftError):
        verify(5000)
    assert conn.execute("SELECT snapshot_json FROM month_close").fetchone()[0] == snapshot


def test_native_rows_keep_their_amounts_and_currency(conn, tmp_path):
    entry(conn, 1, -4500, original=True)
    entry(conn, 2, -1700)
    installment(conn, 2, 600)
    invoice = add_invoice(conn, 2, 1700)

    conn.execute("UPDATE settings SET mcp_enabled=1")
    conn.commit()

    async def verify_tools():
        async with Client(
            create_server(tmp_path / "hub.db", tmp_path / "logs", now=lambda: NOW)
        ) as client:
            result = await client.call_tool("lancamentos", {"mes": MONTH})
            assert not result.is_error
            brl, usd = result.structured_content["lancamentos"]
            assert (brl["valor_cents"], brl["valor_formatado"]) == (-4500, "-R$ 45,00")
            assert "moeda" not in brl
            assert (usd["valor_cents"], usd["moeda"], usd["valor_formatado"]) == (
                -1700,
                "USD",
                "-US$ 17,00",
            )
            result = await client.call_tool("fatura_atual", {"cartao": "Cartão em dólar"})
            assert not result.is_error
            [card] = result.structured_content["faturas"]
            assert (card["total_cents"], card["moeda"], card["total_formatado"]) == (
                1700,
                "USD",
                "US$ 17,00",
            )
            result = await client.call_tool("ficha_do_mes", {"mes": MONTH})
            assert not result.is_error
            [part] = result.structured_content["parcelas"]
            assert (part["valor_cents"], part["moeda"], part["valor_formatado"]) == (
                600,
                "USD",
                "US$ 6,00",
            )

    asyncio.run(verify_tools())

    period = ReviewPeriod("fatura", str(invoice))
    data = draft(period, "faturas.0.total_cents", 1700)
    assert validate_draft(data, period, conn, today=NOW.date()).frases[0] == (
        "A ficha mostra US$ 17,00."
    )


@pytest.mark.parametrize("legacy", [True, False], ids=["account-currency", "saved-currency"])
def test_closed_sheet_keeps_frozen_rows_and_marks_live_invoice(conn, tmp_path, legacy):
    live_id = add_invoice(conn, 1, 1700)
    saved_id = add_invoice(conn, 2, 1700)
    conn.execute(
        "INSERT INTO account(id,name,kind,currency,opening_date)"
        " VALUES(3,'Outro cartão sintético','cartao','USD','2026-01-01')"
    )
    installment(conn, 3, 600)
    installment(conn, 1, 800)
    snapshot = get_month(conn, MONTH).model_dump(mode="json")
    snapshot["invoice_ids"] = [saved_id]
    snapshot["invoices"] = [item for item in snapshot["invoices"] if item["id"] == saved_id]
    if legacy:
        snapshot["invoices"][0].pop("currency", None)
    else:
        snapshot["invoices"][0]["currency"] = "USD"
    # Um fechamento antigo também podia guardar parcelas em moeda nativa.
    snapshot["installments"] = [
        item.model_dump(mode="json") for item in list_installments(conn, MONTH, MONTH)
    ]
    encoded = json.dumps(snapshot)
    with conn:
        conn.execute(
            "INSERT INTO month_close(month,state,snapshot_json) VALUES(?,'fechado',?)",
            (MONTH, encoded),
        )
        if not legacy:
            # Divergência sintética para provar que a moeda gravada tem precedência.
            conn.execute("UPDATE account SET currency='BRL' WHERE id=2")
        conn.execute("UPDATE invoice SET informed_total_cents=1900 WHERE id=?", (saved_id,))
        conn.execute("UPDATE installment SET expected_amount_cents=900")
        conn.execute("UPDATE settings SET mcp_enabled=1")

    async def verify_tool():
        async with Client(
            create_server(tmp_path / "hub.db", tmp_path / "logs", now=lambda: NOW)
        ) as client:
            result = await client.call_tool("ficha_do_mes", {"mes": MONTH})
            assert not result.is_error
            frozen, live = result.structured_content["faturas"]
            assert (frozen["total_cents"], frozen["total_formatado"], frozen["moeda"]) == (
                1700,
                "US$ 17,00",
                "USD",
            )
            assert "fora_do_fechamento" not in frozen
            assert live["fora_do_fechamento"] is True
            assert live["total_formatado"] == "R$ 17,00"
            assert "id" not in live and "account_id" not in frozen
            assert [item["valor_formatado"] for item in result.structured_content["parcelas"]] == [
                "US$ 6,00",
                "R$ 8,00",
            ]

    asyncio.run(verify_tool())

    def verify(period, path, amount):
        return validate_draft(draft(period, path, amount), period, conn, today=NOW.date()).frases[0]

    month = ReviewPeriod("mes", MONTH)
    live_invoice = ReviewPeriod("fatura", str(live_id))
    saved_invoice = ReviewPeriod("fatura", str(saved_id))
    assert verify(month, "faturas.0.total_cents", 1700) == "A ficha mostra US$ 17,00."
    assert verify(month, "parcelas.0.valor_cents", 600) == "A ficha mostra US$ 6,00."
    assert verify(live_invoice, "faturas.1.total_cents", 1700) == "A ficha mostra R$ 17,00."
    assert verify(saved_invoice, "faturas.0.total_cents", 1700) == "A ficha mostra US$ 17,00."
    with pytest.raises(DraftError):
        verify(month, "faturas.1.total_cents", 1700)
    with pytest.raises(DraftError):
        verify(live_invoice, "faturas.0.total_cents", 1700)
    assert "faturas.1" in review_prompt(live_invoice, tmp_path / "hub.db")
    assert "faturas.0" in review_prompt(saved_invoice, tmp_path / "hub.db")
    assert conn.execute("SELECT snapshot_json FROM month_close").fetchone()[0] == encoded
