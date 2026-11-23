import sqlite3
from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db

NAME = "fixed_bill_schedule.sql"


def test_fixed_bill_schedule_upgrade_keeps_monthly_bills(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == NAME)
    previous = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    path = tmp_path / "bills.db"
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO fixed_bill(name,day_of_month,amount_cents,created_on)"
            " VALUES('Aluguel sintético',10,320000,'2026-09-01')"
        )
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT * FROM fixed_bill").fetchone()
        assert (row["name"], row["day_of_month"], row["amount_cents"]) == (
            "Aluguel sintético",
            10,
            320000,
        )
        assert (row["first_month"], row["months_count"]) == (None, None)
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


@pytest.mark.parametrize(
    "first,count",
    [
        (None, 3),
        ("2026-01", None),
        ("2026-01", 0),
        ("2026-01", 13),
        ("2026-13", 3),
        ("2026-1", 3),
        ("2026-01", 2.5),
    ],
    ids=["sem-mes", "sem-total", "zero", "treze", "mes-13", "mes-curto", "fracao"],
)
def test_fixed_bill_schedule_is_checked_by_the_database(tmp_path, first, count):
    path = tmp_path / "bills.db"
    init_db(path)
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO fixed_bill(name,day_of_month,amount_cents,created_on,first_month,"
            "months_count) VALUES('IPVA',20,50000,'2026-01-05','2026-01',3)"
        )
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO fixed_bill(name,day_of_month,amount_cents,created_on,first_month,"
                "months_count) VALUES('IPTU',20,50000,'2026-01-05',?,?)",
                (first, count),
            )
