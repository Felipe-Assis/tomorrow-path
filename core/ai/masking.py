"""Lista de permissão por trecho; pseudônimos e nomes ficam somente em memória."""

import re
from collections import Counter
from collections.abc import Sequence
from datetime import datetime

_MONEY = re.compile(
    r"(?:R\$|US\$)?\s*[+-]?\s*(?:"
    r"[0-9]{1,3}(?:\.[0-9]{3})+(?:,[0-9]{1,2})?"
    r"|[0-9]{1,3}(?:,[0-9]{3})+(?:\.[0-9]{1,2})?"
    r"|[0-9]+(?:[.,][0-9]{1,2})?)"
)
_PREFIXES = {
    "pix",
    "ted",
    "doc",
    "pag",
    "transf",
    "transferência",
    "transferencia",
    "enviado",
    "recebido",
}
_LABELS = {
    "cpf",
    "cnpj",
    "conta",
    "ag",
    "agência",
    "agencia",
    "cc",
    "c/c",
    "pix",
    "chave",
    "cartão",
    "cartao",
    "telefone",
    "tel",
}
_DATE_FORMATS = [
    (r"[0-9]{2}/[0-9]{2}", "%d/%m"),
    (r"[0-9]{2}/[0-9]{2}/[0-9]{2}", "%d/%m/%y"),
    (r"[0-9]{2}/[0-9]{2}/[0-9]{4}", "%d/%m/%Y"),
    (r"[0-9]{2}/[0-9]{2}/[0-9]{4}", "%m/%d/%Y"),
    (r"[0-9]{4}-[0-9]{2}-[0-9]{2}", "%Y-%m-%d"),
    (r"[0-9]{2}-[0-9]{2}-[0-9]{4}", "%d-%m-%Y"),
    (r"[0-9]{2}\.[0-9]{2}\.[0-9]{4}", "%d.%m.%Y"),
]


def _is_date(value: str) -> bool:
    for pattern, fmt in _DATE_FORMATS:
        if re.fullmatch(pattern, value):
            try:
                # Ano bissexto de referência permite 29/02 sem inventar ano no texto.
                datetime.strptime(
                    value + "/2000" if fmt == "%d/%m" else value,
                    fmt + "/%Y" if fmt == "%d/%m" else fmt,
                )
                return True
            except ValueError:
                continue
    return False


def _marked(value: str) -> bool:
    return value.startswith(("R$", "US$", "+", "-"))


def _tokens(line: str) -> list[tuple[str, str]]:
    atoms = re.findall(r"\s+|[^\s]+", line)
    result: list[tuple[str, str]] = []
    index = 0
    while index < len(atoms):
        value = atoms[index]
        index += 1
        if value.isspace():
            result.append(("SPACE", value))
            continue
        # O token inteiro com @ é opaco, inclusive barra e apóstrofo no nome.
        if "@" in value:
            result.append(("EMAIL", value))
            continue
        if value in ("R$", "US$", "+", "-"):
            while index + 1 < len(atoms) and atoms[index].isspace():
                following = atoms[index + 1]
                value += atoms[index] + following
                index += 2
                if following not in ("+", "-"):
                    break
        if "@" in value:
            result.append(("EMAIL", value))
        elif _is_date(value.rstrip(".")):
            result.append(("DATE", value.rstrip(".")))
            if value.endswith("."):
                result.append(("PUNCT", "."))
        elif _MONEY.fullmatch(value) and not (value.isdigit() and len(value) > 6):
            result.append(("MONEY", value))
        elif any(c.isdigit() for c in value) or set(value) <= {"*", "•"}:
            result.append(("NUMERO", value))
        elif value.casefold().rstrip(":.") == "c/c":
            result.append(("LABEL", value))
        else:
            # Somente palavras de letras e pontuação estrutural atravessam esta fronteira.
            for part in re.findall(r"[^\W\d_]+|[^\w]+|_", value, re.UNICODE):
                if part.casefold() in _PREFIXES:
                    kind = "PREFIX"
                elif part.casefold() in _LABELS:
                    kind = "LABEL"
                else:
                    kind = "WORD" if part.isalpha() else "PUNCT"
                result.append((kind, part))
    return result


class _Batch:
    def __init__(self, numbered: bool) -> None:
        self.numbered = numbered
        self.people: dict[str, str] = {}
        self.stats: Counter[str] = Counter()

    def text(self, line: str) -> str:
        tokens = _tokens(line)
        output: list[tuple[str, str]] = []
        label = ""
        index = 0
        while index < len(tokens):
            kind, value = tokens[index]
            if kind in ("PREFIX", "LABEL"):
                label = (
                    value.casefold().rstrip(":.")
                    if value.casefold().rstrip(":.") in _LABELS
                    else ""
                )
            elif kind in ("WORD", "DATE"):
                label = ""
            if kind in ("MONEY", "NUMERO"):
                end = index + 1
                digits = sum(c.isdigit() for c in value)
                document_length = {"cpf": 11, "cnpj": 14}.get(label)
                values = [tokens[index]]
                only_spaces = True
                while end < len(tokens):
                    next_index = end
                    while next_index < len(tokens):
                        separator_kind, separator = tokens[next_index]
                        if separator_kind != "SPACE" and not (
                            separator_kind == "PUNCT"
                            and all(c.isspace() or c in ".,-/" for c in separator)
                        ):
                            break
                        next_index += 1
                    if next_index == end or next_index == len(tokens):
                        break
                    if tokens[next_index][0] not in ("MONEY", "NUMERO"):
                        break
                    if document_length and digits >= document_length:
                        break
                    _, following = tokens[next_index]
                    only_spaces &= all(k == "SPACE" for k, _ in tokens[end:next_index])
                    values.append(tokens[next_index])
                    digits += sum(c.isdigit() for c in following)
                    end = next_index + 1
                allowed = only_spaces and all(k == "MONEY" and _marked(v) for k, v in values)
                if label or kind == "NUMERO" or (len(values) > 1 and not allowed):
                    output.append(("NUMERO", "[NUMERO]"))
                    self.stats["NUMERO"] += 1
                else:
                    output.extend(tokens[index:end])
                label = ""
                index = end
                continue
            if kind == "EMAIL":
                output.append((kind, "[EMAIL]"))
                self.stats[kind] += 1
                label = ""
            else:
                output.append((kind, value))
            index += 1

        # Agrupa as palavras após o prefixo, sem deixar datas/documentos encerrarem o nome.
        index = 0
        while index < len(output):
            if output[index][0] != "PREFIX":
                index += 1
                continue
            end = index + 1
            while end < len(output) and output[end][0] != "PREFIX":
                end += 1
            positions = []
            for i in range(index + 1, end):
                part_kind = output[i][0]
                following_kind = next(
                    (k for k, _ in output[i + 1 : end] if k not in ("SPACE", "PUNCT", "LABEL")), ""
                )
                # Um rótulo só deixa de fazer parte do nome quando aponta um identificador.
                if part_kind == "WORD" or (
                    part_kind == "LABEL" and following_kind not in ("NUMERO", "EMAIL")
                ):
                    positions.append(i)
            if positions:
                key = " ".join(output[i][1].casefold() for i in positions)
                person = self.people.setdefault(key, f"[PESSOA_{len(self.people) + 1}]")
                self.stats["PESSOA"] += 1
                if not self.numbered:
                    person = "[PESSOA]"
                for i in positions:
                    output[i] = ("PERSON", person)
                # Pontuação do nome não é dado útil; colapsa palavras contíguas no pseudônimo.
                first = positions[0]
                for i in positions[1:]:
                    if all(
                        output[j][0] in ("SPACE", "PUNCT", "PERSON") for j in range(first + 1, i)
                    ):
                        for j in range(first + 1, i + 1):
                            output[j] = ("PUNCT", "")
                    else:
                        first = i
            index = end
        return "".join(value for _, value in output)


def mask_text(line: str) -> str:
    return _Batch(numbered=False).text(line)


def mask_cells(rows: Sequence[Sequence[str]]) -> tuple[list[list[str]], dict[str, int]]:
    batch = _Batch(numbered=True)
    result = [[batch.text(cell) for cell in row] for row in rows]
    return result, dict(batch.stats)
