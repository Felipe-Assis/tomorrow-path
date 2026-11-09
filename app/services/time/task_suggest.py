"""Duração e área sugeridas para uma tarefa nova, a partir de tarefas parecidas já feitas.

Local e determinístico: nada é gravado, e a resposta diz em quantas tarefas se baseou.
"""

import re
import sqlite3
import unicodedata
from collections import Counter
from contextlib import closing
from pathlib import Path

from pydantic import BaseModel

from app.db import get_conn

DURATIONS = (15, 30, 60)  # as que a captura oferece
MIN_SIMILAR = 3
MIN_WORD = 4  # palavras com menos letras (de, da, em, ler) não dizem se duas tarefas se parecem
MIN_SHARE = 0.5  # fatia das palavras que as duas tarefas dividem (Jaccard)
SCAN_LIMIT = 500  # tarefas feitas mais recentes que entram na comparação


class TaskSuggestion(BaseModel):
    based_on: int = 0
    estimate_min: int | None = None
    area_id: int | None = None


def tokens(title: str) -> frozenset[str]:
    plain = unicodedata.normalize("NFKD", title.casefold())
    plain = "".join(char for char in plain if not unicodedata.combining(char))
    return frozenset(word for word in re.findall(r"[a-z0-9]+", plain) if len(word) >= MIN_WORD)


def similar(a: frozenset[str], b: frozenset[str]) -> bool:
    return bool(a and b) and len(a & b) / len(a | b) >= MIN_SHARE


def most_common(values: list[int]) -> int | None:
    # `values` vem da mais recente para a mais antiga; no empate vale a mais recente.
    return Counter(values).most_common(1)[0][0] if values else None


def suggest_for(con: sqlite3.Connection, title: str) -> TaskSuggestion:
    wanted = tokens(title)
    if not wanted:
        return TaskSuggestion()
    rows = con.execute(
        "SELECT title, estimate_min, area_id FROM task"
        f" WHERE state = 'feita' AND estimate_min IN ({','.join('?' * len(DURATIONS))})"
        " ORDER BY done_at DESC, id DESC LIMIT ?",
        (*DURATIONS, SCAN_LIMIT),
    ).fetchall()
    found = [row for row in rows if similar(wanted, tokens(row["title"]))]
    if len(found) < MIN_SIMILAR:
        return TaskSuggestion()
    active_areas = {row["id"] for row in con.execute("SELECT id FROM life_area WHERE archived = 0")}
    return TaskSuggestion(
        based_on=len(found),
        estimate_min=most_common([row["estimate_min"] for row in found]),
        area_id=most_common([row["area_id"] for row in found if row["area_id"] in active_areas]),
    )


def suggest(path: Path, title: str) -> TaskSuggestion:
    with closing(get_conn(path)) as con:
        return suggest_for(con, title)
