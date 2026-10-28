"""Importa o CSV de um site de filmes para uma lista finita; repetir não duplica (X-8)."""

import sqlite3
from typing import Literal
from uuid import uuid4

from app.db import write_tx
from app.errors import api_error
from app.services.goals import store
from core.goals import model as m
from core.imports.lists.film_csv import FilmListDocument, FilmRecord, ListReadError, parse_film_list


def _read(
    con: sqlite3.Connection, list_id: int, content: bytes
) -> tuple[FilmListDocument, list[FilmRecord], int, int]:
    """Lê o arquivo e separa o que entra do que já estava ou é de outro tipo."""
    listing = store.row(con, "finite_list", list_id)
    if listing["domain"] == "curso":
        raise api_error(
            422, "list_domain_unsupported", "Só listas de filmes e séries recebem esse arquivo."
        )
    try:
        document = parse_film_list(content)
    except ListReadError as error:
        raise api_error(400, error.code, "Não foi possível ler o arquivo da lista.") from None
    fresh: list[FilmRecord] = []
    existing = 0
    ignored = document.ignored
    for record in document.records:
        if record.domain != listing["domain"]:
            ignored += 1
        elif con.execute(
            "SELECT 1 FROM list_item WHERE list_id=? AND origin=? AND external_key=?",
            (list_id, document.source, record.external_key),
        ).fetchone():
            existing += 1
        else:
            fresh.append(record)
    return document, fresh, existing, ignored


def preview_csv(con: sqlite3.Connection, list_id: int, content: bytes) -> m.ListImportPreview:
    document, fresh, existing, ignored = _read(con, list_id, content)
    return m.ListImportPreview(
        source=document.source, new=len(fresh), existing=existing, ignored=ignored
    )


def import_csv(
    con: sqlite3.Connection, list_id: int, content: bytes, state: Literal["quero", "concluido"]
) -> m.ListImportResult:
    with write_tx(con):
        document, fresh, existing, ignored = _read(con, list_id, content)
        batch = uuid4().hex if fresh else None
        position = con.execute(
            "SELECT COALESCE(MAX(position)+1, 0) FROM list_item WHERE list_id=?", (list_id,)
        ).fetchone()[0]
        for record in fresh:
            # Quem não traz sinal de "visto" segue o estado escolhido na tela.
            item_state = "concluido" if record.watched else state
            store.insert(
                con,
                "list_item",
                {
                    "list_id": list_id,
                    "title": record.title[:500],
                    "position": position,
                    "state": item_state,
                    "completed_at": store.now() if item_state == "concluido" else None,
                    "origin": document.source,
                    "external_key": record.external_key,
                    "import_batch": batch,
                },
            )
            position += 1
        if fresh:
            store.snapshot_list(con, list_id)
        return m.ListImportResult(
            source=document.source,
            created=len(fresh),
            existing=existing,
            ignored=ignored,
            batch=batch,
        )


def undo_import(con: sqlite3.Connection, list_id: int, batch: str) -> m.ListImportUndo:
    with write_tx(con):
        store.row(con, "finite_list", list_id)
        ids = [
            value[0]
            for value in con.execute(
                "SELECT id FROM list_item WHERE list_id=? AND import_batch=?", (list_id, batch)
            )
        ]
        if not ids:
            return m.ListImportUndo(removed=0)
        marks = ",".join("?" * len(ids))
        if con.execute(f"SELECT 1 FROM goal_link WHERE list_item_id IN ({marks})", ids).fetchone():
            raise api_error(409, "item_linked", "Remova o vínculo da meta antes de desfazer.")
        con.execute(f"DELETE FROM list_item WHERE id IN ({marks})", ids)
        store.snapshot_list(con, list_id)
        return m.ListImportUndo(removed=len(ids))
