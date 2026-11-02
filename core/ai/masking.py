"""Mascaramento conservador por lote. A tabela de pseudônimos nunca sai da memória."""

import re
from collections import Counter
from collections.abc import Sequence

# Só tokens completos podem ser data/valor. Rótulos e identificadores têm precedência.
_LEFT = r"(?<![\w@/.,+\-])"
_RIGHT = r"(?![\w@/.,+\-])"
_DECIMAL = r"(?:\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+[.,]\d{2})"
_RULES = [
    ("EMAIL", r"[\w.+-]+@[\w.-]+\.[a-z]{2,}"),
    ("CPF", r"\bCPF\s*[:=-]?\s*[+-]?\s*\d+(?:[. -]\d+)*"),
    ("CNPJ", r"\bCNPJ\s*[:=-]?\s*[+-]?\s*\d+(?:[./ -]\d+)*"),
    (
        "TELEFONE",
        r"(?<!\w)(?:(?:\+55[ .-]?)?(?:\(\d{2}\)[ .-]?|\d{2}[ .-])"
        r"\d{4,5}[ .-]?\d{4}|\+55\d{10,11}|\d{4,5}[-.]\d{4})(?!\d)",
    ),
    ("CONTA", r"\b(?:ag(?:[êe]ncia)?|c/c|cc|conta)\.?\s*[:=-]?\s*[+-]?\d+(?:[-.,]\d+)*\b"),
    ("PIX", r"\b[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\b"),
    ("DATA", _LEFT + r"(?:\d{4}-\d{2}-\d{2}|\d{2}/\d{2}(?:/\d{2}(?:\d{2})?)?)" + _RIGHT),
    (
        "VALOR",
        _LEFT
        + rf"(?:(?:R\$|US\$)\s*[+-]?\s*(?:{_DECIMAL}|\d+)|[+-](?:{_DECIMAL}|\d+)|{_DECIMAL})"
        + _RIGHT,
    ),
    ("CNPJ", r"(?<!\d)(?:\d{2}\.\d{3}\.\d{3}/\d{4}-\d{2}|\d{14})(?!\d)"),
    ("CPF", r"(?<!\d)(?:\d{3}\.\d{3}\.\d{3}-\d{2}|\d{11})(?!\d)"),
    (
        "CARTAO",
        r"(?<!\w)(?:(?:\d{1,6}[ -]?)?[*x•][*x• -]*\d{4}"
        r"|(?:\d[ -]?){12,18}\d)(?!\w)",
    ),
    ("CONTA", r"(?<![\d/.-])\d{4,5}-[\dx](?![\d/.-])"),
    ("NUMERO", r"[+-]?(?:\d[.,/-]*){6,}"),
    (
        "PREFIXO",
        r"\b(?:PIX\b|TED\b|DOC\b|PAG\*|TRANSF(?:ER[ÊE]NCIA)?\b|ENVIADO\b|RECEBIDO\b)",
    ),
]
_TOKENS = re.compile("|".join(f"(?P<T{i}>{rule})" for i, (_, rule) in enumerate(_RULES)), re.I)
_VISIBLE = {"TEXTO", "PREFIXO", "DATA", "VALOR"}


class _Batch:
    def __init__(self, numbered: bool) -> None:
        self.numbered = numbered
        self.people: dict[str, str] = {}
        self.stats: Counter[str] = Counter()

    def text(self, line: str) -> str:
        tokens: list[tuple[str, str]] = []
        position = 0
        for match in _TOKENS.finditer(line):
            if match.start() > position:
                tokens.append(("TEXTO", line[position : match.start()]))
            assert match.lastgroup is not None
            kind = _RULES[int(match.lastgroup[1:])][0]
            tokens.append((kind, match.group()))
            if kind not in _VISIBLE:
                self.stats[kind] += 1
            position = match.end()
        tokens.append(("TEXTO", line[position:]))

        output: list[str] = []
        index = 0
        while index < len(tokens):
            kind, value = tokens[index]
            output.append(value if kind in _VISIBLE else f"[{kind}]")
            index += 1
            if kind != "PREFIXO":
                continue
            end = index
            while end < len(tokens) and tokens[end][0] != "PREFIXO":
                end += 1
            # Colchetes e marcadores escritos pelo arquivo continuam sendo texto não confiável.
            name = " ".join(value for kind, value in tokens[index:end] if kind == "TEXTO")
            key = " ".join(re.sub(r"[^\w]+", " ", name).casefold().split())
            person = ""
            if key:
                self.stats["PESSOA"] += 1
                person = self.people.setdefault(key, f"[PESSOA_{len(self.people) + 1}]")
                if not self.numbered:
                    person = "[PESSOA]"
            for part_kind, part in tokens[index:end]:
                if part_kind == "TEXTO" and person and any(c.isalnum() for c in part):
                    before = " " if part[:1].isspace() or not output[-1].endswith("*") else ""
                    after = " " if part[-1:].isspace() else ""
                    output.append(before + person + after)
                else:
                    output.append(part if part_kind in _VISIBLE else f"[{part_kind}]")
            index = end
        return "".join(output)


def mask_text(line: str) -> str:
    return _Batch(numbered=False).text(line)


def mask_cells(rows: Sequence[Sequence[str]]) -> tuple[list[list[str]], dict[str, int]]:
    batch = _Batch(numbered=True)
    result = [[batch.text(cell) for cell in row] for row in rows]
    return result, dict(batch.stats)
