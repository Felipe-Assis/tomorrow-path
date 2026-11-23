"""Regras puras de investimentos (ADR-11 itens 3 a 6): posição atual, guardado e valor de hoje."""

from datetime import date

import pytest

from core.investments.guardado import MovementEntry, guardado_basis, guardado_cents
from core.investments.positions import PositionSnapshot, current_positions
from core.investments.types import (
    FxSource,
    GuardadoBasis,
    MovementKind,
    PositionOrigin,
    PositionQuality,
    QuoteCurrency,
    Situation,
    Venue,
)
from core.investments.valuation import (
    FxQuote,
    native_value,
    pick_fx,
    rendeu_cents,
    value_in_brl,
)

SET = date(2026, 9, 30)
OUT = date(2026, 10, 31)


def snap(
    as_of=SET,
    *,
    asset_id=1,
    account_id=1,
    venue=Venue.none,
    situation=Situation.none,
    quantity=None,
    value_native=None,
    value_cents=None,
    origin=PositionOrigin.arquivo,
    quality=PositionQuality.medida,
):
    return PositionSnapshot(
        account_id=account_id,
        asset_id=asset_id,
        as_of=as_of,
        venue=venue,
        situation=situation,
        quantity=quantity,
        value_native=value_native,
        value_cents=value_cents,
        origin=origin,
        quality=quality,
    )


# Posição atual (ADR-11 item 3; R15 §2.1 e §6.3)


def test_lent_shares_add_to_the_free_ones_on_the_same_date():
    free = snap(situation=Situation.livre, quantity="60", value_native="540.00", value_cents=54000)
    lent = snap(
        situation=Situation.emprestada, quantity="40", value_native="360.00", value_cents=36000
    )
    [current] = current_positions([free, lent])
    assert (current.quantity, current.value_native, current.value_cents) == ("100", "900.00", 90000)
    assert current.as_of == SET
    assert {part.situation for part in current.parts} == {Situation.livre, Situation.emprestada}


def test_a_share_that_is_only_lent_still_counts_as_a_position():
    only_lent = snap(situation=Situation.emprestada, quantity="40", value_cents=36000)
    [current] = current_positions([only_lent])
    assert (current.quantity, current.value_cents) == ("40", 36000)


def test_okx_venues_are_summed_without_double_counting():
    rows = [
        snap(venue=Venue.trading, quantity="0.010", value_cents=612040),
        snap(venue=Venue.funding, quantity="0.002", value_cents=122408),
        snap(venue=Venue.earn, situation=Situation.staking, quantity="0.001", value_cents=61204),
    ]
    [current] = current_positions(rows)
    assert (current.quantity, current.value_cents) == ("0.013", 795652)
    assert len(current.parts) == 3


def test_the_latest_photo_wins_and_older_ones_stay_out():
    rows = [snap(SET, quantity="10", value_cents=1000), snap(OUT, quantity="12", value_cents=1300)]
    [current] = current_positions(rows)
    assert (current.as_of, current.quantity, current.value_cents) == (OUT, "12", 1300)


def test_informed_position_beats_calculated_on_the_same_date():
    calculated = snap(quantity="11", value_cents=1100, origin=PositionOrigin.calculada)
    informed = snap(quantity="10", value_cents=1000, origin=PositionOrigin.manual)
    [current] = current_positions([calculated, informed])
    assert (current.quantity, current.value_cents, current.origin) == (
        "10",
        1000,
        PositionOrigin.manual,
    )


def test_a_part_without_value_makes_the_total_unknown_never_zero():
    rows = [
        snap(situation=Situation.livre, quantity="60", value_cents=54000),
        snap(situation=Situation.emprestada, quantity="40", value_cents=None),
    ]
    [current] = current_positions(rows)
    assert current.quantity == "100"
    assert current.value_cents is None
    assert current.quality is PositionQuality.desconhecida


def test_worst_quality_wins_and_pairs_are_kept_apart():
    rows = [
        snap(asset_id=1, quantity="1", value_cents=100, quality=PositionQuality.estimada),
        snap(asset_id=1, venue=Venue.earn, quantity="1", value_cents=100),
        snap(asset_id=2, account_id=2, quantity="5", value_cents=500),
    ]
    first, second = current_positions(rows)
    assert (first.asset_id, first.quality) == (1, PositionQuality.estimada)
    assert (second.account_id, second.asset_id, second.quality) == (
        2,
        2,
        PositionQuality.medida,
    )


# Guardado (ADR-11 itens 4 e 5; R15 §6.2 e §6.3)


def entry(kind, amount, day=SET):
    return MovementEntry(kind=kind, amount_cents=amount, posted_on=day)


def test_guardado_basis_follows_the_custodian():
    assert guardado_basis("B3") is GuardadoBasis.negociacao
    assert guardado_basis("b3") is GuardadoBasis.negociacao
    assert guardado_basis("OKX") is GuardadoBasis.fluxo
    assert guardado_basis("DriveWealth") is GuardadoBasis.fluxo
    assert guardado_basis(None) is GuardadoBasis.fluxo


def test_okx_guardado_is_deposits_minus_withdrawals_in_brl():
    # Números da fixture okx/funding-history: depósito 500,00 e saque 100,00; staking não conta.
    entries = [
        entry(MovementKind.entrada_de_dinheiro, 50000),
        entry(MovementKind.retirada, -10000),
        entry(MovementKind.aplicacao_interna, -120000),
        entry(MovementKind.aplicacao_interna, 410000),
        entry(MovementKind.aplicacao_interna, -164000),
        entry(MovementKind.rendimento, 21),
        entry(MovementKind.conversao, 0),
        entry(MovementKind.compra, -600),
    ]
    result = guardado_cents(entries, GuardadoBasis.fluxo)
    assert (result.cents, result.unknown_count) == (40000, 0)


def test_b3_guardado_is_purchases_minus_sales_and_redemptions_from_the_file():
    # Números da fixture b3/movimentacao: aplicação 300,00, compra 160,00, resgate 150,00.
    entries = [
        entry(MovementKind.compra, 30000),
        entry(MovementKind.compra, 16000),
        entry(MovementKind.vencimento, -15000),
        entry(MovementKind.taxa, -90),
        entry(MovementKind.rendimento, 160),
        entry(MovementKind.rendimento, 306),
        entry(MovementKind.evento, None),
    ]
    result = guardado_cents(entries, GuardadoBasis.negociacao)
    assert (result.cents, result.unknown_count) == (31000, 0)
    # O mesmo extrato numa conta de fluxo não tem entrada nem retirada: guardado zero.
    assert guardado_cents(entries, GuardadoBasis.fluxo).cents == 0


def test_us_guardado_is_the_real_debited_in_the_remittance_not_usd_times_ptax():
    remittance = MovementEntry(
        kind=MovementKind.entrada_de_dinheiro, amount_cents=530000, posted_on=SET
    )
    result = guardado_cents([remittance], GuardadoBasis.fluxo)
    assert result.cents == 530000


def test_internal_moves_and_events_never_change_guardado():
    entries = [
        entry(MovementKind.entrada_de_dinheiro, 100000),
        entry(MovementKind.aplicacao_interna, -100000),
        entry(MovementKind.evento, None),
        entry(MovementKind.cambio, -100000),
        entry(MovementKind.imposto_retido, -90),
    ]
    for basis in GuardadoBasis:
        result = guardado_cents(entries, basis)
        assert result.cents == (100000 if basis is GuardadoBasis.fluxo else 0)


def test_unknown_brl_amount_is_counted_not_zeroed():
    entries = [
        entry(MovementKind.entrada_de_dinheiro, 50000),
        entry(MovementKind.entrada_de_dinheiro, None),
    ]
    result = guardado_cents(entries, GuardadoBasis.fluxo)
    assert (result.cents, result.unknown_count) == (None, 1)


def test_guardado_respects_the_period():
    entries = [
        entry(MovementKind.entrada_de_dinheiro, 100, date(2025, 10, 31)),
        entry(MovementKind.entrada_de_dinheiro, 200, date(2026, 1, 15)),
        entry(MovementKind.retirada, -50, date(2026, 7, 1)),
    ]
    assert guardado_cents(entries, GuardadoBasis.fluxo, since=date(2026, 1, 1)).cents == 150
    assert guardado_cents(entries, GuardadoBasis.fluxo, until=date(2025, 12, 31)).cents == 100


# Valor de hoje em reais (ADR-11 item 6; R12 §8.5)

PTAX = FxQuote(rate="5.0377", source=FxSource.ptax, date=date(2026, 10, 23))
USDT = FxQuote(rate="5.3100", source=FxSource.usdt_brl, date=date(2026, 10, 24))


def test_native_value_is_quantity_times_price_in_decimal_text():
    assert native_value("3.25000", "210.40") == "683.8000000"
    assert native_value("1025.12345678", "0.235") == "240.90401234330"
    assert native_value(None, "210.40") is None
    assert native_value("3.25", None) is None


def test_usd_uses_ptax_sell_rate_of_the_day():
    # Números fictícios de dados-do-dia: US$ 2.480,00 × 5,0377 = R$ 12.493,50.
    result = value_in_brl(value_native="2480.00", currency=QuoteCurrency.USD, fx=PTAX)
    assert result.value_cents == 1249350
    assert result.quality is PositionQuality.medida
    assert (result.fx_rate, result.fx_source, result.fx_date) == (
        "5.0377",
        FxSource.ptax,
        date(2026, 10, 23),
    )
    assert result.missing_reason is None


def test_usdt_crypto_uses_usdt_brl_from_okx_not_ptax():
    result = value_in_brl(value_native="100", currency=QuoteCurrency.USDT, fx=USDT)
    assert (result.value_cents, result.fx_source) == (53100, FxSource.usdt_brl)
    with pytest.raises(ValueError):
        value_in_brl(value_native="100", currency=QuoteCurrency.USDT, fx=PTAX)
    with pytest.raises(ValueError):
        value_in_brl(value_native="100", currency=QuoteCurrency.USD, fx=USDT)


def test_brl_needs_no_fx_and_rounds_half_even_to_cents():
    result = value_in_brl(value_native="683.8000000", currency=QuoteCurrency.BRL, fx=None)
    assert (result.value_cents, result.fx_rate, result.quality) == (
        68380,
        None,
        PositionQuality.medida,
    )
    assert value_in_brl(value_native="0.125", currency=QuoteCurrency.BRL, fx=None).value_cents == 12
    assert value_in_brl(value_native="0.135", currency=QuoteCurrency.BRL, fx=None).value_cents == 14


def test_missing_data_gives_null_with_a_reason_never_zero():
    no_value = value_in_brl(value_native=None, currency=QuoteCurrency.BRL, fx=None)
    assert (no_value.value_cents, no_value.missing_reason) == (None, "sem_valor")
    assert no_value.quality is PositionQuality.desconhecida
    no_fx = value_in_brl(value_native="2480.00", currency=QuoteCurrency.USD, fx=None)
    assert (no_fx.value_cents, no_fx.missing_reason) == (None, "sem_cambio")


def test_without_the_days_fx_the_last_one_is_used_and_marked_estimated():
    older = FxQuote(rate="5.0000", source=FxSource.ptax, date=date(2026, 10, 20))
    newer = FxQuote(rate="5.0377", source=FxSource.ptax, date=date(2026, 10, 23))
    future = FxQuote(rate="9.9999", source=FxSource.ptax, date=date(2026, 10, 30))
    quotes = [future, older, newer]
    assert pick_fx(quotes, on=date(2026, 10, 23)) == (newer, False)
    assert pick_fx(quotes, on=date(2026, 10, 25)) == (newer, True)
    assert pick_fx(quotes, on=date(2026, 10, 19)) is None
    estimated = value_in_brl(
        value_native="2480.00", currency=QuoteCurrency.USD, fx=newer, estimated=True
    )
    assert (estimated.value_cents, estimated.quality) == (1249350, PositionQuality.estimada)


def test_rendeu_is_todays_value_minus_guardado():
    # dados-do-dia: R$ 88.684,72 − R$ 78.000,00 = R$ 10.684,72.
    assert rendeu_cents(vale_hoje_cents=8868472, guardado_cents=7800000) == 1068472
    assert rendeu_cents(vale_hoje_cents=None, guardado_cents=7800000) is None


def test_core_refuses_float_money_and_malformed_decimal_text():
    with pytest.raises(TypeError):
        value_in_brl(value_native=683.8, currency=QuoteCurrency.BRL, fx=None)  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        value_in_brl(value_native="683,80", currency=QuoteCurrency.BRL, fx=None)
    with pytest.raises(ValueError):
        FxQuote(rate="5,0377", source=FxSource.ptax, date=date(2026, 10, 23))
    with pytest.raises(TypeError):
        MovementEntry(kind=MovementKind.compra, amount_cents=1.5, posted_on=SET)  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        snap(quantity="1,5")


@pytest.mark.parametrize("basis", list(GuardadoBasis))
@pytest.mark.parametrize("cents", [40000, 0, None], ids=["valor", "zero", "sem-valor"])
def test_airdrop_never_counts_as_contribution(basis, cents):
    base = [entry(MovementKind.entrada_de_dinheiro, 50000), entry(MovementKind.compra, 30000)]
    with_airdrop = [*base, entry(MovementKind.airdrop, cents)]
    assert guardado_cents(with_airdrop, basis) == guardado_cents(base, basis)
    assert guardado_cents(with_airdrop, basis).unknown_count == 0
