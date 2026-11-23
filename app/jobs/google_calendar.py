"""Polling e sessão Google do processo; GETs só consultam o cache."""

import json
import logging
import random
import threading
import time
from contextlib import closing, contextmanager
from datetime import UTC, datetime, timedelta

import httpx
from fastapi import FastAPI

from app.db import get_conn, write_tx
from app.oauth import GoogleOAuth
from app.services.time import calendar, google_tasks
from core import clock as wall_clock
from core.integrations.google_calendar import (
    BLOCKS_SCOPE,
    EVENTS_SCOPE,
    EXTRA_SCOPES,
    LIST_SCOPE,
    SCOPES,
    GoogleCalendar,
    GoogleError,
)
from core.integrations.google_tasks import TASKS_SCOPE
from core.integrations.secrets import Secrets

logger = logging.getLogger(__name__)


def open_client():
    return httpx.Client(trust_env=False, follow_redirects=False, timeout=10)


class GoogleRuntime:
    def __init__(self, app: FastAPI):
        self.app = app
        self.lock = threading.RLock()
        self.closed = threading.Event()
        self.thread = threading.Thread(target=self._run, name="tomorrowpath-google", daemon=True)
        self.vault = Secrets()
        self.revision = 0
        self.last_attempt: datetime | None = None
        self.access_token: str | None = None
        self.expires_at: datetime | None = None
        self.requires_login = False

    @contextmanager
    def client(self, *, publish=True):
        if publish and self.requires_login:
            raise GoogleError("unauthorized")
        try:
            cid = self.vault.get("google.client_id")
            secret = self.vault.get("google.client_secret")
            refresh = self.vault.get("google.refresh_token")
        except Exception:
            raise GoogleError("vault") from None
        if not cid or not secret:
            raise GoogleError("not_configured")
        with self.app.state.google_client_factory() as http:
            client = GoogleCalendar(
                http,
                client_id=cid,
                client_secret=secret,
                refresh_token=refresh or "",
                clock=self.app.state.google_now,
                sleep=self.app.state.google_sleep,
                jitter=random.random,
            )
            if publish:
                client.access_token, client.expires_at = self.access_token, self.expires_at
            yield client
            if publish:
                self.access_token, self.expires_at = client.access_token, client.expires_at

    def configured(self):
        try:
            return bool(
                self.vault.get("google.client_id") and self.vault.get("google.client_secret")
            )
        except Exception:
            raise GoogleError("vault") from None

    def finish_disconnect(self, conn):
        pending = conn.execute("SELECT revoked FROM google_disconnect WHERE id=1").fetchone()
        if pending is None:
            return
        if not pending["revoked"]:
            with self.client(publish=False) as client:
                client.revoke()
            with write_tx(conn):
                conn.execute("UPDATE google_disconnect SET revoked=1 WHERE id=1")
        try:
            self.vault.delete("google.refresh_token")
        except Exception:
            raise GoogleError("vault") from None
        with write_tx(conn):
            conn.execute("DELETE FROM google_disconnect")

    def begin(self, *, extra_scopes: list[str] | None = None, expected_revision: int | None = None):
        with self.lock:
            started_revision = self.revision if expected_revision is None else expected_revision
            old = self.app.state.google_oauth
        if old:
            old.close()
        with self.lock:
            if started_revision != self.revision:
                raise GoogleError("expired_login")
            with closing(get_conn(self.app.state.settings.app_db_path)) as conn:
                if conn.execute("SELECT 1 FROM google_disconnect").fetchone():
                    self.finish_disconnect(conn)
                    # Recuperar a revogação só conclui a intenção de desconectar.
                    raise GoogleError("expired_login")
                pending = conn.execute(
                    "SELECT revocation_pending FROM block_calendar WHERE id=1"
                ).fetchone()
                if pending and pending[0]:
                    # O bloqueio foi confirmado antes desta chamada e sobrevive a reinícios.
                    with self.client(publish=False) as client:
                        client.revoke()
                    with write_tx(conn):
                        conn.execute("UPDATE block_calendar SET revocation_pending=0 WHERE id=1")
                    self.access_token = self.expires_at = None
                    self.requires_login = True
                current = conn.execute("SELECT scopes FROM calendar_connection").fetchone()
                config = conn.execute(
                    "SELECT enabled FROM google_tasks_config WHERE id=1"
                ).fetchone()
            allowed_extras = {*EXTRA_SCOPES, TASKS_SCOPE}
            if set(extra_scopes or []) - allowed_extras:
                raise GoogleError("forbidden")
            requested_extras = list(
                dict.fromkeys(
                    [
                        *(
                            [scope for scope in json.loads(current[0]) if scope in allowed_extras]
                            if current
                            else []
                        ),
                        *(extra_scopes or []),
                        *([TASKS_SCOPE] if config and config["enabled"] else []),
                    ]
                )
            )
            enable_tasks = TASKS_SCOPE in (extra_scopes or []) or bool(config and config["enabled"])
            requested = {*SCOPES, *requested_extras}
            self.revision += 1
            revision = self.revision

            def exchange(code, verifier, redirect):
                with self.lock:
                    if revision != self.revision:
                        raise GoogleError("expired_login")
                    with self.client(publish=False) as configured:
                        # O candidato não pode renovar pela conta ainda salva no cofre.
                        client = GoogleCalendar(
                            configured.http,
                            client_id=configured.client_id,
                            client_secret=configured.client_secret,
                            refresh_token="",
                            clock=configured.clock,
                            sleep=configured.sleep,
                            jitter=configured.jitter,
                        )
                        token = client.exchange(code, verifier, redirect)
                        actual = set(str(token.get("scope", "")).split())
                        granted = actual & requested
                        if (actual & set(EXTRA_SCOPES)) - requested:
                            raise GoogleError("forbidden")
                        if EVENTS_SCOPE not in granted:
                            raise GoogleError("forbidden")
                        refresh = token.get("refresh_token")
                        if not isinstance(refresh, str) or not refresh:
                            raise GoogleError("unauthorized")
                        with closing(get_conn(self.app.state.settings.app_db_path)) as conn:
                            known_blocks = conn.execute(
                                "SELECT account_id FROM block_calendar WHERE id=1"
                            ).fetchone()
                        needs_identity = BLOCKS_SCOPE in granted or bool(
                            known_blocks and known_blocks["account_id"]
                        )
                        account_id = (
                            client.account_id()
                            if LIST_SCOPE in granted and needs_identity
                            else None
                        )
                        if needs_identity and not account_id:
                            raise GoogleError("invalid_response")
                        try:
                            tasks_account = (
                                google_tasks.account_key(client, granted)
                                if (enable_tasks or config) and TASKS_SCOPE in granted
                                else None
                            )
                        except GoogleError as error:
                            if error.code == "tasks_identity":
                                with (
                                    closing(get_conn(self.app.state.settings.app_db_path)) as conn,
                                    write_tx(conn),
                                ):
                                    saved = conn.execute(
                                        "UPDATE google_tasks_config SET last_error_code=? "
                                        "WHERE id=1",
                                        (error.code,),
                                    )
                                    if not saved.rowcount:
                                        conn.execute(
                                            "UPDATE calendar_connection SET last_error_code=? "
                                            "WHERE id=1",
                                            (error.code,),
                                        )
                            raise
                        if config and TASKS_SCOPE not in granted and LIST_SCOPE in granted:
                            try:
                                tasks_account = google_tasks.account_key(client, granted)
                            except GoogleError:
                                # Sem Tasks, identidade incerta descarta só o resumo, não Agenda.
                                pass
                        previous = configured.refresh_token
                        try:
                            with closing(get_conn(self.app.state.settings.app_db_path)) as conn:
                                old_connection = conn.execute(
                                    "SELECT status FROM calendar_connection"
                                ).fetchone()
                                with write_tx(conn):
                                    # Gravar o bloqueio antes do cofre protege também após reinício.
                                    conn.execute(
                                        "UPDATE calendar_connection SET status='precisa_entrar'"
                                    )
                        except Exception:
                            raise GoogleError("persistence") from None
                        failure_code = "vault"
                        try:
                            self.vault.set("google.refresh_token", refresh)
                            failure_code = "persistence"
                            with (
                                closing(get_conn(self.app.state.settings.app_db_path)) as conn,
                                write_tx(conn),
                            ):
                                previous_tasks = conn.execute(
                                    "SELECT * FROM google_tasks_config WHERE id=1"
                                ).fetchone()
                                old_blocks = conn.execute(
                                    "SELECT account_id FROM block_calendar WHERE id=1"
                                ).fetchone()
                                if account_id and old_blocks and old_blocks[0] == account_id:
                                    # A agenda principal identifica a conta do token candidato.
                                    conn.execute(
                                        "UPDATE calendar_connection SET scopes=?,status='atrasada',"
                                        "last_error_code=NULL WHERE id=1",
                                        (json.dumps(sorted(granted)),),
                                    )
                                    conn.execute(
                                        "UPDATE block_calendar SET enabled=?,revocation_pending=0"
                                        " WHERE id=1",
                                        (BLOCKS_SCOPE in granted,),
                                    )
                                else:
                                    conn.execute("DELETE FROM calendar_connection")
                                    conn.execute(
                                        "INSERT INTO calendar_connection(id,scopes) VALUES(1,?)",
                                        (json.dumps(sorted(granted)),),
                                    )
                                    conn.execute(
                                        "INSERT INTO block_calendar"
                                        "(id,connection_id,enabled,account_id)"
                                        " VALUES(1,1,?,?)",
                                        (BLOCKS_SCOPE in granted, account_id),
                                    )
                                conn.execute("DELETE FROM google_tasks_config")
                                if tasks_account:
                                    summary = (
                                        (
                                            previous_tasks["last_success_at"],
                                            previous_tasks["new_count"],
                                            previous_tasks["existing_count"],
                                        )
                                        if previous_tasks
                                        and previous_tasks["account_key"] == tasks_account
                                        else (None, 0, 0)
                                    )
                                    conn.execute(
                                        "INSERT INTO google_tasks_config"
                                        "(id,connection_id,account_key,enabled,last_success_at,"
                                        "new_count,existing_count) VALUES(1,1,?,?,?,?,?)",
                                        (
                                            tasks_account,
                                            int(enable_tasks and TASKS_SCOPE in granted),
                                            *summary,
                                        ),
                                    )
                                conn.execute(
                                    "UPDATE integration_state SET status='atrasada',"
                                    "last_success_at=NULL,"
                                    "last_error_code=NULL WHERE name='google'"
                                )
                        except Exception:
                            try:
                                if previous:
                                    self.vault.set("google.refresh_token", previous)
                                else:
                                    self.vault.delete("google.refresh_token")
                            except Exception:
                                # Sem compensação confirmada, só um novo login permite sincronizar.
                                self.requires_login = True
                                self.access_token = self.expires_at = None
                                with closing(get_conn(self.app.state.settings.app_db_path)) as conn:
                                    calendar.record_failure(conn, "unauthorized")
                                raise GoogleError("vault") from None
                            if old_connection:
                                with (
                                    closing(get_conn(self.app.state.settings.app_db_path)) as conn,
                                    write_tx(conn),
                                ):
                                    conn.execute(
                                        "UPDATE calendar_connection SET status=?",
                                        (old_connection["status"],),
                                    )
                            raise GoogleError(failure_code) from None
                        self.access_token, self.expires_at = client.access_token, client.expires_at
                        self.requires_login = False
                    try:
                        self.sync()
                    except GoogleError:
                        # O consentimento continua válido se a primeira leitura falhar.
                        pass

            flow = GoogleOAuth(
                exchange, clock=self.app.state.google_now, app_port=self.app.state.settings.port
            )
            self.app.state.google_oauth = flow
            try:
                cid = self.vault.get("google.client_id")
                if not cid or not self.configured():
                    raise GoogleError("not_configured")
                return flow.start(cid, extra_scopes=requested_extras)
            except GoogleError:
                raise
            except Exception:
                raise GoogleError("vault") from None

    def sync(self):
        with self.lock, closing(get_conn(self.app.state.settings.app_db_path)) as conn:
            connection = conn.execute("SELECT status FROM calendar_connection").fetchone()
            if connection is None:
                return
            if connection["status"] == "precisa_entrar":
                raise GoogleError("unauthorized")
            self.last_attempt = self.app.state.google_now()
            try:
                with self.client() as client:
                    calendar.sync(conn, client, now=self.app.state.google_now())
            except GoogleError as error:
                calendar.record_failure(conn, error.code)
                raise

    def enqueue_if_due(self, seconds=600):
        now = self.app.state.google_now()
        if self.last_attempt and now < self.last_attempt + timedelta(seconds=seconds):
            return
        with closing(get_conn(self.app.state.settings.app_db_path)) as conn:
            if not conn.execute("SELECT 1 FROM calendar_connection").fetchone():
                return
        self.last_attempt = now

        def work(job):
            self.sync()

        self.app.state.jobs.submit("google_sync", "google", work)

    def start(self):
        self.enqueue_if_due()
        self.thread.start()

    def _run(self):
        while not self.closed.wait(60):
            # Uma falha (ex.: banco travado) não pode encerrar a thread até o app reiniciar.
            try:
                self.enqueue_if_due()
            except Exception as exc:
                logger.error(
                    "Falha na verificação do Google Agenda.",
                    extra={"exception_type": type(exc).__name__},
                )

    def stop(self):
        self.closed.set()
        self.thread.join(timeout=2)
        if self.app.state.google_oauth:
            self.app.state.google_oauth.close()


def install(app: FastAPI):
    app.state.google_client_factory = open_client
    app.state.google_now = lambda: wall_clock.now(UTC)
    app.state.google_sleep = time.sleep
    app.state.google_oauth = None
    app.state.google = GoogleRuntime(app)
