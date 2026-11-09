"""Migração 47: o gatilho de lápide de hábito ignora a exclusão do sono num banco já na 46."""

from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db

# Texto da 39 antes da correção: sem a cláusula WHEN.
ANTIGO = """
DROP TRIGGER mobile_preserve_habit_deletion;
CREATE TRIGGER mobile_preserve_habit_deletion AFTER DELETE ON habit_record
BEGIN
    INSERT OR IGNORE INTO mobile_habit_deleted(habit_id, local_date)
    VALUES (OLD.habit_id, OLD.local_date);
END;
"""


def textos(ate):
    return [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n <= ate]


@pytest.fixture
def db46(tmp_path):
    path = tmp_path / "v46.db"
    init_db(path, migrations=textos(46))
    with closing(get_conn(path)) as con, con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == 46
        con.executescript(ANTIGO)
        con.execute(
            "INSERT INTO habit(id,name,frequency_n,frequency_days,period_anchor,"
            "frequency_segments,start_date,created_at,updated_at)"
            " VALUES(1,'Dormir',1,1,'2026-10-01','[]','2026-10-01','a','a')"
        )
    return path


def marcar(con, dia, origin):
    con.execute(
        "INSERT INTO habit_record(habit_id,local_date,result,recorded_at,origin)"
        " VALUES(1,?,'feito','a',?)",
        (dia, origin),
    )


def lapides(con):
    return [r[0] for r in con.execute("SELECT local_date FROM mobile_habit_deleted ORDER BY 1")]


def test_old_trigger_records_sleep_deletion_before_migration(db46):
    # Prova que a simulação reproduz o defeito antes de aplicar a 47.
    with closing(get_conn(db46)) as con, con:
        marcar(con, "2026-10-10", "sono")
        con.execute("DELETE FROM habit_record WHERE origin='sono'")
        assert lapides(con) == ["2026-10-10"]


def test_migration_47_stops_sleep_tombstone_and_keeps_manual(db46):
    with closing(get_conn(db46)) as con, con:
        marcar(con, "2026-10-11", "sono")
        marcar(con, "2026-10-12", "pc")
        marcar(con, "2026-10-13", "celular")

    init_db(db46)

    with closing(get_conn(db46)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == _MIGRATIONS[-1][0] >= 47
        with con:
            con.execute("DELETE FROM habit_record WHERE origin='sono'")
        assert lapides(con) == []
        with con:
            con.execute("DELETE FROM habit_record WHERE origin='pc'")
        assert lapides(con) == ["2026-10-12"]
        with con:
            con.execute("DELETE FROM habit_record WHERE origin='celular'")
        assert lapides(con) == ["2026-10-12", "2026-10-13"]


def test_migration_47_preserves_existing_data(db46):
    with closing(get_conn(db46)) as con, con:
        marcar(con, "2026-10-11", "sono")
        marcar(con, "2026-10-12", "pc")
        con.execute("INSERT INTO mobile_habit_deleted(habit_id,local_date) VALUES(1,'2026-10-01')")
        con.execute("INSERT INTO mobile_receipt(client_id) VALUES('abc')")

    init_db(db46)

    with closing(get_conn(db46)) as con:
        assert [tuple(r) for r in con.execute("SELECT local_date,origin FROM habit_record")] == [
            ("2026-10-11", "sono"),
            ("2026-10-12", "pc"),
        ]
        assert lapides(con) == ["2026-10-01"]
        assert con.execute("SELECT client_id FROM mobile_receipt").fetchone()[0] == "abc"
        assert con.execute("SELECT name FROM habit").fetchone()[0] == "Dormir"
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
