"""Verify room storage across desktop backend restarts with synthetic data."""

import argparse
import csv
import hashlib
import json
import os
import shutil
import socket
import sqlite3
import subprocess
import tempfile
import time
from contextlib import ExitStack, closing, contextmanager
from pathlib import Path
from urllib.request import ProxyHandler, Request, build_opener

HERE = Path(__file__).resolve().parent
LAUNCHER = (HERE.parent / "managed-server.py").read_text(encoding="utf-8-sig")
LOCAL_HTTP = build_opener(ProxyHandler({}))
EXCERPT = "The room remembers this passage."
CLIPPING = f"""Range (David Epstein)
- Your Highlight on page 12 | Location 120-122 | Added on Sunday, November 8, 2026 10:00:00 AM

{EXCERPT}
==========
"""


def check(ok, message):
    if not ok:
        raise AssertionError(message)


def manifest(directory):
    result = {}
    for path in directory.rglob("*"):
        if path.is_file():
            with path.open("rb") as stream:
                result[path.relative_to(directory)] = hashlib.file_digest(
                    stream, "sha256"
                ).hexdigest()
    return result


def api(port, path, data=None, method=None):
    origin = f"http://127.0.0.1:{port}"
    request = Request(
        origin + "/api/" + path,
        method=method,
        data=json.dumps(data).encode() if data is not None else None,
        headers={"Content-Type": "application/json", "Origin": origin, "X-Gaming-Room": "1"},
    )
    with LOCAL_HTTP.open(request, timeout=15) as response:
        return json.load(response)


@contextmanager
def server(payload, root, env):
    with socket.socket() as free:
        free.bind(("127.0.0.1", 0))
        port = free.getsockname()[1]
    profile = root / "User Profile"
    profile.mkdir(exist_ok=True)
    system = os.environ["SystemRoot"]
    isolated = {
        "SystemRoot": system,
        "WINDIR": system,
        "PATH": str(Path(system) / "System32"),
        "USERPROFILE": str(profile),
        "LOCALAPPDATA": str(profile),
        "APPDATA": str(profile),
        "TEMP": str(root),
        "TMP": str(root),
        "PROGRAMDATA": str(profile),
        "PYTHONUTF8": "1",
        "HTTP_PROXY": "http://127.0.0.1:1",
        "HTTPS_PROXY": "http://127.0.0.1:1",
        "GAMING_ROOM_PORT": str(port),
        "PORT": str(port),
        **env,
    }
    log = root / f"{payload.name}-{port}.log"
    with log.open("wb") as output:
        proc = subprocess.Popen(
            [payload / "python/python.exe", "-B", "-u", "-c", LAUNCHER, str(port)],
            cwd=payload / "app",
            env=isolated,
            stdin=subprocess.PIPE,
            stdout=output,
            stderr=subprocess.STDOUT,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        try:
            deadline = time.monotonic() + 75
            while time.monotonic() < deadline:
                if proc.poll() is not None:
                    raise RuntimeError(log.read_text(encoding="utf8", errors="replace"))
                if b"DESKTOP_READY" in log.read_bytes().splitlines():
                    break
                time.sleep(0.1)
            else:
                raise TimeoutError(f"{payload.name} startup: {log.read_text(errors='replace')}")
            check(api(port, "health")["status"] == "ok", "health check")
            yield port
        finally:
            proc.stdin.close()
            try:
                proc.wait(timeout=15)
            except subprocess.TimeoutExpired:
                proc.kill()
                proc.wait()
                raise
        check(proc.returncode == 0, f"{payload.name} exit code {proc.returncode}")


def pin_wal(db):
    # Keep an earlier snapshot open while the service writes, exits, and restarts.
    con = sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True)
    try:
        check(
            con.execute("pragma journal_mode").fetchone()[0] == "wal", "database is not in WAL mode"
        )
        con.execute("begin")
        con.execute("select count(*) from sqlite_master").fetchone()
        return con
    except BaseException:
        con.close()
        raise


def check_wal(db):
    size = db.with_suffix(".db-wal").stat().st_size
    check(size > 32, f"no committed WAL frames: {db}")
    return size


def verify_reading(payload, root):
    db = root / "Reading Room/app.db"
    incoming = root / "Selected incoming"
    library = root / "Calibre Library"
    incoming.mkdir()
    library.mkdir()
    catalog = library / "metadata.db"
    with closing(sqlite3.connect(catalog)) as con:
        con.executescript((HERE / "room-storage-calibre.sql").read_text(encoding="utf8"))
    catalog_before = manifest(library)
    env = {
        "APP_DB_PATH": str(db),
        "CALIBRE_LIBRARY_PATH": str(root / "Missing library"),
        "INCOMING_PATH": str(root / "Other incoming"),
        "CALIBREDB_PATH": str(root / "Missing calibre.exe"),
    }
    with ExitStack() as readers:
        with server(payload, root, env) as port:
            check(api(port, "books")["total"] == 0, "first launch must show an empty library")
            snapshot = readers.enter_context(closing(pin_wal(db)))
            paths = {"calibre_library_path": str(library), "incoming_path": str(incoming)}
            api(port, "system/paths", paths, "PUT")
            clips = api(port, "clippings/preview", {"text": CLIPPING})["items"]
            selection = {"clipping_id": clips[0]["id"], "book_id": 1}
            imported = api(
                port,
                "clippings/import",
                {"text": CLIPPING, "reader_id": 1, "selections": [selection]},
            )
            check(imported["imported"] == 1, "excerpt import failed")
            check(
                snapshot.execute("select count(*) from book_clippings").fetchone()[0] == 0,
                "snapshot changed",
            )
        size = check_wal(db)
        copied = root / "Imported Reading Room"
        subprocess.run(
            [
                payload / "python/python.exe",
                "-I",
                "-B",
                "-X",
                "utf8",
                payload.parent / "import-room-data.py",
                "reading",
                db,
                copied,
            ],
            cwd=root,
            check=True,
            timeout=30,
            creationflags=subprocess.CREATE_NO_WINDOW,
        )
        with server(payload, root, {**env, "APP_DB_PATH": str(copied / "app.db")}) as port:
            copied_clips = api(port, "books/1/clippings?reader_id=1")
            check(
                [clip["text"] for clip in copied_clips] == [EXCERPT],
                "WAL excerpt missing from imported profile",
            )
        with server(payload, root, env) as port:
            info = api(port, "system")
            check(
                all(info[key] == value for key, value in paths.items()),
                "library paths did not persist",
            )
            clips = api(port, "books/1/clippings?reader_id=1")
            check([clip["text"] for clip in clips] == [EXCERPT], "excerpt did not persist")
    check(manifest(library) == catalog_before, "external Calibre catalog changed")
    return {
        "wal_bytes": size,
        "clippings_after_restart": len(clips),
        "clippings_after_import": len(copied_clips),
        "saved_paths": len(paths),
    }


def verify_gaming(payload, root):
    profile = root / "Gaming Room"
    profile.mkdir()
    db = profile / "app.db"
    env = {
        "GAMING_ROOM_APP_DB_PATH": str(db),
        "GAMING_ROOM_CACHE_DIR": str(profile / "cache"),
        "GAMING_ROOM_BACKUPS_DIR": str(profile / "backups"),
        "GAMING_ROOM_SCHEDULER_ENABLED": "false",
        "GAMING_ROOM_TRACKER_ENABLED": "false",
        "GAMING_ROOM_STEAM_ROOT": str(profile / "Steam"),
        "GAMING_ROOM_STEAM_ACCOUNT_ID": "1",
    }
    with ExitStack() as readers:
        with server(payload, root, env) as port:
            snapshot = readers.enter_context(closing(pin_wal(db)))
            results = api(port, "catalog/search?q=Mario&sources=offline")
            matches = [
                i for group in results["groups"] for i in group["items"] if i["source"] == "offline"
            ]
            check(
                matches and matches[0]["external_ids"]["wikidata"],
                "bundled offline catalog returned no matches",
            )
            title = matches[0]["title"]
            game = api(port, "games", {"title": title, "platform": "pc"})
            check(
                snapshot.execute("select count(*) from game").fetchone()[0] == 0, "snapshot changed"
            )
        size = check_wal(db)
        with server(payload, root, env) as port:
            saved = api(port, f"games/{game['id']}")
            check(saved["title"] == title and saved["id"] == game["id"], "game did not persist")
    return {"wal_bytes": size, "offline_matches": len(matches), "game_after_restart": title}


@contextmanager
def protect_installation(install, enabled):
    if not enabled:
        yield
        return
    account = subprocess.check_output(
        ["whoami", "/user", "/fo", "csv", "/nh"], text=True, errors="replace"
    ).strip()
    sid = "*" + next(csv.reader([account]))[1]
    # Only the disposable installation receives this inherited ACE. Keep WRITE_DAC so the
    # owner can remove the test's rule on exit without administrator privileges.
    try:
        subprocess.run(
            ["icacls", install, "/deny", sid + ":(OI)(CI)(WD,AD,WEA,WA,DE,DC)", "/q"],
            stdout=subprocess.DEVNULL,
            check=True,
        )
        nested = next(install.glob("*/app/run.py"))
        for path, mode in [(install / "write probe", "xb"), (nested, "r+b")]:
            try:
                with path.open(mode):
                    pass
            except PermissionError:
                continue
            raise AssertionError(f"write access still available: {path}")
        yield
    finally:
        subprocess.run(
            ["icacls", install, "/remove:d", sid, "/q"], stdout=subprocess.DEVNULL, check=True
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("resources", type=Path, help="win-unpacked/resources from the family build")
    parser.add_argument(
        "--temp-root", type=Path, required=True, help="existing scratch directory on X:"
    )
    parser.add_argument(
        "--products", nargs="+", choices=["reading", "gaming"], default=["reading", "gaming"]
    )
    parser.add_argument(
        "--read-only-acl",
        action="store_true",
        help="deny writes to the disposable installation using a Windows ACL",
    )
    args = parser.parse_args()
    with tempfile.TemporaryDirectory(dir=args.temp_root, prefix="Room storage ") as temp:
        root = Path(temp)
        install = root / "Installed Program"
        install.mkdir()
        if "reading" in args.products:
            shutil.copy2(args.resources / "import-room-data.py", install)
        for product in args.products:
            shutil.copytree(args.resources / product, install / product)
        with protect_installation(install, args.read_only_acl):
            for product in args.products:
                verify = {"reading": verify_reading, "gaming": verify_gaming}[product]
                payload = install / product
                before = manifest(payload)
                result = verify(payload, root)
                check(before == manifest(payload), f"{product} installer resources changed")
                print(
                    json.dumps(
                        {
                            "product": product,
                            "read_only_acl": args.read_only_acl,
                            "unchanged_files": len(before),
                            **result,
                        }
                    ),
                    flush=True,
                )


if __name__ == "__main__":
    main()
