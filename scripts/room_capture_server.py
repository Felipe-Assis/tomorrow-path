"""Processo descartável do ensaio de captura. Rode test-room-capture.mjs."""

import asyncio
import importlib
import os
import socket
import sqlite3
import sys
from contextlib import ExitStack, closing
from datetime import UTC, datetime
from pathlib import Path
from typing import Literal
from unittest.mock import patch
from urllib.parse import unquote, urlsplit

LOOPBACK = "127.0.0.1"
TEST_NOW = datetime(2026, 12, 21, 15, tzinfo=UTC)
SOCIAL_DUE_DATE = "2026-12-28"

SINGLE_PATH_MUTATIONS = {
    "os.chdir": 1,
    "os.chflags": 2,
    "os.chmod": 2,
    "os.chown": 3,
    "os.mkdir": 2,
    "os.remove": 1,
    "os.removexattr": 2,
    "os.rmdir": 1,
    "os.setxattr": 4,
    "os.truncate": 2,
    "os.utime": 3,
}


class TestFailure(RuntimeError):
    pass


def restrict_io(sandbox: Path, ports: set[int], violations: list[str]) -> set[int]:
    """Detecta erros no ensaio, nos eventos auditados pelo Python."""
    port_text = {str(number) for number in ports}
    connections: set[int] = set()

    def deny(kind: str) -> None:
        violations.append(kind)
        raise PermissionError(f"Acesso de {kind} fora do ensaio de captura.")

    def allowed(host: object, port: object) -> bool:
        return host == LOOPBACK and str(port) in port_text

    def local_file(value: object) -> bool:
        if not isinstance(value, (str, bytes, os.PathLike)):
            return False
        path = os.fsdecode(value)
        if not path or path.startswith(("//", "\\\\")):
            return False
        absolute = Path(os.path.abspath(path))
        return absolute.is_relative_to(sandbox) and absolute.resolve().is_relative_to(sandbox)

    def check_mutation(paths: tuple, dir_fds: tuple) -> None:
        if any(fd not in (None, -1) for fd in dir_fds) or not all(map(local_file, paths)):
            deny("diretório")

    def audit(event: str, args: tuple) -> None:
        if event in {"socket.connect", "socket.sendto", "socket.sendmsg"}:
            address = args[-1]
            if not (isinstance(address, tuple) and allowed(*address[:2])):
                deny("rede")
            elif event == "socket.connect":
                connections.add(int(address[1]))
        elif event == "socket.getaddrinfo":
            if not allowed(args[0], args[1]):
                deny("rede")
        elif event in {
            "socket.bind",
            "socket.gethostbyname",
            "socket.gethostbyaddr",
            "socket.getnameinfo",
            "subprocess.Popen",
            "os.system",
            "os.exec",
            "os.posix_spawn",
            "os.spawn",
            "os.startfile",
            "os.startfile/2",
            "os.fork",
            "os.forkpty",
        }:
            deny("rede")
        elif event == "socket.__new__" and args[1] not in {socket.AF_INET, -1}:
            deny("rede")
        elif event in SINGLE_PATH_MUTATIONS:
            offset = SINGLE_PATH_MUTATIONS[event]
            check_mutation(args[:1], args[offset:])
        elif event in {"os.rename", "os.link"}:
            check_mutation(args[:2], args[2:])
        elif event == "os.symlink":
            deny("diretório")
        elif event == "open" and isinstance(args[0], (str, bytes)):
            path = os.fsdecode(args[0])
            flags = args[2]
            if (
                path.startswith(("//", "\\\\"))
                or Path(path).name.lower().startswith(".env")
                or (
                    flags & (os.O_WRONLY | os.O_RDWR | os.O_CREAT | os.O_TRUNC)
                    and not local_file(path)
                )
            ):
                deny("arquivo")
        elif event == "sqlite3.connect" and args[0] != ":memory:":
            path = os.fsdecode(args[0])
            if path.startswith("file:"):
                url = urlsplit(path)
                path = unquote(url.path) if not url.netloc else ""
                if os.name == "nt":
                    path = path.removeprefix("/")
            if not local_file(path):
                deny("banco")

    sys.addaudithook(audit)
    return connections


def verify_isolation(sandbox: Path, ports: set[int], violations: list[str]) -> None:
    inside = str(sandbox / "simulado")
    outside = str(sandbox.parent / "fora-do-processo")
    foreign_port = next(port for port in (1, 2, 3) if port not in ports)
    # Gere apenas eventos de auditoria. Nenhuma destas operações é executada.
    cases = [
        ("socket.connect", (None, (LOOPBACK, foreign_port)), "rede"),
        ("socket.getaddrinfo", ("room-capture.invalid", 80, 0, 0, 0), "rede"),
        ("subprocess.Popen", (None, None, None, None), "rede"),
        ("open", (str(sandbox / ".env"), "r", os.O_RDONLY), "arquivo"),
        ("open", (outside, "w", os.O_WRONLY), "arquivo"),
        ("open", (outside, None, os.O_RDONLY | os.O_TRUNC), "arquivo"),
        ("sqlite3.connect", ("file://room-capture.invalid/db",), "banco"),
        ("sqlite3.connect", (outside,), "banco"),
        ("os.mkdir", (outside, 0o700, -1), "diretório"),
        ("os.rmdir", (outside, -1), "diretório"),
        ("os.remove", ("simulado", 123), "diretório"),
        ("os.rename", (inside, outside, -1, -1), "diretório"),
        ("os.rename", (outside, inside, -1, -1), "diretório"),
        ("os.link", (outside, inside, -1, -1), "diretório"),
        ("os.symlink", (outside, inside, -1), "diretório"),
        ("os.chdir", (outside,), "diretório"),
    ]
    sys.audit("os.rename", inside, str(sandbox / "destino"), -1, -1)
    if ports:
        sys.audit("socket.getaddrinfo", LOOPBACK, min(ports), socket.AF_INET, socket.SOCK_STREAM, 0)
    for event, args, kind in cases:
        try:
            sys.audit(event, *args)
        except PermissionError:
            if violations and violations.pop() == kind:
                continue
        raise TestFailure("a barreira da captura falhou no ensaio de auditoria")


def hub_app(project: Path, db: Path, port: int, rooms: dict[Literal["content", "social"], int]):
    from core.integrations.room_capture import CAPTURE_URLS
    from tests import e2e_server as kit

    CAPTURE_URLS.update({room: f"http://{LOOPBACK}:{number}/" for room, number in rooms.items()})
    kit.keyring.set_keyring(kit.MemoryKeyring())
    kit.clock.now = TEST_NOW.astimezone
    app = kit.create_app(
        kit.Settings(
            port=port,
            mobile_port=1 if port != 1 else 2,
            app_db_path=db,
            frontend_dist_path=project / "frontend/dist",
        ),
    )
    app.dependency_overrides[kit.get_env_path] = lambda: None
    app.state.google_client_factory = no_external_client
    app.state.lastfm_client_factory = no_external_client
    app.state.okx_client_factory = no_external_client

    async def unavailable():
        async with kit.httpx.AsyncClient(
            transport=kit.httpx.MockTransport(lambda _: kit.httpx.Response(503))
        ) as client:
            yield client

    app.dependency_overrides[kit.get_probe_client] = unavailable
    app.dependency_overrides[kit.get_summary_client] = unavailable
    app.dependency_overrides[kit.get_weather_client] = unavailable
    return app


def no_external_client(*_args, **_kwargs):
    raise TestFailure("cliente externo desativado")


def room_app(service: str, project: Path, db: Path, port: int):
    from fastapi import APIRouter

    module = importlib.import_module("app.main")
    # Omita todas as rotas opcionais ao montar a sala e exija que os roteadores existam.
    with ExitStack() as stack:
        stack.enter_context(patch.object(module, "assistant_router", APIRouter()))
        if service == "social":
            stack.enter_context(patch.object(module, "telegram_bot_router", APIRouter()))
        app = module.create_app(db, dist=project / "frontend/dist", port=port)

    def no_vault(method, *_args):
        if method == "get_password":
            return None
        raise TestFailure("cofre desativado")

    app.state.assistant.vault._access = no_vault
    return app


def verify_capture(service: str, db: Path, revision: int) -> None:
    with closing(sqlite3.connect(db.as_uri() + "?mode=ro", uri=True)) as conn:
        if service == "content":
            conn.row_factory = sqlite3.Row
            targets = conn.execute("SELECT scope, target_id FROM mobile_capture_drafts").fetchall()
            find_pieces = importlib.import_module("app.domain_core")._find_pieces
            pieces = find_pieces(conn)
            if revision == 0:
                if targets or pieces:
                    raise TestFailure("Content recebeu dados antes do envio explícito")
                return
            if len(targets) != 1 or targets[0]["scope"] != "default":
                raise TestFailure("Content precisa ter uma única captura na Biblioteca local")
            expected = "Texto sintético inicial" if revision == 1 else "Texto sintético corrigido"
            if len(pieces) != 1 or (
                pieces[0].id,
                pieces[0].title,
                pieces[0].public_text,
                pieces[0].revision,
            ) != (
                targets[0]["target_id"],
                "Pauta sintética",
                expected,
                revision,
            ):
                raise TestFailure("Content recebeu conteúdo ou revisão divergente")
        else:
            rows = conn.execute(
                "SELECT context, person, commitment, due_date, draft, revision FROM follow_ups_v2"
            ).fetchall()
            if revision == 0:
                if rows:
                    raise TestFailure("Social recebeu dados antes do envio explícito")
                return
            draft = "Retorno sintético inicial" if revision == 1 else "Retorno sintético corrigido"
            if rows != [
                ("work", "Pessoa sintética", "Separar desenhos", SOCIAL_DUE_DATE, draft, revision)
            ]:
                raise TestFailure(
                    "Social precisa ter um único retorno com data e revisão esperadas em Trabalho"
                )


async def serve(
    app,
    listener: socket.socket,
    service: str,
    db: Path,
    violations: list[str],
    ports: set[int],
    connections: set[int],
) -> None:
    import uvicorn

    server = uvicorn.Server(
        uvicorn.Config(
            app,
            log_config=None,
            access_log=False,
            proxy_headers=False,
            timeout_graceful_shutdown=3,
        )
    )
    task = asyncio.create_task(server.serve(sockets=[listener]))
    try:
        async with asyncio.timeout(45):
            while not server.started:
                if task.done():
                    raise TestFailure("serviço não iniciou")
                await asyncio.sleep(0.05)
        print("port", listener.getsockname()[1], flush=True)
        while True:
            command = (await asyncio.to_thread(sys.stdin.readline)).strip()
            if not command or command == "stop":
                break
            try:
                if service == "hub" and command == "verify sockets":
                    if connections != ports:
                        raise TestFailure("faltou conexão aos dois destinos por sockets Python")
                elif service != "hub" and command in {"verify 0", "verify 1", "verify 2"}:
                    verify_capture(service, db, int(command[-1]))
                else:
                    raise TestFailure("comando de teste inválido")
            except TestFailure as error:
                print(f"failure {error}", flush=True)
            else:
                print("verified", flush=True)
    finally:
        server.should_exit = True
        await asyncio.wait_for(task, 8)
    if violations:
        raise TestFailure(f"isolamento bloqueou acesso a {violations[0]}")


def main() -> None:
    service, source, data, *room_ports = sys.argv[1:]
    project, sandbox = Path(source).resolve(strict=True), Path(data).resolve(strict=True)
    if (
        service not in {"hub", "content", "social"}
        or sandbox != Path.cwd().resolve()
        or sandbox.name != service
        or not sandbox.parent.name.startswith("room-capture-")
        or Path(data) != sandbox
        or (os.name == "nt" and str(sandbox).startswith("\\\\"))
        or sandbox.is_relative_to(project)
        or (sandbox / "test.db").exists()
        or not (project / "frontend/dist/index.html").is_file()
        or len(room_ports) != (2 if service == "hub" else 0)
    ):
        raise TestFailure("diretório, build ou portas inválidas")
    rooms: dict[Literal["content", "social"], int] = {}
    if service == "hub":
        rooms = {"content": int(room_ports[0]), "social": int(room_ports[1])}
    if rooms and (len(set(rooms.values())) != 2 or not all(0 < p < 65536 for p in rooms.values())):
        raise TestFailure("portas de teste inválidas")
    db = sandbox / "test.db"
    violations: list[str] = []
    # O Proactor do Windows conecta via ConnectEx sem emitir socket.connect.
    # O seletor usa socket.connect, que o gancho abaixo consegue conferir.
    with (
        socket.socket(socket.AF_INET, socket.SOCK_STREAM) as listener,
        asyncio.Runner(loop_factory=asyncio.SelectorEventLoop) as runner,
    ):
        if os.name == "nt":
            listener.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
        listener.bind((LOOPBACK, 0))
        port = listener.getsockname()[1]
        runner.get_loop()
        ports = set(rooms.values())
        connections = restrict_io(sandbox, ports, violations)
        verify_isolation(sandbox, ports, violations)
        sys.path.insert(0, str(project))
        app = hub_app(project, db, port, rooms) if rooms else room_app(service, project, db, port)
        runner.run(serve(app, listener, service, db, violations, ports, connections))


if __name__ == "__main__":
    try:
        main()
    except TestFailure as error:
        print(f"failure {error}", flush=True)
        sys.exit(1)
    except Exception as error:
        # A mensagem de bibliotecas pode conter o corpo de uma requisição.
        print(f"failure {type(error).__name__}", flush=True)
        sys.exit(1)
