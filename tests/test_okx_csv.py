"""Casos derivados apenas das fixtures sintéticas do WP 0.4."""

import csv
import importlib
import io
import json
from collections import Counter
from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest

FIXTURES = Path(__file__).parent / "fixtures/investimentos/okx"


def sample(source):
    folder = FIXTURES / f"{source}-history"
    return (folder / f"okx-{source}-history.sintetico.csv").read_bytes()


def expected(source):
    return json.loads((FIXTURES / f"{source}-history/esperado.json").read_text(encoding="utf-8"))


def csv_rows(source):
    return list(csv.reader(io.StringIO(sample(source).decode("utf-8-sig"))))


def encode_rows(rows):
    stream = io.StringIO(newline="")
    csv.writer(stream).writerows(rows)
    return stream.getvalue().encode("utf-8-sig")


def parse(data):
    # Import tardio permite que o RED identifique a ausência do leitor em cada cenário.
    return importlib.import_module("core.imports.okx_csv").parse_okx(data)


@pytest.mark.parametrize("source", ["funding", "trading"])
@pytest.mark.parametrize("newline", [b"\n", b"\r\n"])
def test_reads_bom_metadata_and_both_line_endings(source, newline, caplog):
    data = sample(source).replace(b"\r\n", b"\n").replace(b"\n", newline)
    data = data.replace(b"UID:000000000000000000", b"UID:uid-sintetico-descartado")
    document = parse(data)
    assert len(document.records) == expected(source)["estrutura"]["linhas_dados"]
    assert document.source == source
    assert "UID" not in repr(document)
    assert "uid-sintetico-descartado" not in repr(document)
    assert caplog.text == ""


def test_funding_matches_expected_totals_and_yields():
    document = parse(sample("funding"))
    want = expected("funding")
    assert Counter(r.event for r in document.records) == want["contagem_por_tipo"]
    for event, total in want["amount_brl_por_tipo_centavos"].items():
        values = [
            Decimal(r.amount_brl)
            for r in document.records
            if r.event == event and r.amount_brl is not None
        ]
        assert sum(values) * 100 == total
    assert len(document.rows) == 10
    assert (
        sum(r.amount_cents for r in document.rows if r.kind in ("entrada_de_dinheiro", "retirada"))
        == 40000
    )
    yields = [r for r in document.rows if r.kind == "rendimento"]
    assert [
        {
            "data": r.posted_on.isoformat(),
            "moeda": r.asset.symbol,
            "quantidade": r.quantity,
            "valor_brl_centavos": r.amount_cents,
        }
        for r in yields
    ] == want["rendimentos_por_dia_moeda"]
    missing = next(r for r in document.rows if r.asset.symbol == "XYZ")
    assert missing.brl_quality is None and not missing.has_brl
    assert "amount_brl_missing" in document.warnings
    assert next(r for r in document.rows if r.asset.symbol == "ABC").amount_cents == 0
    assert Counter(r.kind for r in document.rows)["aplicacao_interna"] == 3


def test_received_is_airdrop_with_its_own_line_id():
    document = parse(sample("funding"))
    assert [
        (r.asset.symbol, r.quantity, r.amount_cents, r.external_id)
        for r in document.rows
        if r.kind == "airdrop"
    ] == [("ABC", "10", 0, "90000000002")]


@pytest.mark.parametrize(
    "amount_brl,cents",
    # Meio centavo arredonda para o par, como no resto do projeto.
    [("400.00", 40000), ("0.006", 1), ("0.005", 0), ("0.015", 2), ("", None)],
    ids=["valor", "acima-do-meio", "meio-para-zero", "meio-para-dois", "sem-valor"],
)
def test_airdrop_on_the_same_day_and_currency_stays_out_of_the_yield(amount_brl, cents):
    rows = csv_rows("funding")
    # Mesmo dia e moeda do rendimento de ETH: o airdrop não entra na soma diária.
    rows.append(["90000000099", "2026-09-30 22:00:00", "Received", "0.5", "0", "0.5", "ETH"])
    rows[-1].append(amount_brl)
    document = parse(encode_rows(rows))
    eth = [r for r in document.rows if r.asset.symbol == "ETH" and r.posted_on.day == 30]
    assert sorted((r.kind, r.quantity, r.amount_cents, r.external_id) for r in eth) == [
        ("airdrop", "0.5", cents, "90000000099"),
        ("rendimento", "0.000012345678901234", 21, "yield:2026-09-30:ETH"),
    ]
    airdrop = next(r for r in eth if r.kind == "airdrop")
    assert (airdrop.brl_quality is None) == (cents is None)


def test_negative_airdrop_is_refused():
    rows = csv_rows("funding")
    rows[-1][3] = "-10"
    with pytest.raises(Exception) as error:
        parse(encode_rows(rows))
    assert getattr(error.value, "code", None) == "okx_invalid_row"


def test_trading_groups_order_ids_and_preserves_legs_and_negative_fees():
    document = parse(sample("trading"))
    want = expected("trading")
    assert len(document.rows) == 2
    assert sum(r.fee_cents for r in document.rows) == want["fee_brl_total_centavos"]
    for order, spec in zip(document.orders, want["ordens"], strict=True):
        assert order.order_id == spec["order_id"]
        assert len(order.order_id) == spec["digitos"]
        assert order.balance_by_currency == spec["balance_change_por_moeda"]
        assert order.fee_by_currency == spec["fee_por_moeda"]
        assert order.balance_cents == spec["balance_change_brl_centavos"]
        assert order.fee_cents == spec["fee_brl_centavos"]
    assert [
        (r.external_id, r.asset.symbol, r.quantity, r.amount_cents, r.kind) for r in document.rows
    ] == [
        ("9000000000000000002", "BTC", "0.000999", 59940, "conversao"),
        ("900000000000000004", "ETH", "0.05", 100000, "conversao"),
    ]


def test_aggregates_daily_yield_before_rounding_and_preserves_unknown():
    rows = csv_rows("funding")
    first = rows[2].copy()
    first[0], first[1], first[3], first[7] = (
        "9000000000000000001",
        "2026-09-30 00:00:01",
        "0.000000000000000001",
        "0.005",
    )
    second = first.copy()
    second[0], second[2], second[7] = "9000000000000000002", "Liquid Staking earnings", "0.005"
    document = parse(encode_rows(rows[:2] + [first, second, first]))
    assert len(document.rows) == 1
    assert document.rows[0].quantity == "0.000000000000000002"
    assert document.rows[0].amount_cents == 1
    assert document.rows[0].posted_on == date(2026, 9, 30)
    second[7] = ""
    assert parse(encode_rows(rows[:2] + [first, second])).rows[0].amount_cents is None


@pytest.mark.parametrize(
    "event, kind, quantity",
    [
        ("From unified trading account", None, "1"),
        ("Liquid Staking swapping", "aplicacao_interna", "1"),
        ("Buy", "conversao", "1"),
        ("Sell", "conversao", "-1"),
        ("Deposit", "evento", "1"),
        ("Withdrawal", "evento", "-1"),
    ],
)
def test_funding_variants_do_not_inflate_contributions(event, kind, quantity):
    rows = csv_rows("funding")
    record = rows[2].copy()
    record[2], record[3], record[7] = event, quantity, quantity
    doc = parse(encode_rows(rows[:2] + [record]))
    if kind is None:
        assert doc.rows == ()
    else:
        assert doc.rows[0].kind == kind
        assert doc.rows[0].quantity == quantity
    if event in ("Deposit", "Withdrawal"):
        assert "entrada sem valor em reais" in doc.warnings


def test_internal_transfers_are_counted_once_per_id_and_only_from_funding():
    rows = csv_rows("funding")
    document = parse(encode_rows(rows + rows[2:4]))
    assert (len(document.records), len(document.rows)) == (12, 10)
    assert document.internal_transfer_count == 2
    only = parse(encode_rows(rows[:2] + [rows[3]]))
    assert only.rows == () and only.internal_transfer_count == 1
    assert parse(sample("trading")).internal_transfer_count == 0


def test_missing_brl_warning_only_when_a_movement_has_no_value():
    rows = csv_rows("funding")
    transfer = rows[3].copy()
    transfer[7] = ""
    assert parse(encode_rows(rows[:2] + [transfer])).warnings == ()
    deposit = rows[2].copy()
    deposit[2], deposit[3], deposit[7] = "Deposit", "0.2", "4100"
    document = parse(encode_rows(rows[:2] + [deposit]))
    assert document.rows[0].amount_cents == 410000
    # Este código marca depósito ou saque em cripto, com ou sem valor em reais.
    assert document.warnings == ("entrada sem valor em reais",)
    deposit[7] = ""
    assert parse(encode_rows(rows[:2] + [deposit])).warnings == (
        "amount_brl_missing",
        "entrada sem valor em reais",
    )
    trade = csv_rows("trading")[:4]
    trade[3][21] = ""
    document = parse(encode_rows(trade))
    assert document.rows[0].amount_cents == 59940
    assert document.warnings == ()


def test_partial_fills_are_aggregated_once_with_order_direction_from_balance():
    rows = csv_rows("trading")
    extra = [row.copy() for row in rows[2:4]]
    extra[0][0], extra[1][0] = "90000000000000000003", "90000000000000000004"
    doc = parse(encode_rows(rows[:4] + extra + rows[2:4]))
    assert len(doc.rows) == 1
    assert doc.rows[0].quantity == "0.001998"
    assert doc.rows[0].amount_cents == 119880
    assert doc.rows[0].fee_cents == -120
    # Venda: BRL recebido, cripto entregue, mesmo sem Action.
    for row in rows[4:]:
        row[14] = str(-Decimal(row[14]))
        row[21] = str(-Decimal(row[21]))
    sale = parse(encode_rows(rows[:2] + rows[4:])).rows[0]
    assert (sale.asset.symbol, sale.quantity, sale.amount_cents) == ("BRL", "1000", 100000)


@pytest.mark.parametrize(
    "change, code",
    [
        ("header", "okx_layout_unsupported"),
        ("timezone", "okx_timezone_unsupported"),
        ("decimal", "okx_invalid_row"),
        ("date", "okx_invalid_row"),
        ("unknown", "okx_event_unsupported"),
        ("columns", "okx_invalid_row"),
        ("id", "okx_invalid_row"),
        ("duplicate", "okx_id_conflict"),
    ],
)
def test_rejects_unsafe_input_without_echoing_data(change, code, caplog):
    rows = csv_rows("funding")[:3]
    if change == "header":
        rows[1][1] = "Outro cabeçalho"
    elif change == "timezone":
        rows[0][2] = "Time Zone:UTC+0"
    elif change == "decimal":
        rows[2][3] = "NaN"
    elif change == "date":
        rows[2][1] = "2026-02-30 12:00:00"
    elif change == "unknown":
        rows[2][2] = "Evento privado desconhecido"
    elif change == "columns":
        rows[2].append("extra")
    elif change == "id":
        rows[2][0] = ""
    else:
        rows.append(rows[2].copy())
        rows[3][3] = "100"
    with pytest.raises(ValueError) as error:
        parse(encode_rows(rows))
    assert error.value.code == code
    assert str(error.value) == code
    assert caplog.text == ""


@pytest.mark.parametrize(
    "source, column, value",
    [
        ("funding", 1, "2026-09-30 21:00:06"),
        ("funding", 4, "0.6"),
        ("funding", 5, "0.7"),
        ("trading", 2, "2026-09-20 10:00:01"),
        ("trading", 8, "600001"),
        ("trading", 15, "0.5"),
    ],
    ids=[
        "funding-horario",
        "funding-saldo-anterior",
        "funding-saldo-posterior",
        "trading-horario",
        "trading-preco",
        "trading-saldo",
    ],
)
def test_same_id_with_any_different_cell_refuses_the_whole_file(source, column, value, caplog):
    rows = csv_rows(source)
    repeated = rows[2].copy()
    # A cópia idêntica continua sendo duplicata; só a célula alterada vira conflito.
    assert parse(encode_rows(rows + [repeated])) == parse(encode_rows(rows))
    assert repeated[column] != value
    repeated[column] = value
    with pytest.raises(ValueError) as error:
        parse(encode_rows(rows + [repeated]))
    assert error.value.code == "okx_id_conflict"
    assert str(error.value) == "okx_id_conflict"
    assert caplog.text == ""


@pytest.mark.parametrize(
    "order, code",
    [
        (("valida", "nan"), "okx_invalid_row"),
        (("nan", "valida"), "okx_invalid_row"),
        (("valida", "diferente", "invalida"), "okx_invalid_row"),
        (("valida", "invalida", "diferente"), "okx_invalid_row"),
        (("valida", "diferente"), "okx_id_conflict"),
    ],
    ids=["nan-depois", "nan-antes", "conflito-antes-da-invalida", "invalida-no-meio", "conflito"],
)
def test_invalid_rows_win_over_id_conflicts_wherever_they_are(order, code, caplog):
    rows = csv_rows("funding")
    valid = rows[2]
    variants = {
        "valida": valid,
        "nan": [*valid[:3], "NaN", *valid[4:]],
        "diferente": [valid[0], "2026-09-30 21:00:06", *valid[2:]],
        "invalida": [*rows[4][:3], "NaN", *rows[4][4:]],
    }
    with pytest.raises(ValueError) as error:
        parse(encode_rows(rows[:2] + [variants[name] for name in order]))
    assert error.value.code == code
    assert caplog.text == ""


@pytest.mark.parametrize("data, code", [(b"", "okx_empty_file"), (b"\xff", "okx_invalid_encoding")])
def test_empty_or_non_utf8_file_has_safe_error(data, code):
    with pytest.raises(ValueError) as error:
        parse(data)
    assert error.value.code == code


@pytest.mark.parametrize("column,value", [(14, "-0.000999"), (21, "-599.4")])
def test_trading_rejects_mismatched_quantity_and_brl_direction(column, value):
    rows = csv_rows("trading")[:4]
    rows[2][column] = value
    with pytest.raises(ValueError) as error:
        parse(encode_rows(rows))
    assert error.value.code == "okx_invalid_row"


@pytest.mark.parametrize("number", ["1e-8", "Infinity", "1,25", "0.0000000000000000001"])
def test_invalid_numeric_forms_are_not_coerced(number):
    rows = csv_rows("funding")[:3]
    rows[2][3] = number
    with pytest.raises(ValueError) as error:
        parse(encode_rows(rows))
    assert error.value.code == "okx_invalid_row"


def test_missing_trade_fee_and_brl_are_unknown_instead_of_zero():
    rows = csv_rows("trading")[:4]
    rows[2][19], rows[2][21] = "", ""
    document = parse(encode_rows(rows))
    assert document.rows[0].amount_cents is None
    assert document.rows[0].fee_cents is None
    assert document.orders[0].balance_cents is None


def test_order_requires_two_legs_and_consistent_pair():
    rows = csv_rows("trading")[:3]
    with pytest.raises(ValueError) as error:
        parse(encode_rows(rows))
    assert error.value.code == "okx_order_invalid"
    rows = csv_rows("trading")[:4]
    rows[3][4] = "ETH-BRL"
    with pytest.raises(ValueError) as error:
        parse(encode_rows(rows))
    assert error.value.code == "okx_order_invalid"


@pytest.mark.parametrize(
    "change, change_brl, quantity, cents",
    [("0", "0", "0.000999", 59940), ("-0.000001", "-0.6", "0.000998", 59880)],
    ids=["zero", "negativa"],
)
def test_conversion_date_ignores_later_changes_that_are_not_receipts(
    change, change_brl, quantity, cents
):
    rows = csv_rows("trading")[:4]
    later = rows[2].copy()
    later[0], later[2] = "90000000000000000003", "2026-09-21 10:00:00"
    later[14], later[21] = change, change_brl
    document = parse(encode_rows(rows + [later]))
    assert len(document.rows) == 1
    row = document.rows[0]
    assert (row.external_id, row.asset.symbol) == ("9000000000000000002", "BTC")
    assert row.posted_on == date(2026, 9, 20)
    # A linha posterior não define a data, mas a quantidade, o valor e a taxa seguem na soma.
    assert (row.quantity, row.amount_cents, row.fee_cents) == (quantity, cents, -120)
    assert document.orders[0].fee_by_currency == {"BTC": "-0.000002", "BRL": "0"}


def test_conversion_date_is_the_last_receipt_of_a_partially_filled_order():
    rows = csv_rows("trading")[:4]
    receipt, zero = rows[2].copy(), rows[2].copy()
    receipt[0], receipt[2] = "90000000000000000003", "2026-09-21 10:00:00"
    zero[0], zero[2], zero[14], zero[21] = (
        "90000000000000000004",
        "2026-09-22 10:00:00",
        "0",
        "0",
    )
    row = parse(encode_rows(rows[:2] + [zero, receipt] + rows[2:])).rows[0]
    assert (row.posted_on, row.quantity) == (date(2026, 9, 21), "0.001998")


def test_timezone_preserves_month_end_and_ids_remain_text():
    rows = csv_rows("funding")[:3]
    rows[2][0] = "9000000000000000001"
    rows[2][1] = "2026-09-30 23:59:59"
    doc = parse(encode_rows(rows))
    assert doc.records[0].external_id == "9000000000000000001"
    assert doc.rows[0].posted_on == date(2026, 9, 30)
