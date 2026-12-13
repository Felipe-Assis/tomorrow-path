"""O que se repete: gastos por estabelecimento e categoria, em até 12 meses completos. Sem I/O."""

import re
import unicodedata
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from itertools import pairwise
from os.path import commonprefix

MAX_MONTHS = 12
MIN_MONTHS = 3  # com menos, nada pode ser chamado de repetido
MAX_SKIPPED_MONTHS = 1  # a troca do ciclo do cartão pode pular um mês da cobrança fixa
CHANGE_MONTHS = 3  # compara os 3 últimos com os 3 anteriores
STOPPED_MONTHS = 2
MAX_SPREAD_PERCENT = 15  # maior cobrança até 15% acima da menor

# Quem só intermedeia o pagamento vem antes do asterisco: "DL *SERVICO", "IFD*LOJA".
INTERMEDIARIES = (
    "DL", "EBN", "EC", "HTM", "IFD", "MERCADOPAGO", "MP", "PAG", "PAGSEGURO", "PAYPAL", "PG",
    "PICPAY", "SUMUP", "ZIG",
)  # fmt: skip
PAYMENT_WORDS = frozenset(
    "PIX CRED CREDITO DEBITO COMPRA PAGAMENTO PAGTO PGTO ENVIADO CARTAO ESTORNO".split()
)
# Palavras que muitos estabelecimentos dividem; a primeira fora desta lista identifica a loja.
GENERIC_WORDS = PAYMENT_WORDS | frozenset(
    "A E O DE DA DO DAS DOS SAO SANTA NOVA CASA"
    " SUPER SUPERMERCADO MERCADO MERCEARIA ACOUGUE PADARIA RESTAURANTE LANCHONETE PIZZARIA BAR CAFE"
    " DROGARIA FARMACIA CLINICA ACADEMIA AUTO POSTO ESTACIONAMENTO LOJA LOJAS COMERCIO COMERCIAL"
    "".split()
)
_INTERMEDIARY = re.compile(rf"^(?:{'|'.join(INTERMEDIARIES)})\s*\*\s*")


class SpendGroup(StrEnum):
    fixed = "fixo"
    habit = "habito"
    spread = "espalhado"


@dataclass(frozen=True, slots=True)
class SpendEntry:
    purchased_on: date
    cents: int  # saída positiva, estorno negativo
    description: str
    category_id: int | None
    ledger_month: str  # mês em que a tela Lançamentos mostra a compra (o da fatura, no cartão)


@dataclass(frozen=True, slots=True)
class SpendLine:
    group: SpendGroup
    name: str | None  # nulo no espalhado, em que a linha é a categoria
    category_id: int | None
    monthly_cents: int  # o que a tela soma: última cobrança no fixo, média nos demais
    average_cents: int
    total_cents: int
    month_cents: list[int]
    change_cents: int | None
    change_month: str | None  # só no fixo: mês em que o valor mudou
    stopped: bool
    ledger_month: str


@dataclass(frozen=True, slots=True)
class RecurringSpend:
    months: list[str]
    monthly_cents: int
    lines: list[SpendLine]


def _clean(description: str) -> str:
    return _INTERMEDIARY.sub("", " ".join(description.upper().split()))


def merchant_key(description: str) -> str:
    """Primeira palavra distintiva; só com palavras genéricas, a descrição inteira.

    No Pix a primeira palavra costuma ser o nome de alguém: vale o nome inteiro.
    """
    clean = _clean(description)
    plain = "".join(c for c in unicodedata.normalize("NFD", clean) if not unicodedata.combining(c))
    words = [match.group() for match in re.finditer(r"[A-Z0-9&]+", plain)]
    if words and words[0] == "PIX":
        return " ".join(["PIX", *(w for w in words if w not in PAYMENT_WORDS and not w.isdigit())])
    return next((w for w in words if w not in GENERIC_WORDS and not w.isdigit()), plain)


def _name(key: str, entries: list[SpendEntry]) -> str:
    """O começo comum das descrições, se ainda identificar a loja."""
    words = commonprefix([_clean(entry.description).split() for entry in entries])
    name = " ".join(words)
    return name if name and merchant_key(name) == key else key


def _serial(day: date) -> int:
    return day.year * 12 + day.month - 1


def _month(serial: int) -> str:
    return f"{serial // 12:04d}-{serial % 12 + 1:02d}"


def _average(total: int, count: int) -> int:
    return (2 * total + count) // (2 * count)


def _month_values(entries: list[SpendEntry], window: range) -> list[int]:
    values = [0] * len(window)
    for entry in entries:
        values[_serial(entry.purchased_on) - window.start] += entry.cents
    return values


def _charges(entries: list[SpendEntry]) -> dict[int, list[int]]:
    """Cobranças de cada mês em que sobrou gasto depois dos estornos, em ordem."""
    months: dict[int, list[int]] = defaultdict(list)
    for entry in entries:
        months[_serial(entry.purchased_on)].append(entry.cents)
    return {
        month: [cents for cents in months[month] if cents > 0]
        for month in sorted(months)
        if sum(months[month]) > 0
    }


def _repeats(values: list[int]) -> bool:
    """Um mês com mais da metade do total é um gasto pontual, não repetição."""
    return 0 < sum(values) >= 2 * max(values)


def _fixed_change(charges: dict[int, list[int]]) -> tuple[int | None, str | None]:
    """Última cobrança contra a anterior de valor diferente, e o mês em que o valor mudou."""
    series = [(month, cents[0]) for month, cents in charges.items()]
    for (_, before), (month, after) in reversed(list(pairwise(series))):
        if before != after:
            return after - before, _month(month)
    return None, None


def _line(
    group: SpendGroup, key: str | None, entries: list[SpendEntry], window: range
) -> SpendLine:
    values = _month_values(entries, window)
    purchases = [entry for entry in entries if entry.cents > 0]
    average = monthly = _average(sum(values), len(window))
    change, change_month, stopped = None, None, False
    if group is SpendGroup.fixed:
        charges = _charges(entries)
        # A média dilui serviço novo e reajuste; a última cobrança é o custo de hoje.
        monthly = list(charges.values())[-1][0]
        change, change_month = _fixed_change(charges)
        stopped = not any(value > 0 for value in values[-STOPPED_MONTHS:])
    elif len(window) >= 2 * CHANGE_MONTHS:
        recent, earlier = values[-CHANGE_MONTHS:], values[-2 * CHANGE_MONTHS : -CHANGE_MONTHS]
        change = _average(sum(recent) - sum(earlier), CHANGE_MONTHS)
    return SpendLine(
        group=group,
        name=None if key is None else _name(key, purchases),
        category_id=entries[0].category_id,
        monthly_cents=monthly,
        average_cents=average,
        total_cents=sum(values),
        month_cents=values,
        change_cents=change,
        change_month=change_month,
        stopped=stopped,
        ledger_month=max(purchases, key=lambda entry: entry.purchased_on).ledger_month,
    )


def _is_fixed(charges: dict[int, list[int]]) -> bool:
    months = list(charges)
    last = [cents[0] for cents in charges.values()][-3:]
    return (
        all(len(cents) == 1 for cents in charges.values())
        and months[-1] - months[-3] == 2
        and months[-1] - months[0] + 1 - len(months) <= MAX_SKIPPED_MONTHS
        and max(last) * 100 <= min(last) * (100 + MAX_SPREAD_PERCENT)
    )


def _merchant_group(entries: list[SpendEntry], window: range) -> SpendGroup | None:
    charges = _charges(entries)
    values = _month_values(entries, window)
    if len(charges) < MIN_MONTHS or sum(values) <= 0:
        return None
    if _is_fixed(charges):
        return SpendGroup.fixed
    return SpendGroup.habit if _repeats(values) else None


def recurring_spend(entries: Iterable[SpendEntry], today: date) -> RecurringSpend:
    entries = list(entries)
    purchases = [_serial(entry.purchased_on) for entry in entries if entry.cents > 0]
    if not purchases:
        return RecurringSpend([], 0, [])
    # Primeiro mês com dados, mês da última compra e mês atual estão incompletos.
    end = min(max(purchases), _serial(today))
    window = range(max(min(purchases) + 1, end - MAX_MONTHS), end)
    months = [_month(serial) for serial in window]
    if len(window) < MIN_MONTHS:
        return RecurringSpend(months, 0, [])

    merchants: dict[tuple[int | None, str], list[SpendEntry]] = defaultdict(list)
    for entry in entries:
        if _serial(entry.purchased_on) in window:
            merchants[(entry.category_id, merchant_key(entry.description))].append(entry)

    lines = []
    leftovers: dict[int, list[SpendEntry]] = defaultdict(list)
    for (category_id, key), items in merchants.items():
        group = _merchant_group(items, window)
        if group is not None:
            lines.append(_line(group, key, items, window))
        elif category_id is not None:
            leftovers[category_id] += items
    for items in leftovers.values():
        frequent = len(_charges(items)) * 2 >= len(window)
        if frequent and _repeats(_month_values(items, window)):
            lines.append(_line(SpendGroup.spread, None, items, window))

    order = list(SpendGroup)
    lines.sort(
        key=lambda line: (
            order.index(line.group),
            line.stopped,
            -line.monthly_cents,
            line.name or "",
            line.category_id or 0,
        )
    )
    # Soma os valores já arredondados, para o total bater com as linhas da tela.
    return RecurringSpend(
        months, sum(line.monthly_cents for line in lines if not line.stopped), lines
    )
