"""O que se repete: gastos por estabelecimento e categoria, em até 12 meses completos. Sem I/O."""

import re
import unicodedata
from collections import defaultdict
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import date
from enum import StrEnum
from os.path import commonprefix

MAX_MONTHS = 12
MIN_MONTHS = 3  # com menos, nada pode ser chamado de repetido
CHANGE_MONTHS = 3  # compara os 3 últimos com os 3 anteriores
STOPPED_MONTHS = 2
MAX_SPREAD_PERCENT = 15  # maior cobrança até 15% acima da menor

# Quem só intermedeia o pagamento vem antes do asterisco: "DL *SERVICO", "IFD*LOJA".
INTERMEDIARIES = (
    "DL", "EBN", "EC", "HTM", "IFD", "MERCADOPAGO", "MP", "PAG", "PAGSEGURO", "PAYPAL", "PG",
    "PICPAY", "SUMUP", "ZIG",
)  # fmt: skip
# Palavras que muitos estabelecimentos dividem; a primeira fora desta lista identifica a loja.
GENERIC_WORDS = frozenset(
    "A E O DE DA DO DAS DOS SAO SANTA NOVA CASA"
    " PIX CRED CREDITO DEBITO COMPRA PAGAMENTO PAGTO PGTO ENVIADO CARTAO ESTORNO"
    " SUPERMERCADO MERCADO MERCEARIA ACOUGUE PADARIA RESTAURANTE LANCHONETE PIZZARIA BAR CAFE"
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
    monthly_cents: int
    total_cents: int
    month_cents: list[int]
    change_cents: int | None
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
    """Primeira palavra distintiva; só com palavras genéricas, a descrição inteira."""
    clean = _clean(description)
    plain = "".join(c for c in unicodedata.normalize("NFD", clean) if not unicodedata.combining(c))
    words = (match.group() for match in re.finditer(r"[A-Z0-9&]+", plain))
    return next((w for w in words if w not in GENERIC_WORDS and not w.isdigit()), plain)


def _name(key: str, entries: list[SpendEntry]) -> str:
    """O começo comum das descrições, se ainda identificar a loja."""
    words = commonprefix([_clean(entry.description).split() for entry in entries])
    name = " ".join(words)
    return name if name and merchant_key(name) == key else key


def _serial(day: date) -> int:
    return day.year * 12 + day.month - 1


def _average(total: int, count: int) -> int:
    return (2 * total + count) // (2 * count)


def _line(
    group: SpendGroup, key: str | None, entries: list[SpendEntry], window: range
) -> SpendLine:
    values = [0] * len(window)
    for entry in entries:
        values[_serial(entry.purchased_on) - window.start] += entry.cents
    purchases = [entry for entry in entries if entry.cents > 0]
    recent, earlier = values[-CHANGE_MONTHS:], values[-2 * CHANGE_MONTHS : -CHANGE_MONTHS]
    return SpendLine(
        group=group,
        name=None if key is None else _name(key, purchases),
        category_id=entries[0].category_id,
        monthly_cents=_average(sum(values), len(window)),
        total_cents=sum(values),
        month_cents=values,
        change_cents=_average(sum(recent) - sum(earlier), CHANGE_MONTHS)
        if len(window) >= 2 * CHANGE_MONTHS
        else None,
        stopped=group is SpendGroup.fixed and not any(v > 0 for v in values[-STOPPED_MONTHS:]),
        ledger_month=max(purchases, key=lambda entry: entry.purchased_on).ledger_month,
    )


def _presence(entries: list[SpendEntry]) -> dict[int, list[int]]:
    """Cobranças de cada mês em que sobrou gasto depois dos estornos, em ordem."""
    months: dict[int, list[int]] = defaultdict(list)
    for entry in entries:
        months[_serial(entry.purchased_on)].append(entry.cents)
    return {
        month: [cents for cents in months[month] if cents > 0]
        for month in sorted(months)
        if sum(months[month]) > 0
    }


def _merchant_group(entries: list[SpendEntry]) -> SpendGroup | None:
    present = _presence(entries)
    if len(present) < MIN_MONTHS or sum(entry.cents for entry in entries) <= 0:
        return None
    charges = list(present.values())
    last = [month[0] for month in charges[-3:]]
    steady = max(last) * 100 <= min(last) * (100 + MAX_SPREAD_PERCENT)
    if steady and all(len(month) == 1 for month in charges):
        return SpendGroup.fixed
    return SpendGroup.habit


def recurring_spend(entries: Iterable[SpendEntry], today: date) -> RecurringSpend:
    entries = list(entries)
    purchases = [_serial(entry.purchased_on) for entry in entries if entry.cents > 0]
    if not purchases:
        return RecurringSpend([], 0, [])
    # Primeiro mês com dados, mês da última compra e mês atual estão incompletos.
    end = min(max(purchases), _serial(today))
    window = range(max(min(purchases) + 1, end - MAX_MONTHS), end)
    months = [f"{serial // 12:04d}-{serial % 12 + 1:02d}" for serial in window]
    if len(window) < MIN_MONTHS:
        return RecurringSpend(months, 0, [])

    merchants: dict[tuple[int | None, str], list[SpendEntry]] = defaultdict(list)
    for entry in entries:
        if _serial(entry.purchased_on) in window:
            merchants[(entry.category_id, merchant_key(entry.description))].append(entry)

    lines = []
    leftovers: dict[int, list[SpendEntry]] = defaultdict(list)
    for (category_id, key), items in merchants.items():
        group = _merchant_group(items)
        if group is not None:
            lines.append(_line(group, key, items, window))
        elif category_id is not None:
            leftovers[category_id] += items
    for items in leftovers.values():
        frequent = len(_presence(items)) * 2 >= len(window)
        if frequent and sum(entry.cents for entry in items) > 0:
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
    # Soma as médias já arredondadas, para o total bater com as linhas da tela.
    return RecurringSpend(
        months, sum(line.monthly_cents for line in lines if not line.stopped), lines
    )
