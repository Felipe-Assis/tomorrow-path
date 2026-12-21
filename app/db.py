# Origem: gaming-room@07eab5c, app/db.py, 2026-10-26;
# só mecanismo, novo schema e checagem de integridade.
import sqlite3
from collections.abc import Iterator, Sequence
from contextlib import closing, contextmanager
from pathlib import Path
from time import monotonic, sleep

_PENDING = Path(__file__).parent / "migrations" / "pending"
_MIGRATIONS = [
    (1, _PENDING / "foundation.sql"),
    (2, _PENDING / "money.sql"),
    (3, _PENDING / "settings.sql"),
    (4, _PENDING / "rooms.sql"),
    (5, _PENDING / "tasks.sql"),
    (6, _PENDING / "habits.sql"),
    (7, _PENDING / "imports.sql"),
    (8, _PENDING / "investments.sql"),
    (9, _PENDING / "category_rules.sql"),
    (10, _PENDING / "okx_imports.sql"),
    (11, _PENDING / "goals.sql"),
    (12, _PENDING / "money_links.sql"),
    (13, _PENDING / "money_limits.sql"),
    (14, _PENDING / "settings_preferences.sql"),
    (15, _PENDING / "calendar_dues.sql"),
    (16, _PENDING / "weather.sql"),
    (17, _PENDING / "goal_investments.sql"),
    (18, _PENDING / "sleep.sql"),
    (19, _PENDING / "day_close.sql"),
    (20, _PENDING / "room_goals.sql"),
    (21, _PENDING / "weekly_review.sql"),
    (22, _PENDING / "gadgetbridge.sql"),
    (23, _PENDING / "month_close.sql"),
    (24, _PENDING / "mcp.sql"),
    (25, _PENDING / "list_import.sql"),
    (26, _PENDING / "b3_annual.sql"),
    (27, _PENDING / "okx_sync.sql"),
    (28, _PENDING / "quotes.sql"),
    (29, _PENDING / "pluggy.sql"),
    (30, _PENDING / "goal_fractions.sql"),
    (31, _PENDING / "benchmarks.sql"),
    (32, _PENDING / "coingecko.sql"),
    (33, _PENDING / "daily_metrics.sql"),
    (34, _PENDING / "lastfm.sql"),
    (35, _PENDING / "reviews.sql"),
    (36, _PENDING / "day_mood.sql"),
    (37, _PENDING / "review_proposals.sql"),
    (38, _PENDING / "calendar.sql"),
    (39, _PENDING / "mobile.sql"),
    (40, _PENDING / "google_tasks.sql"),
    (41, _PENDING / "time_blocks.sql"),
    (42, _PENDING / "routine_import.sql"),
    (43, _PENDING / "import_profiles.sql"),
    (44, _PENDING / "import_history.sql"),
    (45, _PENDING / "card_statement_import.sql"),
    (46, _PENDING / "ai_requests.sql"),
    (47, _PENDING / "sleep_trigger_fix.sql"),
    (48, _PENDING / "reminders.sql"),
    (49, _PENDING / "mobile_habit_corrections.sql"),
    (50, _PENDING / "fixed_bill_schedule.sql"),
    (51, _PENDING / "movement_airdrop.sql"),
    (52, _PENDING / "duplicate_decision.sql"),
    (53, _PENDING / "import_job_sequence.sql"),
]


def get_conn(path: Path) -> sqlite3.Connection:
    con = sqlite3.connect(path, check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA busy_timeout=5000")
    con.execute("PRAGMA journal_mode=WAL")
    con.execute("PRAGMA foreign_keys=ON")
    return con


@contextmanager
def write_tx(con: sqlite3.Connection) -> Iterator[None]:
    con.execute("BEGIN IMMEDIATE")
    try:
        yield
        con.commit()
    except BaseException:
        con.rollback()
        raise


def _enable_migration_wal(con: sqlite3.Connection) -> None:
    # Duas aberturas de um banco novo podem receber SQLITE_BUSY antes do busy_timeout.
    deadline = monotonic() + 5
    while True:
        try:
            con.execute("PRAGMA journal_mode=WAL")
            return
        except sqlite3.OperationalError as exc:
            if exc.sqlite_errorcode != sqlite3.SQLITE_BUSY or monotonic() >= deadline:
                raise
            sleep(0.025)


def _check_migration_backup(status: int, _remaining: int, _total: int) -> None:
    # O backup repetiria BUSY/LOCKED enquanto o banco principal está reservado.
    if status in (sqlite3.SQLITE_BUSY, sqlite3.SQLITE_LOCKED):
        raise sqlite3.OperationalError("Cópia de migração bloqueada.")


def init_db(path: Path, *, migrations: Sequence[tuple[int, str]] | None = None) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    if migrations is None:
        migrations = [(n, file.read_text(encoding="utf-8")) for n, file in _MIGRATIONS]
    # O modo legado de executescript faria commit antes de executar a migração.
    with closing(sqlite3.connect(path, autocommit=True)) as con:
        con.execute("PRAGMA foreign_keys=ON")
        _enable_migration_wal(con)
        current = int(con.execute("PRAGMA user_version").fetchone()[0])
        if all(version <= current for version, _ in migrations):
            return

        # A reconstrução de tabela não pode disparar ON DELETE CASCADE nos filhos.
        con.execute("PRAGMA foreign_keys=OFF")
        creating = False
        try:
            for version, sql in migrations:
                if version <= current:
                    continue
                if not con.in_transaction:
                    con.execute("BEGIN IMMEDIATE")
                    current = int(con.execute("PRAGMA user_version").fetchone()[0])
                    if version <= current:
                        con.execute("ROLLBACK")
                        continue
                    creating = (
                        current == 0
                        and con.execute("SELECT 1 FROM sqlite_schema LIMIT 1").fetchone() is None
                    )
                if version != current + 1:
                    raise ValueError("Migrações precisam ser sequenciais.")
                if not creating:
                    # O leitor copia a versão confirmada enquanto con reserva a escrita.
                    with (
                        closing(sqlite3.connect(path)) as source,
                        closing(sqlite3.connect(path.with_suffix(f".bak-v{current}"))) as backup,
                    ):
                        source.backup(backup, progress=_check_migration_backup)

                con.executescript(f"{sql}\nPRAGMA user_version={version};")
                if con.execute("PRAGMA foreign_key_check").fetchone() is not None:
                    raise sqlite3.IntegrityError("Referências inválidas na migração.")
                if con.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                    raise sqlite3.IntegrityError("Banco inválido após migração.")
                current = version
                if not creating:
                    con.execute("COMMIT")
            if creating:
                con.execute("COMMIT")
        except BaseException:
            if con.in_transaction:
                con.execute("ROLLBACK")
            raise
        finally:
            con.execute("PRAGMA foreign_keys=ON")
