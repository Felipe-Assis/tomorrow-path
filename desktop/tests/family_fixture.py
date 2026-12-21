"""Disposable package, Windows profile and local-network checks for the desktop trials."""

import argparse
import json
import os
import shutil
import socketserver
import subprocess
import sys
import tempfile
import threading
import zipfile
from contextlib import contextmanager
from pathlib import Path

from family_job import TrialJob
from local_network import listening_pids

TESTS = Path(__file__).resolve().parent
REPO = TESTS.parents[1]
BASE_PRODUCTS = ["hub", "reading", "gaming"]
PORTS = {
    "hub": (8792, 8794),
    "reading": (8788,),
    "gaming": (8790,),
    "watch": (8791,),
    "social": (8795,),
    "content": (8793,),
    "finance": (8796,),
}
DEFAULT_TEMP = Path("X:/dev-tmp/tomorrow-path")


def synthetic_environment(root: Path) -> dict[str, str]:
    windows = {
        "SYSTEMROOT",
        "WINDIR",
        "SYSTEMDRIVE",
        "PATH",
        "PATHEXT",
        "COMSPEC",
        "PROCESSOR_ARCHITECTURE",
        "NUMBER_OF_PROCESSORS",
        "OS",
        "PROGRAMFILES",
        "PROGRAMFILES(X86)",
        "PROGRAMW6432",
    }
    env = {k: v for k, v in os.environ.items() if k.upper() in windows}
    env.update(
        LOCALAPPDATA=str(root),
        APPDATA=str(root),
        USERPROFILE=str(root),
        HOME=str(root),
        TMP=str(root),
        TEMP=str(root),
        TOMORROW_PATH_FRESH_PROFILE="1",
        TOMORROW_PATH_APP_DB_PATH=str(root / "hub.db"),
        APP_DB_PATH=str(root / "reading.db"),
        INCOMING_PATH=str(root / "incoming"),
        CALIBRE_LIBRARY_PATH=str(root / "calibre"),
        CALIBREDB_PATH=str(root / "absent.exe"),
        GAMING_ROOM_APP_DB_PATH=str(root / "gaming.db"),
        GAMING_ROOM_CACHE_DIR=str(root / "cache"),
        GAMING_ROOM_BACKUPS_DIR=str(root / "backups"),
        GAMING_ROOM_SCHEDULER_ENABLED="false",
        GAMING_ROOM_TRACKER_ENABLED="false",
        GAMING_ROOM_STEAM_ROOT=str(root / "steam"),
        GAMING_ROOM_STEAM_ACCOUNT_ID="12345",
        GAMING_ROOM_GOG_DB_PATH=str(root / "gog.db"),
        GAMING_ROOM_EPIC_MANIFESTS_PATH=str(root / "epic"),
        PYTHON_KEYRING_BACKEND="keyring.backends.null.Keyring",
    )
    return env


def package_arguments(parser):
    parser.add_argument("executable", type=Path, help="TomorrowPath.exe or NSIS setup")
    parser.add_argument("--installer", action="store_true", help="Extract NSIS without running it")
    parser.add_argument(
        "--sevenzip", type=Path, default=Path(os.environ["ProgramFiles"]) / "7-Zip/7z.exe"
    )
    parser.add_argument("--temp-root", type=Path, default=DEFAULT_TEMP)
    parser.add_argument(
        "--isolated-host",
        action="store_true",
        help="Confirm a disposable offline Windows guest without access to host resources.",
    )


def require_isolated_host(parser, args):
    if not args.isolated_host:
        parser.error(
            "Run the package in a disposable offline Windows guest without host resources, "
            "then pass --isolated-host."
        )


@contextmanager
def scratch(parent):
    if not Path("X:/").is_dir() or parent.resolve().drive.casefold() != "x:":
        raise RuntimeError("Use an available temporary directory on X:.")
    parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=parent.resolve(), prefix="family-") as directory:
        yield Path(directory)


def package_executable(executable, installer, sevenzip, root, env=None):
    executable = executable.resolve(strict=True)
    if not installer:
        return executable
    env = env or synthetic_environment(root)
    embedded = root / "embedded"
    shell = root / "package"
    sevenzip = str(sevenzip.resolve(strict=True))

    def seven(*args, capture=False):
        return subprocess.run(
            [sevenzip, *args],
            cwd=root,
            env=env,
            check=True,
            capture_output=capture,
            text=capture,
            encoding="utf-8" if capture else None,
            timeout=300,
        ).stdout

    prefix = "Path = $PLUGINSDIR\\"
    entries = seven("l", "-slt", "-sccUTF-8", str(executable), capture=True)
    names = {line.removeprefix(prefix) for line in entries.splitlines() if line.startswith(prefix)}
    products = [product for product in PORTS if product + ".zip" in names]
    payloads = ["app-64.7z", *(product + ".zip" for product in products)]
    if not set(BASE_PRODUCTS).issubset(products) or "app-64.7z" not in names:
        raise RuntimeError("Missing common shell or standard NSIS payloads.")
    seven(
        "e",
        "-y",
        "-bso0",
        "-o" + str(embedded),
        str(executable),
        *["$PLUGINSDIR\\" + name for name in payloads],
    )
    seven("x", "-y", "-bso0", "-o" + str(shell), str(embedded / payloads[0]))
    (embedded / payloads[0]).unlink()
    resources = shell / "resources"
    if not (resources / "app.asar").is_file() or (resources / "portable-shell.txt").exists():
        raise RuntimeError("Invalid common NSIS shell.")
    for product in products:
        payload = embedded / (product + ".zip")
        destination = resources if product == "hub" else resources / product
        with zipfile.ZipFile(payload) as archive:
            for member in archive.namelist():
                parts = member.rstrip("/").split("/")
                if (
                    parts[0] not in ("app", "python")
                    or "\\" in member
                    or ":" in member
                    or any(part in ("", ".", "..") or part.endswith((" ", ".")) for part in parts)
                ):
                    raise RuntimeError(f"Invalid {product} package entry: {member}")
            archive.extractall(destination)
        payload.unlink()
    return (shell / "TomorrowPath.exe").resolve(strict=True)


def runtime(executable, product, development):
    if development:
        app = REPO if product == "hub" else REPO.parent / (product + "-room")
        return app / ".venv/Scripts/python.exe", app
    root = executable.parent / "resources"
    if product != "hub":
        root /= product
    return root / "python/python.exe", root / "app"


class DenyProxy(socketserver.BaseRequestHandler):
    def handle(self):
        self.server.attempted.set()
        self.request.settimeout(1)
        try:
            self.request.recv(4096)
            self.request.sendall(
                b"HTTP/1.1 403 Forbidden\r\nContent-Length: 0\r\nConnection: close\r\n\r\n"
            )
        except OSError:
            pass


@contextmanager
def deny_proxy():
    with socketserver.ThreadingTCPServer(("127.0.0.1", 0), DenyProxy) as proxy:
        proxy.daemon_threads = True
        proxy.attempted = threading.Event()
        thread = threading.Thread(target=proxy.serve_forever, kwargs={"poll_interval": 0.05})
        thread.start()
        try:
            yield proxy
        finally:
            proxy.shutdown()
            thread.join()


def chromium_arguments(proxy_port, ports):
    bypass = ";".join(["<-loopback>", *(f"http://127.0.0.1:{port}" for port in sorted(ports))])
    return [
        "--disable-background-networking",
        "--disable-component-update",
        "--disable-quic",
        "--disable-sync",
        "--no-pings",
        "--force-webrtc-ip-handling-policy=disable_non_proxied_udp",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
        f"--proxy-server=http://127.0.0.1:{proxy_port}",
        "--proxy-bypass-list=" + bypass,
    ]


def receipts(directory):
    for file in directory.glob("*.jsonl"):
        rows = [json.loads(line) for line in file.read_text(encoding="utf-8").splitlines()]
        boot = rows[0]
        if boot["kind"] != "ready" or boot["pid"] != int(file.stem):
            raise RuntimeError(f"Invalid Python audit receipt: {file.name}")
        yield boot, {row["port"] for row in rows[1:] if row["kind"] == "bind"}


SEED_HUB = """
import os
from contextlib import closing
from pathlib import Path
from app.db import init_db, get_conn, write_tx

database = Path(os.environ["TOMORROW_PATH_APP_DB_PATH"])
init_db(database)
with closing(get_conn(database)) as conn, write_tx(conn):
    if conn.execute("UPDATE settings SET weather_enabled=0 WHERE id=1").rowcount != 1:
        raise RuntimeError("Missing synthetic weather settings")
    conn.execute("UPDATE integration_state SET status='desligada' WHERE name='weather'")
"""


def verify_backends(observed, expected, required, parent=None):
    seen = {}
    for boot, bound in observed:
        identity = Path(boot["executable"]).resolve(), Path(boot["cwd"]).resolve()
        product = expected.get(identity)
        if (
            not product
            or boot["argv"] != ["-c", *map(str, PORTS[product])]
            or bound != set(PORTS[product])
            or parent is not None
            and boot["parent"] != parent
        ):
            raise RuntimeError(f"Unexpected Python startup or ports (PID {boot['pid']}).")
        seen.setdefault(product, []).append(boot["pid"])
    if missing := set(required) - seen.keys():
        raise RuntimeError(f"Missing managed Python audit receipts: {sorted(missing)}.")
    return seen


def run_trial(
    root,
    executable,
    active,
    command,
    *,
    development=False,
    other_hub=None,
    direct=False,
    extra_env=None,
    timeout=160,
):
    root.mkdir()
    env = synthetic_environment(root)
    env.update(APPDATA=str(root / "AppData/Roaming"), PYTHONDONTWRITEBYTECODE="1")
    Path(env["APPDATA"]).mkdir(parents=True)
    # Use an allowlisted child environment even for the local controller and second clicks.
    env.update(extra_env or {})
    ports = {port for product in active for port in PORTS[product]}
    family_ports = {port for item in PORTS.values() for port in item}
    connect_ports = family_ports if "hub" in active else ports
    expected = {}
    for product in active:
        binary = other_hub if product == "hub" and other_hub else executable
        python, cwd = runtime(binary, product, development)
        if not python.is_file() or not (cwd / "run.py").is_file():
            raise RuntimeError(f"Missing managed runtime for {product}: {python}")
        expected[python.resolve(), cwd.resolve()] = product
    audit = root / "audit"
    probe = root / "probe"
    audit.mkdir()
    probe.mkdir()
    with deny_proxy() as proxy:
        flags = chromium_arguments(proxy.server_address[1], ports)
        env.update(
            PYTHONPATH=str(TESTS),
            PYTHONNOUSERSITE="1",
            TP_FAMILY_AUDIT=str(probe),
            TP_FAMILY_BIND_PORTS=json.dumps(sorted(ports)),
            TP_FAMILY_CONNECT_PORTS=json.dumps(sorted(connect_ports)),
            TP_FAMILY_CHROMIUM=json.dumps(flags),
            TP_FAMILY_ROOT=str(root),
            TP_FAMILY_PYTHON=sys.executable,
        )
        if busy := family_ports & listening_pids().keys():
            raise RuntimeError(f"Family ports are already in use: {sorted(busy)}.")
        try:
            with TrialJob() as job:
                for (python, cwd), product in expected.items():
                    # Match the launcher and prove PYTHONPATH is honored before launch.
                    code = "import sys; assert 'local_network' in sys.modules\n"
                    if product == "hub":
                        code += SEED_HUB
                    job.run([str(python), "-B", "-u", "-c", code], cwd=cwd, env=env, timeout=60)
                prepared = {
                    (Path(boot["executable"]).resolve(), Path(boot["cwd"]).resolve())
                    for boot, _ in receipts(probe)
                }
                if prepared != expected.keys() or list(probe.glob("*.denied")):
                    raise RuntimeError(
                        "Could not confirm the Python guard in every selected runtime."
                    )
                if busy := family_ports & listening_pids().keys():
                    raise RuntimeError(f"Family ports are already in use: {sorted(busy)}.")
                env["TP_FAMILY_AUDIT"] = str(audit)
                pid = job.run(
                    [*command, *flags] if direct else command, cwd=root, env=env, timeout=timeout
                )
        finally:
            blocked = [
                f"Python PID {file.stem} ({file.read_text(encoding='utf-8').strip()})"
                for file in audit.glob("*.denied")
            ]
            if proxy.attempted.is_set():
                blocked.append("Chromium deny proxy")
            if (root / "external-open").exists():
                blocked.append("Electron shell.openExternal")
            if blocked:
                raise RuntimeError(
                    "The trial attempted network access outside its allowed local services: "
                    + ", ".join(blocked)
                )
            if busy := family_ports & listening_pids().keys():
                raise RuntimeError(f"Ports remained in use after the trial: {sorted(busy)}.")
        parent = pid if direct and not development else None
        return verify_backends(receipts(audit), expected, active, parent)


def measure():
    parser = argparse.ArgumentParser(prog="node desktop/tests/measure-family.cjs")
    package_arguments(parser)
    modes = {
        "hub": ["hub"],
        "reading": ["reading"],
        "gaming": ["gaming"],
        "suite": BASE_PRODUCTS,
        "full-suite": list(PORTS),
    }
    parser.add_argument("modes", nargs="*", metavar="MODE")
    args = parser.parse_intermixed_args()
    require_isolated_host(parser, args)
    selected = args.modes or list(modes)[:-1]
    if unknown := set(selected) - modes.keys():
        parser.error(f"Unknown modes: {sorted(unknown)}")
    node = shutil.which("node")
    if not node:
        parser.error("Node.js was not found on PATH.")
    with scratch(args.temp_root) as directory:
        exe = package_executable(args.executable, args.installer, args.sevenzip, directory)
        for repeat in range(1, 4):
            for index, mode in enumerate(selected):
                root = directory / f"{repeat}-{index}-{mode}"
                pids = run_trial(
                    root,
                    exe,
                    modes[mode],
                    [
                        node,
                        str(TESTS / "measure-family.cjs"),
                        "--isolated-measure",
                        str(exe),
                        mode,
                        str(repeat),
                    ],
                    timeout=420,
                )
                result = json.loads((root / "measurement.json").read_text(encoding="utf-8"))
                print(json.dumps({**result, "guardPids": pids}, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    measure()
