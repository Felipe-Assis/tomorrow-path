from datetime import date

import pytest
from pydantic import ValidationError

from app.models.money import (
    AccountIn,
    AccountPatch,
    CategoryIn,
    CategoryPatch,
    TransactionIn,
    TransactionPatch,
)
from core.money.cents import JS_SAFE_MAX

STEAM = {
    "account_id": 1,
    "posted_on": "2026-10-20",
    "amount_cents": -10915,
    "kind": "despesa",
    "description": "STEAMGAMES.COM",
    "original_currency": "USD",
    "original_minor_units": 1999,
    "original_scale": 2,
}


@pytest.mark.parametrize("amount", [-109.15, -10915.0, "-10915", True, None, JS_SAFE_MAX + 1])
def test_transaction_refuses_anything_but_exact_integer_cents(amount):
    with pytest.raises(ValidationError):
        TransactionIn(**{**STEAM, "amount_cents": amount})


def test_transaction_keeps_the_document_values():
    row = TransactionIn(**STEAM)
    assert (row.amount_cents, row.original_minor_units, row.original_scale) == (-10915, 1999, 2)
    assert row.posted_on == date(2026, 10, 20)


@pytest.mark.parametrize(
    ("amount", "kind"),
    [(10915, "despesa"), (-100, "receita"), (-100, "estorno"), (0, "transferencia")],
)
def test_transaction_sign_must_follow_kind(amount, kind):
    with pytest.raises(ValidationError):
        TransactionIn(**{**STEAM, "amount_cents": amount, "kind": kind})


def test_transaction_refuses_partial_foreign_currency_or_bad_rate():
    with pytest.raises(ValidationError):
        TransactionIn(**{**STEAM, "original_scale": None})
    with pytest.raises(ValidationError):
        TransactionIn(**{**STEAM, "exchange_rate_decimal": "5,46"})
    assert TransactionIn(**{**STEAM, "exchange_rate_decimal": "5.46"}).exchange_rate_decimal == (
        "5.46"
    )


def test_transaction_refuses_unknown_fields_and_float_iof():
    with pytest.raises(ValidationError):
        TransactionIn(**{**STEAM, "valor": 1})
    with pytest.raises(ValidationError):
        TransactionIn(**{**STEAM, "iof_cents": 4.37, "iof_mode": "included"})
    with pytest.raises(ValidationError):
        TransactionPatch(expected_revision=1, category_id=2.0)


def test_account_accepts_investment_in_usd_with_custodian_only():
    account = AccountIn(
        name="Inter EUA",
        kind="investimento",
        currency="USD",
        custodian="DriveWealth",
        opening_date="2026-01-01",
    )
    assert account.opening_balance_cents == 0
    with pytest.raises(ValidationError):
        AccountIn(name="Euro", kind="corrente", currency="EUR", opening_date="2026-01-01")
    with pytest.raises(ValidationError):
        AccountIn(
            name="Meio", kind="corrente", opening_balance_cents=0.5, opening_date="2026-01-01"
        )
    with pytest.raises(ValidationError):
        AccountIn(name="Dia", kind="cartao", closing_day=32, opening_date="2026-01-01")


def test_category_type_is_closed():
    assert CategoryIn(name="Taxas", type="despesa").parent_id is None
    with pytest.raises(ValidationError):
        CategoryIn(name="Taxas", type="gasto")
    with pytest.raises(ValidationError):
        CategoryIn(name="", type="despesa")


@pytest.mark.parametrize(
    "rate",
    [
        "NaN",
        "Infinity",
        "-Infinity",
        "-5",
        "0",
        "0.0",
        "5e0",
        "5E0",
        "5_46",
        " 5.46",
        "5.",
        "5.46\n",
    ],
)
def test_exchange_rate_must_be_a_positive_finite_plain_decimal(rate):
    with pytest.raises(ValidationError):
        TransactionIn(**{**STEAM, "exchange_rate_decimal": rate})


def test_exchange_rate_requires_an_original_currency():
    domestic = {k: v for k, v in STEAM.items() if not k.startswith("original_")}
    assert TransactionIn(**domestic).exchange_rate_decimal is None
    with pytest.raises(ValidationError):
        TransactionIn(**{**domestic, "exchange_rate_decimal": "5.46"})


@pytest.mark.parametrize(
    ("model", "field"),
    [
        (AccountPatch, "name"),
        (AccountPatch, "kind"),
        (AccountPatch, "currency"),
        (AccountPatch, "opening_balance_cents"),
        (AccountPatch, "opening_date"),
        (CategoryPatch, "name"),
        (TransactionPatch, "review_state"),
    ],
)
def test_patch_refuses_explicit_null_on_a_required_column(model, field):
    with pytest.raises(ValidationError):
        model(expected_revision=1, **{field: None})
    assert model(expected_revision=1).model_fields_set == {"expected_revision"}


def test_patch_still_clears_optional_columns_with_null():
    assert AccountPatch(expected_revision=1, institution=None).model_fields_set == {
        "expected_revision",
        "institution",
    }
    assert CategoryPatch(expected_revision=1, parent_id=None).parent_id is None
    assert TransactionPatch(expected_revision=1, category_id=None).category_id is None
