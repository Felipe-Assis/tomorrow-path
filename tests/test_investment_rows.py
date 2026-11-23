"""Contrato `InvestmentRow` dos leitores (1.14 B3, 1.15 OKX, V-8 DriveWealth)."""

from dataclasses import FrozenInstanceError
from datetime import date

import pytest

from core.imports.investment_rows import (
    REFUSED_KINDS,
    AssetRef,
    InvestmentRow,
    MovementRow,
    PositionRow,
    PriceRow,
)
from core.investments.types import (
    AssetKind,
    BrlQuality,
    FxSource,
    Market,
    MovementKind,
    PositionOrigin,
    PositionQuality,
    PriceSource,
    QuoteCurrency,
    Situation,
    Venue,
)
from core.investments.valuation import FxQuote

ABCD4 = AssetRef(
    name="ABCD4",
    kind=AssetKind.acao,
    market=Market.b3,
    symbol="ABCD4",
    quote_currency=QuoteCurrency.BRL,
    price_source=PriceSource.b3_consolidado,
)
CDB = AssetRef(
    name="CDB - BANCO X",
    kind=AssetKind.renda_fixa,
    market=Market.b3,
    quote_currency=QuoteCurrency.BRL,
    price_source=PriceSource.nenhuma,
    issuer="BANCO X",
    indexer="DI",
    maturity_on=date(2028, 3, 1),
    contracted_rate="100% do CDI",
)
BTC = AssetRef(
    name="Bitcoin",
    kind=AssetKind.cripto,
    market=Market.okx,
    symbol="BTC",
    quote_currency=QuoteCurrency.USDT,
    price_source=PriceSource.okx,
)
SET = date(2026, 9, 30)


def test_position_row_from_the_b3_file_is_a_measured_dated_photo():
    row = PositionRow(
        asset=ABCD4, as_of=SET, quantity="40", value_native="360.00", value_cents=36000
    )
    assert row.situation is Situation.none
    assert row.venue is Venue.none
    assert (row.origin, row.quality) == (PositionOrigin.arquivo, PositionQuality.medida)
    lent = PositionRow(asset=ABCD4, as_of=SET, quantity="40", situation=Situation.emprestada)
    assert lent.value_cents is None
    with pytest.raises(FrozenInstanceError):
        row.quantity = "41"  # type: ignore[misc]


def test_position_row_keeps_tesouro_applied_value_apart():
    row = PositionRow(
        asset=CDB, as_of=SET, value_native="301.50", value_cents=30150, applied_cents=30000
    )
    assert (row.value_cents, row.applied_cents) == (30150, 30000)


def test_position_row_refuses_float_money_and_non_decimal_text():
    with pytest.raises(TypeError):
        PositionRow(asset=ABCD4, as_of=SET, value_cents=360.0)  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        PositionRow(asset=ABCD4, as_of=SET, quantity="12,5")
    with pytest.raises(ValueError):
        PositionRow(asset=ABCD4, as_of=SET, quantity="-")
    assert PositionRow(asset=ABCD4, as_of=SET, quantity="12.5").quantity == "12.5"


def test_futures_and_rights_are_refused_so_the_reader_warns_instead():
    assert REFUSED_KINDS == frozenset({AssetKind.futuro, AssetKind.direito})
    future = AssetRef(
        name="WINZ26",
        kind=AssetKind.futuro,
        market=Market.b3,
        symbol="WINZ26",
        quote_currency=QuoteCurrency.BRL,
        price_source=PriceSource.nenhuma,
    )
    with pytest.raises(ValueError, match="futuro"):
        PositionRow(asset=future, as_of=SET, quantity="1")
    with pytest.raises(ValueError, match="futuro"):
        MovementRow(kind=MovementKind.compra, posted_on=SET, asset=future, quantity="1")


def test_fx_must_match_the_asset_currency():
    ptax = FxQuote(rate="5.0377", source=FxSource.ptax, date=SET)
    usd = AssetRef(
        name="XAAA",
        kind=AssetKind.acao,
        market=Market.eua,
        symbol="XAAA",
        quote_currency=QuoteCurrency.USD,
        price_source=PriceSource.drivewealth_extrato,
    )
    row = PositionRow(asset=usd, as_of=SET, quantity="3.25000", value_native="683.80", fx=ptax)
    assert row.fx == ptax
    with pytest.raises(ValueError):
        PositionRow(asset=BTC, as_of=SET, quantity="0.01", value_native="600", fx=ptax)
    with pytest.raises(ValueError):
        PositionRow(asset=ABCD4, as_of=SET, quantity="1", value_native="9.00", fx=ptax)


def test_movement_row_keeps_external_ids_as_text_and_brl_quality_with_amount():
    row = MovementRow(
        kind=MovementKind.entrada_de_dinheiro,
        posted_on=SET,
        amount_cents=50000,
        brl_quality=BrlQuality.medido,
        external_id="9000000000000000002",
    )
    assert row.external_id == "9000000000000000002"
    assert len(row.external_id) == 19
    with pytest.raises(TypeError):
        MovementRow(
            kind=MovementKind.entrada_de_dinheiro,
            posted_on=SET,
            amount_cents=50000,
            brl_quality=BrlQuality.medido,
            external_id=9000000000000000002,  # type: ignore[arg-type]
        )
    with pytest.raises(ValueError):
        MovementRow(kind=MovementKind.entrada_de_dinheiro, posted_on=SET, amount_cents=50000)
    with pytest.raises(ValueError):
        MovementRow(
            kind=MovementKind.entrada_de_dinheiro, posted_on=SET, brl_quality=BrlQuality.medido
        )


def test_movement_row_without_brl_stays_null_and_marked():
    # Deposit yield com Amount-BRL vazio (fixture okx/funding-history).
    xyz = AssetRef(
        name="XYZ",
        kind=AssetKind.cripto,
        market=Market.okx,
        symbol="XYZ",
        quote_currency=QuoteCurrency.USDT,
        price_source=PriceSource.okx,
    )
    row = MovementRow(kind=MovementKind.rendimento, posted_on=SET, asset=xyz, quantity="0.42")
    assert (row.amount_cents, row.brl_quality) == (None, None)
    assert row.has_brl is False


def test_movement_row_sign_follows_the_kind():
    ok = [
        (MovementKind.entrada_de_dinheiro, 50000),
        (MovementKind.retirada, -10000),
        (MovementKind.compra, 16000),
        (MovementKind.venda, -8638),
        (MovementKind.vencimento, -15000),
        (MovementKind.rendimento, 160),
        (MovementKind.imposto_retido, -90),
        (MovementKind.taxa, -90),
        (MovementKind.conversao, 0),
        (MovementKind.aplicacao_interna, -120000),
        (MovementKind.aplicacao_interna, 410000),
    ]
    for kind, amount in ok:
        MovementRow(kind=kind, posted_on=SET, amount_cents=amount, brl_quality=BrlQuality.medido)
    for kind, amount in [
        (MovementKind.entrada_de_dinheiro, -1),
        (MovementKind.retirada, 1),
        (MovementKind.compra, -1),
        (MovementKind.venda, 1),
        (MovementKind.vencimento, 1),
        (MovementKind.imposto_retido, 1),
        (MovementKind.taxa, 1),
    ]:
        with pytest.raises(ValueError):
            MovementRow(
                kind=kind, posted_on=SET, amount_cents=amount, brl_quality=BrlQuality.medido
            )


def test_movement_row_native_amount_needs_currency_and_fee_is_integer():
    with pytest.raises(ValueError):
        MovementRow(kind=MovementKind.compra, posted_on=SET, native_amount="0.000999")
    row = MovementRow(
        kind=MovementKind.compra,
        posted_on=SET,
        asset=BTC,
        quantity="0.000999",
        amount_cents=600,
        brl_quality=BrlQuality.medido,
        fee_cents=-60,
        native_amount="-600",
        native_currency=QuoteCurrency.BRL,
        external_id="9000000000000000002",
    )
    assert row.fee_cents == -60
    with pytest.raises(TypeError):
        MovementRow(kind=MovementKind.compra, posted_on=SET, fee_cents=-0.6)  # type: ignore[arg-type]


def test_price_row_is_closing_price_as_decimal_text():
    row = PriceRow(
        asset=ABCD4,
        date=SET,
        price="9.00",
        currency=QuoteCurrency.BRL,
        source=PriceSource.b3_consolidado,
    )
    assert row.price == "9.00"
    with pytest.raises(ValueError):
        PriceRow(
            asset=ABCD4,
            date=SET,
            price="9,00",
            currency=QuoteCurrency.BRL,
            source=PriceSource.b3_consolidado,
        )
    with pytest.raises(TypeError):
        PriceRow(
            asset=ABCD4,
            date=SET,
            price=9.0,
            currency=QuoteCurrency.BRL,
            source=PriceSource.b3_consolidado,
        )  # type: ignore[arg-type]
    with pytest.raises(ValueError):
        PriceRow(
            asset=ABCD4,
            date=SET,
            price="9.00",
            currency=QuoteCurrency.BRL,
            source=PriceSource.nenhuma,
        )


def test_investment_row_is_the_union_of_the_three_rows():
    rows: list[InvestmentRow] = [
        PositionRow(asset=ABCD4, as_of=SET, quantity="1"),
        MovementRow(kind=MovementKind.evento, posted_on=SET, asset=ABCD4, description="Desdobro"),
        PriceRow(
            asset=ABCD4,
            date=SET,
            price="9.00",
            currency=QuoteCurrency.BRL,
            source=PriceSource.b3_consolidado,
        ),
    ]
    assert [type(row).__name__ for row in rows] == ["PositionRow", "MovementRow", "PriceRow"]


def test_airdrop_enters_the_investment_and_is_never_negative():
    row = MovementRow(
        kind=MovementKind.airdrop,
        posted_on=date(2026, 8, 2),
        amount_cents=0,
        brl_quality=BrlQuality.medido,
    )
    assert row.has_brl
    assert not MovementRow(kind=MovementKind.airdrop, posted_on=date(2026, 8, 2)).has_brl
    with pytest.raises(ValueError):
        MovementRow(
            kind=MovementKind.airdrop,
            posted_on=date(2026, 8, 2),
            amount_cents=-1,
            brl_quality=BrlQuality.medido,
        )
