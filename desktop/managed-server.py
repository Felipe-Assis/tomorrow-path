"""Serve the selected product until Electron closes its private stdin pipe."""

import os
import socket
import sys
import threading
from contextlib import ExitStack

import uvicorn

sys.path.insert(0, os.getcwd())


class ManagedServer(uvicorn.Server):
    async def startup(self, sockets=None):
        await super().startup(sockets=sockets)
        if self.started:
            print("DESKTOP_READY", flush=True)


def main():
    ports = [int(value) for value in sys.argv[1:]]
    server = ManagedServer(
        uvicorn.Config(
            "app.main:create_app",
            factory=True,
            host="127.0.0.1",
            port=ports[0],
            access_log=False,
            timeout_graceful_shutdown=3,
        )
    )

    def watch_parent():
        sys.stdin.buffer.read()
        server.should_exit = True

    threading.Thread(target=watch_parent, daemon=True).start()
    with ExitStack() as stack:
        sockets = []
        for port in ports:
            sock = stack.enter_context(socket.socket())
            if hasattr(socket, "SO_EXCLUSIVEADDRUSE"):
                sock.setsockopt(socket.SOL_SOCKET, socket.SO_EXCLUSIVEADDRUSE, 1)
            sock.bind(("127.0.0.1", port))
            sockets.append(sock)
        server.run(sockets=sockets)


main()
