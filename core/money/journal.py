"""Achados do Diário: o que os dias com gasto têm em comum. Sem I/O.

Regra da tela: na dúvida, nada. Semana ou mês que a importação não cobre, ou que ainda tem
compra para revisar, não entra em comparação, porque a diferença pode ser só falta de dado.
"""

from calendar import monthrange
from collections import Counter, defaultdict
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass, field
from datetime import date, timedelta
from enum import StrEnum

from core.money.recurring_spend import CONNECTORS, common_name, merchant_key, merchant_name

MAX_FINDINGS = 3
BASE_WEEKS = 8  # a semana é comparada com a mediana destas
MIN_BASE_WEEKS = 5
WEEKDAY_WEEKS = 8
WEEKDAY_LOOKBACK = 12  # semana com pendência cede a vez a uma mais antiga, até aqui
TOP_DAYS = 5
TOP_DAYS_PERCENT = 40
MIN_SPEND_DAYS = 20
PLACE_WINDOW = 30
MIN_PLACE_DAYS = 3
SMALL_CENTS = 3000
MIN_SMALL = 10
TREND_MONTHS = 3
RISE_PERCENT = 25
MIN_RISE_CENTS = 10000  # por mês, em média
IDLE_MONTHS = 3  # conta parada há mais que isso não segura o fim da importação
WEEK_SMALL = 5
WEEK_HABIT_DAYS = 4


class FindingKind(StrEnum):
    week = "semana"
    weekday = "dia_da_semana"
    month = "mes_concentrado"
    place = "lugar"
    small = "pequenas"
    category = "categoria"


class FactKind(StrEnum):
    review = "revisar"
    above = "acima"
    below = "abaixo"
    place = "lugar"
    small = "pequenas"
    habit = "habito"
    partial = "parcial"
    nothing = "sem_compras"
    largest = "maior"


@dataclass(frozen=True, slots=True)
class Purchase:
    day: date
    cents: int  # já com os estornos ligados descontados
    description: str
    category_id: int | None
    refunded: bool = False
    fee: bool = False  # IOF sem compra ligada: soma no dia, mas não é uma compra


@dataclass(frozen=True, slots=True)
class Refund:
    """Estorno que não diz de qual compra veio: desconta no dia em que caiu."""

    day: date
    cents: int
    category_id: int | None


@dataclass(frozen=True, slots=True)
class Pending:
    """Ainda para revisar: fica fora das somas e tira a certeza do dia."""

    day: date
    cents: int
    description: str
    category_id: int | None


@dataclass(frozen=True, slots=True)
class Movement:
    account_id: int
    day: date
    imported: bool


@dataclass(frozen=True, slots=True)
class FindingDay:
    date: date
    cents: int


@dataclass(frozen=True, slots=True)
class Finding:
    """`cents`, `base_cents`, `count` e `of` mudam de sentido com o tipo; a tela monta a frase."""

    kind: FindingKind
    start: date
    end: date
    days: list[FindingDay]
    cents: int
    base_cents: int = 0
    percent: int = 0
    count: int = 0
    of: int = 0
    name: str | None = None
    category_id: int | None = None


@dataclass(frozen=True, slots=True)
class Fact:
    kind: FactKind
    name: str | None = None
    count: int = 0
    cents: int = 0


def week_start(day: date) -> date:
    return day - timedelta(days=day.weekday())


def week_days(start: date) -> list[date]:
    return [start + timedelta(days=offset) for offset in range(7)]


def month_days(month: date) -> list[date]:
    return [month.replace(day=day) for day in range(1, monthrange(month.year, month.month)[1] + 1)]


def _month(day: date) -> date:
    return day.replace(day=1)


def _serial(day: date) -> int:
    return day.year * 12 + day.month


def _previous(month: date) -> date:
    return _month(month - timedelta(days=1))


def _double_median(values: Iterable[int]) -> int:
    """Duas vezes a mediana, para continuar em inteiros com quantidade par."""
    ordered = sorted(values)
    half = len(ordered) // 2
    return ordered[half] + ordered[half if len(ordered) % 2 else half - 1]


def _percent(part: int, whole: int) -> int:
    return (200 * part + whole) // (2 * whole)


class Coverage:
    """Dias em que faltar compra quer dizer dia sem compra, e não falta de extrato.

    `movements` só traz contas com gasto e sem parcelas: a fatura repete nelas a data original,
    às vezes meses antes do período importado.
    """

    def __init__(self, movements: Iterable[Movement]) -> None:
        movements = list(movements)
        # Lançar um café à mão não prova que o extrato daquele dia entrou.
        imported = [item for item in movements if item.imported]
        accounts: dict[int, list[date]] = defaultdict(list)
        for item in imported or movements:
            accounts[item.account_id].append(item.day)
        spans = {
            account: (min(days), max(days), {_serial(day) for day in days})
            for account, days in accounts.items()
        }
        # Conta que passa mais da metade dos meses parada não diz se falta extrato.
        regular = [
            span
            for span in spans.values()
            if 2 * len(span[2]) >= _serial(span[1]) - _serial(span[0]) + 1
        ]
        self._spans = regular or list(spans.values())
        newest = max((_serial(last) for _, last, _ in self._spans), default=0)
        self._active = [s for s in self._spans if newest - _serial(s[1]) <= IDLE_MONTHS]
        self.until: date | None = min((last for _, last, _ in self._active), default=None)

    def complete(self, day: date) -> bool:
        if self.until is None or day > self.until:
            return False
        return all(
            day > last or (first <= day and _serial(day) in months)
            for first, last, months in self._spans
        )


@dataclass
class Book:
    """Compras por dia, prontas para as perguntas da tela."""

    purchases: list[Purchase]
    refunds: list[Refund]
    pending: list[Pending]
    coverage: Coverage
    by_day: dict[date, list[Purchase]] = field(init=False)
    totals: dict[date, int] = field(init=False)
    pending_days: Counter[date] = field(init=False)
    _doubt: set[date] = field(init=False)
    _sound: dict[date, int | None] = field(init=False)

    def __post_init__(self) -> None:
        self.by_day = defaultdict(list)
        self.totals = defaultdict(int)
        for item in self.purchases:
            self.by_day[item.day].append(item)
            self.totals[item.day] += item.cents
        for refund in self.refunds:
            self.totals[refund.day] -= refund.cents
        self.pending_days = Counter(item.day for item in self.pending)
        # O estorno solto baixa a semana em que caiu, não a da compra.
        self._doubt = set(self.pending_days) | {item.day for item in self.refunds}
        self._sound = {}

    def total(self, days: Iterable[date]) -> int:
        return sum(self.totals.get(day, 0) for day in days)

    def certain(self, days: Iterable[date]) -> bool:
        return all(self.coverage.complete(day) and day not in self._doubt for day in days)

    def covered(self, days: Iterable[date]) -> bool:
        return all(map(self.coverage.complete, days))

    def sound_week(self, start: date) -> int | None:
        """Total da semana, se ela puder ser comparada."""
        if start not in self._sound:
            days = week_days(start)
            self._sound[start] = self.total(days) if self.certain(days) else None
        return self._sound[start]

    def last_week(self) -> date | None:
        """Última semana de segunda a domingo dentro da importação."""
        until = self.coverage.until
        return None if until is None else week_start(until + timedelta(days=1)) - timedelta(days=7)

    def usual(self, start: date) -> tuple[int, int] | None:
        """Duas vezes a mediana das semanas anteriores, e quantas entraram."""
        weeks = [self.sound_week(start - timedelta(weeks=back)) for back in range(1, 9)]
        values = [value for value in weeks if value is not None]
        return (_double_median(values), len(values)) if len(values) >= MIN_BASE_WEEKS else None

    def unusual(self, start: date) -> tuple[int, int, int] | None:
        """Total, duas vezes o costume e semanas da base, quando a semana foge de 75% a 125%."""
        total, usual = self.sound_week(start), self.usual(start)
        if total is None or usual is None or usual[0] <= 0:
            return None
        if 150 * usual[0] <= 400 * total <= 250 * usual[0]:
            return None
        return total, *usual


def _days(values: Mapping[date, int]) -> list[FindingDay]:
    return [FindingDay(day, values[day]) for day in sorted(values)]


def _unusual_week(book: Book) -> Finding | None:
    start = book.last_week()
    found = None if start is None else book.unusual(start)
    if start is None or found is None:
        return None
    total, double, base = found
    days = week_days(start)
    return Finding(
        FindingKind.week,
        start,
        days[-1],
        _days({day: book.totals[day] for day in days if book.by_day.get(day)}),
        cents=total,
        base_cents=(double + 1) // 2,
        percent=_percent(2 * total, double) - 100,
        of=base,
    )


def _expensive_weekday(book: Book) -> Finding | None:
    last = book.last_week()
    if last is None:
        return None
    recent = [last - timedelta(weeks=back) for back in range(WEEKDAY_LOOKBACK)]
    weeks = [start for start in recent if book.sound_week(start) is not None][:WEEKDAY_WEEKS]
    if len(weeks) < WEEKDAY_WEEKS:
        return None
    rows = [[book.totals.get(day, 0) for day in week_days(start)] for start in weeks]
    medians = [_double_median(column) for column in zip(*rows, strict=True)]
    overall = _double_median(value for row in rows for value in row)
    top = max(medians)
    if overall <= 0 or 2 * top < 3 * overall or medians.count(top) > 1:
        return None
    weekday = medians.index(top)
    wins = {
        start + timedelta(days=weekday): row[weekday]
        for start, row in zip(weeks, rows, strict=True)
        if row[weekday] > max(row[:weekday] + row[weekday + 1 :])
    }
    # A mediana pode ser a maior sem o dia liderar as semanas; aí "o mais caro" soaria falso.
    if 2 * len(wins) < len(weeks):
        return None
    return Finding(
        FindingKind.weekday,
        weeks[-1],
        weeks[0] + timedelta(days=6),
        _days(wins),
        cents=(top + 1) // 2,
        base_cents=(overall + 1) // 2,
        count=len(wins),
        of=len(weeks),
    )


def _latest_month(book: Book, enough: Callable[[list[date]], bool]) -> list[date] | None:
    """Dias do mês em curso na importação ou do anterior: o mais novo coberto e com o mínimo."""
    until = book.coverage.until
    if until is None:
        return None
    for month in (_month(until), _previous(until)):
        days = [day for day in month_days(month) if day <= until]
        if book.covered(days) and enough(days):
            return days
    return None


def _concentrated_month(book: Book) -> Finding | None:
    def spending(days: list[date]) -> dict[date, int]:
        return {day: book.totals[day] for day in days if book.totals.get(day, 0) > 0}

    days = _latest_month(
        book, lambda days: book.certain(days) and len(spending(days)) >= MIN_SPEND_DAYS
    )
    if days is None:
        return None
    spent = spending(days)
    top = sorted(spent, key=lambda day: (-spent[day], day))[:TOP_DAYS]
    cents, total = sum(spent[day] for day in top), sum(spent.values())
    if 100 * cents < TOP_DAYS_PERCENT * total:
        return None
    return Finding(
        FindingKind.month,
        days[0],
        days[-1],
        _days({day: spent[day] for day in top}),
        cents=cents,
        base_cents=total,
        percent=_percent(cents, total),
        count=len(top),
    )


def _store_key(item: Purchase | Pending) -> str | None:
    """Pix costuma ir para uma pessoa, e IOF não é lugar."""
    key = None if isinstance(item, Purchase) and item.fee else merchant_key(item.description)
    return None if key is None or key.startswith("PIX") else key


def _places(book: Book, days: Iterable[date]) -> list[tuple[str, dict[date, int]]]:
    """Lojas em 3 dias ou mais, da mais frequente para a menos: nome e gasto por dia."""
    days = set(days)
    groups: dict[str, dict[int | None, list[Purchase]]] = defaultdict(lambda: defaultdict(list))
    for day in days:
        for item in book.by_day.get(day, ()):
            key = _store_key(item)
            if key is not None and item.cents > 0:
                groups[key][item.category_id].append(item)
    unsure = {_store_key(item) for item in book.pending if item.day in days}
    found = []
    for key, categories in groups.items():
        if key in unsure:
            continue
        # A mesma palavra em categorias diferentes costuma ser outra loja; sem categoria, junta.
        if len([category for category in categories if category is not None]) <= 1:
            stores = [[item for items in categories.values() for item in items]]
        else:
            stores = [items for category, items in categories.items() if category is not None]
        for items in stores:
            spent: dict[date, int] = defaultdict(int)
            for item in items:
                spent[item.day] += item.cents
            descriptions = sorted({item.description for item in items})
            name = common_name(key, descriptions)
            # Sem começo em comum, ou com ele parando em "DO", podem ser duas lojas.
            if name is None or (len(descriptions) > 1 and name.split()[-1] in CONNECTORS):
                continue
            if len(spent) >= MIN_PLACE_DAYS:
                found.append((name, dict(spent)))
    return sorted(found, key=lambda item: (-len(item[1]), -sum(item[1].values()), item[0]))


def _frequent_place(book: Book) -> Finding | None:
    until = book.coverage.until
    if until is None:
        return None
    days = [until - timedelta(days=back) for back in range(PLACE_WINDOW)]
    places = _places(book, days) if book.covered(days) else []
    if not places:
        return None
    name, spent = places[0]
    return Finding(
        FindingKind.place,
        days[-1],
        until,
        _days(spent),
        cents=sum(spent.values()),
        count=len(spent),
        of=PLACE_WINDOW,
        name=name,
    )


def _small(book: Book, days: Iterable[date]) -> list[Purchase]:
    """Compra devolvida em parte não vira pequena pelo que sobrou."""
    return [
        item
        for day in days
        for item in book.by_day.get(day, ())
        if 0 < item.cents < SMALL_CENTS and not item.refunded and not item.fee
    ]


def _small_purchases(book: Book) -> Finding | None:
    unsure = {item.day for item in book.pending if item.cents < SMALL_CENTS}
    days = _latest_month(
        book, lambda days: unsure.isdisjoint(days) and len(_small(book, days)) >= MIN_SMALL
    )
    if days is None:
        return None
    items = _small(book, days)
    spent: dict[date, int] = defaultdict(int)
    for item in items:
        spent[item.day] += item.cents
    return Finding(
        FindingKind.small,
        days[0],
        days[-1],
        _days(spent),
        cents=sum(spent.values()),
        count=len(items),
    )


def _rising_category(book: Book) -> Finding | None:
    until = book.coverage.until
    if until is None:
        return None
    month = _month(until)
    if until != month_days(month)[-1]:
        month = _previous(month)
    months = [month]
    while len(months) < 2 * TREND_MONTHS:
        months.append(_previous(months[-1]))
    if not all(book.covered(month_days(item)) for item in months):
        return None
    index = {month: position for position, month in enumerate(months)}  # 0 é o mais novo

    values: dict[int, list[int]] = defaultdict(lambda: [0] * len(months))
    # O que ainda não tem categoria, ou falta revisar, poderia mudar a conta nos dois sentidos.
    loose_earlier = loose_refunds = 0
    pending_earlier: dict[int, int] = defaultdict(int)
    for item in book.purchases:
        position = index.get(_month(item.day))
        if position is None:
            continue
        if item.category_id is not None:
            values[item.category_id][position] += item.cents
        elif position >= TREND_MONTHS:
            loose_earlier += item.cents
    for refund in book.refunds:
        position = index.get(_month(refund.day))
        if position is None:
            continue
        if refund.category_id is not None:
            values[refund.category_id][position] -= refund.cents
        elif position < TREND_MONTHS:
            loose_refunds += refund.cents
    for waiting in book.pending:
        if index.get(_month(waiting.day), -1) >= TREND_MONTHS:
            if waiting.category_id is None:
                loose_earlier += waiting.cents
            else:
                pending_earlier[waiting.category_id] += waiting.cents

    def rose(recent: int, earlier: int) -> bool:
        return (
            earlier > 0
            and 100 * recent >= (100 + RISE_PERCENT) * earlier
            and recent - earlier >= TREND_MONTHS * MIN_RISE_CENTS
        )

    found: list[tuple[int, int, int, int]] = []
    for category_id, cents in values.items():
        recent, earlier = sum(cents[:TREND_MONTHS]), sum(cents[TREND_MONTHS:])
        worst = earlier + loose_earlier + pending_earlier[category_id]
        # Um mês com mais da metade do trimestre é uma compra pontual, não uma subida.
        steady = 2 * max(cents[:TREND_MONTHS]) <= recent
        if steady and rose(recent, earlier) and rose(recent - loose_refunds, worst):
            found.append((recent - earlier, -category_id, recent, earlier))
    if not found:
        return None
    _, negative_id, recent, earlier = max(found)
    spent: dict[date, int] = defaultdict(int)
    for item in book.purchases:
        if item.category_id == -negative_id and index.get(_month(item.day), 9) < TREND_MONTHS:
            spent[item.day] += item.cents
    return Finding(
        FindingKind.category,
        months[TREND_MONTHS - 1],
        month_days(months[0])[-1],
        _days(spent),
        cents=(2 * recent + TREND_MONTHS) // (2 * TREND_MONTHS),
        base_cents=(2 * earlier + TREND_MONTHS) // (2 * TREND_MONTHS),
        percent=_percent(recent, earlier) - 100,
        of=TREND_MONTHS,
        category_id=-negative_id,
    )


def findings(book: Book) -> list[Finding]:
    """Até três, na ordem fixa da especificação."""
    rules = (
        _unusual_week,
        _expensive_weekday,
        _concentrated_month,
        _frequent_place,
        _small_purchases,
        _rising_category,
    )
    return [found for rule in rules if (found := rule(book)) is not None][:MAX_FINDINGS]


def week_fact(book: Book, start: date, habits: Mapping[str, int]) -> Fact | None:
    """Uma frase por semana; `habits` diz em quantos dias cada hábito foi feito nela."""
    days = week_days(start)
    waiting = sum(book.pending_days[day] for day in days)
    if waiting:
        return Fact(FactKind.review, count=waiting)
    unusual = book.unusual(start)
    if unusual is not None:
        total, double, _ = unusual
        kind = FactKind.above if 2 * total > double else FactKind.below
        return Fact(kind, cents=(double + 1) // 2)
    places = _places(book, days)
    if places:
        name, spent = places[0]
        return Fact(FactKind.place, name=name, count=len(spent), cents=sum(spent.values()))
    small = _small(book, days)
    if len(small) >= WEEK_SMALL:
        return Fact(FactKind.small, count=len(small), cents=sum(item.cents for item in small))
    habit = max(habits, key=lambda name: (habits[name], name), default=None)
    if habit is not None and habits[habit] >= WEEK_HABIT_DAYS:
        return Fact(FactKind.habit, name=habit, count=habits[habit])
    bought = [
        item for day in days for item in book.by_day.get(day, ()) if item.cents > 0 and not item.fee
    ]
    if not book.covered(days):
        return Fact(FactKind.partial) if bought else None
    if not bought:
        return Fact(FactKind.nothing)
    largest = max(bought, key=lambda item: (item.cents, item.description))
    return Fact(FactKind.largest, name=merchant_name(largest.description), cents=largest.cents)


def stone_sizes(spent: Iterable[int]) -> Callable[[int], int]:
    """Tamanho de 1 a 4 pelo quarto em que o gasto do dia cai entre os dias com compra."""
    ordered = sorted(spent)
    cuts = [ordered[len(ordered) * quarter // 4] for quarter in (1, 2, 3)] if ordered else []
    return lambda cents: 1 + sum(cents >= cut for cut in cuts)
