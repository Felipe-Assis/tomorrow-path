"""Critério de possíveis repetidos: função pura, só dados fictícios."""

from dataclasses import replace
from datetime import date, timedelta
from time import perf_counter

import pytest

from core.money.duplicates import Entry, Level, find_duplicates, similar


def entry(id, desc="PADARIA EXEMPLO", day=10, amount=-4590, origin="lote:1", **extra):
    return Entry(
        id=id,
        account_id=extra.pop("account_id", 1),
        posted_on=date(2026, 10, 1) + timedelta(days=day - 1),
        amount_cents=amount,
        description=desc,
        origins=origin if isinstance(origin, tuple) else (origin,),
        **extra,
    )


def found(*entries, ignored=frozenset(), periods=None):
    pairs = find_duplicates(entries, ignored, periods or {})
    return [(p.first_id, p.second_id, p.level) for p in pairs]


def test_two_sources_one_day_apart_are_probable_and_explained():
    pairs = find_duplicates(
        [entry(1, "PAG*PADARIA EXEMPLO"), entry(2, "Padaria Exemplo Sao Paulo", 11, origin="m")]
    )
    assert [(p.first_id, p.second_id, p.level) for p in pairs] == [(1, 2, Level.provavel)]
    assert pairs[0].reason == "Mesmo valor, um dia de diferença, nomes parecidos"


@pytest.mark.parametrize("days,expected", [(0, 1), (3, 1), (4, 0)])
def test_date_window_is_three_days(days, expected):
    assert len(found(entry(1), entry(2, day=10 + days, origin="m"))) == expected


@pytest.mark.parametrize(
    "other",
    [
        dict(amount=4590),  # estorno da compra
        dict(amount=-4591),
        dict(account_id=2),
        dict(desc="FARMACIA MODELO"),
    ],
)
def test_sign_amount_account_and_name_must_match(other):
    assert found(entry(1), entry(2, origin="m", **other)) == []


def test_same_origin_is_only_possible():
    assert found(entry(1), entry(2)) == [(1, 2, Level.possivel)]
    # O segundo arquivo trouxe uma linha nova e reconheceu a outra: ele lista as duas.
    assert found(entry(1, origin=("lote:1", "lote:2")), entry(2, origin="lote:2")) == [
        (1, 2, Level.possivel)
    ]
    reason = find_duplicates([entry(1), entry(2)])[0].reason
    assert reason == "Mesmo valor, mesmo dia, mesmo nome, na mesma importação"


def test_different_bank_ids_are_two_operations():
    a = entry(1, bank_ids=(("ofx:077", "F1"),))
    other = dict(origin="lote:2", bank_ids=(("ofx:077", "F2"),))
    assert found(a, entry(2, **other)) == [(1, 2, Level.possivel)]
    assert found(a, entry(2, origin="lote:2", bank_ids=(("pluggy", "F2"),))) == [
        (1, 2, Level.provavel)
    ]
    # O mesmo arquivo listou os dois: o banco já disse que são duas compras.
    assert found(a, entry(2, bank_ids=(("ofx:077", "F2"),))) == []
    assert (
        found(
            entry(1, origin=("lote:1", "lote:2"), bank_ids=(("ofx:077", "F1"),)), entry(2, **other)
        )
        == []
    )


def test_files_of_one_source_whose_periods_do_not_cross_never_repeat():
    october = ("ofx:077", date(2026, 10, 1), date(2026, 10, 31))
    november = ("ofx:077", date(2026, 11, 1), date(2026, 11, 30))
    coffee = entry(1, day=31), entry(2, day=32, origin="lote:2")
    assert found(*coffee, periods={"lote:1": october, "lote:2": november}) == []
    overlap = {"lote:1": october, "lote:2": ("ofx:077", date(2026, 10, 31), date(2026, 11, 30))}
    assert found(*coffee, periods=overlap) == [(1, 2, Level.provavel)]
    # Fontes diferentes podem datar a mesma compra em dias diferentes; o manual não tem período.
    sources = {"lote:1": october, "lote:2": ("pdf:inter", *november[1:])}
    assert found(*coffee, periods=sources) == [(1, 2, Level.provavel)]
    by_hand = entry(1, day=31), entry(2, day=32, origin="manual")
    assert found(*by_hand, periods={"lote:1": october}) == [(1, 2, Level.provavel)]


def test_different_installments_of_one_purchase_are_not_suggested():
    first = entry(1, "LOJA MODELO (PARCELA 01 DE 05)")
    assert found(first, entry(2, "LOJA MODELO (PARCELA 02 DE 05)", origin="lote:2")) == []
    assert found(first, entry(2, "LOJA MODELO", origin="lote:2", installment=(2, 5))) == []
    assert found(first, entry(2, "LOJA MODELO PARC 1/5", origin="lote:2"))[0][2] == "provavel"
    assert found(first, entry(2, "LOJA MODELO", origin="m"))[0][2] == "provavel"


def test_frequent_charges_are_at_most_possible_and_silent_within_one_source():
    rides = [entry(i, "VIACAO EXEMPLO", day=i * 2, amount=-500) for i in range(1, 5)]
    assert found(*rides) == []
    assert found(*rides, entry(9, "VIACAO EXEMPLO", day=2, amount=-500, origin="m")) == [
        (1, 9, Level.possivel)
    ]


def test_each_line_matches_one_line_of_the_other_source():
    pairs = found(entry(1), entry(2), entry(3, origin="m"), entry(4, origin="m"))
    probable = [p[:2] for p in pairs if p[2] == "provavel"]
    assert probable == [(1, 3), (2, 4)]


def test_typed_income_matches_the_imported_one_by_any_name_as_possible():
    typed = entry(1, "SALARIO", amount=500000, origin="manual", income=True)
    bank = entry(2, "RECEBIMENTO ORGAO X", day=13, amount=500000, income=True)
    assert found(typed, bank) == [(1, 2, Level.possivel)]
    # Só receita, só entre digitado e importado, e o nome parecido tem preferência.
    assert found(replace(typed, income=False), replace(bank, income=False)) == []
    assert found(replace(typed, origins=("lote:2",)), bank) == []
    assert found(typed, replace(bank, origins=("manual",))) == []
    named = replace(bank, id=3, description="SALARIO MENSAL")
    near = replace(bank, posted_on=typed.posted_on)
    assert [pair[:2] for pair in found(typed, near, named)] == [(1, 3)]


def test_ignored_pair_does_not_return():
    assert found(entry(1), entry(2, origin="m"), ignored={(1, 2)}) == []


def test_probable_first_then_most_recent():
    pairs = found(
        entry(1),
        entry(2),
        entry(3, "LIVRARIA TESTE", 2, -900),
        entry(4, "LIVRARIA TESTE", 2, -900, "m"),
        entry(5, "MERCEARIA TESTE", 5, -800),
        entry(6, "MERCEARIA TESTE", 5, -800, "m"),
    )
    assert [p[:2] for p in pairs] == [(5, 6), (3, 4), (1, 2)]


@pytest.mark.parametrize(
    "a,b,expected",
    [
        ("MP *LOJAMODELO", "LOJA MODELO", True),
        ("MERCADOPAGO*LOJA MODELO 123", "Loja Modelo", True),
        ("SUPERMERCADO EXEMP", "SUPERMERCADO EXEMPLO LTDA", True),
        ("PIX ENVIADO JOANA TESTE", "PIX ENVIADO MARIO TESTE", False),
        ("PIX ENVIADO", "PIX ENVIADO", True),
        ("PIX ENVIADO", "PIX ENVIADO JOANA", False),
        ("TED 123", "TED 456", False),
        ("CAFÉ DA PRAÇA", "CAFE DA PRACA", True),
    ],
)
def test_similar_names(a, b, expected):
    assert similar(a, b) is expected
    assert similar(b, a) is expected


def test_ten_thousand_entries_do_not_compare_all_pairs():
    entries = [
        entry(i, f"LOJA {'ABCDEFGHIJ'[i % 10] * 5}", i % 900, -(i % 500) - 1, f"lote:{i % 7}")
        for i in range(10_000)
    ]
    start = perf_counter()
    find_duplicates(entries)
    # Todos contra todos seriam 50 milhões de pares; a folga cobre uma máquina ocupada.
    assert perf_counter() - start < 3
