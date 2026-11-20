"""Exercise graceful shutdown and parent loss with a synthetic game process."""

import argparse
import socket
import subprocess
import tempfile
import time
from pathlib import Path

from family_fixture import synthetic_environment

APP = """
import subprocess, sys
from pathlib import Path
from fastapi import FastAPI

def create_app():
    app = FastAPI()
    @app.on_event("startup")
    def start():
        subprocess.Popen([sys.executable, "-B", "game.py"], stdin=subprocess.DEVNULL,
                         stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return app
"""

GAME = """
from pathlib import Path
import time

until = time.monotonic() + 30
while not Path('test-finished').exists() and time.monotonic() < until:
    Path('heartbeat').touch()
    time.sleep(0.1)
Path('game-exited').touch()
"""


def wait_for(check):
    deadline = time.monotonic() + 10
    while not check():
        if time.monotonic() > deadline:
            raise RuntimeError("Synthetic game did not reach the expected state")
        time.sleep(0.05)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("python", type=Path)
    parser.add_argument("--temp-root", type=Path, required=True)
    args = parser.parse_args()
    launcher = (Path(__file__).resolve().parents[1] / "managed-server.py").read_text("utf-8-sig")
    args.temp_root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.temp_root, prefix="game-") as directory:
        root = Path(directory)
        (root / "app").mkdir()
        (root / "app" / "__init__.py").touch()
        (root / "app" / "main.py").write_text(APP, encoding="utf-8")
        (root / "game.py").write_text(GAME, encoding="utf-8")
        with socket.socket() as reservation:
            reservation.bind(("127.0.0.1", 0))
            port = reservation.getsockname()[1]
        proc = subprocess.Popen(
            [str(args.python.resolve()), "-B", "-u", "-c", launcher, str(port)],
            cwd=root,
            env=synthetic_environment(root),
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
        )
        try:
            wait_for(lambda: (root / "heartbeat").exists())
            proc.stdin.close()
            if proc.wait(timeout=15) or b"DESKTOP_READY" not in proc.stdout.read():
                raise RuntimeError("Managed server failed")
            last = (root / "heartbeat").stat().st_mtime_ns
            wait_for(lambda: (root / "heartbeat").stat().st_mtime_ns > last)
            print("Synthetic game continued running after server shutdown.")
        finally:
            (root / "test-finished").touch()
            if (root / "heartbeat").exists():
                wait_for(lambda: (root / "game-exited").exists())
            if proc.poll() is None:
                proc.terminate()
                proc.wait(timeout=5)
            proc.stdout.close()


if __name__ == "__main__":
    main()
