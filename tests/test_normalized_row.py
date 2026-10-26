import dataclasses
from datetime import date
from decimal import Decimal

import pytest

from core.imports.normalized import (
    CONTENT_KEY_VERSION,
    NormalizedRow,
    content_key,
    effective_exchange_rate,
    normalize_description,
)
from core.money.types import ExchangeRateSource, TransactionKind


def steam() -> NormalizedRow:
    return NormalizedRow(
        posted_on=date(2026, 10, 20),
        amount_cents=-10_915,
        description_original="STEAMGAMES.COM",
        description_normalized=normalize_description("STEAMGAMES.COM"),
        original_currency="USD",
        original_minor_units=1_999,
        original_scale=2,
    )


def test_row_is_frozen_and_keeps_document_values():
    row = steam()
    assert (row.amount_cents, row.original_minor_units, row.original_scale) == (-10_915, 1_999, 2)
    assert row.kind is None
    assert row.fitid is None
    with pytest.raises(dataclasses.FrozenInstanceError):
        row.amount_cents = -1  # type: ignore[misc]


def test_row_refuses_float_cents():
    with pytest.raises(TypeError):
        NormalizedRow(
            posted_on=date(2026, 10, 20),
            amount_cents=-109.15,  # type: ignore[arg-type]
            description_original="STEAMGAMES.COM",
            description_normalized="STEAMGAMES.COM",
        )


def test_row_refuses_partial_foreign_currency():
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), original_scale=None)
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), original_currency=None)
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), original_currency="US")


def test_row_refuses_inconsistent_installment():
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), installment_number=4, installment_total=3)
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), installment_number=2)
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), installment_number=0, installment_total=3)
    row = dataclasses.replace(steam(), installment_number=2, installment_total=3)
    assert (row.installment_number, row.installment_total) == (2, 3)


def test_row_refuses_empty_description_and_bad_rate():
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), description_original="   ")
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), exchange_rate_decimal="5,46")


def test_row_kind_hint_is_a_domain_kind():
    row = dataclasses.replace(steam(), kind=TransactionKind.estorno, amount_cents=10_915)
    assert row.kind is TransactionKind.estorno


def test_normalize_description_is_conservative():
    assert normalize_description("  Amazon   Marketplace  parc 02/03 ") == (
        "AMAZON MARKETPLACE PARC 02/03"
    )
    assert normalize_description("Pag*JoséMaria\t") == "PAG*JOSÉMARIA"
    assert normalize_description("IOF COMPRA INTERNACIONAL") == "IOF COMPRA INTERNACIONAL"


def test_content_key_is_versioned_and_stable_for_the_same_document_line():
    key = content_key(account_id=1, row=steam())
    assert key.startswith(f"v{CONTENT_KEY_VERSION}:")
    assert key == content_key(account_id=1, row=steam())
    # Outro documento com a mesma linha gera a mesma chave: vira sugestão, não sobrescrita.
    other_file = dataclasses.replace(steam(), fitid="abc")
    assert content_key(account_id=1, row=other_file) == key


@pytest.mark.parametrize(
    "change",
    [
        {"amount_cents": -10_916},
        {"posted_on": date(2026, 10, 21)},
        {"description_normalized": "STEAMGAMES.COM 2"},
        {"installment_number": 2, "installment_total": 3},
    ],
)
def test_content_key_changes_with_account_date_amount_description_or_installment(change):
    base = content_key(account_id=1, row=steam())
    assert content_key(account_id=2, row=steam()) != base
    assert content_key(account_id=1, row=dataclasses.replace(steam(), **change)) != base


def test_effective_exchange_rate_prefers_the_informed_one():
    informed = dataclasses.replace(steam(), exchange_rate_decimal="5.4600")
    assert effective_exchange_rate(informed) == ("5.4600", ExchangeRateSource.informada)
    assert effective_exchange_rate(steam()) == ("5.460230115", ExchangeRateSource.inferida)
    assert Decimal(effective_exchange_rate(steam())[0]) == Decimal("5.460230115")
    domestic = NormalizedRow(
        posted_on=date(2026, 10, 20),
        amount_cents=-437,
        description_original="IOF COMPRA INTERNACIONAL",
        description_normalized="IOF COMPRA INTERNACIONAL",
    )
    assert effective_exchange_rate(domestic) is None


@pytest.mark.parametrize("rate", ["NaN", "Infinity", "-5", "0", "5e0", "5_46", "5,46"])
def test_row_refuses_rate_that_is_not_a_positive_finite_plain_decimal(rate):
    with pytest.raises(ValueError):
        dataclasses.replace(steam(), exchange_rate_decimal=rate)


def test_row_refuses_rate_without_original_currency():
    with pytest.raises(ValueError):
        NormalizedRow(
            posted_on=date(2026, 10, 20),
            amount_cents=-437,
            description_original="IOF COMPRA INTERNACIONAL",
            description_normalized="IOF COMPRA INTERNACIONAL",
            exchange_rate_decimal="5.46",
        )
