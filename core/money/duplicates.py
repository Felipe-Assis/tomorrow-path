"""Possíveis repetidos entre lançamentos que já entraram (03 §4.1). Só sugere; não decide.

O par tem mesma conta (logo, mesma moeda), mesmo valor com sinal, até três dias entre as datas e
nomes parecidos. A receita digitada e a importada dispensam o nome: "Salário" e o texto do banco são
a mesma renda. O sinal já separa a compra do estorno, e quem chama deixa as transferências fora.
"""

import re
import unicodedata
from collections import defaultdict
from collections.abc import Iterable, Mapping, Set
from dataclasses import dataclass
from datetime import date, timedelta
from enum import StrEnum
from functools import lru_cache
from types import MappingProxyType

WINDOW_DAYS = 3
# Três cobranças iguais da mesma origem em 30 dias são rotina (transporte, recarga), não repetição.
FREQUENT_COUNT = 3
FREQUENT_WINDOW = timedelta(days=30)

_INSTALLMENT = re.compile(
    r"\(?\bPARC(?:ELA)?\.?\s*(\d{1,3})\s*(?:/|\bDE\b)\s*(\d{1,3})\)?|\s(\d{1,3})/(\d{1,3})$"
)
_INTERMEDIARY = re.compile(
    r"^(?:(?:PAG|PAGSEGURO|PAGARME|MP|MERCADO ?PAGO|MERPAGO|PICPAY|PAYPAL|IFD|EC|SUMUP|STONE|TON"
    r"|CIELO|EBANX|EBN|DL|HTM|ASAAS|INFINITEPAY|NUPAY)\s*\*\s*)+"
)
_WORD = re.compile(r"[A-Z&]{2,}")
# Dizem o meio de pagamento, não quem recebeu: sozinhas não tornam dois nomes parecidos.
_GENERIC = frozenset(
    "COMPRA COMPRAS CARTAO DEBITO CREDITO PIX TED DOC BOLETO PAGAMENTO PAGTO TRANSFERENCIA"
    " ENVIADO ENVIADA RECEBIDO RECEBIDA EFETUADO EFETUADA ESTABELECIMENTO ESTORNO PARA"
    " NO NA DE DA DO DAS DOS EM BR BRA LTDA SA ME EIRELI COM".split()
)


class Level(StrEnum):
    provavel = "provavel"
    possivel = "possivel"


@dataclass(frozen=True, slots=True)
class Entry:
    id: int
    account_id: int
    posted_on: date
    amount_cents: int
    description: str
    # Importações que listaram o lançamento; a primeira é a que o criou.
    origins: tuple[str, ...]
    installment: tuple[int, int] | None = None
    # Namespace e identificador do banco (FITID), dele e dos repetidos que já representa.
    bank_ids: tuple[tuple[str, str], ...] = ()
    income: bool = False
    # Pagamento de fatura do extrato. Já como transferência, só se compara com gasto digitado.
    payment: bool = False
    transfer: bool = False


# Fonte (formato e namespace), primeiro e último dia de cada importação.
Periods = Mapping[str, tuple[str, date, date]]


@dataclass(frozen=True, slots=True)
class Pair:
    first_id: int
    second_id: int
    level: Level
    reason: str


@dataclass(frozen=True, slots=True)
class _Name:
    text: str
    words: tuple[str, ...]
    installment: tuple[int, int] | None


@lru_cache(maxsize=20_000)
def _name(description: str) -> _Name:
    folded = unicodedata.normalize("NFD", description.upper())
    text = " ".join("".join(c for c in folded if not unicodedata.combining(c)).split())
    installment = None
    match = _INSTALLMENT.search(text)
    if match is not None:
        number, total = (int(group) for group in match.groups() if group is not None)
        if 1 <= number <= total:
            installment = (number, total)
            text = " ".join(f"{text[: match.start()]} {text[match.end() :]}".split())
    text = _INTERMEDIARY.sub("", text)
    words = tuple(word for word in _WORD.findall(text) if word not in _GENERIC)
    return _Name(text, words, installment)


def similar(first: str, second: str) -> bool:
    a, b = _name(first), _name(second)
    if a.text == b.text:
        return True
    if not a.words or not b.words:
        return False
    if a.words == b.words:
        return True
    # O banco corta o nome no fim e às vezes cola as palavras.
    joined = sorted(("".join(a.words), "".join(b.words)), key=len)
    if len(joined[0]) >= 5 and joined[1].startswith(joined[0]):
        return True
    short, long = sorted((a.words, b.words), key=len)
    return max(map(len, short)) >= 4 and all(
        any(_same_word(word, other) for other in long) for word in short
    )


def _same_word(a: str, b: str) -> bool:
    return a == b or (min(len(a), len(b)) >= 4 and (a.startswith(b) or b.startswith(a)))


def _frequent(entries: list[Entry]) -> set[int]:
    """IDs, entre lançamentos de mesma conta e valor em ordem de data, das cobranças de rotina."""
    series: dict[tuple[str, tuple[str, ...]], list[Entry]] = defaultdict(list)
    for entry in entries:
        name = _name(entry.description)
        series[entry.origins[0], name.words or (name.text,)].append(entry)
    routine = set()
    for (_, words), rows in series.items():
        last = FREQUENT_COUNT - 1
        if any(
            rows[i + last].posted_on - rows[i].posted_on <= FREQUENT_WINDOW
            for i in range(len(rows) - last)
        ):
            routine.add(words)
    return {
        entry.id
        for entry in entries
        if (_name(entry.description).words or (_name(entry.description).text,)) in routine
    }


def split_by_bank(a: Iterable[tuple[str, str]], b: Iterable[tuple[str, str]]) -> bool:
    """Identificadores diferentes no mesmo banco são duas operações para ele."""
    return any(x[0] == y[0] and x[1] != y[1] for x in a for y in b)


def _periods_cross(a: Entry, b: Entry, periods: Periods) -> bool:
    """Arquivos seguidos da mesma fonte, sem dias em comum, não trazem a mesma compra duas vezes.

    Entre fontes diferentes não vale: cada uma pode datar a mesma compra em um dia.
    """
    for x in a.origins:
        for y in b.origins:
            first, second = periods.get(x), periods.get(y)
            if x == y or first is None or second is None or first[0] != second[0]:
                return True
            if first[1] <= second[2] and second[1] <= first[2]:
                return True
    return False


def _typed_twin(a: Entry, b: Entry) -> bool:
    """Receita, ou pagamento de fatura, só digitado e outro só importado: dispensa o nome.

    Entre importados, o nome diferente já separa.
    """
    typed = [entry.origins == ("manual",) for entry in (a, b)]
    return (
        ((a.income and b.income) or a.payment or b.payment)
        and typed[0] != typed[1]
        and "manual" not in (b.origins if typed[0] else a.origins)
    )


def _compare(a: Entry, b: Entry, frequent: set[int], periods: Periods) -> Level | None:
    parcel_a = a.installment or _name(a.description).installment
    parcel_b = b.installment or _name(b.description).installment
    if parcel_a and parcel_b and parcel_a != parcel_b:
        return None
    if (a.transfer or b.transfer) and not _typed_twin(a, b):
        return None
    if not similar(a.description, b.description):
        return Level.possivel if _typed_twin(a, b) else None
    same_origin = not set(a.origins).isdisjoint(b.origins)
    routine = a.id in frequent or b.id in frequent
    bank_split = split_by_bank(a.bank_ids, b.bank_ids)
    if same_origin and (routine or bank_split):
        return None
    if not _periods_cross(a, b, periods):
        return None
    return Level.possivel if same_origin or routine or bank_split else Level.provavel


def _reason(a: Entry, b: Entry) -> str:
    days = abs((a.posted_on - b.posted_on).days)
    when = ("mesmo dia", "um dia de diferença", "dois dias de diferença", "três dias de diferença")
    same_name = _name(a.description).text == _name(b.description).text
    if not similar(a.description, b.description):
        return f"Mesmo valor, {when[days]}, um digitado e outro importado"
    reason = f"Mesmo valor, {when[days]}, {'mesmo nome' if same_name else 'nomes parecidos'}"
    if not set(a.origins).isdisjoint(b.origins):
        reason += ", na mesma importação"
    return reason


def find_duplicates(
    entries: Iterable[Entry],
    ignored: Set[tuple[int, int]] = frozenset(),
    periods: Periods = MappingProxyType({}),
) -> list[Pair]:
    """Pares sugeridos, prováveis antes e mais recentes primeiro. `ignored`: (menor id, maior id).

    Só compara lançamentos de mesma conta e valor dentro da janela de datas.
    """
    groups: dict[tuple[int, int], list[Entry]] = defaultdict(list)
    for entry in entries:
        groups[entry.account_id, entry.amount_cents].append(entry)
    result: list[tuple[date, Pair]] = []
    for group in groups.values():
        if len(group) < 2:
            continue
        group.sort(key=lambda e: (e.posted_on, e.id))
        frequent = _frequent(group)
        matches = []
        for i, a in enumerate(group):
            for b in group[i + 1 :]:
                days = (b.posted_on - a.posted_on).days
                if days > WINDOW_DAYS:
                    break
                first, second = (a, b) if a.id < b.id else (b, a)
                if (first.id, second.id) in ignored:
                    continue
                level = _compare(first, second, frequent, periods)
                if level is not None:
                    # O par só de receita, sem nome parecido, não toma o lugar de um parecido.
                    weak = not similar(first.description, second.description)
                    matches.append((weak, days, first.id, second.id, first, second, level))
        # Cada linha repete no máximo uma linha de cada outra origem, a de data mais próxima.
        used: set[tuple[int, str]] = set()
        named: set[int] = set()
        for weak, *_, a, b, level in sorted(matches, key=lambda m: m[:4]):
            keys = {(a.id, b.origins[0]), (b.id, a.origins[0])}
            # Quem já tem par pelo nome, mesmo em outro arquivo, não ganha outro só pelo valor.
            if used.isdisjoint(keys) and not (weak and {a.id, b.id} & named):
                used |= keys
                if not weak:
                    named |= {a.id, b.id}
                result.append(
                    (max(a.posted_on, b.posted_on), Pair(a.id, b.id, level, _reason(a, b)))
                )
    result.sort(key=lambda item: (item[1].level != Level.provavel, -item[0].toordinal()))
    return [pair for _, pair in result]
