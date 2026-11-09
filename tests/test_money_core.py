from datetime import date
from decimal import Decimal

import pytest

from core.money.cents import JS_SAFE_MAX, competence_month, ensure_cents, infer_exchange_rate
from core.money.consolidation import FlowEntry, MonthTotals, month_totals
from core.money.types import ReviewState, TransactionKind

# Apêndice do brief (26/10/2026): saídas de outubro por categoria, em centavos.
OUTUBRO_SAIDAS = {
    "Moradia": 320000,
    "Mercado": 148022,
    "Restaurantes": 81240,
    "Transporte": 64000,
    "Assinaturas": 21470,
    "Lazer": 38990,
    "Saúde": 52000,
    "Casa e manutenção": 112313,
    "Educação": 89000,
    "Presentes": 60000,
}
OUTUBRO_ENTRADAS = 1_240_000
FATURA = 431_280


def despesa(cents: int, state: ReviewState = ReviewState.revisado) -> FlowEntry:
    return FlowEntry(kind=TransactionKind.despesa, amount_cents=-cents, review_state=state)


def outubro() -> list[FlowEntry]:
    entries = [despesa(cents) for cents in OUTUBRO_SAIDAS.values()]
    entries.append(
        FlowEntry(
            kind=TransactionKind.receita,
            amount_cents=OUTUBRO_ENTRADAS,
            review_state=ReviewState.revisado,
        )
    )
    return entries


def test_october_fixture_matches_the_appendix():
    assert sum(OUTUBRO_SAIDAS.values()) == 987_035
    totals = month_totals(outubro())
    assert totals == MonthTotals(
        entradas_cents=1_240_000,
        saidas_cents=987_035,
        fluxo_cents=252_965,
        entradas_pendentes_cents=0,
        saidas_pendentes_cents=0,
    )


def test_invoice_payment_as_transfer_does_not_change_outflows():
    entries = outubro() + [
        FlowEntry(TransactionKind.transferencia, -FATURA, ReviewState.revisado),
        FlowEntry(TransactionKind.transferencia, FATURA, ReviewState.revisado),
    ]
    totals = month_totals(entries)
    assert totals.saidas_cents == 987_035
    assert totals.entradas_cents == 1_240_000
    assert totals.fluxo_cents == 252_965
    # Regressão obrigatória (03 §5.6): somar a fatura de novo daria R$14.183,15 e fluxo negativo.
    assert totals.saidas_cents != 1_418_315
    assert totals.fluxo_cents != -178_315


def test_invoice_payment_with_only_one_leg_observed_is_still_not_an_expense():
    entries = outubro() + [FlowEntry(TransactionKind.transferencia, -FATURA, ReviewState.revisado)]
    assert month_totals(entries).saidas_cents == 987_035


def test_own_transfer_is_never_income():
    entries = outubro() + [
        FlowEntry(TransactionKind.transferencia, -50_000, ReviewState.revisado),
        FlowEntry(TransactionKind.transferencia, 50_000, ReviewState.revisado),
    ]
    assert month_totals(entries).entradas_cents == 1_240_000


def test_reversal_reduces_expense_without_adding_income():
    entries = outubro() + [FlowEntry(TransactionKind.estorno, 5_000, ReviewState.revisado)]
    totals = month_totals(entries)
    assert totals.saidas_cents == 982_035
    assert totals.entradas_cents == 1_240_000


def test_foreign_purchase_and_separate_iof_are_counted_once_each():
    entries = outubro() + [despesa(10_915), despesa(437)]
    assert month_totals(entries).saidas_cents == 987_035 + 10_915 + 437


def test_pending_rows_stay_out_of_confirmed_totals():
    entries = outubro() + [
        despesa(3_800, ReviewState.pendente),
        FlowEntry(TransactionKind.receita, 10_000, ReviewState.pendente),
    ]
    totals = month_totals(entries)
    assert totals.saidas_cents == 987_035
    assert totals.entradas_cents == 1_240_000
    assert totals.saidas_pendentes_cents == 3_800
    assert totals.entradas_pendentes_cents == 10_000


def test_voided_rows_are_excluded():
    entries = outubro() + [
        FlowEntry(TransactionKind.despesa, -99_900, ReviewState.revisado, voided=True)
    ]
    assert month_totals(entries).saidas_cents == 987_035


def test_opening_balance_is_not_part_of_the_flow():
    assert month_totals([]) == MonthTotals(0, 0, 0, 0, 0)


def test_infer_exchange_rate_marks_steamgames_quotient():
    rate = infer_exchange_rate(amount_cents=-10_915, original_minor_units=1_999, original_scale=2)
    assert rate == Decimal("5.460230115")
    assert str(rate) == "5.460230115"
    with pytest.raises(ValueError):
        infer_exchange_rate(amount_cents=-10_915, original_minor_units=0, original_scale=2)


@pytest.mark.parametrize("value", [10.5, 109.0, "10915", True, None, Decimal("1")])
def test_ensure_cents_refuses_anything_but_int(value):
    with pytest.raises(TypeError):
        ensure_cents(value)


def test_ensure_cents_limits_to_the_javascript_exact_range():
    assert ensure_cents(-10_915) == -10_915
    assert ensure_cents(JS_SAFE_MAX) == JS_SAFE_MAX
    with pytest.raises(ValueError):
        ensure_cents(JS_SAFE_MAX + 1)
    with pytest.raises(ValueError):
        ensure_cents(-JS_SAFE_MAX - 1)


def test_competence_month_is_civil_month_of_the_date():
    assert competence_month(date(2026, 10, 24)) == "2026-10"
    assert competence_month(date(2026, 1, 1)) == "2026-01"


@pytest.mark.parametrize(
    ("posted_on", "closing_day", "expected"),
    [
        (date(2026, 10, 24), 24, "2026-10"),
        (date(2026, 10, 27), 24, "2026-11"),
        (date(2026, 12, 27), 24, "2027-01"),
        # Fechamento depois do último dia do mês vale no último dia.
        (date(2026, 2, 28), 31, "2026-02"),
        (date(2026, 10, 27), None, "2026-10"),
    ],
)
def test_card_competence_follows_the_invoice_closing_day(posted_on, closing_day, expected):
    from core.money.cents import card_competence_month

    assert card_competence_month(posted_on, closing_day) == expected
