"""Backup consistente; usa a API SQLite, inclusive com transações no WAL (03 §8)."""

import sqlite3
import sys
from contextlib import closing
from pathlib import Path
from uuid import uuid4

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))


def create_backup(source: Path) -> tuple[str, int]:
    backup_id = uuid4().hex
    folder = source.parent / "backups"
    folder.mkdir(exist_ok=True)
    temporary = folder / f"{backup_id}.partial"
    target = folder / f"{backup_id}.sqlite3"
    try:
        with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as original:
            with closing(sqlite3.connect(temporary)) as copy:
                original.backup(copy)
                if copy.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise sqlite3.DatabaseError("backup_integrity")
                if copy.execute("PRAGMA foreign_key_check").fetchone() is not None:
                    raise sqlite3.DatabaseError("backup_references")
                version = int(copy.execute("PRAGMA user_version").fetchone()[0])
        temporary.replace(target)
        return backup_id, version
    finally:
        temporary.unlink(missing_ok=True)


def main() -> int:
    from app.settings import Settings

    try:
        backup_id, _ = create_backup(Settings().app_db_path)
    except (OSError, sqlite3.Error):
        print("Não foi possível criar o backup.", file=sys.stderr)
        return 1
    print(f"Backup criado: {backup_id}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
