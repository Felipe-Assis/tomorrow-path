"""O que se repete: cálculo puro, com estabelecimentos fictícios."""

from datetime import date

import pytest

from core.money.recurring_spend import (
    SpendEntry,
    SpendGroup,
    common_name,
    merchant_key,
    recurring_spend,
)

TODAY = date(2026, 12, 12)
SOFTWARE, MARKET = 1, 2


def spend(on, reais, description="ACMEFLIX", category=SOFTWARE):
    day = date.fromisoformat(on)
    return SpendEntry(day, round(reais * 100), description, category, on[:7])


def monthly(months, reais, description="ACMEFLIX", category=SOFTWARE, day="10"):
    return [spend(f"2026-{month:02d}-{day}", reais, description, category) for month in months]


def edges(first="2026-01-05", last="2026-12-01"):
    """Compras sem categoria nas pontas: abrem a janela de fevereiro a novembro."""
    return [spend(first, 1, "PONTA UM", None), spend(last, 1, "PONTA DOIS", None)]


def lines(entries, today=TODAY):
    return recurring_spend([*edges(), *entries], today).lines


def test_window_leaves_the_incomplete_edges_out():
    result = recurring_spend([*edges(last="2026-11-20"), *monthly(range(1, 12), 30)], TODAY)
    # Dezembro é o mês atual, novembro é o da última compra e janeiro é o primeiro com dados.
    assert result.months == [f"2026-{month:02d}" for month in range(2, 11)]
    [line] = result.lines
    assert (line.total_cents, line.monthly_cents) == (27000, 3000)


def test_window_has_at_most_twelve_months():
    result = recurring_spend(edges(first="2024-01-05"), TODAY)
    assert (result.months[0], result.months[-1], len(result.months)) == ("2025-12", "2026-11", 12)


def test_future_purchase_does_not_make_the_current_month_complete():
    assert recurring_spend(edges(last="2027-03-01"), TODAY).months[-1] == "2026-11"


def test_service_that_changed_its_description_is_one_line():
    [line] = lines(
        [
            *monthly([3, 4, 5], 50, "SERVICO X INTERNET"),
            *monthly([6, 7, 8, 9, 10, 11], 52, "DL *SERVICO X BRASIL"),
        ]
    )
    assert (line.group, line.name) == (SpendGroup.fixed, "SERVICO X")
    assert line.total_cents == 46200


@pytest.mark.parametrize("prefix", ["DL *", "DL*", "MP *", "EBN *", "IFD*", "PAG*", "mp  * "])
def test_intermediary_prefix_is_not_the_merchant(prefix):
    assert merchant_key(f"{prefix}Acmeflix") == merchant_key("ACMEFLIX 123") == "ACMEFLIX"


def test_accents_and_numbers_do_not_split_the_merchant():
    assert merchant_key("PADARIA DO ZÉ 0042") == merchant_key("Padaria Ze") == "ZE"


def test_generic_word_does_not_join_two_stores():
    entries = monthly(range(2, 12), 300, "SUPERMERCADO ALFA", MARKET)
    entries += monthly(range(2, 12), 100, "SUPERMERCADO BETA", MARKET)
    assert [(line.name, line.monthly_cents) for line in lines(entries)] == [
        ("SUPERMERCADO ALFA", 30000),
        ("SUPERMERCADO BETA", 10000),
    ]
    # Só palavras genéricas: agrupa apenas a descrição idêntica.
    assert merchant_key("PADARIA") != merchant_key("PADARIA E RESTAURANTE")


def test_same_name_in_two_categories_is_two_lines():
    found = lines([*monthly([3, 4, 5], 50), *monthly([3, 4, 5], 80, category=MARKET)])
    assert [(line.category_id, line.total_cents) for line in found] == [
        (MARKET, 24000),
        (SOFTWARE, 15000),
    ]


@pytest.mark.parametrize(
    "description", ["PIX CRED MARIA LUA", "PIX ENVIADO MARIA LUA", "Pix - Maria Lua 0042"]
)
def test_pix_groups_by_the_whole_name(description):
    assert merchant_key(description) == merchant_key("PIX MARIA LUA")
    assert merchant_key(description) != merchant_key("PIX CRED MARIA SOL")
    assert merchant_key(description) != merchant_key("MARIA LUA BOLOS")


@pytest.mark.parametrize(
    "method",
    ["PAGTO BOLETO", "PAGAMENTO EFETUADO", "COMPRA NO DEBITO", "DEB AUTOM", "Débito automático:"]
    + ["Pagamento efetuado:", "Pagamento de Título:", "Compra no débito:", "Pix enviado:"]
    + ["Transferência por Pix", "PAGTO BOLETO 0042", "PAG TIT", "COMPRA COM CARTAO -"]
    + ["TRANSFERENCIA ENVIADA PELO PIX -", "Transferência efetuada pela TED"],
)
def test_payment_method_is_not_a_store(method):
    assert merchant_key(method) is None
    assert merchant_key(f"{method} Luz Serena") != merchant_key(f"{method} Agua Clara")
    [line] = lines(monthly(range(2, 12), 30, f"{method} Luz Serena"))
    assert (line.group, line.name.removeprefix("PIX ")) == (SpendGroup.fixed, "LUZ SERENA")


def test_spending_without_a_store_goes_to_the_category():
    [line] = lines(monthly(range(2, 12), 30, "PAGTO BOLETO"))
    assert (line.group, line.name) == (SpendGroup.spread, None)


def test_store_is_the_same_whatever_the_payment_method():
    for method in ("Débito automático: ", "Compra no débito: MP *", "PAGTO BOLETO "):
        assert merchant_key(f"{method}Acmeflix") == "ACMEFLIX"
    for method in ("Transferência por Pix ", "TRANSFERENCIA ENVIADA PELO PIX - "):
        assert merchant_key(f"{method}Maria Lua") == merchant_key("PIX MARIA LUA")


@pytest.mark.parametrize(
    ("variants", "key", "name"),
    [
        (
            ["AMAZON", "AMAZON BR", "Amazon.com.br", "COMPRA NO DEBITO AMAZON BR"],
            "AMAZON",
            "AMAZON",
        ),
        (["UBER", "UBERRIDES", "UBER *TRIP", "UBER* TRIP HELP.UBER.COM"], "UBER", "UBER"),
        (["Jae*-*pedido", "JAE", "JAE*-*PEDIDO 0042"], "JAE", "JAE"),
    ],
)
def test_same_place_has_one_name(variants, key, name):
    assert {merchant_key(text) for text in variants} == {key}
    assert {common_name(key, [text]) for text in variants} == {name}


@pytest.mark.parametrize(
    ("one", "other"),
    [
        ("POSTO BR", "POSTO"),
        ("UBERLANDIA LANCHES", "UBER"),
        ("LOJA PEDIDO", "LOJA"),
        ("AUTO POSTO BR", "AUTO POSTO"),
    ],
)
def test_cleaning_the_name_does_not_join_stores(one, other):
    assert merchant_key(one) != merchant_key(other)


def test_cleaning_keeps_what_tells_stores_apart():
    assert common_name("BR", ["POSTO BR"]) == "POSTO BR"
    assert common_name("GOOGLE", ["GOOGLE *VIDEOS"]) == "GOOGLE VIDEOS"
    assert common_name("UBER", ["UBER EATS"]) == "UBER EATS"


def test_super_is_a_generic_word():
    assert merchant_key("SUPER ALFA") == merchant_key("SUPERMERCADO ALFA") == "ALFA"


def test_empty_month_in_the_middle_counts_as_zero():
    [line] = lines(monthly([7, 9, 11], 40))
    assert line.group == SpendGroup.habit
    assert line.month_cents == [0] * 5 + [4000, 0, 4000, 0, 4000]
    assert line.monthly_cents == 1200  # R$ 120 em 10 meses


@pytest.mark.parametrize(
    ("values", "group"),
    [
        ((10, 100, 115, 100), SpendGroup.fixed),  # só as 3 últimas decidem; 15% é o limite
        ((100, 100, 100, 115.01), SpendGroup.habit),
    ],
)
def test_fixed_value_may_vary_up_to_15_percent(values, group):
    entries = [spend(f"2026-{8 + i:02d}-10", value) for i, value in enumerate(values)]
    assert [line.group for line in lines(entries)] == [group]


@pytest.mark.parametrize(
    ("charged", "group"),
    [
        ([3, 4, 5, 7, 8, 9], SpendGroup.fixed),  # um mês pulado na série: troca de ciclo
        ([2, 4, 6, 7, 8], SpendGroup.habit),  # dois meses pulados
        ([5, 6, 7, 9, 10], SpendGroup.fixed),  # o pulo pode estar entre as 3 últimas
        ([8, 9, 11], SpendGroup.fixed),
        ([5, 7, 8, 10, 11], SpendGroup.habit),
    ],
)
def test_fixed_value_may_skip_one_month(charged, group):
    assert [line.group for line in lines(monthly(charged, 40))] == [group]


def test_two_charges_in_a_month_are_a_habit():
    [line] = lines([*monthly([9, 10, 11], 40), spend("2026-10-25", 40)])
    assert line.group == SpendGroup.habit


def test_two_months_are_neither_fixed_nor_habit():
    assert lines(monthly([10, 11], 40)) == []


def test_refund_reduces_its_month_and_is_not_a_charge():
    [line] = lines([*monthly([8, 9, 10, 11], 40), spend("2026-10-12", -15)])
    assert line.group == SpendGroup.fixed
    assert line.month_cents[-4:] == [4000, 4000, 2500, 4000]
    # Cobrança toda devolvida não conta como mês em que o gasto apareceu.
    assert lines([*monthly([9, 10, 11], 40), spend("2026-10-12", -40)]) == []


def test_fixed_value_missing_in_the_last_two_months_has_stopped():
    result = recurring_spend(
        [*edges(), *monthly(range(2, 10), 100, "ACMEFLIX"), *monthly(range(2, 11), 20, "BETAFLIX")],
        TODAY,
    )
    assert [(line.name, line.stopped) for line in result.lines] == [
        ("BETAFLIX", False),
        ("ACMEFLIX", True),
    ]
    assert result.monthly_cents == 2000


def test_habit_missing_in_the_last_three_months_has_stopped():
    entries = [*monthly(range(2, 9), 30), *monthly(range(2, 9), 20, day="20")]
    result = recurring_spend([*edges(), *entries], TODAY)
    assert [(line.group, line.stopped) for line in result.lines] == [(SpendGroup.habit, True)]
    assert result.monthly_cents == 0
    assert [line.stopped for line in lines([*entries, spend("2026-09-10", 30)])] == [False]


def test_spread_missing_in_the_last_three_months_has_stopped():
    entries = [spend(f"2026-{i + 2:02d}-10", 40, f"LOJA N{i}") for i in range(7)]
    result = recurring_spend([*edges(), *entries], TODAY)
    assert [(line.group, line.stopped) for line in result.lines] == [(SpendGroup.spread, True)]
    assert result.monthly_cents == 0
    assert [line.stopped for line in lines([*entries, spend("2026-09-10", 40, "N9")])] == [False]


def test_month_not_imported_yet_is_not_a_month_without_spending():
    entries = [spend("2026-01-05", 1, "PONTA", None), *monthly(range(2, 10), 40)]
    entries.append(spend("2026-12-03", 8, "CAFE", None))
    cases = (
        (date(2026, 9, 20), "2026-08", False),  # o cartão foi importado só até setembro
        (date(2026, 8, 20), "2026-11", True),  # parada há mais de 3 meses, a conta não segura o fim
    )
    for card, last, stopped in cases:
        result = recurring_spend(entries, TODAY, [card, date(2026, 12, 3)])
        assert (result.months[-1], result.lines[0].stopped) == (last, stopped)


def test_refund_without_category_follows_its_only_store():
    refund = spend("2026-10-12", -15, "ESTORNO ACMEFLIX", None)
    entries = monthly([8, 9, 10, 11], 40)
    result = recurring_spend([*edges(), *entries, refund], TODAY)
    assert result.lines[0].month_cents[-4:] == [4000, 4000, 2500, 4000]
    assert result.loose_refunds == []
    # Com a loja em duas categorias, não dá para saber de qual descontar.
    entries += monthly([8, 9, 10, 11], 70, category=MARKET)
    result = recurring_spend([*edges(), *entries, refund], TODAY)
    assert [line.total_cents for line in result.lines] == [28000, 16000]
    assert result.loose_refunds == ["2026-10"]


def test_fixed_value_is_the_last_charge_and_changes_against_the_previous_value():
    result = recurring_spend(
        [*edges(), *monthly([5, 6], 90), *monthly([7, 8], 99.9), *monthly([9, 10, 11], 109.9)],
        TODAY,
    )
    [line] = result.lines
    assert (line.monthly_cents, result.monthly_cents) == (10990, 10990)
    assert (line.total_cents, line.average_cents) == (70950, 7095)
    assert (line.change_cents, line.change_month) == (1000, "2026-09")


def test_new_fixed_service_did_not_go_up():
    [line] = lines(monthly([9, 10, 11], 40))
    assert (line.monthly_cents, line.change_cents, line.change_month) == (4000, None, None)


def test_habit_compares_the_last_three_months_with_the_previous_three():
    entries = [*monthly(range(6, 12), 30), *monthly(range(6, 12), 20, day="20")]
    [line] = lines([*entries, spend("2026-11-25", 3)])
    assert (line.monthly_cents, line.average_cents) == (3030, 3030)
    assert (line.change_cents, line.change_month) == (100, None)


def test_habit_change_is_null_with_less_than_six_months():
    entries = [*monthly(range(6, 12), 30), *monthly(range(6, 12), 20, day="20")]
    for first, change in (("2026-06-01", None), ("2026-05-01", 0)):
        result = recurring_spend([*edges(first=first), *entries], TODAY)
        assert result.lines[0].change_cents == change


def test_habit_concentrated_in_one_month_is_not_a_repetition():
    values = (80, 440, 100, 350)
    regular = [spend(f"2026-{i + 4:02d}-10", value) for i, value in enumerate(values)]
    assert [line.group for line in lines(regular)] == [SpendGroup.habit]
    result = recurring_spend([*edges(), *regular, spend("2026-09-10", 6000)], TODAY)
    assert (result.lines, result.monthly_cents) == ([], 0)
    # Exatamente metade ainda é repetição.
    half = [spend("2026-09-10", 100), spend("2026-10-10", 50), spend("2026-11-10", 50)]
    assert len(lines(half)) == 1


def test_concentrated_habit_goes_back_to_the_category():
    habit = [spend("2026-03-10", 30), spend("2026-04-10", 10), spend("2026-05-10", 10)]
    others = [spend(f"2026-{i + 6:02d}-10", 40, f"LOJA N{i}") for i in range(3)]
    [line] = lines([*habit, *others])
    assert (line.group, line.total_cents) == (SpendGroup.spread, 17000)


def test_category_concentrated_in_one_month_has_no_line():
    entries = [spend(f"2026-{i + 2:02d}-10", 40, f"LOJA N{i}") for i in range(6)]
    assert [line.group for line in lines(entries)] == [SpendGroup.spread]
    assert lines([*entries, spend("2026-09-10", 300, "OUTRA")]) == []


def test_spread_is_what_is_left_of_a_frequent_category():
    names = ["ALFA", "BETA", "GAMA", "DELTA", "OMEGA"]
    entries = [spend(f"2026-{2 * i + 2:02d}-10", 50, name) for i, name in enumerate(names)]
    entries += monthly([9, 10, 11], 40)
    fixed, spread = lines(entries)
    assert (fixed.group, fixed.total_cents) == (SpendGroup.fixed, 12000)
    assert (spread.group, spread.name, spread.category_id) == (SpendGroup.spread, None, SOFTWARE)
    # Cada gasto em um só grupo: os da assinatura não entram de novo na categoria.
    assert spread.total_cents == 25000
    # Em 4 de 10 meses a sobra não é frequente; sem categoria, não há linha a mostrar.
    assert [line.group for line in lines(entries[1:])] == [SpendGroup.fixed]
    loose = [spend(str(e.purchased_on), 50, e.description, None) for e in entries[:5]]
    assert lines(loose) == []


def test_less_than_three_complete_months_has_no_line():
    result = recurring_spend([*edges(first="2026-09-01"), *monthly([10, 11], 40)], TODAY)
    assert (result.months, result.lines, result.monthly_cents) == (["2026-10", "2026-11"], [], 0)
    assert recurring_spend([], TODAY).months == []


def test_spread_shows_its_five_biggest_stores():
    names = ["ALFA", "BETA", "GAMA", "DELTA", "OMEGA", "SIGMA"]
    entries = [spend(f"2026-{i + 2:02d}-10", 50 + i, f"LOJA {n}") for i, n in enumerate(names)]
    [line] = lines([*entries, spend("2026-11-10", 20, "LOJA ALFA")])
    assert [(store.name, store.total_cents) for store in line.stores] == [
        ("LOJA ALFA", 7000),
        ("LOJA SIGMA", 5500),
        ("LOJA OMEGA", 5400),
        ("LOJA DELTA", 5300),
        ("LOJA GAMA", 5200),
    ]
    assert lines(monthly([9, 10, 11], 40))[0].stores == []


def test_each_month_points_to_the_statements_of_its_purchases():
    late = SpendEntry(date(2026, 11, 28), 4000, "ACMEFLIX", SOFTWARE, "2026-12")
    [line] = lines([*monthly([9, 10, 11], 40), late])
    assert line.month_ledgers[-4:] == [[], ["2026-09"], ["2026-10"], ["2026-11", "2026-12"]]
    # O estorno lançado em outro mês não vira link: com a categoria da linha, abriria vazio.
    refund = SpendEntry(date(2026, 10, 25), -500, "ACMEFLIX", None, "2026-11")
    [line] = lines([*monthly([9, 10, 11], 40), refund])
    assert line.month_ledgers[-2:] == [["2026-10"], ["2026-11"]]
