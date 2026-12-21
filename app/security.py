# Origem: gaming-room@07eab5c, app/security.py, 2026-10-26; hosts com porta, cabeçalho e CSP locais.
import logging
import re
from urllib.parse import urlsplit
from uuid import uuid4

from starlette.datastructures import Headers
from starlette.responses import RedirectResponse
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.errors import error_response

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
CAPTURE_PATHS = frozenset(
    {
        "/api/mobile/room-capture",
        "/api/room-capture/pair",
        "/api/room-capture/status",
        "/api/room-capture/forget",
    }
)
logger = logging.getLogger(__name__)


def mobile_route(method: str, path: str) -> bool:
    # Lista fechada por método e caminho; nenhum prefixo /api fica liberado inteiro.
    if "\\" in path or any(part in (".", "..") for part in path.split("/")):
        return False
    if method == "GET":
        return (
            path == "/api/rituals/today"
            or re.fullmatch(r"/api/imports/-?[1-9][0-9]*", path) is not None
            or path == "/m"
            or path.startswith("/m/")
            or path in {"/manifest.webmanifest", "/sw.js", "/preferencias.js"}
            or re.fullmatch(r"/assets/[A-Za-z0-9_-]+\.(?:js|css)", path) is not None
            or re.fullmatch(r"/fonts/[A-Za-z0-9_-]+\.woff2", path) is not None
            or re.fullmatch(r"/icons/[A-Za-z0-9_-]+\.png", path) is not None
            or re.fullmatch(r"/ilustracoes/[A-Za-z0-9_-]+\.png", path) is not None
        )
    if method == "POST":
        return path in {
            "/api/time/tasks",
            "/api/mobile/sync",
            "/api/mobile/room-capture",
            "/api/imports/preview",
            "/api/investments/imports/b3/preview",
            "/api/investments/imports/okx/preview",
            "/api/investments/imports/drivewealth/preview",
        }
    return (
        method == "PUT"
        and re.fullmatch(r"/api/time/habits/[1-9][0-9]*/records/[0-9]{4}-[0-9]{2}-[0-9]{2}", path)
        is not None
    )


CSP = "; ".join(
    [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self'",
        "font-src 'self'",
        "img-src 'self' data:",
        "connect-src 'self'",
        "object-src 'none'",
        "base-uri 'none'",
        "frame-ancestors 'none'",
        "form-action 'self'",
    ]
)


class LocalOnlyMiddleware:
    def __init__(
        self,
        app: ASGIApp,
        *,
        port: int = 8792,
        mobile_port: int = 8794,
        allowed_hosts: tuple[str, ...] = (),
        tailscale_owner: str = "",
    ) -> None:
        self.app = app
        self.hosts = frozenset(
            f"{host}:{p}" for host in ("127.0.0.1", "localhost") for p in {8792, 5175, port}
        )
        self.origins = frozenset(f"http://{host}" for host in self.hosts)
        self.serve_hosts = frozenset(allowed_hosts)
        self.tailscale_owner = tailscale_owner
        self.mobile_port = mobile_port

    def csrf_ok(self, headers: Headers) -> bool:
        if any(len(headers.getlist(name)) > 1 for name in ("origin", "referer", "x-tomorrowpath")):
            return False
        if headers.get("x-tomorrowpath") != "1":
            return False
        origin = headers.get("origin")
        if origin is not None and origin not in self.origins:
            return False
        referer = headers.get("referer")
        if referer is not None:
            try:
                parts = urlsplit(referer)
            except ValueError:
                return False
            if f"{parts.scheme}://{parts.netloc}" not in self.origins:
                return False
        return True

    def serve_csrf_ok(self, headers: Headers, host: str) -> bool:
        if any(len(headers.getlist(name)) > 1 for name in ("origin", "referer", "x-tomorrowpath")):
            return False
        if headers.get("x-tomorrowpath") != "1":
            return False
        # O navegador omite a porta HTTPS padrão no Origin, mesmo com Host explícito.
        expected = f"https://{host.removesuffix(':443')}"
        origin, referer = headers.get("origin"), headers.get("referer")
        if origin is None and referer is None:
            return False
        if origin is not None and origin != expected:
            return False
        if referer is not None:
            try:
                parts = urlsplit(referer)
                if parts.username is not None or f"{parts.scheme}://{parts.netloc}" != expected:
                    return False
            except ValueError:
                return False
        return True

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return
        headers = Headers(scope=scope)
        host = headers.get("host", "")
        # O Serve preserva o Host do cliente. Só o socket identifica a entrada remota.
        server = scope.get("server")
        via_serve = server is not None and server[1] == self.mobile_port
        started = False

        async def secure_send(message: Message) -> None:
            nonlocal started
            if message["type"] == "http.response.start":
                started = True
                message["headers"] = [
                    *message.get("headers", []),
                    (b"x-content-type-options", b"nosniff"),
                    (b"x-frame-options", b"DENY"),
                    (b"referrer-policy", b"no-referrer"),
                    (b"content-security-policy", CSP.encode()),
                ]
                if via_serve or scope["path"] in CAPTURE_PATHS:
                    message["headers"] = [
                        (key, value)
                        for key, value in message["headers"]
                        if key.lower() != b"cache-control"
                    ] + [(b"cache-control", b"no-store")]
                if via_serve:
                    if (
                        scope["path"] == "/api/health"
                        and len(headers.getlist("host")) == 1
                        and host == f"127.0.0.1:{self.mobile_port}"
                    ):
                        message["headers"].append((b"x-room-identity", b"hub"))
            await send(message)

        if scope["type"] == "websocket":
            await send({"type": "websocket.close", "code": 1008})
            return
        if len(headers.getlist("host")) != 1 or host not in (
            self.serve_hosts if via_serve else self.hosts
        ):
            status = 403 if via_serve or host.removesuffix(":443").endswith(".ts.net") else 400
            await error_response(status, "invalid_host", "Endereço não permitido.")(
                scope, receive, secure_send
            )
        elif via_serve and (
            not self.tailscale_owner
            or len(headers.getlist("tailscale-user-login")) != 1
            or headers.get("tailscale-user-login") != self.tailscale_owner
        ):
            await error_response(
                403,
                "not_owner",
                "Este endereço só abre para a conta do Tailscale do dono do TomorrowPath.",
            )(scope, receive, secure_send)
        elif via_serve and scope["method"] == "GET" and scope["path"] == "/":
            await RedirectResponse("/m/hoje")(scope, receive, secure_send)
        elif via_serve and not mobile_route(scope["method"], scope["path"]):
            await error_response(403, "not_on_mobile", "Este recurso só abre no PC.")(
                scope, receive, secure_send
            )
        elif scope["method"] not in SAFE_METHODS and not (
            self.serve_csrf_ok(headers, host) if via_serve else self.csrf_ok(headers)
        ):
            await error_response(403, "csrf", "Requisição recusada: use o app local.")(
                scope, receive, secure_send
            )
        else:
            try:
                await self.app(scope, receive, secure_send)
            except Exception as exc:
                # Não relançar: o traceback do uvicorn poderia conter o payload ou um segredo.
                operation_id = uuid4().hex
                exception_type = type(exc).__name__
                logger.error(
                    "Falha inesperada na requisição: tipo=%s operação=%s.",
                    exception_type,
                    operation_id,
                    extra={"exception_type": exception_type, "operation_id": operation_id},
                )
                if not started:
                    await error_response(
                        500, "internal_error", "Não foi possível concluir a operação."
                    )(scope, receive, secure_send)
