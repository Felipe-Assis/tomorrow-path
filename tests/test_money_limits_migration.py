import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db


def test_upgrade_preserves_settings_singleton(tmp_path):
    names = [file.name for _, file in _MIGRATIONS]
    assert "money_limits.sql" in names
    index = names.index("money_limits.sql")
    path = tmp_path / "upgrade.db"
    init_db(path, migrations=[(v, f.read_text(encoding="utf-8")) for v, f in _MIGRATIONS[:index]])
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE settings SET reading_reader_id=7, revision=9")
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert tuple(
            con.execute(
                "SELECT id,reading_reader_id,revision,money_forecasts_json FROM settings"
            ).fetchone()
        ) == (1, 7, 9, "[]")
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []


def test_database_guards_limits_and_hierarchy(tmp_path):
    path = tmp_path / "limits.db"
    init_db(path)
    with closing(get_conn(path)) as con:
        parent = con.execute("INSERT INTO category(name,type) VALUES('Mãe','despesa')").lastrowid
        child = con.execute(
            "INSERT INTO category(name,type,parent_id) VALUES('Filha','despesa',?)", (parent,)
        ).lastrowid
        con.execute(
            "INSERT INTO monthly_limit(month,category_id,limit_cents) VALUES('2026-10',?,0)",
            (parent,),
        )
        with pytest.raises(sqlite3.IntegrityError, match="limit_overlap"):
            con.execute(
                "INSERT INTO monthly_limit(month,category_id,limit_cents) VALUES('2026-10',?,1)",
                (child,),
            )
        con.execute(
            "INSERT INTO monthly_limit(month,category_id,limit_cents) VALUES('2026-11',?,1)",
            (child,),
        )
        with pytest.raises(sqlite3.IntegrityError, match="limit_overlap"):
            con.execute("UPDATE monthly_limit SET month='2026-10' WHERE category_id=?", (child,))
        con.execute("UPDATE category SET parent_id=NULL WHERE id=?", (child,))
        con.execute("UPDATE monthly_limit SET month='2026-10' WHERE category_id=?", (child,))
        with pytest.raises(sqlite3.IntegrityError, match="limit_overlap"):
            con.execute("UPDATE category SET parent_id=? WHERE id=?", (parent, child))
