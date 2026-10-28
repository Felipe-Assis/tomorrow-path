"""Importa o CSV de um site de filmes para uma lista finita; repetir não duplica (X-8)."""

import sqlite3
from typing import Literal

from app.db import write_tx
from app.errors import api_error
from app.services.goals import store
from core.goals import model as m
from core.imports.lists.film_csv import ListReadError, parse_film_list


def import_csv(
    con: sqlite3.Connection, list_id: int, content: bytes, state: Literal["quero", "concluido"]
) -> m.ListImportResult:
    with write_tx(con):
        listing = store.row(con, "finite_list", list_id)
        if listing["domain"] == "curso":
            raise api_error(
                422, "list_domain_unsupported", "Só listas de filmes e séries recebem esse arquivo."
            )
        try:
            document = parse_film_list(content)
        except ListReadError as error:
            raise api_error(400, error.code, "Não foi possível ler o arquivo da lista.") from None
        position = con.execute(
            "SELECT COALESCE(MAX(position)+1, 0) FROM list_item WHERE list_id=?", (list_id,)
        ).fetchone()[0]
        created = existing = 0
        ignored = document.ignored
        for record in document.records:
            if record.domain != listing["domain"]:
                ignored += 1
                continue
            known = con.execute(
                "SELECT 1 FROM list_item WHERE list_id=? AND origin=? AND external_key=?",
                (list_id, document.source, record.external_key),
            ).fetchone()
            if known:
                existing += 1
                continue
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
                },
            )
            position += 1
            created += 1
        if created:
            store.snapshot_list(con, list_id)
        return m.ListImportResult(
            source=document.source, created=created, existing=existing, ignored=ignored
        )
