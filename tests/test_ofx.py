"""Leitor OFX (WP 1.3): fixtures sintéticas de tests/fixtures/ofx e erros com `code` próprio."""

import json
from datetime import date
from pathlib import Path

import pytest

from app.services.imports.readers import READERS, ParsedDocument, ReaderError
from core.imports.ofx import OfxError, parse_ofx
from core.money.types import Source

FIXTURES = Path(__file__).parent / "fixtures" / "ofx"
EXPECTED = json.loads((FIXTURES / "esperado.json").read_text(encoding="utf-8"))
NAMES = sorted(EXPECTED)


def wrap(amount: str) -> bytes:
    return (
        "OFXHEADER:100\nVERSION:102\n\n<OFX><BANKMSGSRSV1><STMTRS><BANKTRANLIST>"
        f"<STMTTRN><DTPOSTED>20260902<TRNAMT>{amount}<MEMO>X\n</STMTTRN>"
        "</BANKTRANLIST></STMTRS></OFX>"
    ).encode()


def one(tags: str) -> bytes:
    return f"<OFX><STMTRS><STMTTRN>{tags}</STMTTRN></STMTRS></OFX>".encode()


@pytest.mark.parametrize("name", NAMES, ids=range(len(NAMES)))
def test_fixture_matches_expected(name):
    expected = EXPECTED[name]
    statement = parse_ofx((FIXTURES / name).read_bytes())
    assert len(statement.rows) == expected["contagem"]
    assert sum(row.amount_cents for row in statement.rows) == expected["soma_centavos"]
    assert statement.ledger_balance_cents == expected["saldo_final_centavos"]
    assert statement.namespace == expected["namespace"]
    assert statement.rows[0].description_original == expected["primeira_descricao"]
    assert statement.rows[0].posted_on == date.fromisoformat(expected["primeira_data"])


def test_fitid_and_original_description_are_kept():
    rows = parse_ofx((FIXTURES / "conta-virgula-mista.ofx").read_bytes()).rows
    assert [row.fitid for row in rows] == ["A001", "A002", "A003", "A004", "A005", "A006"]
    assert rows[1].description_original == "LOJA A & B"


@pytest.mark.parametrize(
    ("raw", "cents"),
    [
        ("-45.90", -4590),
        (" -200,00", -20000),
        ("(33,10)", -3310),
        ("1.234,56", 123456),
        ("2,345.67", 234567),
        ("+80,5", 8050),
        ("1.234.567", 123456700),
        ("−7,25", -725),
        ("0", 0),
    ],
    ids=range(9),
)
def test_amount_formats(raw, cents):
    assert parse_ofx(wrap(raw)).rows[0].amount_cents == cents


@pytest.mark.parametrize("raw", ["12.345", "abc", "", "1,2,3x", "--5"], ids=range(5))
def test_amount_not_in_whole_cents_is_refused(raw):
    with pytest.raises(OfxError) as error:
        parse_ofx(wrap(raw))
    assert error.value.code == "ofx_amount_invalid"


@pytest.mark.parametrize("stamp", ["2026", "20261301", "abcdefgh", ""], ids=range(4))
def test_invalid_date_is_refused(stamp):
    with pytest.raises(OfxError) as error:
        parse_ofx(one(f"<DTPOSTED>{stamp}<TRNAMT>1.00<MEMO>X"))
    assert error.value.code == "ofx_date_invalid"


def test_last_unclosed_transaction_ends_at_the_list_and_keeps_the_balance():
    statement = parse_ofx((FIXTURES / "conta-sgml-sem-fechamento.ofx").read_bytes())
    assert [row.fitid for row in statement.rows] == ["S01", "S02", "S03"]
    assert statement.rows[-1].description_original == "SALARIO SINTETICO"
    assert statement.ledger_balance_cents == 387450


def test_name_is_used_when_memo_is_missing():
    row = parse_ofx(one("<DTPOSTED>20260902<TRNAMT>1.00<NAME>SO NOME")).rows[0]
    assert row.description_original == "SO NOME"


def test_transaction_without_description_is_refused():
    with pytest.raises(OfxError) as error:
        parse_ofx(one("<DTPOSTED>20260902<TRNAMT>1.00"))
    assert error.value.code == "ofx_transaction_invalid"


def test_utf8_wins_and_cp1252_is_the_fallback():
    text = "<OFX><STMTRS><STMTTRN><DTPOSTED>20260902<TRNAMT>1.00<MEMO>AÇÃO</STMTTRN></STMTRS></OFX>"
    for content in (text.encode("utf-8"), text.encode("cp1252"), b"\xef\xbb\xbf" + text.encode()):
        assert parse_ofx(content).rows[0].description_original == "AÇÃO"


def test_statement_without_transactions_is_valid_and_empty():
    statement = parse_ofx(b"<OFX><STMTRS><BANKTRANLIST></BANKTRANLIST></STMTRS></OFX>")
    assert statement.rows == []


@pytest.mark.parametrize(
    ("content", "code"),
    [
        (b"", "ofx_empty"),
        (b"  \r\n\t ", "ofx_empty"),
        (b"%PDF-1.7 \x00\x01\x02", "ofx_invalid"),
        (b"\xff\xfe\x00\x00 lixo", "ofx_invalid"),
        (b"<OFX><BANKMSGSRSV1></BANKMSGSRSV1></OFX>", "ofx_invalid"),
        (b"<OFX><STMTRS><STMTTRN><DTPOSTED>20260902<TRNAMT>1.00", "ofx_transaction_invalid"),
        (one("<DTPOSTED>20260902<MEMO>X"), "ofx_transaction_invalid"),
        (b"<OFX><STMTRS></STMTRS><STMTRS></STMTRS></OFX>", "ofx_multiple_accounts"),
    ],
    ids=range(8),
)
def test_empty_or_corrupted_file_has_own_code(content, code):
    with pytest.raises(OfxError) as error:
        parse_ofx(content)
    assert error.value.code == code


def test_error_never_carries_file_content():
    secret = "SEGREDO-NA-DESCRICAO"
    with pytest.raises(OfxError) as error:
        parse_ofx(one(f"<DTPOSTED>20260902<TRNAMT>{secret}<MEMO>{secret}"))
    assert secret not in str(error.value)
    assert secret not in repr(error.value.args)


@pytest.mark.parametrize(
    "content",
    [
        # Corte depois de uma linha completa e no meio da tag do próximo lançamento.
        b"<OFX><STMTRS><BANKTRANLIST><STMTTRN><DTPOSTED>20260902<TRNAMT>1.00<MEMO>X</STMTTRN><STMTTRN",
        # Corte depois de uma linha completa, com os agregados abertos.
        b"<OFX><STMTRS><BANKTRANLIST><STMTTRN><DTPOSTED>20260902<TRNAMT>1.00<MEMO>X</STMTTRN>",
        b"<OFX><STMTRS>",
        # Tag cortada no fim.
        b"<OFX><STMTRS></STMTRS></OF",
        # Agregados sem fechamento, mesmo com as linhas completas.
        b"<OFX><STMTRS><BANKTRANLIST><STMTTRN><DTPOSTED>20260902<TRNAMT>1.00<MEMO>X</STMTTRN></BANKTRANLIST></STMTRS>",
        b"<OFX><STMTRS><BANKTRANLIST></STMTRS></OFX>",
    ],
    ids=range(6),
)
def test_truncated_file_is_refused(content):
    with pytest.raises(OfxError) as error:
        parse_ofx(content)
    assert error.value.code == "ofx_truncated"


@pytest.mark.parametrize(
    "raw",
    [
        "1.234.56",
        "1.234,56.78",
        "1,234.56,78",
        "12.34.567",
        "1.2345.678",
    ],
)
def test_repeated_or_mixed_separators_are_refused(raw):
    with pytest.raises(OfxError) as error:
        parse_ofx(wrap(raw))
    assert error.value.code == "ofx_amount_invalid"


def test_invalid_separator_groups_are_refused_in_balance_too():
    content = (
        b"<OFX><STMTRS><BANKTRANLIST></BANKTRANLIST>"
        b"<LEDGERBAL><BALAMT>1.234.56</LEDGERBAL></STMTRS></OFX>"
    )
    with pytest.raises(OfxError) as error:
        parse_ofx(content)
    assert error.value.code == "ofx_amount_invalid"


@pytest.mark.parametrize("raw", ["1.234.567,89", "1,234,567.89"], ids=range(2))
def test_valid_grouped_amounts_with_decimal_are_kept(raw):
    assert parse_ofx(wrap(raw)).rows[0].amount_cents == 123456789


@pytest.mark.parametrize("tag", ["STMTRS", "CCSTMTRS"])
@pytest.mark.parametrize("currency", ["USD", "usd", ""], ids=["usd", "lower", "empty"])
def test_currency_other_than_brl_is_refused(tag, currency):
    content = (
        f"<OFX><{tag}><CURDEF>{currency}<BANKTRANLIST><STMTTRN><DTPOSTED>20260902"
        f"<TRNAMT>1.00<MEMO>X</STMTTRN></BANKTRANLIST></{tag}></OFX>"
    ).encode()
    with pytest.raises(OfxError) as error:
        parse_ofx(content)
    assert error.value.code == "ofx_currency_unsupported"


@pytest.mark.parametrize("tag", ["STMTRS", "CCSTMTRS"])
def test_brl_currency_is_accepted(tag):
    content = (
        f"<OFX><{tag}><CURDEF>BRL<BANKTRANLIST><STMTTRN><DTPOSTED>20260902"
        f"<TRNAMT>1.00<MEMO>X</STMTTRN></BANKTRANLIST></{tag}></OFX>"
    ).encode()
    assert parse_ofx(content).rows[0].amount_cents == 100


def bank(bank_id: str) -> bytes:
    return (
        f"<OFX><STMTRS><BANKACCTFROM><BANKID>{bank_id}</BANKACCTFROM>"
        "<BANKTRANLIST></BANKTRANLIST></STMTRS></OFX>"
    ).encode()


BAD_BANK_IDS = ["²", "7" * 40, "07 7", "", "١٢٣"]


@pytest.mark.parametrize("bank_id", BAD_BANK_IDS, ids=range(len(BAD_BANK_IDS)))
def test_corrupted_bank_id_has_own_code(bank_id):
    with pytest.raises(OfxError) as error:
        parse_ofx(bank(bank_id))
    assert error.value.code == "ofx_bank_invalid"


@pytest.mark.parametrize("bank_id", [item for item in BAD_BANK_IDS if item], ids=range(4))
def test_registered_reader_translates_corrupted_bank_id(bank_id):
    with pytest.raises(ReaderError) as error:
        READERS[Source.ofx](bank(bank_id))
    assert error.value.code == "ofx_bank_invalid"
    assert bank_id not in str(error.value)


def test_bank_id_is_padded_to_compe_code():
    assert parse_ofx(bank("77")).namespace == "ofx:077"


def test_registered_reader_returns_parsed_document():
    document = READERS[Source.ofx]((FIXTURES / "conta-sgml-1252.ofx").read_bytes())
    assert isinstance(document, ParsedDocument)
    assert document.namespace == "ofx:077"
    assert document.parser_version == "ofx-2"
    assert len(document.rows) == 6


def test_registered_reader_translates_errors():
    with pytest.raises(ReaderError) as error:
        READERS[Source.ofx](b"")
    assert error.value.code == "ofx_empty"


def test_core_module_uses_only_standard_library():
    source = (Path(__file__).parent.parent / "core" / "imports" / "ofx.py").read_text(
        encoding="utf-8"
    )
    imports = {
        line.split()[1].split(".")[0]
        for line in source.splitlines()
        if line.startswith(("import ", "from "))
    }
    assert imports <= {"re", "collections", "html", "dataclasses", "datetime", "decimal", "core"}
