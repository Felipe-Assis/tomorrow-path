"""Achados do Diário: cada um no mínimo e logo abaixo, com lojas e valores fictícios."""

from datetime import date, timedelta

import pytest

from core.money.cents import card_competence_month
from core.money.journal import (
    BASE_WEEKS,
    Book,
    Coverage,
    FactKind,
    FindingKind,
    Movement,
    Pending,
    Purchase,
    Refund,
    findings,
    month_days,
    stone_sizes,
    week_days,
    week_fact,
    week_start,
)
from core.money.recurring_spend import merchant_key, merchant_name

LAST_WEEK = date(2026, 11, 16)  # segunda-feira; a importação vai até o domingo, 22


def days(start, end):
    return [start + timedelta(days=n) for n in range((end - start).days + 1)]


def buy(day, cents, text="LOJA FAROL", category=None, **extra):
    return Purchase(day, cents, text, category, **extra)


def book(
    purchases,
    *,
    start,
    until=date(2026, 11, 22),
    refunds=(),
    pending=(),
    coverage=None,
    today=date(2027, 1, 31),
):
    moves = [Movement(1, day, True) for day in days(start, until)]
    coverage = coverage or Coverage(moves)
    return Book(list(purchases), list(refunds), list(pending), coverage, today)


def only(kind, value):
    return next((item for item in findings(value) if item.kind is kind), None)


# Semana fora do costume


def weekly(totals):
    """Uma compra por semana, da mais nova para a mais antiga; nomes distintos."""
    return [buy(LAST_WEEK - timedelta(weeks=n), cents, f"L{n}X") for n, cents in enumerate(totals)]


@pytest.mark.parametrize(
    ("total", "percent"),
    [(12501, 25), (12500, None), (7500, None), (7499, -25), (20000, 100)],
)
def test_week_is_unusual_only_outside_the_band(total, percent):
    value = book(weekly([total] + [10000] * 5), start=LAST_WEEK - timedelta(weeks=5))
    found = only(FindingKind.week, value)
    assert (found and found.percent) == percent
    if found:
        assert (found.start, found.end) == (LAST_WEEK, date(2026, 11, 22))
        assert (found.cents, found.base_cents, found.of) == (total, 10000, 5)
        assert [day.date for day in found.days] == [LAST_WEEK]


def test_week_needs_five_weeks_before_it():
    assert (
        only(
            FindingKind.week,
            book(weekly([50000] + [10000] * 4), start=LAST_WEEK - timedelta(weeks=4)),
        )
        is None
    )


def test_week_compares_with_the_eight_before_and_not_older():
    value = book(
        weekly([50000] + [10000] * BASE_WEEKS + [90000] * 9), start=LAST_WEEK - timedelta(weeks=17)
    )
    found = only(FindingKind.week, value)
    assert (found.base_cents, found.of) == (10000, 8)


def test_week_median_with_an_even_count_keeps_the_half_cent():
    # Mediana 100,5: 125,625 é o limite de cima.
    totals = [101, 101, 101, 100, 100, 100]
    start = LAST_WEEK - timedelta(weeks=6)
    assert only(FindingKind.week, book(weekly([125, *totals]), start=start)) is None
    assert only(FindingKind.week, book(weekly([126, *totals]), start=start)).percent == 25


@pytest.mark.parametrize("where", [0, 1])
def test_pending_or_loose_refund_takes_the_week_out(where):
    start = LAST_WEEK - timedelta(weeks=5)
    purchases = weekly([50000] + [10000] * 5)
    day = LAST_WEEK - timedelta(weeks=where, days=-2)
    pending = [Pending(day, 100, "OUTRA", None)]
    assert only(FindingKind.week, book(purchases, start=start, pending=pending)) is None
    refunds = [Refund(day, 100, None)]
    assert only(FindingKind.week, book(purchases, start=start, refunds=refunds)) is None


def test_half_imported_week_is_not_compared_and_the_previous_one_is():
    purchases = [buy(date(2026, 11, 23), 100), *weekly([50000] + [10000] * 5)]
    value = book(purchases, start=LAST_WEEK - timedelta(weeks=5), until=date(2026, 11, 25))
    assert only(FindingKind.week, value).start == LAST_WEEK


def test_week_across_month_and_year():
    last = date(2026, 12, 28)
    purchases = [buy(last + timedelta(days=5), 50000)]  # 2 de janeiro
    purchases += [buy(last - timedelta(weeks=n), 10000) for n in range(1, 6)]
    value = book(purchases, start=last - timedelta(weeks=5), until=date(2027, 1, 3))
    found = only(FindingKind.week, value)
    assert (found.start, found.end, found.cents) == (last, date(2027, 1, 3), 50000)


def test_the_running_sunday_is_not_a_finished_week():
    sunday = date(2026, 11, 22)
    purchases = weekly([50000] + [10000] * 6)
    start = LAST_WEEK - timedelta(weeks=6)
    running = book(purchases, start=start, today=sunday)
    assert only(FindingKind.week, running) is None
    assert running.last_week() == LAST_WEEK - timedelta(weeks=1)
    assert week_fact(running, LAST_WEEK, {}).kind is FactKind.largest
    finished = book(purchases, start=start, today=sunday + timedelta(days=1))
    assert only(FindingKind.week, finished).start == LAST_WEEK


# Dia da semana mais caro


def weekday_book(*, weeks=8, high=1500, base=1000, wins=None, **extra):
    """Todo dia custa `base`; o sábado custa `high` nas `wins` semanas mais novas."""
    purchases = []
    for n in range(weeks):
        for day in week_days(LAST_WEEK - timedelta(weeks=n)):
            top = day.weekday() == 5 and (wins is None or n < wins)
            purchases.append(buy(day, high if top else base, f"L{day.toordinal()}X"))
    return book(purchases, start=LAST_WEEK - timedelta(weeks=weeks - 1), **extra)


def test_weekday_at_eight_weeks_and_one_and_a_half_times():
    found = only(FindingKind.weekday, weekday_book())
    assert (found.count, found.of, found.cents, found.base_cents) == (8, 8, 1500, 1000)
    assert {day.date.weekday() for day in found.days} == {5}
    assert (found.start, found.end) == (date(2026, 9, 28), date(2026, 11, 22))


@pytest.mark.parametrize("change", [{"weeks": 7}, {"high": 1499}])
def test_weekday_just_below_the_minimum(change):
    assert only(FindingKind.weekday, weekday_book(**change)) is None


def test_weekday_counts_only_the_weeks_it_led():
    found = only(FindingKind.weekday, weekday_book(wins=5))
    assert (found.count, found.of, len(found.days)) == (5, 8, 5)


def test_weekday_with_the_highest_median_must_lead_half_of_the_weeks():
    value = weekday_book()
    for n in range(5):  # a terça supera o sábado em 5 das 8 semanas, e nas outras some
        day = LAST_WEEK - timedelta(weeks=n, days=-(n % 5))
        value.purchases.append(buy(day, 9000, "AVULSA X"))
    value = Book(value.purchases, [], [], value.coverage, value.today)
    assert only(FindingKind.weekday, value) is None


def test_weekday_swaps_a_week_with_pending_for_an_older_one():
    pending = [Pending(LAST_WEEK, 100, "OUTRA", None)]
    assert only(FindingKind.weekday, weekday_book(pending=pending)) is None
    found = only(FindingKind.weekday, weekday_book(weeks=9, pending=pending))
    assert (found.of, found.end) == (8, LAST_WEEK - timedelta(days=1))


def test_weekday_needs_spending_in_half_of_the_days():
    purchases = [buy(LAST_WEEK - timedelta(weeks=n, days=-5), 9000) for n in range(8)]
    value = book(purchases, start=LAST_WEEK - timedelta(weeks=7))
    assert only(FindingKind.weekday, value) is None


# Mês concentrado

OCTOBER = month_days(date(2026, 10, 1))


def month_book(spend_days=20, top=200, **extra):
    """20 dias: 5 de `top` e 15 de 100. Com 200, os cinco são 1000 de 2500, 40%."""
    purchases = [
        buy(day, top if n < 5 else 100, f"L{n}X", refunded=True)
        for n, day in enumerate(OCTOBER[:spend_days])
    ]
    return book(purchases, start=OCTOBER[0], until=OCTOBER[-1], **extra)


def test_month_concentrated_at_forty_percent_and_twenty_days():
    found = only(FindingKind.month, month_book())
    assert (found.percent, found.cents, found.base_cents, found.count) == (40, 1000, 2500, 5)
    assert [day.date for day in found.days] == OCTOBER[:5]
    assert (found.start, found.end) == (OCTOBER[0], OCTOBER[-1])


@pytest.mark.parametrize("change", [{"spend_days": 19}, {"top": 199}])
def test_month_just_below_the_minimum(change):
    assert only(FindingKind.month, month_book(**change)) is None


def test_month_with_pending_or_half_imported_is_silent():
    pending = [Pending(OCTOBER[30], 100, "OUTRA", None)]
    assert only(FindingKind.month, month_book(pending=pending)) is None
    late = Coverage(Movement(1, day, True) for day in OCTOBER[1:])
    assert only(FindingKind.month, month_book(coverage=late)) is None


def test_month_in_progress_says_until_when():
    until = date(2026, 11, 22)
    purchases = [buy(day, 900 if day.day <= 5 else 100) for day in days(date(2026, 11, 1), until)]
    found = only(FindingKind.month, book(purchases, start=date(2026, 11, 1)))
    assert (found.start, found.end) == (date(2026, 11, 1), until)


# Voltou ao mesmo lugar

PLACE_START = date(2026, 10, 24)  # 30 dias até 22/11


def place_book(texts, *, start=PLACE_START, **extra):
    purchases = [
        buy(PLACE_START + timedelta(days=3 * n), 5000, text, category)
        for n, (text, category) in enumerate(texts)
    ]
    return book(purchases, start=start, **extra)


def test_place_in_three_days_of_thirty():
    texts = [("PADARIA GIRASSOL", 1), ("PAG*PADARIA GIRASSOL", 1), ("PADARIA GIRASSOL 02", None)]
    found = only(FindingKind.place, place_book(texts))
    assert (found.name, found.count, found.of) == ("PADARIA GIRASSOL", 3, 30)
    assert found.cents == 15000
    assert found.start == PLACE_START


def test_place_just_below_the_minimum():
    texts = [("PADARIA GIRASSOL", 1)] * 3
    assert only(FindingKind.place, place_book(texts[:2])) is None
    late = PLACE_START + timedelta(days=1)
    assert only(FindingKind.place, place_book(texts, start=late)) is None


def test_place_counts_days_and_not_purchases():
    purchases = [buy(PLACE_START, 5000), buy(PLACE_START, 5000), buy(PLACE_START, 5000)]
    assert only(FindingKind.place, book(purchases, start=PLACE_START)) is None


@pytest.mark.parametrize(
    "texts",
    [
        [("JOAO LANCHES", 1), ("JOAO BARBEARIA", 1), ("JOAO PNEUS", 1)],  # só a palavra em comum
        [("MERCADO FLOR", 1), ("PADARIA FLOR", 1), ("BAR FLOR", 1)],
        [("LOJA FLOR DO VALE", 1), ("LOJA FLOR DO CAMPO", 1), ("LOJA FLOR DO VALE", 1)],
        [("PIX ENVIADO MARIA LUA", 1)] * 3,
        [("PAGTO BOLETO", 1)] * 3,
    ],
)
def test_place_stays_quiet_when_it_may_be_another(texts):
    assert only(FindingKind.place, place_book(texts)) is None


def test_place_ignores_the_repeated_prefix_and_the_store_number():
    texts = [("AMAZON BR *AMAZON BR", 1), ("AMAZON BR", 2), ("AMAZON BR 123 45", None)]
    found = only(FindingKind.place, place_book(texts))
    assert (found.name, found.count) == ("AMAZON", 3)


def test_place_with_a_pending_visit_is_silent_but_another_store_is_not():
    texts = [("PADARIA GIRASSOL", 1)] * 3
    waiting = Pending(date(2026, 11, 20), 100, "PADARIA GIRASSOL", None)
    assert only(FindingKind.place, place_book(texts, pending=[waiting])) is None
    other = Pending(date(2026, 11, 20), 100, "LIVRARIA LUA", None)
    assert only(FindingKind.place, place_book(texts, pending=[other])).count == 3


# Compras pequenas


def small_book(count=10, cents=2999, **extra):
    purchases = [buy(OCTOBER[n], cents, f"L{n}X") for n in range(count)]
    return book(purchases, start=OCTOBER[0], until=OCTOBER[-1], **extra)


def test_small_purchases_at_ten_and_below_thirty():
    found = only(FindingKind.small, small_book())
    assert (found.count, found.cents, len(found.days)) == (10, 29990, 10)


@pytest.mark.parametrize("change", [{"count": 9}, {"cents": 3000}])
def test_small_purchases_just_below_the_minimum(change):
    assert only(FindingKind.small, small_book(**change)) is None


def test_small_ignores_partly_refunded_and_tax_and_waits_for_small_pending():
    value = small_book(9)
    value.purchases.append(buy(OCTOBER[20], 500, refunded=True))
    value.purchases.append(buy(OCTOBER[21], 500, "IOF INTERNACIONAL", fee=True))
    assert (
        only(FindingKind.small, Book(value.purchases, [], [], value.coverage, value.today)) is None
    )
    waiting = Pending(OCTOBER[25], 2999, "X", None)
    assert only(FindingKind.small, small_book(pending=[waiting])) is None
    large = Pending(OCTOBER[25], 3000, "X", None)
    assert only(FindingKind.small, small_book(pending=[large])).count == 10


# Categoria que subiu


def category_book(recent=(50000,) * 3, earlier=(40000,) * 3, *, start=date(2026, 5, 1), **extra):
    months = zip(range(10, 4, -1), (*recent, *earlier), strict=True)
    purchases = [
        buy(date(2026, month, 10), cents, f"L{month}X", 7) for month, cents in months if cents
    ]
    purchases += extra.pop("more", [])
    return book(purchases, start=start, until=OCTOBER[-1], **extra)


def test_category_at_twenty_five_percent_and_a_hundred_a_month():
    found = only(FindingKind.category, category_book())
    assert (found.percent, found.cents, found.base_cents) == (25, 50000, 40000)
    assert (found.category_id, found.start, found.end) == (7, date(2026, 8, 1), OCTOBER[-1])
    assert [day.date.month for day in found.days] == [8, 9, 10]


@pytest.mark.parametrize(
    "change",
    [
        {"recent": (50000, 50000, 49999)},
        {"recent": (49990,) * 3, "earlier": (39991,) * 3},
        {"recent": (9999,) * 3, "earlier": (100,) * 3},
        {"start": date(2026, 5, 2)},  # falta um dia para 6 meses
        {"earlier": (0, 0, 0)},
        {"recent": (200000, 1000, 1000)},  # uma compra só não é subida
    ],
)
def test_category_just_below_the_minimum(change):
    assert only(FindingKind.category, category_book(**change)) is None


@pytest.mark.parametrize("day", [date(2026, 6, 3), date(2026, 9, 3)])
def test_category_is_silent_with_pending_or_loose_refund_in_the_six_months(day):
    wide = {"recent": (90000,) * 3}
    for category in (7, None):
        waiting = [Pending(day, 100, "X", category)]
        assert only(FindingKind.category, category_book(**wide, pending=waiting)) is None
        refund = [Refund(day, 100, category)]
        assert only(FindingKind.category, category_book(**wide, refunds=refund)) is None
    other = {"pending": [Pending(day, 100, "X", 8)], "refunds": [Refund(day, 100, 8)]}
    assert only(FindingKind.category, category_book(**wide, **other)).percent == 125
    before = [Pending(date(2026, 4, 30), 100, "X", 7)]
    assert only(FindingKind.category, category_book(**wide, pending=before)).percent == 125


def test_category_holds_only_if_unlabeled_spending_could_not_undo_it():
    earlier = date(2026, 6, 3)
    assert only(FindingKind.category, category_book(more=[buy(earlier, 100)])) is None
    wide = {"recent": (90000,) * 3, "more": [buy(earlier, 100)]}
    assert only(FindingKind.category, category_book(**wide)).percent == 125


# Ordem e cobertura


def test_at_most_three_in_the_fixed_order():
    purchases = []
    for day in days(date(2026, 5, 1), date(2026, 11, 22)):
        recent = day >= date(2026, 8, 1)
        cents = 30000 if day.weekday() == 5 else 2000
        purchases.append(buy(day, cents * (2 if recent else 1), "MERCADO LUA", 7))
    purchases.append(buy(LAST_WEEK, 900000, "OFICINA SOL", 8))
    kinds = [item.kind for item in findings(book(purchases, start=date(2026, 5, 1)))]
    assert kinds == [FindingKind.week, FindingKind.weekday, FindingKind.month]


def test_nothing_imported_gives_nothing():
    value = Book([], [], [], Coverage([]), LAST_WEEK)
    assert findings(value) == []
    assert value.coverage.until is None
    assert week_fact(value, LAST_WEEK, {}) is None


def test_coverage_needs_every_regular_account_and_skips_the_empty_month():
    card = [Movement(1, date(2026, month, 10), True) for month in (6, 7, 9, 10)]
    bank = [Movement(2, date(2026, month, 25), True) for month in range(5, 12)]
    value = Coverage(card + bank)
    assert value.until == date(2026, 10, 10)
    assert value.complete(date(2026, 7, 15))
    assert not value.complete(date(2026, 8, 15))  # agosto do cartão não foi importado
    assert value.complete(date(2026, 6, 9))  # conta nova não apaga o que veio antes dela
    assert not value.complete(date(2026, 5, 24))
    assert not value.complete(date(2026, 10, 11))


def card_days(*spans, account=1, closing=None):
    """Cartão com R$ 50 por dia: (início, fim, mês da fatura)."""
    return [
        Movement(account, day, True, invoice=invoice, closing_day=closing)
        for start, end, invoice in spans
        for day in days(start, end)
    ]


def card(account, closing, on, *, skip=(), **extra):
    """Compras de um cartão nas datas dadas, menos as das faturas que não foram importadas."""
    moves = [
        Movement(
            account, day, True, card_competence_month(day, closing), closing_day=closing, **extra
        )
        for day in on
    ]
    return [item for item in moves if item.invoice not in skip]


def bank_days(start, end):
    return [Movement(9, day, True) for day in days(start, end)]


def spent(moves):
    return [buy(item.day, 5000, f"L{n}X") for n, item in enumerate(moves)]


@pytest.mark.parametrize("closing", [28, None])
def test_missing_invoice_closing_on_28_is_not_a_cheap_month(closing):
    moves = card_days(
        (date(2026, 8, 29), date(2026, 9, 28), "2026-09"),
        (date(2026, 9, 29), date(2026, 10, 28), "2026-10"),
        (date(2026, 11, 29), date(2026, 12, 20), "2026-12"),
        closing=closing,
    )
    value = Coverage(moves)
    assert value.complete(date(2026, 10, 28))
    assert not any(map(value.complete, days(date(2026, 10, 29), date(2026, 11, 28))))
    assert value.complete(date(2026, 11, 29))
    assert findings(book(spent(moves), start=date(2026, 8, 29), coverage=value)) == []


@pytest.mark.parametrize("closing", [10, None])
def test_missing_invoice_closing_on_10_leaves_both_civil_months_open(closing):
    value = Coverage(
        card_days(
            (date(2026, 9, 11), date(2026, 10, 10), "2026-10"),
            (date(2026, 11, 11), date(2026, 12, 10), "2026-12"),
            closing=closing,
        )
    )
    assert value.complete(date(2026, 10, 10))
    assert not any(map(value.complete, days(date(2026, 10, 11), date(2026, 11, 10))))
    assert value.complete(date(2026, 11, 11))


def test_invoice_named_after_the_due_month_keeps_its_cycle():
    value = Coverage(
        card_days(
            (date(2026, 8, 29), date(2026, 9, 28), "2026-10"),
            (date(2026, 10, 29), date(2026, 11, 28), "2026-12"),
            closing=28,
        )
    )
    uncovered = [
        day for day in days(date(2026, 8, 29), date(2026, 11, 28)) if not value.complete(day)
    ]
    assert uncovered == days(date(2026, 9, 29), date(2026, 10, 28))


def test_late_purchase_in_the_next_invoice_does_not_close_the_gap():
    moves = card_days(
        (date(2026, 9, 11), date(2026, 10, 10), "2026-10"),
        (date(2026, 11, 11), date(2026, 12, 10), "2026-12"),
    )
    value = Coverage([*moves, Movement(1, date(2026, 10, 15), True, invoice="2026-12")])
    assert not value.complete(date(2026, 11, 2))


def test_invoice_with_only_installments_was_imported():
    moves = card_days(
        (date(2026, 9, 11), date(2026, 10, 10), "2026-10"),
        (date(2026, 11, 11), date(2026, 12, 10), "2026-12"),
    )
    parcel = Movement(1, date(2026, 3, 2), True, invoice="2026-11", installment=True)
    value = Coverage([*moves, parcel])
    assert value.complete(date(2026, 10, 20))
    assert value.since == date(2026, 9, 11)


def test_most_invoices_missing_is_not_a_card_seldom_used():
    today = date(2026, 11, 17)
    every = days(date(2026, 3, 11), today)
    missing = [f"2026-{month:02}" for month in range(5, 11)]
    moves = card(1, 10, every, skip=missing) + bank_days(date(2026, 3, 11), today)
    value = Coverage(moves)
    assert value.until == today
    uncovered = [day for day in every if not value.complete(day)]
    assert uncovered == days(date(2026, 4, 11), date(2026, 10, 10))
    assert only(FindingKind.week, book(spent(moves), start=every[0], coverage=value)) is None


def test_card_seldom_used_does_not_open_gaps():
    every = days(date(2026, 1, 1), date(2026, 11, 21))
    main = card(1, 10, [day for day in every if day.weekday() in (1, 5)])
    other = card(2, 20, [date(2026, month, 14) for month in range(1, 12, 2)])
    # Pagar a fatura e o IOF não fazem dele um cartão usado.
    other += card(
        2, 20, [date(2026, month, n) for month in range(1, 12, 2) for n in (5, 6)], purchase=False
    )
    value = Coverage(main + other)
    assert value.until == date(2026, 11, 21)
    assert all(map(value.complete, every[2:]))


def test_new_card_keeps_the_days_before_it():
    today = date(2026, 11, 20)
    bank = bank_days(date(2026, 4, 1), today)
    value = Coverage(bank + card(1, 10, days(date(2026, 11, 12), today)))
    assert value.until == today
    assert all(map(value.complete, days(date(2026, 4, 1), today)))
    assert not value.complete(date(2026, 3, 31))


def entering(account, start, today):
    """Conta que entra com R$ 100 por dia, ao lado de outra com R$ 50 por dia desde março."""
    if account == "cartão":
        new = card(1, 10, days(start, today))
    else:
        new = [Movement(1, day, True) for day in days(start, today)]
    old = bank_days(date(2026, 3, 1), today)
    purchases = [buy(item.day, 5000, f"L{n}X", 7) for n, item in enumerate(old)]
    purchases += [buy(item.day, 10000, f"N{n}X", 7) for n, item in enumerate(new)]
    coverage = Coverage(old + new)
    return book(purchases, start=old[0].day, coverage=coverage, today=today + timedelta(days=1))


@pytest.mark.parametrize("account", ["cartão", "corrente"])
def test_nothing_is_compared_with_the_time_before_an_account(account):
    start = date(2026, 6, 1)  # segunda-feira
    for today in days(start, date(2026, 12, 31)):
        value = entering(account, start, today)
        assert value.coverage.until == today
        assert all(map(value.coverage.complete, days(date(2026, 3, 1), today)))
        assert findings(value) == []
        facts = {week_fact(value, week, {}).kind for week in (start, week_start(today))}
        assert facts.isdisjoint({FactKind.above, FactKind.below})


def test_comparison_returns_with_enough_weeks_after_the_account():
    start = date(2026, 6, 1)
    for weeks, expected in ((5, None), (6, 100)):
        value = entering("cartão", start, start + timedelta(weeks=weeks, days=-1))
        last = start + timedelta(weeks=weeks - 1)
        value.totals.update({day: 2 * value.totals[day] for day in week_days(last)})
        found = only(FindingKind.week, value)
        assert (found and found.percent) == expected


def test_card_detailed_after_a_year_of_undetailed_invoices():
    """Antes de novembro, a fatura é um gasto só na conta; depois, as compras do cartão."""

    def imported(today, extra=0):
        account = bank_days(date(2024, 12, 1), today)
        detailed = card(1, 28, days(date(2025, 10, 29), today))
        purchases = [buy(item.day, 1000, f"C{n}X", 7) for n, item in enumerate(account)]
        purchases += [
            buy(day, 150000, "FATURA SEM DETALHE", 8)
            for day in days(date(2024, 12, 1), date(2025, 10, 28))
            if day.day == 5
        ]
        purchases += [
            buy(item.day, 5000 + extra * (today - item.day < timedelta(days=7)), f"L{n}X", 7)
            for n, item in enumerate(detailed)
        ]
        coverage = Coverage(account + detailed)
        assert coverage.until == today
        assert all(map(coverage.complete, days(date(2024, 12, 1), today)))
        return book(purchases, start=today, coverage=coverage, today=today + timedelta(days=1))

    for today in days(date(2025, 11, 2), date(2026, 7, 31)):
        assert {item.kind for item in findings(imported(today))} <= {FindingKind.small}
    assert only(FindingKind.week, imported(date(2025, 12, 7), extra=5000)) is None
    found = only(FindingKind.week, imported(date(2025, 12, 14), extra=5000))
    assert (found.base_cents, found.of) == (42000, 5)


def test_comparison_starts_after_a_stopped_card_and_ignores_seldom_used_ones():
    today = date(2026, 11, 20)
    account = bank_days(date(2026, 1, 1), today)
    stopped = card(1, 10, days(date(2026, 4, 1), date(2026, 6, 30)))
    seldom = card(2, 10, [date(2026, 11, 3)])
    assert Coverage(account + seldom).compared_from == date(2026, 1, 1)
    assert Coverage(account + stopped + seldom).compared_from == date(2026, 7, 1)


def test_late_purchase_in_the_first_invoice_does_not_bring_the_start_forward():
    late = [Movement(1, date(2026, 7, 2), True, "2026-10", closing_day=10)]
    moves = card(1, 10, days(date(2026, 9, 11), date(2026, 11, 20))) + late
    value = Coverage(moves + bank_days(date(2026, 1, 1), date(2026, 11, 20)))
    assert value.compared_from == date(2026, 9, 11)


def test_card_with_one_purchase_a_month_does_not_hold_the_end():
    today = date(2026, 11, 20)
    monthly = card(1, 10, [date(2026, month, 3) for month in range(4, 12)])
    assert Coverage(bank_days(date(2026, 4, 1), today) + monthly).until == today


def test_stopped_card_holds_the_end_only_until_the_deadline():
    stopped = card(1, 10, days(date(2026, 4, 1), date(2026, 9, 9)))
    recent = Coverage(stopped + bank_days(date(2026, 4, 1), date(2026, 11, 20)))
    assert recent.until == date(2026, 9, 9)  # parou ou faltou importar: não há como saber
    later = Coverage(stopped + bank_days(date(2026, 4, 1), date(2027, 1, 5)))
    assert later.until == date(2027, 1, 5)
    assert later.complete(date(2026, 12, 1))


def test_two_cards_with_different_closing_days():
    every = days(date(2026, 6, 1), date(2026, 11, 20))
    first = card(1, 10, every, skip=["2026-08"])
    second = card(2, 28, every, skip=["2026-10"])
    value = Coverage(first + second)
    assert [day for day in every if not value.complete(day)] == [
        *days(date(2026, 7, 11), date(2026, 8, 10)),
        *days(date(2026, 9, 29), date(2026, 10, 28)),
    ]


def test_coverage_ignores_manual_idle_and_rare_accounts():
    bank = [Movement(1, date(2026, month, 25), True) for month in range(1, 12)]
    manual = [Movement(2, date(2026, 11, 2), False)]
    idle = [Movement(3, date(2026, month, 5), True) for month in (1, 2, 3)]
    rare = [Movement(4, date(2026, month, 5), True) for month in (1, 10)]
    value = Coverage(bank + manual + idle + rare)
    assert value.until == date(2026, 11, 25)
    assert value.complete(date(2026, 9, 1))
    assert Coverage(manual).until == date(2026, 11, 2)


# Frase da semana


def test_week_fact_order():
    start = LAST_WEEK - timedelta(weeks=5)
    base = weekly([10000] * 6)
    assert week_fact(book(base, start=start), LAST_WEEK, {}).kind is FactKind.largest
    habits = {"Caminhada": 4}
    assert week_fact(book(base, start=start), LAST_WEEK, {"Caminhada": 3}).kind is FactKind.largest
    assert week_fact(book(base, start=start), LAST_WEEK, habits).count == 4
    small = [*base, *(buy(LAST_WEEK, 10, f"P{n}X") for n in range(5))]
    assert week_fact(book(small, start=start), LAST_WEEK, habits).kind is FactKind.small
    store = [*base, *(buy(LAST_WEEK + timedelta(days=n), 10, "CAFE LUA") for n in range(3))]
    fact = week_fact(book(store, start=start), LAST_WEEK, habits)
    assert (fact.kind, fact.name, fact.count) == (FactKind.place, "CAFE LUA", 3)
    above = [*store, buy(LAST_WEEK, 90000)]
    assert week_fact(book(above, start=start), LAST_WEEK, habits).kind is FactKind.above
    waiting = [Pending(LAST_WEEK, 100, "X", None)]
    fact = week_fact(book(above, start=start, pending=waiting), LAST_WEEK, habits)
    assert fact.kind is FactKind.place


def test_week_fact_never_says_what_the_pending_could_change():
    def fact(purchases, *cents):
        waiting = [Pending(LAST_WEEK, value, "X", None) for value in cents]
        return week_fact(book(purchases, start=LAST_WEEK, pending=waiting), LAST_WEEK, {})

    assert fact([], 100) is None
    # Com pendência, a tela diz "maior compra revisada".
    assert fact([buy(LAST_WEEK, 5000)], 5001).kind is FactKind.largest
    small = [buy(LAST_WEEK, 10, f"P{n}X") for n in range(5)]
    assert fact(small, 3000).kind is FactKind.small
    assert fact(small, 2999).kind is FactKind.largest


def test_week_without_purchases_is_only_said_when_imported():
    value = book([], start=LAST_WEEK)
    assert week_fact(value, LAST_WEEK, {}).kind is FactKind.nothing
    assert week_fact(value, LAST_WEEK - timedelta(weeks=1), {}) is None
    old = book([buy(date(2026, 3, 3), 100)], start=LAST_WEEK)
    assert week_fact(old, date(2026, 3, 2), {}).kind is FactKind.partial


def test_stone_sizes_by_quarter():
    size = stone_sizes([10, 20, 30, 40])
    assert [size(cents) for cents in (10, 20, 30, 40)] == [1, 2, 3, 4]


@pytest.mark.parametrize(
    ("text", "key", "name"),
    [
        ("DL*CURSO ALFA", "CURSO", "CURSO ALFA"),
        ("PADARIA GIRASSOL", "GIRASSOL", "PADARIA GIRASSOL"),
        ("COMPRA NO DEBITO MERCADO LUA", "LUA", "MERCADO LUA"),
        ("PIX ENVIADO MARIA LUA", "PIX MARIA LUA", "PIX MARIA LUA"),
        ("PAGTO BOLETO", None, "PAGTO BOLETO"),
        ("AMAZON BR *AMAZON BR", "AMAZON", "AMAZON"),
        ("AMAZON BR*AMAZON BR PRIME", "AMAZON", "AMAZON BR PRIME"),
        ("LUA *LUANA BEBIDAS", "LUA", "LUA LUANA BEBIDAS"),
    ],
)
def test_merchant_names(text, key, name):
    assert (merchant_key(text), merchant_name(text)) == (key, name)
