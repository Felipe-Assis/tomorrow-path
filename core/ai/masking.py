"""Lista de permissão por trecho; pseudônimos e nomes ficam somente em memória."""

import re
import unicodedata
from collections import Counter
from collections.abc import Sequence
from datetime import datetime
from itertools import groupby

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
    "transferencia",
    "enviado",
    "recebido",
}
_LABELS = {
    "cpf",
    "cnpj",
    "conta",
    "ag",
    "agencia",
    "cc",
    "c/c",
    "pix",
    "chave",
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


def _label_key(value: str) -> str:
    return "".join(
        c
        for c in unicodedata.normalize("NFKD", value.casefold())
        if unicodedata.category(c) != "Mn"
    )


def _normalize_text(line: str) -> str:
    normalized = []
    for char in unicodedata.normalize("NFKC", line):
        category = unicodedata.category(char)
        if category == "Cf":
            continue
        if category == "Pd" or char == "\u2212":
            char = "-"
        elif category == "Zs":
            char = " "
        normalized.append(char)
    result = []
    for is_word, chars in groupby(
        normalized, key=lambda c: c.isalpha() or unicodedata.category(c) == "Mn"
    ):
        word = "".join(chars)
        # Marcas restantes não podem dividir um rótulo; outras palavras mantêm seus acentos.
        if is_word and _label_key(word) in _PREFIXES | _LABELS:
            word = "".join(c for c in word if unicodedata.category(c) != "Mn")
        result.append(word)
    return "".join(result)


def _is_url(value: str) -> bool:
    if "://" in value or value.casefold().startswith("www."):
        return True
    if "." not in value:
        return False
    domains = re.finditer(r"[\w-]+(?:\.[\w-]+)+\.?(?::[0-9]+)?[/?#]", value)
    # Um CNPJ também tem pontos e barra, mas não contém letras no domínio.
    return any(any(c.isalpha() for c in domain[0]) for domain in domains)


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
        if _is_url(value):
            result.append(("URL", value))
            continue
        # O token inteiro com @ é opaco, inclusive barra e apóstrofo no nome.
        if "@" in value:
            result.append(("EMAIL", value))
            continue
        document = re.fullmatch(r"([\(\[]*)(cpf|cnpj):(.+)", value, flags=re.IGNORECASE)
        if document:
            opening, label, value = document.groups()
            if opening:
                result.append(("PUNCT", opening))
            result.append(("LABEL", label + ":"))
        if value in ("R$", "US$", "+", "-"):
            while index + 1 < len(atoms) and atoms[index].isspace():
                following = atoms[index + 1]
                if _is_url(following):
                    break
                value += atoms[index] + following
                index += 2
                if following not in ("+", "-"):
                    break
        if "@" in value:
            result.append(("EMAIL", value))
            continue
        number = value.rstrip(",;.:!?)]")
        punctuation = value[len(number) :]
        if _is_date(number):
            result.append(("DATE", number))
        elif _MONEY.fullmatch(number) and not (number.isdigit() and len(number) > 6):
            result.append(("MONEY", number))
        elif any(c.isdigit() for c in number) or (number and set(number) <= {"*", "•"}):
            result.append(("NUMERO", number))
        elif _label_key(value).rstrip(":.") == "c/c":
            result.append(("LABEL", value))
            continue
        else:
            # Somente palavras de letras e pontuação estrutural atravessam esta fronteira.
            for part in re.findall(r"[^\W\d_]+|[^\w]+|_", value, re.UNICODE):
                if _label_key(part) in _PREFIXES:
                    kind = "PREFIX"
                elif _label_key(part) in _LABELS:
                    kind = "LABEL"
                else:
                    kind = "WORD" if part.isalpha() else "PUNCT"
                result.append((kind, part))
            continue
        if punctuation:
            result.append(("PUNCT", punctuation))
    return result


class _Batch:
    def __init__(self, numbered: bool) -> None:
        self.numbered = numbered
        self.people: dict[str, str] = {}
        self.stats: Counter[str] = Counter()

    def text(self, line: str) -> str:
        line = _normalize_text(line)
        tokens = _tokens(line)
        output: list[tuple[str, str]] = []
        label = ""
        index = 0
        while index < len(tokens):
            kind, value = tokens[index]
            if kind in ("PREFIX", "LABEL"):
                label = (
                    _label_key(value).rstrip(":.")
                    if _label_key(value).rstrip(":.") in _LABELS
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
                    # Vírgula de frase entre valores marcados não une identificadores.
                    if (
                        not label
                        and kind == "MONEY"
                        and value.startswith(("R$", "US$"))
                        and tokens[next_index][0] == "MONEY"
                        and tokens[next_index][1].startswith(("R$", "US$"))
                        and ("PUNCT", ",") in tokens[end:next_index]
                        and all(
                            k == "SPACE" or (k == "PUNCT" and v == ",")
                            for k, v in tokens[end:next_index]
                        )
                    ):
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
            if kind in ("EMAIL", "URL"):
                output.append((kind, f"[{kind}]"))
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
                    part_kind == "LABEL" and following_kind not in ("NUMERO", "EMAIL", "URL")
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


def mask_data_cells(
    rows: Sequence[Sequence[str]], *, columns: int
) -> tuple[list[list[str]], list[dict[str, int | float]]]:
    """Só células inteiras de data/valor atravessam; estatísticas usam o texto local."""
    normalized = [[_normalize_text(cell).strip() for cell in row] for row in rows]
    masked = []
    for row in normalized:
        output = []
        for value in row:
            currency = value.startswith(("R$", "US$"))
            decimal = bool(re.search(r"[.,][0-9]{1,2}$", value))
            # Inteiro longo com sinal também pode ser telefone/chave Pix (R4-1).
            long_integer = sum(c.isdigit() for c in value) > 6 and not (currency or decimal)
            if _is_date(value) or (_MONEY.fullmatch(value) and not long_integer):
                output.append(value)
            else:
                kind = "NUMERO" if any(c.isdigit() for c in value) else "TEXTO"
                output.append(f"[{kind}]" if value else "[VAZIO]")
        masked.append(output)
    stats: list[dict[str, int | float]] = []
    for index in range(max(columns, max(map(len, normalized), default=0))):
        values = [row[index] if index < len(row) else "" for row in normalized]
        stats.append(
            {
                "average_length": round(sum(map(len, values)) / len(values), 2) if values else 0.0,
                "distinct_values": len(set(values)),
            }
        )
    return masked, stats
