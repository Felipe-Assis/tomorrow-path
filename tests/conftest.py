# Origem: gaming-room@07eab5c, tests/conftest.py, 2026-10-26;
# isolamento sem provedores e bloqueio de rede.
import ipaddress
import os
import socket
import tempfile
from pathlib import Path

import keyring
import pytest

from tests.memory_keyring import MemoryKeyring


@pytest.hookimpl(tryfirst=True)
def pytest_configure(config):
    if config.option.basetemp is not None:
        return
    configured_root = os.environ.get("PYTEST_DEBUG_TEMPROOT")
    if configured_root:
        root = Path(configured_root)
    elif os.name == "nt":
        if not Path("X:/").is_dir():
            raise pytest.UsageError("X: indisponível; defina PYTEST_DEBUG_TEMPROOT para os testes.")
        root = Path("X:/dev-tmp/tomorrow-path/pytest")
    else:
        root = Path(tempfile.gettempdir()) / "tomorrow-path" / "pytest"
    root.mkdir(parents=True, exist_ok=True)
    # Cada sessão limpa apenas a pasta que criou, inclusive quando um teste falha.
    temporary = tempfile.TemporaryDirectory(prefix="session-", dir=root)
    config.add_cleanup(temporary.cleanup)
    config.option.basetemp = str(Path(temporary.name) / "pytest")


@pytest.fixture(autouse=True)
def memory_keyring():
    backend = MemoryKeyring()
    keyring.set_keyring(backend)
    return backend


def require_loopback(host):
    if host in ("localhost", b"localhost"):
        return
    try:
        address = ipaddress.ip_address(host)
    except ValueError:
        raise AssertionError("Testes só podem conectar ao loopback.") from None
    if not address.is_loopback:
        raise AssertionError("Testes só podem conectar ao loopback.")


@pytest.fixture(autouse=True)
def no_external_network(monkeypatch):
    connect = socket.socket.connect
    connect_ex = socket.socket.connect_ex
    getaddrinfo = socket.getaddrinfo
    sendto = socket.socket.sendto

    def guarded_connect(sock, address):
        require_loopback(address[0])
        return connect(sock, address)

    def guarded_connect_ex(sock, address):
        require_loopback(address[0])
        return connect_ex(sock, address)

    def guarded_getaddrinfo(host, *args, **kwargs):
        require_loopback(host)
        return getaddrinfo(host, *args, **kwargs)

    def guarded_sendto(sock, data, *args):
        require_loopback(args[-1][0])
        return sendto(sock, data, *args)

    monkeypatch.setattr(socket.socket, "connect", guarded_connect)
    monkeypatch.setattr(socket.socket, "connect_ex", guarded_connect_ex)
    monkeypatch.setattr(socket.socket, "sendto", guarded_sendto)
    monkeypatch.setattr(socket, "getaddrinfo", guarded_getaddrinfo)
