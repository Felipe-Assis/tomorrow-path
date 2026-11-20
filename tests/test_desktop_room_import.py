"""Importação inicial para o desktop. O banco de origem continua utilizável."""

import sqlite3
import subprocess
import sys
from contextlib import closing
from pathlib import Path

import pytest

HELPER = Path(__file__).resolve().parents[1] / "desktop" / "import-room-data.py"


def import_room(room, source, target):
    return subprocess.run(
        [sys.executable, "-I", "-X", "utf8", HELPER, room, source, target],
        capture_output=True,
        encoding="utf-8",
        timeout=15,
    )


@pytest.mark.parametrize(
    ("room", "tables"),
    [
        ("reading", ("collections", "reading_state", "acquisitions")),
        ("gaming", ("game", "game_copy", "play_session")),
    ],
)
def test_first_import_copies_wal_and_assets_without_replacing_profile(tmp_path, room, tables):
    legacy = tmp_path / "Sala antiga"
    legacy.mkdir()
    source = legacy / "app.db"
    target = tmp_path / "perfil novo" / "data"
    for directory in ("cache", "backups"):
        (legacy / directory).mkdir()
        (legacy / directory / "exemplo").write_bytes(b"teste")
    with closing(sqlite3.connect(source)) as con:
        con.execute("PRAGMA journal_mode=WAL")
        for name in tables:
            con.execute(f"CREATE TABLE {name}(id INTEGER PRIMARY KEY)")
        con.execute(f"INSERT INTO {tables[0]} VALUES (42)")
        con.commit()
        assert Path(str(source) + "-wal").is_file()
        assert import_room(room, source, target).returncode == 0
        assert con.execute(f"SELECT id FROM {tables[0]}").fetchone() == (42,)
    with closing(sqlite3.connect(target / "app.db")) as copy:
        assert copy.execute(f"SELECT id FROM {tables[0]}").fetchone() == (42,)
    assert (target / "cache" / "exemplo").read_bytes() == b"teste"
    assert (target / "backups" / "exemplo").is_file() == (room == "gaming")
    assert import_room(room, source, target).returncode != 0


def test_wrong_room_and_busy_source_never_activate_partial_copy(tmp_path):
    source = tmp_path / "app.db"
    target = tmp_path / "destino" / "data"
    with closing(sqlite3.connect(source)) as con:
        con.execute("CREATE TABLE settings(id INTEGER)")
        wrong_room = import_room("gaming", source, target)
        assert wrong_room.returncode != 0 and "não pertence" in wrong_room.stderr
        con.execute("BEGIN IMMEDIATE")
        busy = import_room("reading", source, target)
        assert busy.returncode != 0 and "Feche a sala" in busy.stderr
    assert not target.exists()
    assert not list(target.parent.iterdir())
