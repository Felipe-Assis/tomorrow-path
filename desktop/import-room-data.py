"""Copia o acervo selecionado antes da primeira abertura da sala no desktop."""

import argparse
import os
import shutil
import sqlite3
import stat
import sys
import tempfile
from contextlib import closing
from pathlib import Path

TABLES = {
    "reading": {"collections", "reading_state", "acquisitions"},
    "gaming": {"game", "game_copy", "play_session"},
}


def check_local(path: Path) -> None:
    if str(path).startswith(("//", "\\\\")) or not path.is_absolute():
        raise ValueError("Selecione uma pasta local neste computador.")
    for part in [path, *path.parents]:
        if part.is_symlink() or part.is_junction():
            raise ValueError(f"Escolha o caminho direto, sem atalhos de pasta: {part.name}")


def check_entries(directory: str, names: list[str]) -> list[str]:
    for name in names:
        mode = os.lstat(Path(directory) / name)
        if (
            stat.S_ISLNK(mode.st_mode)
            or getattr(mode, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
        ):
            raise ValueError(f"A pasta contém um vínculo externo: {name}")
    return []


def import_data(room: str, source: Path, target: Path) -> None:
    check_local(source)
    check_local(target)
    if target.exists():
        raise ValueError("A sala já possui um perfil. A cópia não substitui dados existentes.")
    if not source.is_file():
        raise ValueError("O arquivo selecionado não existe.")
    folders = ["cache"] if room == "reading" else ["cache", "backups"]
    for name in folders:
        folder = source.parent / name
        if target == folder or target.is_relative_to(folder):
            raise ValueError("O destino está dentro dos dados de origem.")
    target.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=target.parent, prefix=".import-") as work:
        stage = Path(work) / "data"
        stage.mkdir()
        # Uma conexão reserva a escrita enquanto a segunda lê o snapshot, inclusive o WAL.
        # Fazer backup pela conexão que possui a transação de escrita bloquearia a cópia.
        with closing(sqlite3.connect(source.as_uri() + "?mode=rw", uri=True, timeout=1)) as guard:
            guard.execute("BEGIN IMMEDIATE")
            with closing(sqlite3.connect(source.as_uri() + "?mode=ro", uri=True)) as reader:
                tables = {
                    r[0]
                    for r in reader.execute("SELECT name FROM sqlite_schema WHERE type='table'")
                }
                if not TABLES[room] <= tables:
                    raise ValueError("O banco escolhido não pertence a esta sala.")
                with closing(sqlite3.connect(stage / "app.db")) as copy:
                    reader.backup(copy)
                    copy.execute("PRAGMA trusted_schema=OFF")
                    if copy.execute("PRAGMA quick_check").fetchall() != [("ok",)]:
                        raise ValueError("Não foi possível validar a integridade da cópia.")
            for name in folders:
                folder = source.parent / name
                if folder.exists():
                    check_local(folder)
                    shutil.copytree(folder, stage / name, ignore=check_entries)
            stage.rename(target)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("room", choices=TABLES)
    parser.add_argument("source", type=Path)
    parser.add_argument("target", type=Path)
    args = parser.parse_args()
    try:
        import_data(args.room, args.source, args.target)
    except sqlite3.OperationalError as exc:
        print(f"Feche a sala de origem e confira o acesso ao banco ({exc}).", file=sys.stderr)
        sys.exit(1)
    except (OSError, sqlite3.Error, ValueError) as exc:
        print(str(exc), file=sys.stderr)
        sys.exit(1)
