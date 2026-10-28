"""Leitor de CSV de filmes e séries (X-8), com fixtures sintéticas pelo cabeçalho de cada site."""

import json
from pathlib import Path

import pytest

from core.imports.lists.film_csv import ListReadError, parse_film_list

FIXTURES = Path(__file__).parent / "fixtures/listas"
CASES = [
    (site, name)
    for site in ("letterboxd", "imdb", "trakt")
    for name in json.loads((FIXTURES / site / "esperado.json").read_text(encoding="utf-8"))
]


def sample(site, name):
    return (FIXTURES / site / name).read_bytes()


@pytest.mark.parametrize(("site", "name"), CASES, ids=[f"{s}-{n[:4]}" for s, n in CASES])
def test_reads_fixture_as_expected(site, name):
    expected = json.loads((FIXTURES / site / "esperado.json").read_text(encoding="utf-8"))[name]
    document = parse_film_list(sample(site, name))
    assert document.source == expected["source"]
    for domain in ("filme", "serie"):
        assert [r.external_key for r in document.records if r.domain == domain] == expected[domain]
    assert document.ignored == expected["ignorados"]
    assert sum(r.watched for r in document.records) == expected["vistos"]


def test_letterboxd_rewatch_in_diary_counts_once():
    document = parse_film_list(sample("letterboxd", "diary.sintetico.csv"))
    assert len(document.records) == 2


def test_title_carries_year_and_quoted_comma():
    document = parse_film_list(sample("letterboxd", "watchlist.sintetico.csv"))
    assert document.records[1].title == "Filme, com Vírgula (1961)"


def test_accepts_bom_and_lf():
    data = b"\xef\xbb\xbf" + sample("trakt", "watchlist.sintetico.csv").replace(b"\r\n", b"\n")
    assert len(parse_film_list(data).records) == 2


@pytest.mark.parametrize(
    ("data", "code"),
    [
        (b"", "list_layout_unknown"),
        (b"Nome,Ano\nA,2000\n", "list_layout_unknown"),
        (b"Letterboxd list export v7\nDate,Name\n", "list_layout_unknown"),
        (b"\xff\xfe\x00bad", "list_encoding"),
        (
            b"Date,Name,Year,Letterboxd URI\n2026-01-01,,1950,https://boxd.it/x\n",
            "list_csv_invalid",
        ),
        (b"Date,Name,Year,Letterboxd URI\n2026-01-01,A,1950,\n", "list_csv_invalid"),
        (b"Const,Title,Title Type,Year\nxx1,A,movie,1950\n", "list_csv_invalid"),
        (b"type,title,year,trakt_id\nmovie,A,1950,abc\n", "list_csv_invalid"),
    ],
    ids=["vazio", "colunas", "lista-letterboxd", "encoding", "sem-nome", "sem-uri", "const", "id"],
)
def test_refuses_unknown_or_broken_files_with_code_only(data, code):
    with pytest.raises(ListReadError) as error:
        parse_film_list(data)
    assert error.value.code == code
    assert "boxd" not in str(error.value)


def test_refuses_more_rows_than_the_limit():
    rows = "".join(f"2026-01-01,F{n},1950,https://boxd.it/{n}\n" for n in range(5001))
    with pytest.raises(ListReadError) as error:
        parse_film_list(("Date,Name,Year,Letterboxd URI\n" + rows).encode())
    assert error.value.code == "list_too_large"


TRAKT_HEADER = b"type,title,year,trakt_id,rated_at\n"


def test_trakt_same_id_for_movie_and_show_keeps_both_in_either_order():
    movie, show = b"movie,Filme Exemplo,2000,1,\n", b"show,Serie Exemplo,2010,1,2026-01-01\n"
    for rows in (movie + show, show + movie):
        document = parse_film_list(TRAKT_HEADER + rows)
        assert sorted((r.domain, r.watched) for r in document.records) == [
            ("filme", False),
            ("serie", True),
        ]


@pytest.mark.parametrize(
    "data",
    [
        b"x" * 131073 + b"\n",
        b"Const,Title,Title Type,Year\n" + b'tt1,Exemplo,movie,2000,"' + b"x" * 200 + b"\n",
        b'Const,Title,Title Type,Year\ntt1,Exemplo,movie,"2000\n',
    ],
    ids=["cabecalho-enorme", "aspas-abertas-no-fim", "aspas-abertas"],
)
def test_structural_csv_errors_become_a_safe_code(data):
    with pytest.raises(ListReadError) as error:
        parse_film_list(data)
    assert error.value.code == "list_csv_invalid"
