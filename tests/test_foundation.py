import importlib
import sqlite3
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from threading import Barrier

import pytest
from fastapi.testclient import TestClient
from pydantic import BaseModel


def modules():
    try:
        return importlib.import_module("app.main"), importlib.import_module("app.settings")
    except ModuleNotFoundError:
        pytest.fail("O esqueleto ainda não fornece a factory e a configuração do app.")


@pytest.fixture
def local_app(tmp_path):
    main, config = modules()
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<main>TomorrowPath</main>", encoding="utf-8")
    (dist / "asset.js").write_text("// local", encoding="utf-8")
    app = main.create_app(
        config.Settings(app_db_path=tmp_path / "test.db", frontend_dist_path=dist)
    )

    class Input(BaseModel):
        count: int

    @app.post("/api/test-input")
    def validate(body: Input):
        return {"count": body.count}

    @app.get("/api/test-failure")
    def fail():
        raise RuntimeError("payload-sintetico-confidencial")

    app.router.routes.insert(0, app.router.routes.pop())
    return app


def test_health_spa_and_api_fallback(local_app):
    with TestClient(local_app, base_url="http://127.0.0.1:8792") as client:
        health = client.get("/api/health")
        assert health.json() == {"status": "ok"}
        assert health.headers["x-room-identity"] == "hub"
        assert "TomorrowPath" in client.get("/futura/rota").text
        assert client.get("/asset.js").text == "// local"
        for path in ("/api", "/api/inexistente"):
            response = client.get(path)
            assert response.status_code == 404
            assert set(response.json()) == {"code", "message"}


@pytest.mark.parametrize(
    "host", ["evil.test:8792", "127.0.0.1:9999", "localhost", "localhost:87920"]
)
def test_host_allowlist_is_exact(local_app, host):
    with TestClient(local_app, base_url="http://127.0.0.1:8792") as client:
        response = client.get(
            "/api/health", headers={"Host": host, "X-Forwarded-Host": "localhost:8792"}
        )
        assert response.status_code == 400
        assert response.json()["code"] == "invalid_host"
        assert set(response.json()) == {"code", "message"}


@pytest.mark.parametrize(
    "headers",
    [
        {},
        {"X-TomorrowPath": "0"},
        {"X-TomorrowPath": "1", "Origin": "https://evil.test"},
        {"X-TomorrowPath": "1", "Origin": "null"},
        {"X-TomorrowPath": "1", "Referer": "http://localhost:9999/"},
        {"X-TomorrowPath": "1", "Origin": "http://localhost:8792", "Referer": "https://evil.test/"},
    ],
)
def test_mutations_reject_missing_header_or_foreign_origin(local_app, headers):
    with TestClient(local_app, base_url="http://127.0.0.1:8792") as client:
        response = client.post("/api/test-input", json={"count": 1}, headers=headers)
        assert response.status_code == 403
        assert set(response.json()) == {"code", "message"}


@pytest.mark.parametrize(
    "extra", [{}, {"Origin": "http://localhost:5175"}, {"Referer": "http://127.0.0.1:8792/rota"}]
)
def test_local_mutations_and_validation_are_safe(local_app, extra, caplog):
    with TestClient(local_app, base_url="http://127.0.0.1:8792") as client:
        headers = {"X-TomorrowPath": "1", **extra}
        assert client.post("/api/test-input", json={"count": 2}, headers=headers).json() == {
            "count": 2
        }
        response = client.post(
            "/api/test-input", json={"count": "payload-sintetico-confidencial"}, headers=headers
        )
        assert response.status_code == 422
        assert set(response.json()) == {"code", "message"}
        assert "payload-sintetico-confidencial" not in response.text + caplog.text


def test_errors_never_expose_exception_or_cors(local_app, caplog):
    with TestClient(local_app, base_url="http://127.0.0.1:8792") as client:
        for method, path in [
            ("GET", "/api/test-failure"),
            ("OPTIONS", "/api/health"),
            ("GET", "/"),
        ]:
            response = client.request(method, path, headers={"Origin": "https://evil.test"})
            assert not any(name.startswith("access-control-") for name in response.headers)
            assert "payload-sintetico-confidencial" not in response.text + caplog.text
        assert client.get("/api/test-failure").status_code == 500
        assert "frame-ancestors 'none'" in client.get("/").headers["content-security-policy"]


def test_settings_prefix_and_local_bind(monkeypatch, tmp_path):
    _, config = modules()
    monkeypatch.setenv("TOMORROW_PATH_APP_DB_PATH", str(tmp_path / "isolado.db"))
    settings = config.Settings()
    assert settings.app_db_path == tmp_path / "isolado.db"
    assert settings.host == "127.0.0.1"
    assert settings.port == 8792
    with pytest.raises(ValueError):
        config.Settings(host="0.0.0.0")


def test_database_migration_is_atomic(tmp_path):
    modules()
    db = importlib.import_module("app.db")
    path = tmp_path / "test.db"
    db.init_db(path)
    assert list(tmp_path.glob("*.bak-v*")) == []
    current_version = db._MIGRATIONS[-1][0]
    with closing(db.get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == current_version
        assert con.execute("PRAGMA foreign_keys").fetchone()[0] == 1
        assert con.execute("PRAGMA journal_mode").fetchone()[0] == "wal"
        con.execute("INSERT INTO job(kind, dedup_key, status) VALUES ('teste', 'a', 'queued')")
        con.commit()
    with pytest.raises(sqlite3.Error):
        db.init_db(
            path,
            migrations=[
                (
                    current_version + 1,
                    "CREATE TABLE partial(id INTEGER); INSERT INTO missing VALUES(1);",
                )
            ],
        )
    with closing(db.get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == current_version
        assert con.execute("SELECT kind FROM job").fetchone()[0] == "teste"
        assert con.execute("SELECT name FROM sqlite_master WHERE name='partial'").fetchone() is None


def test_secrets_use_one_service_and_memory_keyring():
    modules()
    import keyring

    from core.integrations.secrets import Secrets
    from tests.memory_keyring import MemoryKeyring

    backend = MemoryKeyring()
    keyring.set_keyring(backend)
    vault = Secrets()
    vault.set("google.refresh_token", "teste-valor-em-memoria")
    assert backend.get_password("tomorrowpath", "google.refresh_token") == "teste-valor-em-memoria"
    assert vault.get("google.refresh_token") == "teste-valor-em-memoria"
    assert "teste-valor-em-memoria" not in repr(vault)
    vault.delete("google.refresh_token")
    assert vault.get("google.refresh_token") is None


def test_500_logs_only_exception_type_and_operation_id(local_app, caplog):
    import logging
    from uuid import UUID

    with (
        caplog.at_level(logging.ERROR),
        TestClient(local_app, base_url="http://127.0.0.1:8792") as client,
    ):
        response = client.get(
            "/api/test-failure?private=payload-sintetico-confidencial",
            headers={"X-Request-ID": "payload-sintetico-confidencial"},
        )
    assert response.status_code == 500
    records = [record for record in caplog.records if record.name == "app.security"]
    assert len(records) == 1
    assert records[0].exception_type == "RuntimeError"
    assert UUID(records[0].operation_id).version == 4
    assert records[0].exception_type in records[0].getMessage()
    assert records[0].operation_id in records[0].getMessage()
    assert records[0].exc_info is None
    assert "payload-sintetico-confidencial" not in response.text + repr(vars(records[0]))


def test_nul_path_returns_client_error(local_app):
    with TestClient(local_app, base_url="http://127.0.0.1:8792") as client:
        response = client.get("/index.html%00")
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_path"


def test_interrupted_database_creation_rolls_back_and_retries(tmp_path):
    from app.db import get_conn, init_db

    path = tmp_path / "new.db"
    backup = path.with_suffix(".bak-v1")
    with closing(sqlite3.connect(backup)) as con:
        con.execute("CREATE TABLE original_backup(id INTEGER)")
    first = (1, "CREATE TABLE first(id INTEGER);")
    with pytest.raises(sqlite3.OperationalError, match="no such table: missing"):
        init_db(path, migrations=[first, (2, "INSERT INTO missing VALUES (1);")])
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == 0
        assert con.execute("SELECT name FROM sqlite_schema").fetchall() == []

    init_db(path, migrations=[first, (2, "INSERT INTO first VALUES (42);")])
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == 2
        assert con.execute("SELECT id FROM first").fetchone()[0] == 42
    with closing(sqlite3.connect(backup)) as con:
        assert con.execute("SELECT name FROM sqlite_schema").fetchall() == [("original_backup",)]
    assert list(tmp_path.glob("*.bak-v*")) == [backup]


def test_database_initialization_restores_wal_when_version_is_current(tmp_path):
    from app.db import init_db

    path = tmp_path / "restored.db"
    migration = "CREATE TABLE restored(id INTEGER);"
    with closing(sqlite3.connect(path)) as con:
        con.executescript(f"{migration} PRAGMA user_version=1;")
        assert con.execute("PRAGMA journal_mode").fetchone()[0] == "delete"

    init_db(path, migrations=[(1, migration)])

    with closing(sqlite3.connect(path)) as con:
        assert con.execute("PRAGMA journal_mode").fetchone()[0] == "wal"


def test_migration_backs_up_unversioned_existing_database(tmp_path):
    from app.db import get_conn, init_db

    path = tmp_path / "unversioned.db"
    with closing(get_conn(path)) as con:
        con.executescript("CREATE TABLE old(id INTEGER); INSERT INTO old VALUES (42);")

    init_db(
        path,
        migrations=[(1, "ALTER TABLE old RENAME TO current;"), (2, "UPDATE current SET id=43;")],
    )

    for version, table in [(0, "old"), (1, "current")]:
        backup_path = path.with_suffix(f".bak-v{version}")
        assert backup_path.is_file()
        with closing(sqlite3.connect(backup_path)) as backup:
            assert backup.execute("PRAGMA user_version").fetchone()[0] == version
            assert backup.execute(f"SELECT id FROM {table}").fetchone()[0] == 42
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == 2
        assert con.execute("SELECT id FROM current").fetchone()[0] == 43


def test_migration_stops_and_releases_database_when_backup_is_locked(tmp_path):
    from app.db import get_conn, init_db

    path = tmp_path / "locked.db"
    init_db(path, migrations=[(1, "CREATE TABLE old(id INTEGER); INSERT INTO old VALUES (42);")])
    backup_path = path.with_suffix(".bak-v1")
    with closing(sqlite3.connect(backup_path)) as backup, ThreadPoolExecutor() as pool:
        backup.execute("CREATE TABLE original_backup(id INTEGER)")
        backup.execute("BEGIN IMMEDIATE")
        try:
            future = pool.submit(init_db, path, migrations=[(2, "DROP TABLE old;")])
            with pytest.raises(sqlite3.OperationalError, match="Cópia de migração bloqueada"):
                future.result(timeout=12)
        finally:
            backup.rollback()
        assert backup.execute("SELECT name FROM sqlite_schema").fetchall() == [("original_backup",)]

    with closing(get_conn(path)) as con:
        con.execute("BEGIN IMMEDIATE")
        assert con.execute("PRAGMA user_version").fetchone()[0] == 1
        assert con.execute("SELECT id FROM old").fetchone()[0] == 42


@pytest.mark.parametrize("existing", [False, True], ids=["creation", "upgrade"])
def test_concurrent_database_initializations_apply_each_migration_once(tmp_path, existing):
    from app.db import get_conn, init_db

    path = tmp_path / "concurrent.db"
    migrations = [(1, "CREATE TABLE first(id INTEGER);"), (2, "INSERT INTO first VALUES (42);")]
    if existing:
        init_db(path, migrations=migrations[:1])
    barrier = Barrier(2, timeout=5)

    def initialize():
        barrier.wait()
        init_db(path, migrations=migrations)

    with ThreadPoolExecutor(max_workers=2) as pool:
        futures = [pool.submit(initialize) for _ in range(2)]
        for future in futures:
            future.result(timeout=15)

    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == 2
        assert [row[0] for row in con.execute("SELECT id FROM first")] == [42]
        con.execute("BEGIN IMMEDIATE")
        init_db(path, migrations=migrations)
    assert list(tmp_path.glob("*.bak-v*")) == ([path.with_suffix(".bak-v1")] if existing else [])


@pytest.mark.parametrize("invalid_reference", [False, True])
def test_table_rebuild_preserves_children_and_checks_references(tmp_path, invalid_reference):
    from app.db import get_conn, init_db

    path = tmp_path / "rebuild.db"
    init_db(
        path,
        migrations=[
            (
                1,
                """
        CREATE TABLE parent(id INTEGER PRIMARY KEY);
        CREATE TABLE child(id INTEGER PRIMARY KEY,
            parent_id INTEGER REFERENCES parent(id) ON DELETE CASCADE);
        INSERT INTO parent VALUES(1);
        INSERT INTO child VALUES(10, 1), (20, 1);
    """,
            )
        ],
    )
    migration = """
        CREATE TABLE parent_new(id INTEGER PRIMARY KEY, name TEXT);
        INSERT INTO parent_new(id) SELECT id FROM parent;
        DROP TABLE parent;
        ALTER TABLE parent_new RENAME TO parent;
    """
    if invalid_reference:
        migration += "UPDATE child SET parent_id=999;"
        with pytest.raises(sqlite3.IntegrityError):
            init_db(path, migrations=[(2, migration)])
    else:
        init_db(path, migrations=[(2, migration)])
    with closing(get_conn(path)) as con:
        assert [tuple(row) for row in con.execute("SELECT * FROM child ORDER BY id")] == [
            (10, 1),
            (20, 1),
        ]
        assert con.execute("PRAGMA user_version").fetchone()[0] == (1 if invalid_reference else 2)
        assert con.execute("PRAGMA foreign_keys").fetchone()[0] == 1
        assert con.execute("PRAGMA foreign_key_check").fetchone() is None
    with closing(get_conn(path.with_suffix(".bak-v1"))) as backup:
        assert backup.execute("SELECT count(*) FROM child").fetchone()[0] == 2
