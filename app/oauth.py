"""Callback OAuth efêmero, sem access log e sem credenciais no servidor principal."""

import base64
import hashlib
import secrets
import threading
from collections.abc import Callable
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlencode, urlsplit

from core.integrations.google_calendar import SCOPES


class GoogleOAuth:
    def __init__(
        self,
        exchange: Callable[[str, str, str], None],
        *,
        clock: Callable[[], datetime],
        app_port: int,
    ) -> None:
        self.exchange = exchange
        self.clock = clock
        self.app_port = app_port
        self.lock = threading.RLock()
        self.pending: tuple[str, str, str, datetime] | None = None
        self.server: ThreadingHTTPServer | None = None
        self.thread: threading.Thread | None = None
        self.timer: threading.Timer | None = None

    def start(self, client_id: str, *, extra_scopes: list[str] | None = None) -> str:
        self.close()
        flow = self

        class Handler(BaseHTTPRequestHandler):
            def log_message(self, format: str, *args: object) -> None:
                # A query do callback contém código OAuth e state.
                pass

            def do_GET(self) -> None:
                parts = urlsplit(self.path)
                query = parse_qs(parts.query, keep_blank_values=True)
                assert isinstance(self.server, ThreadingHTTPServer)
                expected = f"127.0.0.1:{self.server.server_port}"
                valid = (
                    self.headers.get_all("Host") == [expected]
                    and parts.path == "/oauth/callback"
                    and not parts.scheme
                    and not parts.netloc
                    and len(query.get("state", [])) == 1
                    and len(query.get("code", [])) == 1
                    and "error" not in query
                )
                success = valid and flow.complete(query["state"][0], query["code"][0])
                self.send_response(303 if success else 400)
                self.send_header("Cache-Control", "no-store")
                self.send_header("Referrer-Policy", "no-referrer")
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                if success:
                    self.send_header("Location", f"http://127.0.0.1:{flow.app_port}/ajustes#google")
                self.end_headers()
                self.wfile.write(
                    (
                        "Google conectado. Volte ao TomorrowPath."
                        if success
                        else "Este link de login expirou. Volte ao TomorrowPath e tente de novo."
                    ).encode()
                )
                if success:
                    threading.Thread(target=flow.close, daemon=True).start()

        server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        server.daemon_threads = True
        state = secrets.token_urlsafe(32)
        verifier = secrets.token_urlsafe(64)
        redirect = f"http://127.0.0.1:{server.server_port}/oauth/callback"
        challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
        with self.lock:
            self.server = server
            self.pending = (state, verifier, redirect, self.clock() + timedelta(minutes=5))
            self.thread = threading.Thread(target=server.serve_forever, daemon=True)
            self.thread.start()
            self.timer = threading.Timer(300, self.close)
            self.timer.daemon = True
            self.timer.start()
        return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(
            {
                "client_id": client_id,
                "redirect_uri": redirect,
                "response_type": "code",
                "scope": " ".join(dict.fromkeys([*SCOPES, *(extra_scopes or [])])),
                "state": state,
                "code_challenge": challenge.rstrip(b"=").decode(),
                "code_challenge_method": "S256",
                "prompt": "consent",
                "access_type": "offline",
            }
        )

    def complete(self, state: str, code: str) -> bool:
        with self.lock:
            pending = self.pending
            if not pending or not state.isascii() or not secrets.compare_digest(state, pending[0]):
                return False
            self.pending = None
            if self.clock() >= pending[3] or not code or len(code) > 4096:
                return False
            try:
                self.exchange(code, pending[1], pending[2])
            except Exception:
                return False
            return True

    def close(self) -> None:
        with self.lock:
            server, thread, timer = self.server, self.thread, self.timer
            self.server = self.thread = self.timer = None
            self.pending = None
        if timer:
            timer.cancel()
        if server:
            server.shutdown()
            server.server_close()
        if thread and thread is not threading.current_thread():
            thread.join(timeout=2)
