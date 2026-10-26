# Origem: gaming-room@07eab5c, app/security.py, 2026-10-26; hosts com porta, cabeçalho e CSP locais.
import logging
from urllib.parse import urlsplit
from uuid import uuid4

from starlette.datastructures import Headers
from starlette.types import ASGIApp, Message, Receive, Scope, Send

from app.errors import error_response

SAFE_METHODS = frozenset({"GET", "HEAD", "OPTIONS"})
logger = logging.getLogger(__name__)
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
    def __init__(self, app: ASGIApp, *, port: int = 8792) -> None:
        self.app = app
        self.hosts = frozenset(
            f"{host}:{p}" for host in ("127.0.0.1", "localhost") for p in {8792, 5175, 8793, port}
        )
        self.origins = frozenset(f"http://{host}" for host in self.hosts)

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

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] not in ("http", "websocket"):
            await self.app(scope, receive, send)
            return
        headers = Headers(scope=scope)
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
            await send(message)

        if scope["type"] == "websocket":
            await send({"type": "websocket.close", "code": 1008})
            return
        if len(headers.getlist("host")) != 1 or headers.get("host") not in self.hosts:
            await error_response(400, "invalid_host", "Endereço não permitido.")(
                scope, receive, secure_send
            )
        elif scope["method"] not in SAFE_METHODS and not self.csrf_ok(headers):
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
