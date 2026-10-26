import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db

SQL_ACCOUNT = (
    "INSERT INTO account(name, kind, currency, custodian, opening_balance_cents, opening_date)"
    " VALUES (?, ?, ?, ?, ?, ?)"
)
SQL_ASSET = (
    "INSERT INTO asset(name, kind, market, symbol, quote_currency, price_source)"
    " VALUES (?, ?, ?, ?, ?, ?)"
)
SQL_POSITION = (
    "INSERT INTO position(account_id, asset_id, as_of, venue, situation, quantity, value_native,"
    " value_cents, fx_rate, fx_source, fx_date, origin, quality)"
    " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
)
SQL_MOVEMENT = (
    "INSERT INTO investment_movement(account_id, asset_id, posted_on, kind, quantity,"
    " amount_cents, brl_quality, linked_movement_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
)
SQL_PRICE = "INSERT INTO price(asset_id, date, source, price, currency) VALUES (?, ?, ?, ?, ?)"
NO_FX = (None, None, None)


@pytest.fixture
def con(tmp_path):
    path = tmp_path / "inv.db"
    init_db(path)
    with closing(get_conn(path)) as connection:
        connection.execute(SQL_ACCOUNT, ("B3", "investimento", "BRL", "B3", 0, "2026-01-01"))
        connection.execute(SQL_ASSET, ("ABCD4", "acao", "b3", "ABCD4", "BRL", "b3-consolidado"))
        yield connection


def table_names(con):
    rows = con.execute("SELECT name FROM sqlite_master WHERE type = 'table'").fetchall()
    return {row[0] for row in rows}


def test_migration_upgrades_from_money_with_clean_foreign_keys(tmp_path):
    path = tmp_path / "inv.db"
    index = next(i for i, (_, file) in enumerate(_MIGRATIONS) if file.name == "investments.sql")
    previous = [(n, file.read_text(encoding="utf-8")) for n, file in _MIGRATIONS[:index]]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con:
        assert "investment_movement" not in table_names(con)
        con.execute(SQL_ACCOUNT, ("B3", "investimento", "BRL", "B3", 0, "2026-01-01"))
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0]
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert {"asset", "position", "investment_movement", "price"} <= table_names(con)
        assert con.execute("SELECT COUNT(*) FROM account").fetchone()[0] == 1
    # Rodar de novo não reaplica nada.
    init_db(path)


def test_external_id_requires_nonempty_namespace_in_schema(con):
    for namespace in (None, "", " "):
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO investment_movement(account_id, posted_on, kind,"
                " external_id, external_namespace) VALUES (1, '2026-10-26', 'compra', ?, ?)",
                ("9000000000000000002", namespace),
            )


def test_currency_assets_for_fx_are_seeded(con):
    rows = con.execute(
        "SELECT symbol, kind, market, quote_currency, price_source FROM asset"
        " WHERE kind = 'moeda' ORDER BY symbol"
    ).fetchall()
    assert [tuple(row) for row in rows] == [
        ("USD", "moeda", "nenhum", "BRL", "bcb"),
        ("USDT", "moeda", "okx", "BRL", "okx"),
    ]


def test_asset_enums_are_closed_and_price_asset_is_another_asset(con):
    for kind in ["acao", "fii", "etf", "reit", "tesouro", "renda_fixa", "cripto", "outro"]:
        con.execute(SQL_ASSET, (kind, kind, "b3", None, "BRL", "nenhuma"))
    # futuro e direito existem só para recusar com aviso (ADR-11 item 2).
    con.execute(SQL_ASSET, ("Futuro", "futuro", "b3", "WINZ26", "BRL", "nenhuma"))
    con.execute(SQL_ASSET, ("Direito", "direito", "b3", "ABCD1", "BRL", "nenhuma"))
    for bad in [
        ("x", "poupanca", "b3", None, "BRL", "nenhuma"),
        ("x", "acao", "nasdaq", None, "USD", "tiingo"),
        ("x", "acao", "eua", None, "EUR", "tiingo"),
        ("x", "acao", "eua", None, "USD", "yahoo"),
    ]:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(SQL_ASSET, bad)
    eth = con.execute(SQL_ASSET, ("ETH", "cripto", "okx", "ETH", "USDT", "okx")).lastrowid
    con.execute(
        "INSERT INTO asset(name, kind, market, symbol, quote_currency, price_source,"
        " price_asset_id) VALUES ('BETH', 'cripto', 'okx', 'BETH', 'USDT', 'okx', ?)",
        (eth,),
    )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("UPDATE asset SET price_asset_id = id WHERE symbol = 'ETH'")


def test_asset_symbol_is_unique_per_market_while_active(con):
    con.execute(SQL_ASSET, ("ABCD4 EUA", "acao", "eua", "ABCD4", "USD", "tiingo"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_ASSET, ("Repetido", "acao", "b3", "ABCD4", "BRL", "b3-consolidado"))
    con.execute(SQL_ASSET, ("CDB sem código", "renda_fixa", "b3", None, "BRL", "nenhuma"))
    con.execute(SQL_ASSET, ("Outro CDB", "renda_fixa", "b3", None, "BRL", "nenhuma"))


def test_position_is_a_dated_photo_split_by_venue_and_situation(con):
    livre = (1, 1, "2026-09-30", "", "livre", "60", "540.00", 54000, *NO_FX)
    emprestada = (1, 1, "2026-09-30", "", "emprestada", "40", "360.00", 36000, *NO_FX)
    con.execute(SQL_POSITION, (*livre, "arquivo", "medida"))
    con.execute(SQL_POSITION, (*emprestada, "arquivo", "medida"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_POSITION, (*livre, "arquivo", "medida"))
    # Outra data é outra foto; o histórico nunca é sobrescrito.
    con.execute(SQL_POSITION, (*livre[:2], "2026-10-31", *livre[3:], "arquivo", "medida"))
    base = (1, 1, "2026-09-30")
    for bad in [
        (*base, "spot", "", "1", None, None, *NO_FX, "arquivo", "medida"),
        (*base, "", "alugada", "1", None, None, *NO_FX, "arquivo", "medida"),
        (*base, "", "", "1", None, None, *NO_FX, "planilha", "medida"),
        (*base, "", "", "1", None, None, *NO_FX, "arquivo", "exata"),
        (*base, "", "", "1", None, 540.5, *NO_FX, "arquivo", "medida"),
        (*base, "", "", "1", None, None, "5.0377", None, None, "arquivo", "medida"),
    ]:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(SQL_POSITION, bad)
    for venue in ["trading", "funding", "earn"]:
        situation = "staking" if venue == "earn" else ""
        fx = ("5.3100", "usdt-brl", "2026-10-24")
        con.execute(
            SQL_POSITION,
            (1, 1, "2026-10-24", venue, situation, "0.1", "1.5", None, *fx, "api", "estimada"),
        )


def test_movement_kinds_are_closed_and_withheld_tax_links_to_the_dividend(con):
    kinds = [
        "entrada_de_dinheiro",
        "retirada",
        "compra",
        "venda",
        "conversao",
        "rendimento",
        "imposto_retido",
        "taxa",
        "vencimento",
        "cambio",
        "evento",
        "aplicacao_interna",
    ]
    for kind in kinds:
        con.execute(SQL_MOVEMENT, (1, 1, "2026-09-03", kind, None, 100, "medido", None))
    dividend = con.execute(
        SQL_MOVEMENT, (1, 1, "2026-09-03", "rendimento", None, 300, "estimado", None)
    ).lastrowid
    con.execute(
        SQL_MOVEMENT, (1, 1, "2026-09-03", "imposto_retido", None, -90, "estimado", dividend)
    )
    for bad in [
        (1, 1, "2026-09-03", "aporte", None, 100, "medido", None),
        (1, 1, "2026-09-03", "compra", None, 1.5, "medido", None),
        (1, 1, "2026-09-03", "compra", None, 100, "chute", None),
        (1, 1, "2026-09-03", "compra", None, 100, "medido", 999),
    ]:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(SQL_MOVEMENT, bad)
    # Valor em BRL ausente fica nulo, nunca zero.
    con.execute(SQL_MOVEMENT, (1, 1, "2026-09-30", "rendimento", "0.42", None, None, None))


def test_price_is_one_per_day_and_source_as_decimal_text(con):
    con.execute(SQL_PRICE, (1, "2026-09-30", "b3-consolidado", "9.00", "BRL"))
    con.execute(SQL_PRICE, (1, "2026-09-30", "manual", "9.01", "BRL"))
    con.execute(SQL_PRICE, (1, "2026-10-01", "b3-consolidado", "9.10", "BRL"))
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_PRICE, (1, "2026-09-30", "b3-consolidado", "9.00", "BRL"))
    for bad in [
        (1, "2026-09-30", "yahoo", "9.00", "BRL"),
        (1, "2026-09-30", "tiingo", "9.00", "EUR"),
    ]:
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(SQL_PRICE, bad)


def test_referenced_asset_and_account_cannot_be_deleted(con):
    con.execute(
        SQL_POSITION, (1, 1, "2026-09-30", "", "", "1", None, None, *NO_FX, "manual", "medida")
    )
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("DELETE FROM asset WHERE id = 1")
    with pytest.raises(sqlite3.IntegrityError):
        con.execute("DELETE FROM account WHERE id = 1")
    with pytest.raises(sqlite3.IntegrityError):
        con.execute(SQL_MOVEMENT, (99, 1, "2026-09-03", "compra", None, 100, "medido", None))
