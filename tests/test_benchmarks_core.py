from datetime import date
from decimal import Decimal

import pytest

from core.investments.benchmarks import CashFlow, Rate, ReturnPeriod, simulate, time_weighted


def d(text):
    return date.fromisoformat(text)


def test_cdi_same_dates_with_withdrawal_and_no_daily_rounding():
    flows = [CashFlow(d("2026-01-01"), 100000), CashFlow(d("2026-01-02"), -20000)]
    rates = [Rate(d("2026-01-01"), "99"), Rate(d("2026-01-02"), "1"), Rate(d("2026-01-05"), "2")]
    # 1000 * 1.01 * 1.02 - 200 * 1.02 = 826.20.
    assert simulate(flows, rates, d("2026-01-05")) == 82620
    assert simulate([CashFlow(d("2026-01-05"), 37)], rates, d("2026-01-05")) == 37
    assert (
        simulate([CashFlow(d("2026-01-01"), 1)] * 2, [Rate(d("2026-01-02"), "50")], d("2026-01-02"))
        == 3
    )


def test_ipca_only_following_months_with_deflation():
    flows = [CashFlow(d("2026-01-15"), 100000), CashFlow(d("2026-02-10"), -20000)]
    rates = [Rate(d("2026-01-01"), "99"), Rate(d("2026-02-01"), "1"), Rate(d("2026-03-01"), "-0.5")]
    assert simulate(flows, rates, d("2026-03-25"), monthly=True) == 80595


def test_missing_flow_never_becomes_zero():
    assert simulate([CashFlow(d("2026-01-01"), None)], [], d("2026-01-02")) is None
    assert simulate([], [], d("2026-01-02")) is None


def test_twr_reference_example_and_zero_base():
    periods = [ReturnPeriod(100000, 110000), ReturnPeriod(1110000, 1054500)]
    assert Decimal(time_weighted(periods)) == Decimal("4.5")
    assert time_weighted([ReturnPeriod(0, 100)]) is None
    assert time_weighted([ReturnPeriod(100, None)]) is None
    assert time_weighted([]) is None
    assert Decimal(time_weighted([ReturnPeriod(100, 0)])) == -100


@pytest.mark.parametrize(
    "text", ["NaN", "Infinity", "-100", "1e3"], ids=["nan", "inf", "minus100", "exponent"]
)
def test_rates_reject_invalid_values(text):
    with pytest.raises(ValueError):
        Rate(d("2026-01-01"), text)
