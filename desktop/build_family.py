"""Assemble the selective Windows installer and the portable directory."""

import argparse
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
import zipfile
from pathlib import Path

DESKTOP = Path(__file__).resolve().parent
ROOT = DESKTOP.parent
TMP = Path("X:/dev-tmp/tomorrow-path")
NPM = "npm.cmd"
UV = shutil.which("uv")
BASE_PRODUCTS = ("hub", "reading", "gaming")
# The installer offers those pinned in rooms.lock.json; --portable-room adds others to the portable.
EXTRA_ROOMS = ("watch", "social", "content", "finance")
COMMIT_SHA = re.compile(r"[0-9a-f]{40}(?:[0-9a-f]{24})?")
# rooms.js lists a room only when these exist; a payload without one vanishes from the tray.
ROOM_ENTRY_FILES = ("app/run.py", "python/python.exe", "app/frontend/dist/index.html")
# Written only in a win-unpacked that carries extra rooms, never in the installer. rooms.js reads it
# to give that shell its own profile, so it can run next to an installed TomorrowPath.
PORTABLE_MARKER = "portable-shell.txt"


def run(*args, cwd, capture=False):
    print(">", *args, flush=True)
    result = subprocess.run(
        args, cwd=cwd, check=True, text=True, stdout=subprocess.PIPE if capture else None
    )
    return result.stdout.strip() if capture else None


def archive(repo, revision, dest, paths):
    if not COMMIT_SHA.fullmatch(revision):
        raise ValueError(f"Expected a full commit SHA for {repo}: {revision}")
    try:
        commit = run("git", "rev-parse", "--verify", revision + "^{commit}", cwd=repo, capture=True)
    except (FileNotFoundError, subprocess.CalledProcessError) as error:
        raise RuntimeError(f"Missing checkout or commit: {repo} @ {revision}") from error
    if commit != revision:
        raise ValueError(
            f"Expected the exact commit SHA for {repo}: {revision} (resolved to {commit})"
        )
    dest.mkdir()
    zipped = dest / "source.zip"
    run("git", "archive", "--format=zip", f"--output={zipped}", revision, "--", *paths, cwd=repo)
    with zipfile.ZipFile(zipped) as source:
        source.extractall(dest)
    zipped.unlink()


def python_home(stage, supplied):
    if supplied:
        candidates = [supplied]
    else:
        candidates = list((DESKTOP / "build/uvpython").glob("cpython-3.12*-windows-x86_64-none"))
        if not candidates:
            os.environ["UV_PYTHON_INSTALL_DIR"] = str(stage / "managed")
            run(UV, "python", "install", "3.12", cwd=stage)
            candidates = list((stage / "managed").glob("cpython-3.12*-windows-x86_64-none"))
    home = candidates[0].resolve()
    run(
        home / "python.exe",
        "-I",
        "-B",
        "-c",
        "import struct,sys; assert sys.version_info[:2]==(3,12) and struct.calcsize('P')==8",
        cwd=stage,
    )
    return home


def make_product(product, repo, revision, source, target, home):
    paths = ["run.py", "app", "frontend", "pyproject.toml"]
    if product in BASE_PRODUCTS:
        paths.append("core")
    if product != "reading":
        paths.append("uv.lock")
    else:
        paths.append("requirements-win-py312.lock")
    if product == "hub":
        paths.extend(["mcp_server", "scripts/backup.py", "scripts/__init__.py"])
    # Gaming type-checks its frontend tests during the production build.
    fixtures = ["tests/fixtures/catalog/links.json"] if product == "gaming" else []
    archive(repo, revision, source, paths + fixtures)
    frontend = source / "frontend"
    run(NPM, "ci", "--prefer-offline", "--no-audit", "--no-fund", cwd=frontend)
    run(NPM, "run", "build", cwd=frontend)
    app = target / "app"
    app.mkdir(parents=True)
    for name in paths:
        item = source / name
        if name == "frontend":
            shutil.copytree(frontend / "dist", app / "frontend/dist")
        elif name in {"uv.lock", "requirements-win-py312.lock"}:
            continue
        elif item.is_dir():
            for file in item.rglob("*"):
                if file.is_file() and (
                    file.suffix in {".py", ".sql", ".json"}
                    or (
                        product == "gaming"
                        and file.relative_to(source).as_posix() == "core/catalog/wikidata.sqlite3"
                    )
                ):
                    dest = app / file.relative_to(source)
                    dest.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(file, dest)
        else:
            dest = app / name
            dest.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(item, dest)
    runtime = target / "python"
    # Only the resolved lock may supply third-party packages or console entry points.
    shutil.copytree(
        home,
        runtime,
        ignore=shutil.ignore_patterns("site-packages", "Scripts", "__pycache__", "*.pyc"),
    )
    (runtime / "Lib/site-packages").mkdir()
    lock = source / "requirements-win-py312.lock"
    if product != "reading":
        lock = source / "production.txt"
        run(
            UV,
            "export",
            "--frozen",
            "--no-dev",
            "--no-emit-project",
            "--output-file",
            lock,
            "--quiet",
            cwd=source,
        )
    run(
        UV,
        "pip",
        "install",
        "--python",
        runtime / "python.exe",
        "--break-system-packages",
        "--require-hashes",
        "-r",
        lock,
        cwd=source,
    )
    version = run(runtime / "python.exe", "-I", "-B", "--version", cwd=source, capture=True)
    deps = run(UV, "pip", "freeze", "--python", runtime / "python.exe", cwd=source, capture=True)
    return {"commit": revision, "python": version, "dependencies": deps.splitlines()}


def installer_products(lock):
    """Products of the installer, in menu order: the hub and every room pinned in the lock."""
    missing = [room for room in BASE_PRODUCTS[1:] if room not in lock]
    unknown = sorted(set(lock) - {*BASE_PRODUCTS[1:], *EXTRA_ROOMS})
    if missing or unknown:
        raise ValueError(f"Fix rooms.lock.json: missing {missing}, unknown {unknown}")
    for room, pin in lock.items():
        if not pin.get("repository") or not COMMIT_SHA.fullmatch(pin.get("commit", "")):
            raise ValueError(f"Fix rooms.lock.json: {room} needs a repository and a full SHA")
    return (*BASE_PRODUCTS, *(room for room in EXTRA_ROOMS if room in lock))


def check_shell(shell, products):
    """Stop before the long build when this shell could not install or open a selected product."""
    script = (shell / "family.nsh").read_text(encoding="utf-8-sig")
    launcher = (shell / "rooms.js").read_text(encoding="utf-8-sig")
    for product in products:
        if (
            f"!insertmacro ${{each}} {product} " not in script
            or f"\n  {product}: {{ name:" not in launcher
            or not (shell / f"icons/{product}.ico").is_file()
        ):
            raise RuntimeError(
                f"Commit desktop/ first: family.nsh, rooms.js or icons/ does not know {product}"
            )


def portable_room_pins(entries):
    pins = {}
    for entry in entries:
        room, _, revision = entry.partition("=")
        if room not in EXTRA_ROOMS or not COMMIT_SHA.fullmatch(revision):
            raise ValueError(
                f"Use --portable-room ID=COMMIT with {', '.join(EXTRA_ROOMS)} and a full SHA"
            )
        if room in pins:
            raise ValueError(f"Choose only one commit for {room}")
        pins[room] = revision
    return {room: pins[room] for room in EXTRA_ROOMS if room in pins}


def room_payload_identity(directory):
    """Size and SHA-256 of a room payload, from its sorted relative paths and file contents."""
    missing = [name for name in ROOM_ENTRY_FILES if not (directory / name).is_file()]
    if missing:
        raise RuntimeError(f"Incomplete room payload {directory.name}: missing {missing}")
    files = {
        file.relative_to(directory).as_posix(): file
        for file in directory.rglob("*")
        if file.is_file()
    }
    digest = hashlib.sha256()
    size = 0
    for name in sorted(files):
        # Read in blocks: the build also runs on Python 3.10, which has no hashlib.file_digest.
        content = hashlib.sha256()
        with files[name].open("rb") as stream:
            for block in iter(lambda: stream.read(1024 * 1024), b""):
                content.update(block)
                size += len(block)
        digest.update(name.encode() + b"\0" + content.digest())
    return {"installedBytes": size, "sha256": digest.hexdigest()}


def package(stage, args):
    revision = run("git", "rev-parse", "HEAD", cwd=ROOT, capture=True)
    snapshot = stage / "source"
    archive(ROOT, revision, snapshot, ["desktop"])
    shell = snapshot / "desktop"
    lock = json.loads((shell / "rooms.lock.json").read_text(encoding="utf-8"))
    products = installer_products(lock)
    repeated = sorted(set(args.portable_rooms) & set(products))
    if repeated:
        raise ValueError(f"Already in the installer by rooms.lock.json: {', '.join(repeated)}")
    extra_rooms = [room for room in (*products, *args.portable_rooms) if room in EXTRA_ROOMS]
    print("Installer products:", ", ".join(products), flush=True)
    # The shell comes from HEAD, not from the working tree that runs this script.
    check_shell(shell, products)
    if extra_rooms and PORTABLE_MARKER not in (shell / "rooms.js").read_text(encoding="utf-8"):
        raise RuntimeError(
            f"Commit desktop/ first: the launcher at {revision[:7]} does not open portable rooms"
        )
    config = json.loads((shell / "package.json").read_text(encoding="utf-8"))
    version = config["version"]
    release = args.output or Path(f"X:/releases/TomorrowPath/{version}-{revision[:7]}")
    release = release.resolve()
    if release.exists():
        raise FileExistsError(f"Use a new release directory: {release}")
    node_lock = json.loads((shell / "package-lock.json").read_text(encoding="utf-8"))
    builder_version = node_lock["packages"]["node_modules/electron-builder"]["version"]
    installed_builder = DESKTOP / "node_modules/electron-builder/package.json"
    if (
        not installed_builder.is_file()
        or json.loads(installed_builder.read_text(encoding="utf-8"))["version"] != builder_version
    ):
        raise RuntimeError(f"Run npm ci in desktop to install electron-builder {builder_version}")
    home = python_home(stage, args.python_home)
    payloads = stage / "payloads"
    payloads.mkdir()
    os.environ.update(FAMILY_PAYLOADS=str(payloads), TEMP=str(stage), TMP=str(stage))
    os.environ["PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD"] = "1"
    os.environ["UV_LINK_MODE"] = "copy"
    os.environ.pop("VIRTUAL_ENV", None)
    electron = config["devDependencies"]["electron"]
    manifest = {
        "version": version,
        "electron": electron,
        "electronBuilder": builder_version,
        "products": {},
    }
    for product in products:
        repo = (
            ROOT
            if product == "hub"
            else getattr(args, product + "_repo", None) or ROOT.parent / lock[product]["repository"]
        )
        sha = revision if product == "hub" else lock[product]["commit"]
        target = stage / product
        details = make_product(product, repo, sha, stage / (product + "-source"), target, home)
        payload = payloads / f"{product}.zip"
        size = 0
        with zipfile.ZipFile(payload, "w", zipfile.ZIP_DEFLATED, compresslevel=6) as zipped:
            for file in sorted(target.rglob("*")):
                if file.is_file():
                    zipped.write(file, file.relative_to(target).as_posix())
                    size += file.stat().st_size
        details.update(installedBytes=size, payloadBytes=payload.stat().st_size)
        if product in EXTRA_ROOMS:
            details.update(room_payload_identity(target))
        manifest["products"][product] = details

    if args.portable_rooms:
        manifest["portableRooms"] = {}
        for product, sha in args.portable_rooms.items():
            target = stage / product
            repo = ROOT.parent / f"{product}-room"
            details = make_product(product, repo, sha, stage / f"{product}-source", target, home)
            details.update(room_payload_identity(target))
            manifest["portableRooms"][product] = details

    output = stage / "output"
    builder = DESKTOP / "node_modules/.bin/electron-builder.cmd"
    run(
        builder,
        "--win",
        "nsis",
        "--x64",
        f"--config.electronVersion={electron}",
        "--config.npmRebuild=false",
        f"--config.directories.output={output}",
        cwd=shell,
    )
    unpacked = output / "win-unpacked"
    manifest["shellInstalledBytes"] = sum(
        file.stat().st_size for file in unpacked.rglob("*") if file.is_file()
    )
    portable = unpacked / "resources"
    for product in (*products, *args.portable_rooms):
        source = stage / product
        dest = portable if product == "hub" else portable / product
        dest.mkdir(exist_ok=True)
        for subtree in source.iterdir():
            subtree.rename(dest / subtree.name)
    if extra_rooms:
        (portable / PORTABLE_MARKER).write_text(
            "Este portátil leva salas e usa o perfil tomorrowpath-desktop-portable.\n",
            encoding="utf-8",
        )
    setup = output / f"TomorrowPath Setup {version}.exe"
    digest = hashlib.sha256()
    with setup.open("rb") as stream:
        for block in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(block)
        manifest["installer"] = {
            "file": setup.name,
            "bytes": setup.stat().st_size,
            "sha256": digest.hexdigest(),
        }
    (output / "release.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
    published = stage / "release"
    published.mkdir()
    for file in [
        setup,
        setup.with_suffix(".exe.blockmap"),
        output / "release.json",
        output / "win-unpacked",
    ]:
        file.rename(published / file.name)
    release.parent.mkdir(parents=True, exist_ok=True)
    shutil.move(str(published), str(release))
    print(release)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    for argument in ("reading-repo", "gaming-repo", "output", "python-home"):
        parser.add_argument("--" + argument, type=Path)
    parser.add_argument(
        "--portable-room",
        metavar="ID=COMMIT",
        action="append",
        default=[],
        help=f"add a pinned room to win-unpacked ({', '.join(EXTRA_ROOMS)})",
    )
    options = parser.parse_args()
    try:
        options.portable_rooms = portable_room_pins(options.portable_room)
    except ValueError as error:
        parser.error(str(error))
    TMP.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TMP, prefix="family-build-") as work:
        package(Path(work), options)
