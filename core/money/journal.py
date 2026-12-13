"""Achados do Diário: o que os dias com gasto têm em comum. Sem I/O.

Regra da tela: na dúvida, nada. Semana ou mês que a importação não cobre, ou que ainda tem
compra para revisar, não entra em comparação, porque a diferença pode ser só falta de dado.
"""

import re
from calendar import monthrange
from collections import Counter, defaultdict
from collections.abc import Callable, Iterable, Mapping
from dataclasses import dataclass, field
from datetime import date, timedelta
from enum import StrEnum

from core.money.recurring_spend import merchant_key, merchant_name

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
RARE_PURCHASES = 2  # mediana por fatura; até aqui o cartão é pouco usado
WEEK_SMALL = 5
WEEK_HABIT_DAYS = 4
_FINAL_NUMBER = re.compile(r"(?:\s+[0-9]+)+$")


class FindingKind(StrEnum):
    week = "semana"
    weekday = "dia_da_semana"
    month = "mes_concentrado"
    place = "lugar"
    small = "pequenas"
    category = "categoria"


class FactKind(StrEnum):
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
    invoice: str | None = None  # só no cartão: mês da fatura
    closing_day: int | None = None
    installment: bool = False  # a fatura repete a data original; só prova que ela entrou
    purchase: bool = True  # pagamento, estorno e IOF não contam como uso do cartão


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


def _closing(serial: int, day: int) -> date:
    year, month = divmod(serial - 1, 12)
    return date(year, month + 1, min(day, monthrange(year, month + 1)[1]))


def _cycle_ends(items: Iterable[Movement]) -> tuple[tuple[int, int], tuple[int, int]]:
    """Fechamento da fatura: (meses depois do mês que dá nome a ela, dia).

    O nome pode ser o mês do vencimento, e o dia pode não estar no cadastro: vale o que encaixa
    mais compras nas faturas delas. Havendo empate, devolve o mais cedo e o mais tarde.
    """
    found = {(item.day, _invoice_serial(item), item.closing_day) for item in items}
    fits: Counter[tuple[int, int]] = Counter()
    for day, invoice, closing_day in found:
        for closing in (closing_day,) if closing_day else range(1, 32):
            closes = _serial(day) + (day > _closing(_serial(day), closing))
            fits[closes - invoice, closing] += 1
    best = [end for end, count in fits.items() if count == max(fits.values())]
    return min(best), max(best)


def _invoice_serial(item: Movement) -> int:
    assert item.invoice is not None
    return _serial(date.fromisoformat(f"{item.invoice}-01"))


@dataclass(frozen=True, slots=True)
class _Span:
    """O que a importação de uma conta cobre."""

    first: date
    last: date
    gaps: list[tuple[date, date]]  # faturas, ou meses da conta, que não foram importados
    regular: bool  # a pouco usada não diz se falta extrato

    @classmethod
    def of(cls, items: list[Movement]) -> "_Span | None":
        dated = [item for item in items if not item.installment]
        if not dated:
            return None
        if dated[0].invoice is not None:
            months = {_invoice_serial(item) for item in items}
            early, late = _cycle_ends(dated)
            bought = Counter(_invoice_serial(item) for item in dated if item.purchase)
            regular = _double_median(bought[month] for month in months) > 2 * RARE_PURCHASES
        else:
            months = {_serial(item.day) for item in dated}
            early = late = (0, 31)
            regular = 2 * len(months) >= max(months) - min(months) + 1
        gaps = [
            (
                _closing(month - 1 + early[0], early[1]) + timedelta(days=1),
                _closing(month + late[0], late[1]),
            )
            for month in range(min(months), max(months))
            if month not in months
        ]
        days = [item.day for item in dated]
        # Compra lançada com atraso na primeira fatura não adianta o começo da conta.
        opened = _closing(min(months) - 1 + early[0], early[1]) + timedelta(days=1)
        return cls(max(min(days), opened), max(days), gaps, regular)

    def covers(self, day: date) -> bool:
        return not any(start <= day <= end for start, end in self.gaps)


class Coverage:
    """Dias em que faltar compra quer dizer dia sem compra, e não falta de extrato.

    `movements` só traz contas com gasto. No cartão vale o ciclo da fatura: sem a de novembro,
    quem fecha no dia 10 ainda tem compras de novembro, na de dezembro.

    Antes da primeira importação de uma conta valem as outras: ela não apaga o passado. Só que
    esse passado não serve de comparação, porque pode faltar o gasto dela: `compared_from`.
    """

    def __init__(self, movements: Iterable[Movement]) -> None:
        movements = list(movements)
        days = [item.day for item in movements if not item.installment]
        self.since: date | None = min(days, default=None)
        # Lançar um café à mão não prova que o extrato daquele dia entrou.
        imported = [item for item in movements if item.imported]
        accounts: dict[int, list[Movement]] = defaultdict(list)
        for item in imported or movements:
            accounts[item.account_id].append(item)
        spans = [span for items in accounts.values() if (span := _Span.of(items)) is not None]
        self._spans = [span for span in spans if span.regular] or spans
        self._start = min((span.first for span in self._spans), default=None)
        newest = max((_serial(span.last) for span in self._spans), default=0)
        # Depois do último dado não há como saber se a conta parou ou se falta importar.
        active = [span for span in self._spans if newest - _serial(span.last) <= IDLE_MONTHS]
        self.until: date | None = min((span.last for span in active), default=None)
        # A conta parada conta como gasto até o último dado: antes e depois não se comparam.
        starts = [
            span.first if span in active else span.last + timedelta(days=1) for span in self._spans
        ]
        self.compared_from: date | None = max(starts, default=None)

    def complete(self, day: date) -> bool:
        if self._start is None or self.until is None or not self._start <= day <= self.until:
            return False
        return all(span.covers(day) for span in self._spans)


@dataclass
class Book:
    """Compras por dia, prontas para as perguntas da tela."""

    purchases: list[Purchase]
    refunds: list[Refund]
    pending: list[Pending]
    coverage: Coverage
    today: date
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

    def certain(self, days: list[date]) -> bool:
        return self.comparable(days) and self._doubt.isdisjoint(days)

    def comparable(self, days: list[date]) -> bool:
        start = self.coverage.compared_from
        return start is not None and start <= min(days) and self.covered(days)

    def covered(self, days: Iterable[date]) -> bool:
        return all(map(self.coverage.complete, days))

    def sound_week(self, start: date) -> int | None:
        """Total da semana, se ela puder ser comparada."""
        if start not in self._sound:
            days = week_days(start)
            sound = days[-1] < self.today and self.certain(days)
            self._sound[start] = self.total(days) if sound else None
        return self._sound[start]

    def last_week(self) -> date | None:
        """Última semana já terminada dentro da importação."""
        until = self.coverage.until
        if until is None:
            return None
        return week_start(min(until + timedelta(days=1), self.today)) - timedelta(days=7)

    def usual(self, start: date) -> tuple[int, int] | None:
        """Duas vezes a mediana das semanas anteriores, e quantas entraram."""
        weeks = [
            self.sound_week(start - timedelta(weeks=back)) for back in range(1, BASE_WEEKS + 1)
        ]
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


def _place_name(item: Purchase | Pending) -> str | None:
    """Nome que separa um lugar do outro. Pix costuma ir para uma pessoa, e IOF não é lugar."""
    key = None if isinstance(item, Purchase) and item.fee else merchant_key(item.description)
    if key is None or key.startswith("PIX"):
        return None
    name = merchant_name(item.description)
    # O número no fim é o da filial ou do caixa; em "POSTO 7" ele é o próprio nome.
    short = merchant_name(_FINAL_NUMBER.sub("", name))
    return short if merchant_key(short) == key else name


def _places(book: Book, days: Iterable[date]) -> list[tuple[str, dict[date, int]]]:
    """Lojas em 3 dias ou mais, da mais frequente para a menos: nome e gasto por dia."""
    days = set(days)
    groups: dict[str, dict[date, int]] = defaultdict(lambda: defaultdict(int))
    for day in days:
        for item in book.by_day.get(day, ()):
            name = _place_name(item)
            if name is not None and item.cents > 0:
                groups[name][day] += item.cents
    unsure = {_place_name(item) for item in book.pending if item.day in days}
    found = [
        (name, dict(spent))
        for name, spent in groups.items()
        if len(spent) >= MIN_PLACE_DAYS and name not in unsure
    ]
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
    if not all(book.comparable(month_days(item)) for item in months):
        return None
    index = {month: position for position, month in enumerate(months)}  # 0 é o mais novo

    # Pendência ou estorno solto pode mudar a conta nos dois sentidos.
    waiting: list[Refund | Pending] = [*book.refunds, *book.pending]
    doubtful = {item.category_id for item in waiting if _month(item.day) in index}
    if None in doubtful:
        return None
    values: dict[int, list[int]] = defaultdict(lambda: [0] * len(months))
    unlabeled = 0  # compras sem categoria dos três meses de base, que poderiam ser desta
    for item in book.purchases:
        position = index.get(_month(item.day))
        if position is None:
            continue
        if item.category_id is not None:
            values[item.category_id][position] += item.cents
        elif position >= TREND_MONTHS:
            unlabeled += item.cents

    def rose(recent: int, earlier: int) -> bool:
        return (
            earlier > 0
            and 100 * recent >= (100 + RISE_PERCENT) * earlier
            and recent - earlier >= TREND_MONTHS * MIN_RISE_CENTS
        )

    found: list[tuple[int, int, int, int]] = []
    for category_id, cents in values.items():
        recent, earlier = sum(cents[:TREND_MONTHS]), sum(cents[TREND_MONTHS:])
        # Um mês com mais da metade do trimestre é uma compra pontual, não uma subida.
        steady = 2 * max(cents[:TREND_MONTHS]) <= recent
        sure = category_id not in doubtful and rose(recent, earlier + unlabeled)
        if steady and sure and rose(recent, earlier):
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
    # O que falta revisar não vira frase, mas cala a que ele poderia desmentir.
    waiting = [item.cents for item in book.pending if item.day in days]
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
    if len(small) >= WEEK_SMALL and all(cents >= SMALL_CENTS for cents in waiting):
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
        return None if waiting else Fact(FactKind.nothing)
    largest = max(bought, key=lambda item: (item.cents, item.description))
    return Fact(FactKind.largest, name=merchant_name(largest.description), cents=largest.cents)


def stone_sizes(spent: Iterable[int]) -> Callable[[int], int]:
    """Tamanho de 1 a 4 pelo quarto em que o gasto do dia cai entre os dias com compra."""
    ordered = sorted(spent)
    cuts = [ordered[len(ordered) * quarter // 4] for quarter in (1, 2, 3)] if ordered else []
    return lambda cents: 1 + sum(cents >= cut for cut in cuts)
