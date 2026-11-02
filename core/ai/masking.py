"""Mascaramento conservador por lote. A tabela de pseudônimos nunca sai da memória."""

import re
from collections import Counter
from collections.abc import Sequence

_DATE = r"(?<![\d/.-])(?:\d{4}-\d{2}-\d{2}|\d{2}/\d{2}(?:/\d{2}(?:\d{2})?)?)(?![\d/.-])"
_AMOUNT = (
    r"(?<![\w/.,-])(?:(?:R\$|US\$)\s*[+-]?\s*\d[\d.,]*"
    r"|[+-]\d[\d.,]*"
    r"|\d+(?:[.,]\d{3})*[.,]\d{2})(?![\d/.,-])"
)
_PROTECTED = re.compile(f"{_DATE}|{_AMOUNT}")
_PHONE = re.compile(
    r"(?<!\w)(?:\+55[ -]?(?:\(\d{2}\)|\d{2})[ -]?\d{4,5}[ -]?\d{4}"
    r"|\(\d{2}\)[ -]?\d{4,5}[ -]?\d{4}|\d{2}[ -]\d{4,5}[ -]\d{4})(?!\d)"
)
_ACCOUNT = re.compile(r"\b(?:ag(?:[êe]ncia)?|cc|conta)\.?\s*[:=-]?\s*\d+(?:[-.,]\d+)*\b", re.I)
_PATTERNS = [
    ("PIX", re.compile(r"\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b", re.I)),
    ("EMAIL", re.compile(r"[\w.+-]+@[\w.-]+\.[a-z]{2,}", re.I)),
    ("CNPJ", re.compile(r"(?<!\d)(?:\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}|\d{14})(?!\d)")),
    ("CPF", re.compile(r"(?<!\d)(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})(?!\d)")),
    (
        "CARTAO",
        re.compile(
            r"(?<!\w)(?:(?:\d{4}[ -])?(?:[*xX•]{4}[ -]?){1,3}\d{4}|(?:\d[ -]?){12,18}\d)(?!\w)"
        ),
    ),
    ("CONTA", re.compile(r"(?<![\d/.-])\d{4,5}-[\dxX](?![\d/.-])")),
    ("NUMERO", re.compile(r"(?<!\d)\d{6,}(?!\d)")),
]
_NAME = re.compile(
    r"\b(PIX\b|TED\b|DOC\b|PAG\*|TRANSF(?:ER[ÊE]NCIA)?\b|ENVIADO\b|RECEBIDO\b)"
    r"[ :*-]*([^\ue000\[|;\t\r\n]+)",
    re.I,
)


class _Batch:
    def __init__(self, numbered: bool) -> None:
        self.numbered = numbered
        self.people: dict[str, str] = {}
        self.stats: Counter[str] = Counter()

    def text(self, line: str) -> str:
        def phone(match: re.Match[str]) -> str:
            self.stats["TELEFONE"] += 1
            return "[TELEFONE]"

        line = _PHONE.sub(phone, line)

        def account(match: re.Match[str]) -> str:
            self.stats["CONTA"] += 1
            return "[CONTA]"

        # O rótulo explícito de conta tem precedência sobre a aparência de valor.
        line = _ACCOUNT.sub(account, line)
        # Datas/valores ficam opacos durante a remoção de identificadores.
        protected: list[str] = []

        def protect(match: re.Match[str]) -> str:
            protected.append(match.group())
            return f"\ue000{chr(0xE100 + len(protected) - 1)}\ue001"

        text = _PROTECTED.sub(protect, line)
        for kind, pattern in _PATTERNS:

            def replace(match: re.Match[str], kind: str = kind) -> str:
                self.stats[kind] += 1
                return f"[{kind}]"

            text = pattern.sub(replace, text)

        def person(match: re.Match[str]) -> str:
            prefix, name = match.groups()
            name = name.strip()
            if not name:
                return match.group()
            self.stats["PESSOA"] += 1
            key = " ".join(name.casefold().split())
            token = self.people.setdefault(key, f"[PESSOA_{len(self.people) + 1}]")
            suffix = match.group(2)[len(name) :]
            return (
                prefix
                + ("" if prefix.endswith("*") else " ")
                + (token if self.numbered else "[PESSOA]")
                + suffix
            )

        text = _NAME.sub(person, text)
        for index, value in enumerate(protected):
            text = text.replace(f"\ue000{chr(0xE100 + index)}\ue001", value)
        return text


def mask_text(line: str) -> str:
    return _Batch(numbered=False).text(line)


def mask_cells(rows: Sequence[Sequence[str]]) -> tuple[list[list[str]], dict[str, int]]:
    batch = _Batch(numbered=True)
    result = [[batch.text(cell) for cell in row] for row in rows]
    return result, dict(batch.stats)
