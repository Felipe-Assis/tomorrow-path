"""Nome legível do estabelecimento para as telas. Sem I/O."""

import re

from core.money.recurring_spend import common_name, merchant_key

_INSTALLMENT = re.compile(r"\s*\(?\bPARCELA\s+\d+\s+DE\s+\d+\)?|\s+\d{1,2}/\d{1,2}$", re.IGNORECASE)
_CARD_CODE = re.compile(r"\s*\*\s*\d+$")
_SMALL = frozenset("a o e de da do das dos em na no".split())


def _word(word: str, first: bool) -> str:
    lower = word.lower()
    if lower in _SMALL and not first:
        return lower
    # Sigla curta, como "BK" e "KFC", continua em maiúsculas.
    if len(word) <= 3 and not re.search(r"[AEIOUÀ-Ü]", word):
        return word
    return re.sub(r"[^\W\d_]", lambda match: match.group().upper(), lower, count=1)


def without_codes(description: str) -> str:
    """Tira o código do fim e o número da parcela: "LOJA *41 (Parcela 2 de 5)" vira "LOJA"."""
    text = " ".join(description.split())
    return _CARD_CODE.sub("", _INSTALLMENT.sub("", text)).strip() or text.strip("()")


def place_name(descriptions: list[str]) -> str:
    """Nome do lugar a que todas as descrições, já sem códigos, pertencem."""
    key = merchant_key(descriptions[0])
    # Sem chave, a descrição só diz o meio de pagamento.
    name = descriptions[0].upper() if key is None else common_name(key, descriptions) or key
    return " ".join(_word(word, index == 0) for index, word in enumerate(name.split()))
