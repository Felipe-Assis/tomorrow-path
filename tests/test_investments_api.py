"""API de investimentos (`/api/investments/*`): ativos, posições, movimentações e resumo."""

from contextlib import closing
from datetime import date

import pytest
from fastapi.testclient import TestClient

from app.db import get_conn
from app.main import create_app
from app.services.investments import apply_batch
from app.settings import Settings
from core.imports.investment_rows import AssetRef, MovementRow, PositionRow, PriceRow
from core.investments.types import (
    AssetKind,
    BrlQuality,
    FxSource,
    Market,
    MovementKind,
    PriceSource,
    QuoteCurrency,
    Situation,
    Venue,
)
from core.investments.valuation import FxQuote
from tests.investments_db import init_investments_db

HEADERS = {"X-TomorrowPath": "1"}
B3 = {
    "name": "Inter Investimentos",
    "institution": "Inter",
    "kind": "investimento",
    "custodian": "B3",
    "opening_date": "2026-01-01",
}
OKX = {"name": "OKX", "kind": "investimento", "custodian": "OKX", "opening_date": "2026-01-01"}
EUA = {
    "name": "Inter EUA",
    "institution": "Inter",
    "kind": "investimento",
    "currency": "USD",
    "custodian": "DriveWealth",
    "opening_date": "2026-01-01",
}
CORRENTE = {"name": "Inter", "kind": "corrente", "opening_date": "2026-01-01"}
ABCD4 = {
    "name": "ABCD4",
    "kind": "acao",
    "market": "b3",
    "symbol": "ABCD4",
    "quote_currency": "BRL",
    "price_source": "b3-consolidado",
}
XAAA = {
    "name": "XAAA",
    "kind": "acao",
    "market": "eua",
    "symbol": "XAAA",
    "quote_currency": "USD",
    "price_source": "tiingo",
}
BTC = {
    "name": "Bitcoin",
    "kind": "cripto",
    "market": "okx",
    "symbol": "BTC",
    "quote_currency": "USDT",
    "price_source": "okx",
}
USD_ASSET_ID = 1
USDT_ASSET_ID = 2


@pytest.fixture
def db_path(tmp_path):
    path = tmp_path / "inv.db"
    init_investments_db(path)
    return path


@pytest.fixture
def client(tmp_path, db_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    app = create_app(Settings(app_db_path=db_path, frontend_dist_path=dist))
    with TestClient(app, base_url="http://127.0.0.1:8792") as client:
        yield client


def post(client, path, body, status=201):
    response = client.post(path, json=body, headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json()


def put(client, path, body, status=200):
    response = client.put(path, json=body, headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json()


def patch(client, path, body, status=200):
    response = client.patch(path, json=body, headers=HEADERS)
    assert response.status_code == status, response.text
    return response.json()


def get(client, path, status=200):
    response = client.get(path)
    assert response.status_code == status, response.text
    return response.json()


# Ativos (ADR-11 item 2)


def test_assets_are_listed_with_the_seeded_fx_pairs_and_created_with_closed_types(client):
    seeded = get(client, "/api/investments/assets")
    assert [(a["id"], a["symbol"], a["kind"]) for a in seeded] == [
        (USD_ASSET_ID, "USD", "moeda"),
        (USDT_ASSET_ID, "USDT", "moeda"),
    ]
    asset = post(client, "/api/investments/assets", ABCD4)
    assert (asset["id"], asset["market"], asset["revision"]) == (3, "b3", 1)
    beth = post(
        client,
        "/api/investments/assets",
        {**BTC, "name": "BETH", "symbol": "BETH", "price_asset_id": 2},
    )
    assert beth["price_asset_id"] == 2
    post(client, "/api/investments/assets", {**ABCD4, "kind": "poupanca"}, 422)
    post(client, "/api/investments/assets", {**ABCD4, "price_source": "manual"}, 422)
    post(client, "/api/investments/assets", {**ABCD4, "nome": "x"}, 422)
    post(client, "/api/investments/assets", {**ABCD4, "name": "Outro"}, 409)
    post(client, "/api/investments/assets", {**ABCD4, "price_asset_id": 99}, 422)


def test_asset_patch_needs_revision_and_archives_instead_of_deleting(client):
    post(client, "/api/investments/assets", ABCD4)
    updated = patch(
        client,
        "/api/investments/assets/3",
        {"expected_revision": 1, "kind": "reit", "contracted_rate": "100% do CDI"},
    )
    assert (updated["kind"], updated["contracted_rate"], updated["revision"]) == (
        "reit",
        "100% do CDI",
        2,
    )
    patch(client, "/api/investments/assets/3", {"expected_revision": 1, "name": "x"}, 409)
    archived = patch(
        client, "/api/investments/assets/3", {"expected_revision": 2, "archived": True}
    )
    assert archived["archived_at"] is not None
    assert client.delete("/api/investments/assets/3", headers=HEADERS).status_code == 405


# Posição à mão (01 Notas da fase 1; decisão do coordenador 2)


def test_manual_position_for_the_us_account_is_dated_and_replaces_the_same_photo(client):
    post(client, "/api/money/accounts", EUA)
    post(client, "/api/investments/assets", XAAA)
    body = {"account_id": 1, "asset_id": 3, "as_of": "2026-09-09", "quantity": "3.25000"}
    created = put(client, "/api/investments/positions/manual", body)
    assert (created["origin"], created["quality"], created["as_of"]) == (
        "manual",
        "medida",
        "2026-09-09",
    )
    assert (created["venue"], created["situation"], created["value_cents"]) == ("", "", None)
    replaced = put(
        client,
        "/api/investments/positions/manual",
        {**body, "quantity": "4.00000", "value_native": "841.60"},
    )
    assert (replaced["quantity"], replaced["value_native"]) == ("4.00000", "841.60")
    history = get(client, "/api/investments/positions/history?account_id=1&asset_id=3")
    assert [row["quantity"] for row in history] == ["4.00000"]
    put(client, "/api/investments/positions/manual", {**body, "quantity": 3.25}, 422)
    put(client, "/api/investments/positions/manual", {**body, "value_cents": 683.8}, 422)
    put(client, "/api/investments/positions/manual", {**body, "quantity": "3,25"}, 422)
    put(client, "/api/investments/positions/manual", {**body, "asset_id": 99}, 422)


def test_manual_position_only_on_investment_accounts(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/investments/assets", ABCD4)
    response = client.put(
        "/api/investments/positions/manual",
        json={"account_id": 1, "asset_id": 3, "as_of": "2026-09-09", "quantity": "1"},
        headers=HEADERS,
    )
    assert response.status_code == 422
    assert response.json()["code"] == "account_not_investment"


# Posições atuais e valor de hoje (ADR-11 itens 3 e 6)


def b3_rows():
    abcd4 = AssetRef(
        name="ABCD4",
        kind=AssetKind.acao,
        market=Market.b3,
        symbol="ABCD4",
        quote_currency=QuoteCurrency.BRL,
        price_source=PriceSource.b3_consolidado,
    )
    efgh11 = AssetRef(
        name="EFGH11",
        kind=AssetKind.fii,
        market=Market.b3,
        symbol="EFGH11",
        quote_currency=QuoteCurrency.BRL,
        price_source=PriceSource.b3_consolidado,
    )
    tesouro = AssetRef(
        name="Tesouro Selic 2029",
        kind=AssetKind.tesouro,
        market=Market.b3,
        symbol="BRSTNCLF1R74",
        quote_currency=QuoteCurrency.BRL,
        price_source=PriceSource.nenhuma,
    )
    as_of = date(2026, 9, 30)
    return [
        PositionRow(
            asset=abcd4,
            as_of=as_of,
            quantity="60",
            value_native="540.00",
            value_cents=54000,
            situation=Situation.livre,
        ),
        PositionRow(
            asset=abcd4,
            as_of=as_of,
            quantity="40",
            value_native="360.00",
            value_cents=36000,
            situation=Situation.emprestada,
        ),
        PositionRow(
            asset=efgh11, as_of=as_of, quantity="10", value_native="1900.00", value_cents=190000
        ),
        PositionRow(
            asset=tesouro,
            as_of=as_of,
            quantity="1.5",
            value_native="1180.00",
            value_cents=118000,
            applied_cents=100000,
        ),
        PriceRow(
            asset=abcd4,
            date=as_of,
            price="9.00",
            currency=QuoteCurrency.BRL,
            source=PriceSource.b3_consolidado,
        ),
        MovementRow(
            kind=MovementKind.compra,
            posted_on=date(2026, 9, 10),
            asset=abcd4,
            quantity="100",
            amount_cents=80000,
            brl_quality=BrlQuality.medido,
        ),
        MovementRow(
            kind=MovementKind.venda,
            posted_on=date(2026, 9, 12),
            asset=efgh11,
            quantity="1",
            amount_cents=-15000,
            brl_quality=BrlQuality.medido,
        ),
        MovementRow(
            kind=MovementKind.rendimento,
            posted_on=date(2026, 9, 15),
            asset=abcd4,
            amount_cents=160,
            brl_quality=BrlQuality.medido,
        ),
        MovementRow(
            kind=MovementKind.evento,
            posted_on=date(2026, 9, 20),
            asset=abcd4,
            description="Desdobro",
        ),
    ]


def test_batch_from_the_b3_reader_creates_assets_sums_lent_shares_and_replaces_itself(
    client, db_path
):
    post(client, "/api/money/accounts", B3)
    with closing(get_conn(db_path)) as con:
        first = apply_batch(con, account_id=1, batch_key="b3-consolidado:2026-09", rows=b3_rows())
        again = apply_batch(con, account_id=1, batch_key="b3-consolidado:2026-09", rows=b3_rows())
    assert (first.assets_created, first.positions, first.movements, first.prices) == (3, 4, 4, 1)
    assert again.assets_created == 0
    positions = get(client, "/api/investments/positions")
    by_symbol = {row["symbol"]: row for row in positions}
    assert set(by_symbol) == {"ABCD4", "EFGH11", "BRSTNCLF1R74"}
    abcd4 = by_symbol["ABCD4"]
    assert (abcd4["quantity"], abcd4["value_cents"], abcd4["as_of"]) == ("100", 90000, "2026-09-30")
    assert (abcd4["origin"], abcd4["quality"], abcd4["vale_hoje_cents"]) == (
        "arquivo",
        "medida",
        90000,
    )
    assert {part["situation"] for part in abcd4["parts"]} == {"livre", "emprestada"}
    assert by_symbol["BRSTNCLF1R74"]["applied_cents"] == 100000
    # Reimportar o mesmo lote substitui: o patrimônio não dobra (ADR-11 item 10).
    assert sum(row["vale_hoje_cents"] for row in positions) == 398000
    summary = get(client, "/api/investments/summary?as_of=2026-10-24")
    [account] = summary["accounts"]
    # Guardado da B3 = compras − vendas pelo arquivo: 800,00 − 150,00 (ADR-11 item 5).
    assert (account["guardado_cents"], account["vale_hoje_cents"], account["rendeu_cents"]) == (
        65000,
        398000,
        333000,
    )
    assert account["positions_as_of"] == "2026-09-30"
    prices = get(client, "/api/investments/prices?asset_id=3")
    assert [(row["date"], row["price"], row["source"]) for row in prices] == [
        ("2026-09-30", "9.00", "b3-consolidado")
    ]


def test_okx_guardado_is_deposits_minus_withdrawals_and_venues_are_summed(client, db_path):
    post(client, "/api/money/accounts", OKX)
    btc = AssetRef(
        name="Bitcoin",
        kind=AssetKind.cripto,
        market=Market.okx,
        symbol="BTC",
        quote_currency=QuoteCurrency.USDT,
        price_source=PriceSource.okx,
    )
    today = date(2026, 10, 24)
    rows = [
        MovementRow(
            kind=MovementKind.entrada_de_dinheiro,
            posted_on=date(2026, 9, 1),
            amount_cents=50000,
            brl_quality=BrlQuality.medido,
            external_id="100000000000000001",
        ),
        MovementRow(
            kind=MovementKind.retirada,
            posted_on=date(2026, 9, 2),
            amount_cents=-10000,
            brl_quality=BrlQuality.medido,
            external_id="100000000000000002",
        ),
        MovementRow(
            kind=MovementKind.aplicacao_interna,
            posted_on=date(2026, 9, 3),
            asset=btc,
            quantity="0.001",
            amount_cents=-120000,
            brl_quality=BrlQuality.estimado,
            external_id="100000000000000003",
        ),
        MovementRow(
            kind=MovementKind.rendimento,
            posted_on=date(2026, 9, 30),
            asset=btc,
            quantity="0.00001",
            external_id="100000000000000004",
        ),
        PositionRow(
            asset=btc,
            as_of=today,
            quantity="0.010",
            value_native="1000",
            venue=Venue.trading,
            origin="api",
            quality="medida",
        ),
        PositionRow(
            asset=btc,
            as_of=today,
            quantity="0.001",
            value_native="100",
            venue=Venue.earn,
            situation=Situation.staking,
            origin="api",
            quality="medida",
        ),
    ]
    with closing(get_conn(db_path)) as con:
        apply_batch(con, account_id=1, batch_key="okx-funding:2026-09", rows=rows)
    # Sem USDT-BRL do dia, o valor fica nulo com motivo, nunca zero.
    [btc_position] = get(client, "/api/investments/positions?as_of=2026-10-24")
    assert (btc_position["quantity"], btc_position["value_native"]) == ("0.011", "1100")
    assert (btc_position["vale_hoje_cents"], btc_position["vale_hoje_reason"]) == (
        None,
        "sem_cambio",
    )
    summary = get(client, "/api/investments/summary?as_of=2026-10-24")
    [account] = summary["accounts"]
    assert (account["guardado_cents"], account["vale_hoje_cents"], account["rendeu_cents"]) == (
        40000,
        None,
        None,
    )
    assert summary["total"]["vale_hoje_cents"] is None
    assert summary["total"]["guardado_cents"] == 40000
    # Com o USDT-BRL do dia anterior, o valor é estimado e traz o câmbio usado (ADR-11 item 6).
    put(
        client,
        "/api/investments/prices",
        {
            "asset_id": USDT_ASSET_ID,
            "date": "2026-10-23",
            "price": "5.31",
            "currency": "BRL",
            "source": "manual",
        },
    )
    [btc_position] = get(client, "/api/investments/positions?as_of=2026-10-24")
    assert (btc_position["vale_hoje_cents"], btc_position["quality"]) == (584100, "estimada")
    assert (btc_position["fx_rate"], btc_position["fx_source"], btc_position["fx_date"]) == (
        "5.31",
        "usdt-brl",
        "2026-10-23",
    )
    movements = get(client, "/api/investments/movements?account_id=1")
    assert movements["total"] == 4
    yield_row = next(m for m in movements["items"] if m["kind"] == "rendimento")
    assert (yield_row["amount_cents"], yield_row["brl_quality"]) == (None, None)
    assert yield_row["external_id"] == "100000000000000004"


def test_us_account_values_in_usd_and_in_brl_with_ptax_and_guardado_from_remittance(client):
    post(client, "/api/money/accounts", EUA)
    post(client, "/api/investments/assets", XAAA)
    put(
        client,
        "/api/investments/positions/manual",
        {
            "account_id": 1,
            "asset_id": 3,
            "as_of": "2026-09-09",
            "quantity": "3.25000",
            "value_native": "2480.00",
        },
    )
    # Remessa: US$ 1.000 custaram R$ 5.300,00 de verdade; o guardado é o real debitado.
    post(
        client,
        "/api/investments/movements",
        {
            "account_id": 1,
            "posted_on": "2026-08-01",
            "kind": "entrada_de_dinheiro",
            "amount_cents": 530000,
            "brl_quality": "medido",
            "native_amount": "1000.00",
            "native_currency": "USD",
            "fx_rate": "5.3000",
            "fx_source": "remessa",
            "fx_date": "2026-08-01",
        },
    )
    put(
        client,
        "/api/investments/prices",
        {
            "asset_id": USD_ASSET_ID,
            "date": "2026-10-23",
            "price": "5.0377",
            "currency": "BRL",
            "source": "manual",
        },
    )
    [position] = get(client, "/api/investments/positions?as_of=2026-10-23")
    assert (position["value_native"], position["vale_hoje_cents"]) == ("2480.00", 1249350)
    assert (position["fx_rate"], position["fx_source"], position["quality"]) == (
        "5.0377",
        "ptax",
        "medida",
    )
    summary = get(client, "/api/investments/summary?as_of=2026-10-23")
    [account] = summary["accounts"]
    assert (account["guardado_cents"], account["vale_hoje_cents"], account["rendeu_cents"]) == (
        530000,
        1249350,
        719350,
    )
    assert summary["total"]["rendeu_cents"] == 719350
    [kind] = summary["kinds"]
    assert (kind["kind"], kind["vale_hoje_cents"]) == ("acao", 1249350)


def test_summary_rendeu_matches_the_design_numbers(client):
    # dados-do-dia: vale hoje R$ 88.684,72 − guardado R$ 78.000,00 = rendeu R$ 10.684,72.
    post(client, "/api/money/accounts", B3)
    post(
        client,
        "/api/investments/assets",
        {**ABCD4, "price_source": "nenhuma", "kind": "renda_fixa"},
    )
    put(
        client,
        "/api/investments/positions/manual",
        {"account_id": 1, "asset_id": 3, "as_of": "2026-10-23", "value_cents": 8868472},
    )
    post(
        client,
        "/api/investments/movements",
        {
            "account_id": 1,
            "posted_on": "2026-01-10",
            "kind": "compra",
            "amount_cents": 7800000,
            "brl_quality": "medido",
        },
    )
    summary = get(client, "/api/investments/summary?as_of=2026-10-24")
    assert summary["total"] == {
        "guardado_cents": 7800000,
        "guardado_unknown_count": 0,
        "vale_hoje_cents": 8868472,
        "vale_hoje_reason": None,
        "rendeu_cents": 1068472,
    }


def test_empty_portfolio_has_no_numbers_not_zeros(client):
    summary = get(client, "/api/investments/summary")
    assert summary["accounts"] == []
    assert summary["total"]["vale_hoje_cents"] is None
    assert summary["total"]["vale_hoje_reason"] == "sem_posicao"
    assert summary["total"]["rendeu_cents"] is None


# Movimentações (ADR-11 item 4)


def test_withheld_tax_links_to_the_dividend_of_the_same_day_and_asset(client):
    post(client, "/api/money/accounts", EUA)
    post(client, "/api/investments/assets", XAAA)
    base = {"account_id": 1, "asset_id": 3, "posted_on": "2026-09-03"}
    dividend = post(
        client,
        "/api/investments/movements",
        {**base, "kind": "rendimento", "amount_cents": 300, "brl_quality": "estimado"},
    )
    tax = post(
        client,
        "/api/investments/movements",
        {**base, "kind": "imposto_retido", "amount_cents": -90, "brl_quality": "estimado"},
    )
    assert tax["linked_movement_id"] == dividend["id"]
    orphan = client.post(
        "/api/investments/movements",
        json={
            **base,
            "posted_on": "2026-09-04",
            "kind": "imposto_retido",
            "amount_cents": -90,
            "brl_quality": "estimado",
        },
        headers=HEADERS,
    )
    assert (orphan.status_code, orphan.json()["code"]) == (422, "dividend_missing")


def test_movement_validation_refuses_float_wrong_sign_and_unknown_account(client):
    post(client, "/api/money/accounts", OKX)
    base = {"account_id": 1, "posted_on": "2026-09-01", "kind": "entrada_de_dinheiro"}
    post(
        client,
        "/api/investments/movements",
        {**base, "amount_cents": 500.0, "brl_quality": "medido"},
        422,
    )
    post(
        client,
        "/api/investments/movements",
        {**base, "amount_cents": -500, "brl_quality": "medido"},
        422,
    )
    post(client, "/api/investments/movements", {**base, "amount_cents": 500}, 422)
    post(client, "/api/investments/movements", {**base, "quantity": "1,5"}, 422)
    post(
        client,
        "/api/investments/movements",
        {**base, "account_id": 9, "amount_cents": 1, "brl_quality": "medido"},
        422,
    )
    created = post(
        client, "/api/investments/movements", {**base, "amount_cents": 500, "brl_quality": "medido"}
    )
    assert created["amount_cents"] == 500
    page = get(client, "/api/investments/movements?month=2026-09")
    assert page["total"] == 1
    assert get(client, "/api/investments/movements?month=2026-10")["items"] == []


def test_prices_need_decimal_text_and_a_real_source(client):
    put(
        client,
        "/api/investments/prices",
        {"asset_id": 1, "date": "2026-10-23", "price": 5.0377, "currency": "BRL", "source": "bcb"},
        422,
    )
    put(
        client,
        "/api/investments/prices",
        {
            "asset_id": 1,
            "date": "2026-10-23",
            "price": "5.0377",
            "currency": "BRL",
            "source": "nenhuma",
        },
        422,
    )
    put(
        client,
        "/api/investments/prices",
        {
            "asset_id": 99,
            "date": "2026-10-23",
            "price": "5.0377",
            "currency": "BRL",
            "source": "bcb",
        },
        422,
    )
    first = put(
        client,
        "/api/investments/prices",
        {
            "asset_id": 1,
            "date": "2026-10-23",
            "price": "5.0377",
            "currency": "BRL",
            "source": "bcb",
        },
    )
    second = put(
        client,
        "/api/investments/prices",
        {
            "asset_id": 1,
            "date": "2026-10-23",
            "price": "5.0400",
            "currency": "BRL",
            "source": "bcb",
        },
    )
    assert (first["price"], second["price"]) == ("5.0377", "5.0400")
    assert len(get(client, "/api/investments/prices?asset_id=1")) == 1


def test_mutations_need_the_header_and_errors_carry_no_values(client):
    response = client.post("/api/investments/assets", json=ABCD4)
    assert response.status_code == 403
    response = client.put(
        "/api/investments/positions/manual",
        json={"account_id": 1, "asset_id": 3, "as_of": "2026-09-09", "quantity": "3.25000"},
        headers=HEADERS,
    )
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}
    assert "3.25" not in response.text


def test_batch_uses_fx_from_the_row_when_the_file_gives_it(client, db_path):
    post(client, "/api/money/accounts", EUA)
    xaaa = AssetRef(
        name="XAAA",
        kind=AssetKind.acao,
        market=Market.eua,
        symbol="XAAA",
        quote_currency=QuoteCurrency.USD,
        price_source=PriceSource.drivewealth_extrato,
    )
    ptax = FxQuote(rate="5.0377", source=FxSource.ptax, date=date(2026, 9, 30))
    row = PositionRow(
        asset=xaaa,
        as_of=date(2026, 9, 30),
        quantity="3.25000",
        value_native="683.80",
        value_cents=344478,
        fx=ptax,
        quality="estimada",
    )
    with closing(get_conn(db_path)) as con:
        apply_batch(con, account_id=1, batch_key="drivewealth:2026-09", rows=[row])
    [position] = get(client, "/api/investments/positions?as_of=2026-09-30")
    assert (position["vale_hoje_cents"], position["fx_rate"], position["fx_date"]) == (
        344478,
        "5.0377",
        "2026-09-30",
    )
    assert position["quality"] == "estimada"
