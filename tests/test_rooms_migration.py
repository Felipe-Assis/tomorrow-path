from contextlib import closing

from app.db import _MIGRATIONS, get_conn, init_db


def test_upgrade_preserves_existing_data_and_adds_room_cache(tmp_path):
    path = tmp_path / "upgrade.db"
    prior = [
        (n, p.read_text(encoding="utf-8"))
        for n, p in _MIGRATIONS
        if p.name not in {"rooms.sql", "settings.sql"}
    ]
    init_db(path, migrations=prior)
    with closing(get_conn(path)) as con:
        con.execute("INSERT INTO job(kind,dedup_key,status) VALUES ('teste','rooms','queued')")
        con.commit()
        version = con.execute("PRAGMA user_version").fetchone()[0]
    init_db(path)
    with closing(get_conn(path)) as con:
        tables = {
            row[0] for row in con.execute("SELECT name FROM sqlite_master WHERE type='table'")
        }
        assert {"settings", "room_summary_cache"} <= tables
        assert con.execute("PRAGMA user_version").fetchone()[0] == version + 2
        assert con.execute("SELECT kind FROM job").fetchone()[0] == "teste"
        assert tuple(con.execute("SELECT reading_reader_id,revision FROM settings").fetchone()) == (
            1,
            1,
        )
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
    init_db(path)
