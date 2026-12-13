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
STOPPED_FIXED_MONTHS = 2
STOPPED_MONTHS = 3  # hábito e espalhado
IDLE_ACCOUNT_MONTHS = 3  # conta parada há mais que isso não segura o fim da janela
MAX_STORES = 5
MAX_SPREAD_PERCENT = 15  # maior cobrança até 15% acima da menor

# Quem só intermedeia o pagamento vem antes do asterisco: "DL *SERVICO", "IFD*LOJA".
INTERMEDIARIES = (
    "DL", "EBN", "EC", "HTM", "IFD", "MERCADOPAGO", "MP", "PAG", "PAGSEGURO", "PAYPAL", "PG",
    "PICPAY", "SUMUP", "ZIG",
)  # fmt: skip
# Meio de pagamento não identifica a loja: "PAGTO BOLETO", "Débito automático: LOJA".
PAYMENT_WORDS = frozenset(
    "PIX CRED CREDITO DEB DEBITO AUT AUTOM AUTOMATICO BOLETO TIT TITULO COMPRA PAG"
    " PAGAMENTO PAGTO PGTO EFETUADO EFETUADA ENVIADO ENVIADA TRANSF TRANSFERENCIA TED"
    " DOC CARTAO ESTORNO".split()
)
# Só ligam as palavras acima: "COMPRA NO DEBITO", "Transferência por Pix".
CONNECTORS = frozenset("A NO NA EM DE DO DA COM POR PELO PELA PARA VIA".split())
# Palavras que muitos estabelecimentos dividem; a primeira fora desta lista identifica a loja.
GENERIC_WORDS = PAYMENT_WORDS | frozenset(
    "A E O DE DA DO DAS DOS SAO SANTA NOVA CASA"
    " SUPER SUPERMERCADO MERCADO MERCEARIA ACOUGUE PADARIA RESTAURANTE LANCHONETE PIZZARIA BAR CAFE"
    " DROGARIA FARMACIA CLINICA ACADEMIA AUTO POSTO ESTACIONAMENTO LOJA LOJAS COMERCIO COMERCIAL"
    "".split()
)
_WORD = re.compile(r"[A-Z0-9&]+")
# O mesmo lugar chega com complementos: "AMAZON BR", "JAE*-*PEDIDO", "UBERRIDES", "UBER *TRIP".
_SUFFIX = re.compile(r"(?:[\s.]COM)?[\s.]BR$|\s+PEDIDO(?:\s+\d+)?$")
_UBER_RIDE = re.compile(r"^UBER(?:RIDES|\s*\*\s*(?:RIDES|TRIP))\b.*")
_INTERMEDIARY = re.compile(rf"^(?:{'|'.join(INTERMEDIARIES)})\s*\*\s*")
# O extrato às vezes repete o nome: "LOJA BR *LOJA BR".
_REPEATED = re.compile(r"^(.+?)\s*\*\s*(?=\1(?:\s|$))")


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
class SpendStore:
    name: str
    total_cents: int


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
    month_ledgers: list[list[str]]  # meses de Lançamentos com as compras de cada mês
    stores: list[SpendStore]  # só no espalhado: as maiores lojas


@dataclass(frozen=True, slots=True)
class RecurringSpend:
    months: list[str]
    monthly_cents: int
    lines: list[SpendLine]
    loose_refunds: list[str]  # meses de Lançamentos dos estornos que não dá para ligar a uma loja


def _clean(description: str) -> str:
    text = unicodedata.normalize("NFC", " ".join(description.upper().split()))
    return _REPEATED.sub("", _INTERMEDIARY.sub("", text))


def _plain(text: str) -> str:
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))


def _tidy(text: str) -> str:
    """Tira o complemento do nome, se o que sobra ainda identifica a loja: "POSTO BR" fica."""
    text = " ".join(re.sub(r"[\s-]*\*[\s*-]*", " ", _UBER_RIDE.sub("UBER", text)).split())
    short = _SUFFIX.sub("", text)
    words = _WORD.findall(_plain(short))
    return short if any(w not in GENERIC_WORDS and not w.isdigit() for w in words) else text


def _store(description: str) -> tuple[str, bool]:
    """A descrição sem o meio de pagamento do começo, e se ele é Pix."""
    clean = _clean(description)
    method = pix = False
    for match in _WORD.finditer(_plain(clean)):
        word = match.group()
        if word not in PAYMENT_WORDS and not (method and (word in CONNECTORS or word.isdigit())):
            return _tidy(_clean(clean[match.start() :])), pix
        method = method or word in PAYMENT_WORDS
        pix = pix or word == "PIX"
    return "" if method else _tidy(clean), pix


def merchant_key(description: str) -> str | None:
    """Primeira palavra distintiva; só com palavras genéricas, a descrição inteira.

    No Pix a primeira palavra costuma ser o nome de alguém: vale o nome inteiro.
    Nulo quando a descrição só diz o meio de pagamento.
    """
    store, pix = _store(description)
    if not store:
        return None
    plain = _plain(store)
    words = [match.group() for match in _WORD.finditer(plain)]
    if pix:
        return " ".join(["PIX", *(w for w in words if w not in PAYMENT_WORDS and not w.isdigit())])
    return next((w for w in words if w not in GENERIC_WORDS and not w.isdigit()), plain)


def common_name(key: str, descriptions: Iterable[str]) -> str | None:
    """O começo comum das descrições, se ainda identificar a loja."""
    stores = [_store(description) for description in descriptions]
    words = commonprefix([store.split() for store, _ in stores])
    name = " ".join(["PIX", *words] if stores[0][1] else words)
    return name if name and merchant_key(name) == key else None


def merchant_name(description: str) -> str:
    """Nome para mostrar; a descrição inteira quando ela só diz o meio de pagamento."""
    key = merchant_key(description)
    return description if key is None else common_name(key, [description]) or key


def _name(key: str, entries: list[SpendEntry]) -> str:
    return common_name(key, (entry.description for entry in entries)) or key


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


def _stores(entries: list[SpendEntry]) -> list[SpendStore]:
    stores: dict[str, list[SpendEntry]] = defaultdict(list)
    for entry in entries:
        key = merchant_key(entry.description)
        stores[_clean(entry.description) if key is None else key].append(entry)
    totals = [
        SpendStore(_name(key, items), sum(entry.cents for entry in items))
        for key, items in stores.items()
    ]
    totals.sort(key=lambda store: (-store.total_cents, store.name))
    return [store for store in totals[:MAX_STORES] if store.total_cents > 0]


def _line(
    group: SpendGroup, key: str | None, entries: list[SpendEntry], window: range
) -> SpendLine:
    values = _month_values(entries, window)
    purchases = [entry for entry in entries if entry.cents > 0]
    ledgers: list[set[str]] = [set() for _ in window]
    for entry in purchases:
        ledgers[_serial(entry.purchased_on) - window.start].add(entry.ledger_month)
    average = monthly = _average(sum(values), len(window))
    change, change_month, stopped = None, None, False
    if group is SpendGroup.fixed:
        charges = _charges(entries)
        # A média dilui serviço novo e reajuste; a última cobrança é o custo de hoje.
        monthly = list(charges.values())[-1][0]
        change, change_month = _fixed_change(charges)
        stopped = not any(value > 0 for value in values[-STOPPED_FIXED_MONTHS:])
    else:
        stopped = not any(value > 0 for value in values[-STOPPED_MONTHS:])
        if len(window) >= 2 * CHANGE_MONTHS:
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
        month_ledgers=[sorted(months) for months in ledgers],
        stores=_stores(entries) if group is SpendGroup.spread else [],
    )


def _is_fixed(charges: dict[int, list[int]]) -> bool:
    months = list(charges)
    last = [cents[0] for cents in charges.values()][-3:]
    return (
        all(len(cents) == 1 for cents in charges.values())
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


def _loose_refunds(merchants: dict[tuple[int | None, str | None], list[SpendEntry]]) -> list[str]:
    """Estorno sem categoria desconta da única loja com aquele nome; devolve os ambíguos."""
    loose = []
    stores: dict[str | None, list[tuple[int | None, str | None]]] = defaultdict(list)
    for store, items in merchants.items():
        if any(entry.cents > 0 for entry in items):
            stores[store[1]].append(store)
    for key in [key for category_id, key in merchants if category_id is None]:
        owners = stores[key]
        refunds = [entry for entry in merchants[(None, key)] if entry.cents < 0]
        if key is not None and len(owners) < 2:
            if owners and owners[0] != (None, key):
                merchants[owners[0]] += merchants.pop((None, key))
            continue
        merchants[(None, key)] = [entry for entry in merchants[(None, key)] if entry.cents > 0]
        loose += [entry.ledger_month for entry in refunds]
    return sorted(loose)


def _window_end(last_movements: Iterable[date], today: date) -> int | None:
    """Mês da conta importada até mais cedo: depois dele, faltar gasto pode ser falta de extrato."""
    months = [min(_serial(day), _serial(today)) for day in last_movements]
    return min((m for m in months if max(months) - m <= IDLE_ACCOUNT_MONTHS), default=None)


def recurring_spend(
    entries: Iterable[SpendEntry], today: date, last_movements: Iterable[date] = ()
) -> RecurringSpend:
    """`last_movements`: o último movimento de cada conta com gasto; sem ele, vale a última compra.

    O estorno ligado a uma compra já chega descontado dela.
    """
    entries = list(entries)
    purchases = [_serial(entry.purchased_on) for entry in entries if entry.cents > 0]
    if not purchases:
        return RecurringSpend([], 0, [], [])
    # Primeiro mês com dados, mês do último movimento e mês atual estão incompletos.
    end = _window_end(last_movements, today) or min(max(purchases), _serial(today))
    window = range(max(min(purchases) + 1, end - MAX_MONTHS), end)
    months = [_month(serial) for serial in window]
    if len(window) < MIN_MONTHS:
        return RecurringSpend(months, 0, [], [])

    merchants: dict[tuple[int | None, str | None], list[SpendEntry]] = defaultdict(list)
    for entry in entries:
        if _serial(entry.purchased_on) in window:
            merchants[(entry.category_id, merchant_key(entry.description))].append(entry)
    loose_refunds = _loose_refunds(merchants)

    lines = []
    leftovers: dict[int, list[SpendEntry]] = defaultdict(list)
    for (category_id, key), items in merchants.items():
        group = None if key is None else _merchant_group(items, window)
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
        months,
        sum(line.monthly_cents for line in lines if not line.stopped),
        lines,
        loose_refunds,
    )
