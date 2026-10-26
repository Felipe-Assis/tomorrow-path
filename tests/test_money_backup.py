import shutil
import sqlite3
from contextlib import closing

from app.db import get_conn
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


def test_backup_restores_committed_wal_with_integrity_and_no_secret(
    client, db_path, tmp_path, memory_keyring, caplog
):
    memory_keyring.set_password("tomorrowpath", "teste", "segredo-sintetico-backup")
    with closing(get_conn(db_path)) as con:
        con.execute("PRAGMA wal_autocheckpoint=0")
        con.execute("INSERT INTO category(name,type) VALUES('Sintética','despesa')")
        con.commit()
        expected_names = [tuple(row) for row in con.execute("SELECT name FROM category")]
        con.execute("INSERT INTO category(name,type) VALUES('Não confirmada','despesa')")
        response = client.post("/api/backups", headers=HEADERS)
        assert response.status_code == 201
        assert set(response.json()) == {"backup_id", "schema_version"}
        assert str(db_path) not in response.text + caplog.text
        con.rollback()
    backups = list((db_path.parent / "backups").glob("*.sqlite3"))
    assert len(backups) == 1
    restored = tmp_path / "restored.db"
    shutil.copy2(backups[0], restored)
    with closing(sqlite3.connect(restored)) as con:
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("SELECT name FROM category").fetchall() == expected_names
        assert con.execute("PRAGMA user_version").fetchone()[0] == response.json()["schema_version"]
    assert b"segredo-sintetico-backup" not in restored.read_bytes()
    assert client.post("/api/backups", headers=HEADERS).status_code == 201
    assert len(list((db_path.parent / "backups").glob("*.sqlite3"))) == 2
    assert client.post("/api/backups").status_code == 403


def test_backup_failure_is_safe(client, db_path, caplog):
    (db_path.parent / "backups").write_text("obstáculo sintético", encoding="utf-8")
    response = client.post("/api/backups", headers=HEADERS)
    assert response.status_code == 503
    assert response.json()["code"] == "backup_failed"
    assert str(db_path.parent) not in response.text + caplog.text


def test_backup_script_and_failed_copy_cleanup(tmp_path, monkeypatch, capsys):
    from app.db import init_db
    from scripts.backup import main

    source = tmp_path / "synthetic.db"
    init_db(source)
    monkeypatch.setenv("TOMORROW_PATH_APP_DB_PATH", str(source))
    assert main() == 0
    assert "Backup criado:" in capsys.readouterr().out
    source.write_bytes(b"banco-invalido-sintetico")
    assert main() == 1
    assert capsys.readouterr().err == "Não foi possível criar o backup.\n"
    assert not list((tmp_path / "backups").glob("*.partial"))
