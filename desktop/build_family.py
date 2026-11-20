"""Assemble three pinned Windows products, the selective installer and the portable directory."""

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
PRODUCTS = ("hub", "reading", "gaming")


def run(*args, cwd, capture=False):
    print(">", *args, flush=True)
    result = subprocess.run(
        args, cwd=cwd, check=True, text=True, stdout=subprocess.PIPE if capture else None
    )
    return result.stdout.strip() if capture else None


def archive(repo, revision, dest, paths):
    if not re.fullmatch(r"[0-9a-f]{40}", revision):
        raise ValueError(f"Expected a full commit SHA for {repo}: {revision}")
    try:
        run("git", "cat-file", "-e", revision + "^{commit}", cwd=repo)
    except (FileNotFoundError, subprocess.CalledProcessError) as error:
        raise RuntimeError(f"Missing checkout or commit: {repo} @ {revision}") from error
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
    paths = ["run.py", "app", "core", "frontend", "pyproject.toml"]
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


def package(stage, args):
    revision = run("git", "rev-parse", "HEAD", cwd=ROOT, capture=True)
    snapshot = stage / "source"
    archive(ROOT, revision, snapshot, ["desktop"])
    shell = snapshot / "desktop"
    config = json.loads((shell / "package.json").read_text(encoding="utf-8"))
    version = config["version"]
    release = args.output or Path(f"X:/releases/TomorrowPath/{version}-{revision[:7]}")
    release = release.resolve()
    if release.exists():
        raise FileExistsError(f"Use a new release directory: {release}")
    lock = json.loads((shell / "rooms.lock.json").read_text(encoding="utf-8"))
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
    for product in PRODUCTS:
        repo = (
            ROOT
            if product == "hub"
            else getattr(args, product + "_repo") or ROOT.parent / lock[product]["repository"]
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
        manifest["products"][product] = details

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
    for product in PRODUCTS:
        source = stage / product
        dest = portable if product == "hub" else portable / product
        dest.mkdir(exist_ok=True)
        for subtree in source.iterdir():
            subtree.rename(dest / subtree.name)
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
    options = parser.parse_args()
    TMP.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=TMP, prefix="family-build-") as work:
        package(Path(work), options)
