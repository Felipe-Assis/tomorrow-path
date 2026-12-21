"""CPython audit guard for packaged desktop test processes."""

import ctypes
import errno
import json
import os
import socket
import struct
import sys
import threading
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from family_job import job_owns_pid


def listening_pids():
    """Read listeners that could receive a connection to 127.0.0.1."""
    get_tcp_table = ctypes.WinDLL("iphlpapi").GetExtendedTcpTable

    def rows(family, layout):
        size = ctypes.c_uint32()
        table = None
        while True:
            status = get_tcp_table(table, ctypes.byref(size), False, family, 3, 0)
            if status == 0:
                break
            if status != 122:  # ERROR_INSUFFICIENT_BUFFER
                raise ctypes.WinError(status)
            table = ctypes.create_string_buffer(size.value)
        (count,) = struct.unpack_from("<I", table)
        for row in range(count):
            yield layout.unpack_from(table, 4 + layout.size * row)

    listeners = {}
    for state, ip, port, _, _, pid in rows(socket.AF_INET, struct.Struct("<I4s4I")):
        if state == 2 and ip in (b"\0" * 4, socket.inet_aton("127.0.0.1")):
            listeners.setdefault(socket.ntohs(port & 0xFFFF), set()).add(pid)
    # An IPv6 wildcard listener can also accept IPv4 if it is dual-stack.
    mapped = socket.inet_pton(socket.AF_INET6, "::ffff:127.0.0.1")
    for ip, port, state, pid in rows(socket.AF_INET6, struct.Struct("<16s4xI24xII")):
        if state == 2 and ip in (b"\0" * 16, mapped):
            listeners.setdefault(socket.ntohs(port & 0xFFFF), set()).add(pid)
    return listeners


def install():
    root = Path(os.environ["TP_FAMILY_AUDIT"])
    profile = Path(os.environ["TP_FAMILY_ROOT"]).resolve()
    catalog = Path.cwd() / "core/catalog/wikidata.sqlite3"
    active_ports = set(json.loads(os.environ["TP_FAMILY_BIND_PORTS"]))
    bind_ports = active_ports.intersection(int(port) for port in sys.argv[1:] if port.isdecimal())
    connect_ports = set(json.loads(os.environ["TP_FAMILY_CONNECT_PORTS"]))
    job = os.environ["TP_FAMILY_JOB"]
    pid = os.getpid()
    if not job_owns_pid(job, pid):
        raise RuntimeError("The desktop guard must run inside the trial Job.")
    receipt = root / f"{pid}.jsonl"
    pair = threading.local()

    def record(**entry):
        with receipt.open("a", encoding="utf-8") as stream:
            stream.write(json.dumps(entry) + "\n")

    def deny(event):
        # Even a library that catches PermissionError must fail the enclosing trial.
        (root / f"{pid}.denied").write_text(event, encoding="utf-8")
        raise PermissionError(f"Desktop test blocked: {event}")

    def allowed(host, port, ports):
        if isinstance(port, str) and port.isascii() and port.isdecimal():
            port = int(port)
        return host == "127.0.0.1" and port in ports

    def local_address(address, ports):
        return isinstance(address, tuple) and len(address) == 2 and allowed(*address, ports)

    bind = socket.socket.bind

    def bind_with_receipt(sock, address):
        bind(sock, address)
        if local_address(address, bind_ports):
            record(kind="bind", port=address[1])

    def audit(event, args):
        if event == "tp.family.probe":
            record(
                kind="ready",
                pid=pid,
                parent=os.getppid(),
                executable=sys.executable,
                cwd=os.getcwd(),
                argv=sys.argv,
            )
        elif event == "socket.bind":
            sock, address = args
            # Windows asyncio builds its wakeup pair with an ephemeral listener.
            if getattr(pair, "active", False) and address == ("127.0.0.1", 0):
                pair.listener = sock
            elif not local_address(address, bind_ports):
                deny(event)
        elif event == "socket.connect":
            address = args[1]
            listener = getattr(pair, "listener", None)
            if listener is not None and address == listener.getsockname():
                return
            if not local_address(address, connect_ports):
                deny(event)
            port = address[1]
            owners = listening_pids().get(port) if port in active_ports else None
            if not owners:
                # Report the expected closed-room state without touching standby ports.
                raise ConnectionRefusedError(errno.ECONNREFUSED, "No trial listener")
            if len(owners) != 1 or not job_owns_pid(job, next(iter(owners))):
                deny("socket.connect (listener outside the trial Job)")
        elif event == "socket.getaddrinfo":
            if not allowed(*args[:2], connect_ports):
                deny(event)
        elif event == "socket.__new__":
            if args[1] not in (socket.AF_INET, -1) or args[2] not in (socket.SOCK_STREAM, -1):
                deny(event)
        elif event in {
            "socket.sendto",
            "socket.sendmsg",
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
        }:
            deny(event)
        elif event == "open" and isinstance(args[0], (str, bytes)):
            name = os.fsdecode(args[0])
            if name.startswith(("//", "\\\\")) or Path(name).name.casefold().startswith(".env"):
                deny(event)
        elif event == "winreg.OpenKey" and isinstance(args[1], str):
            key = args[1].replace("/", "\\").casefold()
            if any(part in {"valve", "steam"} for part in key.split("\\")):
                deny("winreg.OpenKey (Steam)")
        elif event == "winreg.QueryValue" and isinstance(args[1], str):
            if args[1].casefold() in {"activeuser", "steamroot", "steampath", "runningappid"}:
                deny("winreg.QueryValue (Steam)")
        elif event == "sqlite3.connect":
            name = os.fsdecode(args[0])
            if name == ":memory:":
                return
            if name.startswith("file:"):
                url = urlsplit(name)
                if url.netloc or url.path.startswith("//"):
                    deny(event)
                name = unquote(url.path)
                if os.name == "nt" and len(name) > 2 and name[0] == "/" and name[2] == ":":
                    name = name[1:]
                if name.startswith(("//", "\\\\")):
                    deny(event)
                if parse_qs(url.query).get("mode") == ["ro"] and Path(name).resolve() == catalog:
                    return
            # Check UNC before resolving, since resolution itself can ask the network.
            if name.startswith(("//", "\\\\")) or not Path(name).resolve().is_relative_to(profile):
                deny(event)

    if os.name == "nt":
        socketpair = socket.socketpair

        def local_socketpair(*args, **kwargs):
            pair.active = True
            try:
                return socketpair(*args, **kwargs)
            finally:
                pair.listener = None
                pair.active = False

        socket.socketpair = local_socketpair
    sys.addaudithook(audit)
    sys.audit("tp.family.probe")
    if not receipt.is_file():
        raise RuntimeError("Desktop test audit hook did not install")
    socket.socket.bind = bind_with_receipt


if __name__ == "__main__":
    job = os.environ["TP_FAMILY_JOB"]
    if not job_owns_pid(job, os.getpid()) or not job_owns_pid(job, int(sys.argv[1])):
        raise SystemExit("The desktop controller must run inside the trial Job.")
    listeners = listening_pids()
    owned = []
    for port in map(int, sys.argv[2:]):
        if owners := listeners.get(port):
            if len(owners) != 1 or not job_owns_pid(job, next(iter(owners))):
                raise SystemExit(f"Port {port} has a listener outside the trial Job.")
            owned.append(port)
    print(json.dumps(owned))
