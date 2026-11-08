"""Amostras inteiramente sintéticas; identificadores não pertencem a pessoas."""

import re
import unicodedata
from itertools import product

import pytest

from core.ai.masking import mask_cells, mask_text
from tests.ai_adversarial_cases import ADJACENT, CASES, R3_EXPECTED, R4_HEADERS, R4_URLS


@pytest.mark.parametrize(
    "text,marker",
    [
        ("111.222.333-44", "NUMERO"),
        ("11222333000144", "NUMERO"),
        ("11.222.333/0001-44", "NUMERO"),
        ("9876 5432 1098 7654", "NUMERO"),
        ("9876543210987654", "NUMERO"),
        ("**** 1234", "NUMERO"),
        ("9876 **** **** 1234", "NUMERO"),
        ("987654******1234", "NUMERO"),
        ("1234-5", "NUMERO"),
        ("ag 1234 cc 12345-6", "NUMERO"),
        ("conta 1234", "NUMERO"),
        ("123e4567-e89b-42d3-a456-426614174000", "NUMERO"),
        ("pessoa@example.test", "EMAIL"),
        ("(21) 98888-7777", "NUMERO"),
        ("tel +55 21 98888-7777", "NUMERO"),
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
        "tel +5521988887777",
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
    ["tel +55 21 98888-7777", "tel +5521988887777", "(21)988887777", "21 98888 7777"],
    ids=["international", "compact", "local", "spaces"],
)
def test_whole_phone_replaced(phone):
    assert mask_text(phone).removeprefix("tel ") == "[NUMERO]"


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
    masked = mask_text(text + " 03/10/2026 -14,56")
    assert masked.endswith(" 03/10/2026 -14,56")
    for identifier in identifiers:
        assert identifier not in masked.removesuffix(" 03/10/2026 -14,56")


def test_generated_pix_marker_is_opaque_and_does_not_create_person():
    uuid = "123e4567-e89b-42d3-a456-426614174000"
    assert mask_text(uuid) == "[NUMERO]"
    masked, stats = mask_cells([[uuid, "PIX NOME SINTETICO"]])
    assert masked == [["[NUMERO]", "PIX [PESSOA_1]"]]
    assert stats == {"NUMERO": 1, "PESSOA": 1}


def test_names_share_pseudonym_across_identifier_and_date_tokens():
    masked, stats = mask_cells(
        [["PIX NOME SINTETICO", "TED 02/11 NOME SINTETICO", "PIX 111.222.333-44 NOME SINTETICO"]]
    )
    assert masked == [["PIX [PESSOA_1]", "TED 02/11 [PESSOA_1]", "PIX [NUMERO] [PESSOA_1]"]]
    assert stats == {"PESSOA": 3, "NUMERO": 1}


@pytest.mark.parametrize(
    "label", ["CPF", "CNPJ", "conta", "agência", "Pix", "chave", "cartão", "telefone", "tel"]
)
def test_identifier_label_overrides_money(label):
    assert "123,45" not in mask_text(f"{label}: R$ 123,45")


@pytest.mark.parametrize(
    "value", ["123456", "12,3", "1.234", "R$ 123.456.789", "-12345678901", "US$ -1,234.56"]
)
def test_single_money_allowlist(value):
    assert mask_text(value) == value


@pytest.mark.parametrize(
    "value", ["111.22 2333.44", "12,34 56,78", "123 456", "abc123", "1234567", "99/99/2026"]
)
def test_unproven_numeric_span_is_masked(value):
    assert mask_text(value) == "[NUMERO]"


@pytest.mark.parametrize("value", ["R$ 38,00 R$ 1.234,56", "-12,34 +56,78", "Data: 03/10/2026."])
def test_explicit_money_spans_and_date_sentence(value):
    assert mask_text(value) == value


@pytest.mark.parametrize("text,expected", ADJACENT, ids=["cpf", "cnpj", "unsigned"])
def test_document_ends_before_date_and_money(text, expected):
    assert mask_text(text) == expected


@pytest.mark.parametrize("text", ["12/31/2026", "31-12-2026", "31.12.2026", "29/02"])
def test_contract_date_formats(text):
    assert mask_text(text) == text


@pytest.mark.parametrize("value", ["1234 -5", "12,34 +56,78", "1234 R$ 56,78"])
def test_numeric_run_requires_a_mark_on_every_amount(value):
    assert mask_text(value) == "[NUMERO]"


def test_numeric_span_handles_combinations_of_loose_separators():
    for separators in product((" ", ".", "-", "/", " . ", " - ", " / ", " - / "), repeat=3):
        value = "111" + separators[0] + "222" + separators[1] + "333" + separators[2] + "44"
        assert mask_text(value) == "[NUMERO]"
        assert mask_text("CPF: " + value + " 14,56 03/10/2026") == "CPF: [NUMERO] 14,56 03/10/2026"


@pytest.mark.parametrize("case,text,expected", R3_EXPECTED, ids=[case[0] for case in R3_EXPECTED])
def test_third_review_url_and_financial_boundaries(case, text, expected):
    assert mask_text(text) == expected


@pytest.mark.parametrize("case,text,expected", R4_URLS, ids=[case[0] for case in R4_URLS])
def test_fourth_review_header_url_boundaries(case, text, expected):
    assert mask_text(text) == expected


@pytest.mark.parametrize("case,text,expected", R4_HEADERS, ids=[case[0] for case in R4_HEADERS])
def test_fourth_review_header_document_and_money_boundaries(case, text, expected):
    assert mask_text(text) == expected


@pytest.mark.parametrize("value", ["CPF:-111 +222 +333 +44", "CPF:R$ 111, R$ 222 R$ 333 R$ 44"])
def test_attached_document_label_keeps_its_numeric_groups_private(value):
    assert mask_text(value) == "CPF:[NUMERO]"


def test_unicode_separators_never_expose_identifier_digits():
    separators = [
        chr(codepoint)
        for codepoint in range(0x110000)
        if unicodedata.category(chr(codepoint)) in {"Cf", "Pd", "Zs", "Zl", "Zp"}
    ] + ["\u2212", "\t", "\n"]
    identifiers = [
        ("", ("111", "222", "333", "44")),
        ("CNPJ: ", ("11", "222", "333", "0001", "44")),
        ("", ("9876", "5432", "1098", "7654")),
        ("Tel: ", ("21", "98888", "7777")),
        ("Conta: ", ("12345", "6")),
    ]
    for separator, (label, groups), padding in product(separators, identifiers, ("", " ")):
        value = label + (padding + separator + padding).join(groups)
        masked = mask_text(value)
        digits = "".join(groups)
        assert not any(digits[i : i + 4] in masked for i in range(len(digits) - 3)), ascii(value)
        assert not re.search(r"\d", masked), ascii(value)


def test_normalized_names_keep_batch_pseudonyms_stable():
    masked, stats = mask_cells([["PIX amélia çorrea", "pi\u200bx ame\u0301lia c\u0327orrea"]])
    assert masked == [["PIX [PESSOA_1]", "pix [PESSOA_1]"]]
    assert stats == {"PESSOA": 2}
