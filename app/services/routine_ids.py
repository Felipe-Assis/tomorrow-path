import sqlite3
from collections.abc import Callable

ROUTINE_TABLES = {"tarefa": "task", "habito": "habit", "meta": "goal", "area": "life_area"}
_KIND_BY_TABLE = {table: kind for kind, table in ROUTINE_TABLES.items()}
RoutineIdAllocator = Callable[[str], int]


def routine_id_allocator(con: sqlite3.Connection) -> RoutineIdAllocator:
    """Aloca IDs acima dos itens vivos e dos importados, inclusive após desfazer.

    Use o mesmo alocador para todas as inserções do lote dentro de uma write_tx.
    """
    imported: dict[str, int] | None = None
    next_ids: dict[str, int] = {}

    def allocate(table: str) -> int:
        nonlocal imported
        if table not in next_ids:
            kind = _KIND_BY_TABLE[table]
            if imported is None:
                rows = con.execute(
                    "SELECT kind, MAX(entity_id) FROM routine_import_item GROUP BY kind"
                )
                imported = {row[0]: row[1] for row in rows}
            live = con.execute(f"SELECT COALESCE(MAX(id), 0) FROM {table}").fetchone()[0]
            next_ids[table] = max(live, imported.get(kind, 0)) + 1
        identifier = next_ids[table]
        next_ids[table] += 1
        return identifier

    return allocate
