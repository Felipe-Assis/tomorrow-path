from contextlib import closing

from app.db import _MIGRATIONS, get_conn, init_db


def test_calendar_dues_upgrade_preserves_existing_data(tmp_path):
    names = [file.name for _, file in _MIGRATIONS]
    assert "calendar_dues.sql" in names
    index = names.index("calendar_dues.sql")
    path = tmp_path / "calendar.db"
    init_db(path, migrations=[(v, f.read_text(encoding="utf-8")) for v, f in _MIGRATIONS[:index]])
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE settings SET revision=7")
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT revision FROM settings").fetchone()[0] == 7
        assert con.execute("SELECT count(*) FROM fixed_bill").fetchone()[0] == 0
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
