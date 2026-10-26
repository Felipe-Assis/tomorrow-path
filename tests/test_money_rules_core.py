from dataclasses import replace

import pytest

from core.money.rules import Rule, first_match

BASE = Rule(
    id=1,
    priority=10,
    active=True,
    account_id=None,
    description="STEAM",
    match_mode="contains",
    min_amount_cents=None,
    max_amount_cents=None,
    category_id=1,
    category_type="despesa",
    revision=1,
)


def match(rules, **changes):
    return first_match(
        rules,
        **{
            "account_id": 1,
            "description": "  steamgames.com  ",
            "amount_cents": -10915,
            "kind": "despesa",
            **changes,
        },
    )


def test_first_by_priority_and_id_not_input_order():
    earlier = replace(BASE, id=2, priority=1)
    assert match([BASE, earlier]) == earlier
    assert match([replace(BASE, id=2), BASE]) == BASE
    assert match([replace(earlier, active=False), BASE]) == BASE


@pytest.mark.parametrize(
    "amount,expected", [(-10916, False), (-10915, True), (-437, True), (-436, False)]
)
def test_signed_range_includes_both_boundaries(amount, expected):
    candidate = replace(BASE, min_amount_cents=-10915, max_amount_cents=-437)
    assert (match([candidate], amount_cents=amount) is not None) == expected


def test_all_conditions_and_literal_matching():
    exact = replace(BASE, account_id=2, description="STEAMGAMES.COM", match_mode="exact")
    assert match([exact]) is None
    assert match([exact], account_id=2) == exact
    assert match([exact], account_id=2, description="STEAMGAMES.COM PARC 02/03") is None
    assert match([replace(BASE, description=".*")]) is None
    assert match([replace(BASE, description="%")]) is None
    assert match([replace(BASE, description="PAG*LOJA")], description="pag*loja") is not None
    assert match([replace(BASE, description="CAFÉ")], description="CAFÉ   DA ESQUINA") is not None


def test_transfer_never_categorized_and_category_type_matches():
    assert match([BASE], kind="transferencia") is None
    assert match([BASE], kind="receita", amount_cents=10915) is None
    assert match([BASE], kind="estorno", amount_cents=10915) == BASE
