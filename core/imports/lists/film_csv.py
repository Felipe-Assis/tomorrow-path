"""CSV de filmes e séries do Letterboxd, do IMDb e do Trakt, sem I/O (X-8).

O layout vem do cabeçalho; o que não bate é recusado. Só o código sai nos erros, nunca o conteúdo.
"""

import csv
import io
import re
from collections.abc import Callable
from dataclasses import dataclass
from typing import Literal

Site = Literal["letterboxd", "imdb", "trakt"]
Domain = Literal["filme", "serie"]
MAX_ROWS = 5000
_IMDB_ID = re.compile(r"tt[0-9]{1,12}")
_TRAKT_ID = re.compile(r"[0-9]{1,12}")
_IMDB_TYPES: dict[str, Domain] = {
    "movie": "filme",
    "tvmovie": "filme",
    "tvspecial": "filme",
    "short": "filme",
    "tvshort": "filme",
    "video": "filme",
    "documentary": "filme",
    "tvseries": "serie",
    "tvminiseries": "serie",
}
_TRAKT_TYPES: dict[str, Domain] = {"movie": "filme", "show": "serie"}


class ListReadError(ValueError):
    """Só o código sai do leitor; nenhum conteúdo do arquivo entra no erro."""

    def __init__(self, code: str) -> None:
        self.code = code
        super().__init__(code)


@dataclass(frozen=True, slots=True)
class FilmRecord:
    external_key: str
    title: str
    domain: Domain
    # True quando a própria linha diz que foi visto (data assistida, nota ou data da nota).
    watched: bool


@dataclass(frozen=True, slots=True)
class FilmListDocument:
    source: Site
    records: tuple[FilmRecord, ...]
    # Linhas de outro tipo (episódio, jogo...), que não entram em lista de filme ou série.
    ignored: int


def _title(name: str, year: str) -> str:
    return f"{name} ({year})" if year else name


def _letterboxd(row: dict[str, str]) -> FilmRecord:
    key, name = row["Letterboxd URI"], row["Name"]
    if not key or not name:
        raise ListReadError("list_csv_invalid")
    seen = bool(row.get("Watched Date") or row.get("Rating"))
    return FilmRecord(key, _title(name, row["Year"]), "filme", seen)


def _imdb(row: dict[str, str]) -> FilmRecord | None:
    key, name = row["Const"], row["Title"]
    if not _IMDB_ID.fullmatch(key) or not name:
        raise ListReadError("list_csv_invalid")
    domain = _IMDB_TYPES.get(row["Title Type"].replace(" ", "").lower())
    if domain is None:
        return None
    seen = bool(row.get("Date Rated") or row.get("Your Rating"))
    return FilmRecord(key, _title(name, row["Year"]), domain, seen)


def _trakt(row: dict[str, str]) -> FilmRecord | None:
    key, name = row["trakt_id"], row["title"]
    if not _TRAKT_ID.fullmatch(key) or not name:
        raise ListReadError("list_csv_invalid")
    domain = _TRAKT_TYPES.get(row["type"].lower())
    if domain is None:
        return None
    seen = bool(row.get("rated_at") or row.get("watched_at"))
    return FilmRecord(key, _title(name, row["year"]), domain, seen)


# Colunas obrigatórias de cada exportação, pelo cabeçalho público.
_LAYOUTS: tuple[tuple[Site, set[str], Callable[[dict[str, str]], FilmRecord | None]], ...] = (
    ("letterboxd", {"Name", "Year", "Letterboxd URI"}, _letterboxd),
    ("imdb", {"Const", "Title", "Title Type", "Year"}, _imdb),
    ("trakt", {"type", "title", "year", "trakt_id"}, _trakt),
)


def parse_film_list(data: bytes) -> FilmListDocument:
    try:
        text = data.decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ListReadError("list_encoding") from None
    # strict recusa aspas abertas; a leitura do cabeçalho também pode levantar csv.Error.
    reader = csv.DictReader(io.StringIO(text, newline=""), strict=True)
    records: dict[tuple[Domain, str], FilmRecord] = {}
    ignored = 0
    try:
        header = set(reader.fieldnames or ())
        layout = next((item for item in _LAYOUTS if item[1] <= header), None)
        if layout is None:
            raise ListReadError("list_layout_unknown")
        site, _, read = layout
        for count, raw in enumerate(reader, 1):
            if count > MAX_ROWS:
                raise ListReadError("list_too_large")
            row = {key: (value or "").strip() for key, value in raw.items() if key is not None}
            record = read(row)
            if record is None:
                ignored += 1
                continue
            # O id do Trakt só vale dentro do tipo: filme e série podem ter o mesmo número.
            identity = (record.domain, record.external_key)
            if identity in records:
                # Revisão no diário: a mesma entrada vale uma vez, e vista se qualquer linha for.
                old = records[identity]
                records[identity] = FilmRecord(
                    old.external_key, old.title, old.domain, old.watched or record.watched
                )
            else:
                records[identity] = record
    except csv.Error:
        raise ListReadError("list_csv_invalid") from None
    return FilmListDocument(site, tuple(records.values()), ignored)
