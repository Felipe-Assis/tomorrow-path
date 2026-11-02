"""Amostras inteiramente sintéticas; identificadores não pertencem a pessoas."""

import pytest

from core.ai.masking import mask_cells, mask_text
from tests.ai_adversarial_cases import CASES


@pytest.mark.parametrize(
    "text,marker",
    [
        ("111.222.333-44", "CPF"),
        ("11222333000144", "CNPJ"),
        ("11.222.333/0001-44", "CNPJ"),
        ("9876 5432 1098 7654", "CARTAO"),
        ("9876543210987654", "CARTAO"),
        ("**** 1234", "CARTAO"),
        ("9876 **** **** 1234", "CARTAO"),
        ("987654******1234", "CARTAO"),
        ("1234-5", "CONTA"),
        ("ag 1234 cc 12345-6", "CONTA"),
        ("conta 1234", "CONTA"),
        ("123e4567-e89b-42d3-a456-426614174000", "PIX"),
        ("pessoa@example.test", "EMAIL"),
        ("(21) 98888-7777", "TELEFONE"),
        ("+55 21 98888-7777", "TELEFONE"),
        ("referencia 12345678", "NUMERO"),
    ],
    ids=[
        "cpf",
        "cnpj",
        "cnpj-p",
        "card-s",
        "card",
        "card-m",
        "card-m2",
        "card-m3",
        "acct",
        "ag",
        "cc",
        "pix",
        "mail",
        "phone",
        "phone-int",
        "long",
    ],
)
def test_identifiers(text, marker):
    masked = mask_text(text)
    assert marker in masked
    assert text not in masked


@pytest.mark.parametrize("prefix", ["PIX", "TED", "DOC", "PAG*", "TRANSF", "ENVIADO", "RECEBIDO"])
def test_names(prefix):
    assert "NOME SINTETICO" not in mask_text(f"{prefix} NOME SINTETICO R$ 12,34")


@pytest.mark.parametrize(
    "text",
    [
        "02/11",
        "02/11/26",
        "02/11/2026",
        "2026-11-02",
        "R$ 123.456,78",
        "US$ -123,456.78",
        "-123456",
        "-12345678901",
        "+123,45",
        "123456,78",
        "123,456.78",
        "LOJA EXEMPLO 12,34",
    ],
    ids=[
        "dm",
        "dmy",
        "dmy4",
        "iso",
        "brl",
        "usd",
        "signed",
        "signed-long",
        "plus",
        "decimal",
        "decimal-us",
        "shop",
    ],
)
def test_dates_and_values(text):
    assert mask_text(text) == text


def test_batch_stable_names_and_no_reverse_table():
    result, stats = mask_cells(
        [["PIX NOME SINTETICO", "12,34"], ["TED NOME SINTETICO", "PIX OUTRO EXEMPLO"]]
    )
    assert result == [["PIX [PESSOA_1]", "12,34"], ["TED [PESSOA_1]", "PIX [PESSOA_2]"]]
    assert stats["PESSOA"] == 3
    assert "NOME SINTETICO" not in repr(stats)


@pytest.mark.parametrize(
    "text",
    [
        "+5521988887777",
        "PIX NOME-SINTETICO",
        "PIX NOME A. SINTETICO",
        "AGÊNCIA 1234 CONTA 123456,7",
        "cartão 9876-5432-1098-7654",
    ],
    ids=["phone-plain", "hyphen", "initial", "account", "card-hyphen"],
)
def test_identifier_boundaries(text):
    masked = mask_text(text)
    for fragment in ("5521988887777", "SINTETICO", "123456", "9876", "5432", "1098", "7654"):
        assert fragment not in masked


@pytest.mark.parametrize(
    "phone",
    ["+55 21 98888-7777", "+5521988887777", "(21)988887777", "21 98888 7777"],
    ids=["international", "compact", "local", "spaces"],
)
def test_whole_phone_replaced(phone):
    assert mask_text(phone) == "[TELEFONE]"


@pytest.mark.parametrize(
    "text",
    ["PIX NOME, SINTETICO", "PIX 架空 花子", "cc -123456", "conta 123456,78"],
    ids=["comma-name", "unicode-name", "account-sign", "account-decimal"],
)
def test_context_overrides_number_or_name_format(text):
    masked = mask_text(text)
    assert "SINTETICO" not in masked
    assert "架空" not in masked
    assert "123456" not in masked


@pytest.mark.parametrize(
    "text",
    [
        'PIX "NOME SINTETICO"',
        "PIX (NOME SINTETICO)",
        "TRANSF. NOME SINTETICO",
        "PIX 123 NOME SINTETICO",
        "PIX NOME/SINTETICO",
    ],
    ids=["quoted", "parentheses", "dot", "code", "slash"],
)
def test_name_punctuation_cannot_bypass_masking(text):
    masked = mask_text(text + " R$ 12,34 02/11/2026")
    assert "NOME" not in masked
    assert "SINTETICO" not in masked
    assert "R$ 12,34" in masked
    assert "02/11/2026" in masked


@pytest.mark.parametrize(
    "text", ["PIXEL LOJA", "DOCUMENTO", "TRANSFORMACAO"], ids=["pixel", "document", "transform"]
)
def test_prefix_requires_whole_word(text):
    assert mask_text(text) == text


@pytest.mark.parametrize("case,text,identifiers", CASES, ids=[case[0] for case in CASES])
def test_review_identifiers_never_survive(case, text, identifiers):
    masked = mask_text(text + " R$ 12,34 02/11/2026")
    for identifier in identifiers:
        assert identifier not in masked
    assert "R$ 12,34" in masked
    assert "02/11/2026" in masked


def test_generated_pix_marker_is_opaque_and_does_not_create_person():
    uuid = "123e4567-e89b-42d3-a456-426614174000"
    assert mask_text(uuid) == "[PIX]"
    masked, stats = mask_cells([[uuid, "PIX NOME SINTETICO"]])
    assert masked == [["[PIX]", "PIX [PESSOA_1]"]]
    assert stats == {"PIX": 1, "PESSOA": 1}


def test_names_share_pseudonym_across_identifier_and_date_tokens():
    masked, stats = mask_cells(
        [["PIX NOME SINTETICO", "TED 02/11 NOME SINTETICO", "PIX 111.222.333-44 NOME SINTETICO"]]
    )
    assert masked == [["PIX [PESSOA_1]", "TED 02/11 [PESSOA_1]", "PIX [CPF] [PESSOA_1]"]]
    assert stats == {"PESSOA": 3, "CPF": 1}
