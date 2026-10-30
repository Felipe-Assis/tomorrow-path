"""Polling e sessão Google do processo; GETs só consultam o cache."""

import json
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
from core.integrations.google_calendar import (
    EVENTS_SCOPE,
    LIST_SCOPE,
    SCOPES,
    GoogleCalendar,
    GoogleError,
)
from core.integrations.google_tasks import TASKS_SCOPE
from core.integrations.secrets import Secrets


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

    def begin(self, *, extra_scopes: list[str] | None = None):
        old = self.app.state.google_oauth
        if old:
            old.close()
        with self.lock:
            with closing(get_conn(self.app.state.settings.app_db_path)) as conn:
                connection = conn.execute("SELECT scopes FROM calendar_connection").fetchone()
                config = conn.execute(
                    "SELECT enabled FROM google_tasks_config WHERE id=1"
                ).fetchone()
            requested_extras = list(
                dict.fromkeys(
                    [
                        *(json.loads(connection["scopes"]) if connection else []),
                        *(extra_scopes or []),
                    ]
                )
            )
            enable_tasks = TASKS_SCOPE in (extra_scopes or []) or bool(config and config["enabled"])
            self.revision += 1
            revision = self.revision

            def exchange(code, verifier, redirect):
                with self.lock:
                    if revision != self.revision:
                        raise GoogleError("expired_login")
                    with self.client(publish=False) as client:
                        token = client.exchange(code, verifier, redirect)
                        granted = set(str(token.get("scope", "")).split()) & set(
                            [*SCOPES, *requested_extras]
                        )
                        if EVENTS_SCOPE not in granted:
                            raise GoogleError("forbidden")
                        refresh = token.get("refresh_token")
                        if not isinstance(refresh, str) or not refresh:
                            raise GoogleError("unauthorized")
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
                        previous = client.refresh_token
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
                                # Outra conta pode ter sido escolhida no consentimento.
                                conn.execute("DELETE FROM calendar_connection")
                                conn.execute(
                                    "INSERT INTO calendar_connection(id,scopes) VALUES(1,?)",
                                    (json.dumps(sorted(granted)),),
                                )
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
            self.enqueue_if_due()

    def stop(self):
        self.closed.set()
        self.thread.join(timeout=2)
        if self.app.state.google_oauth:
            self.app.state.google_oauth.close()


def install(app: FastAPI):
    app.state.google_client_factory = open_client
    app.state.google_now = lambda: datetime.now(UTC)
    app.state.google_sleep = time.sleep
    app.state.google_oauth = None
    app.state.google = GoogleRuntime(app)
