"""Compare the offline payloads embedded in an NSIS installer with its portable release."""

import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
import zipfile
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_family import (  # noqa: E402
    BASE_PRODUCTS,
    COMMIT_SHA,
    EXTRA_ROOMS,
    PORTABLE_MARKER,
    ROOT,
    room_payload_identity,
)


def crc32(file):
    crc = 0
    with file.open("rb") as stream:
        for data in iter(lambda: stream.read(1024 * 1024), b""):
            crc = zlib.crc32(data, crc)
    return crc


def verify(release, sevenzip, temporary, repository=ROOT):
    manifest = json.loads((release / "release.json").read_text(encoding="utf-8"))
    setup = release / manifest["installer"]["file"]
    digest = hashlib.sha256()
    with setup.open("rb") as stream:
        for data in iter(lambda: stream.read(1024 * 1024), b""):
            digest.update(data)
    if digest.hexdigest() != manifest["installer"]["sha256"]:
        raise RuntimeError(f"Wrong installer sha256: {digest.hexdigest()}")
    unpacked = release / "win-unpacked"
    resources = unpacked / "resources"
    embedded = Path(temporary)
    components = tuple(manifest["products"])
    if not set(BASE_PRODUCTS) <= set(components) <= {*BASE_PRODUCTS, *EXTRA_ROOMS}:
        raise RuntimeError(f"Wrong selectable products in release.json: {components}")
    names = ["app-64.7z", *(id + ".zip" for id in components)]
    entries = subprocess.check_output([sevenzip, "l", "-slt", setup], encoding="utf-8")
    prefix = "Path = $PLUGINSDIR\\"
    payloads = {
        line.removeprefix(prefix)
        for line in entries.splitlines()
        if line.startswith(prefix) and line.endswith(".zip")
    }
    if payloads != set(names[1:]):
        raise RuntimeError(f"Wrong selectable payloads: {payloads}")
    revision = manifest["products"]["hub"]["commit"]
    if not COMMIT_SHA.fullmatch(revision):
        raise RuntimeError(f"The release needs a full commit SHA: {revision}")
    # The pins of the release commit; the working tree may already point to newer rooms.
    lock = json.loads(
        subprocess.check_output(
            ["git", "show", revision + ":desktop/rooms.lock.json"], cwd=repository, encoding="utf-8"
        )
    )
    pinned = {id: pin["commit"] for id, pin in lock.items()}
    built = {id: manifest["products"][id]["commit"] for id in components if id != "hub"}
    if built != pinned:
        raise RuntimeError(f"Rooms differ from rooms.lock.json at {revision}: {built}")
    subprocess.run(
        [
            sevenzip,
            "e",
            "-y",
            "-bso0",
            "-o" + temporary,
            setup,
            *["$PLUGINSDIR\\" + name for name in names],
        ],
        check=True,
    )
    shell = subprocess.check_output([sevenzip, "l", "-slt", embedded / names[0]], encoding="utf-8")
    # Path, size and CRC of each file, without the folders. An empty file has no CRC.
    shell_files = {}
    for entry in shell.split("----------", 1)[1].strip().split("\n\n"):
        fields = dict(line.partition(" = ")[::2] for line in entry.splitlines())
        if not fields["Attributes"].startswith("D"):
            name = fields["Path"].replace("\\", "/")
            shell_files[name] = (int(fields["Size"]), int(fields["CRC"] or "0", 16))
    required = {
        "TomorrowPath.exe",
        "resources/app.asar",
        "resources/import-room-data.py",
        *(f"resources/icons/{id}.ico" for id in components),
    }
    if not required.issubset(shell_files):
        raise RuntimeError(f"Missing shell resources: {required - shell_files}")
    payload_dirs = ("app", "python", *BASE_PRODUCTS[1:], *EXTRA_ROOMS)
    payload_prefixes = tuple(f"resources/{part}/" for part in payload_dirs)
    if any(file.startswith(payload_prefixes) for file in shell_files):
        raise RuntimeError("Optional product inside the common shell")
    if f"resources/{PORTABLE_MARKER}" in shell_files:
        raise RuntimeError("Portable profile marker inside the installer")
    subprocess.run([sevenzip, "t", "-bso0", embedded / names[0]], check=True)
    portable_shell = {
        name: (file.stat().st_size, crc32(file))
        for file in unpacked.rglob("*")
        if file.is_file()
        and not (name := file.relative_to(unpacked).as_posix()).startswith(payload_prefixes)
        and name != f"resources/{PORTABLE_MARKER}"
    }
    if portable_shell != shell_files:
        different = sorted({name for name, _ in portable_shell.items() ^ shell_files.items()})
        raise RuntimeError(f"Installer and portable shells differ: {different}")
    print(f"shell: {len(shell_files)} files match the portable", flush=True)
    portable_rooms = manifest.get("portableRooms", {})
    extra_rooms = {id: manifest["products"][id] for id in components if id in EXTRA_ROOMS}
    if set(extra_rooms) & set(portable_rooms):
        raise RuntimeError("A room is both in the installer and in portableRooms")
    extra_rooms.update(portable_rooms)
    mounted_rooms = {id for id in EXTRA_ROOMS if (resources / id).exists()}
    if mounted_rooms != set(extra_rooms):
        raise RuntimeError(f"Portable rooms differ from release.json: {mounted_rooms}")
    if (resources / PORTABLE_MARKER).is_file() != bool(extra_rooms):
        raise RuntimeError("The portable profile marker must exist only beside the extra rooms")
    for id, details in extra_rooms.items():
        # Also fails when one of the files the launcher requires is missing.
        for key, value in room_payload_identity(resources / id).items():
            if details[key] != value:
                raise RuntimeError(f"Wrong portable {key} for {id}: {value}")
        print(f"{id}: portable commit {details['commit']} sha256 {details['sha256']}", flush=True)
    for id in components:
        directory = resources if id == "hub" else resources / id
        payload = embedded / (id + ".zip")
        details = manifest["products"][id]
        if payload.stat().st_size != details["payloadBytes"]:
            raise RuntimeError(f"Wrong embedded length for {id}")
        with zipfile.ZipFile(payload) as archive:
            files = set(archive.namelist())
            installed = {
                file.relative_to(directory).as_posix()
                for tree in ("app", "python")
                for file in (directory / tree).rglob("*")
                if file.is_file()
            }
            if installed != files:
                raise RuntimeError(
                    f"Installer and portable file sets differ for {id}: {installed ^ files}"
                )
            for info in archive.infolist():
                file = directory / info.filename
                if info.filename.startswith("app/") and (
                    file.suffix.lower()
                    in {".db", ".sqlite", ".sqlite3", ".epub", ".mobi", ".rom", ".sav"}
                    or file.name == ".env"
                ):
                    if (id, info.filename) != ("gaming", "app/core/catalog/wikidata.sqlite3"):
                        raise RuntimeError(f"Unexpected user content: {id}/{info.filename}")
                if crc32(file) != info.CRC or file.stat().st_size != info.file_size:
                    raise RuntimeError(f"Wrong portable content for {id}/{info.filename}")
            corrupt = archive.testzip()
            if corrupt:
                raise RuntimeError(f"Corrupt installer entry: {corrupt}")
            print(f"{id}: {len(files)} files match the portable product", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("release", type=Path)
    parser.add_argument(
        "--sevenzip", default=str(Path(os.environ["ProgramFiles"]) / "7-Zip/7z.exe")
    )
    parser.add_argument("--temp-root", default="X:/dev-tmp/tomorrow-path", type=Path)
    args = parser.parse_args()
    args.temp_root.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=args.temp_root, prefix="family-inspection-") as temp:
        verify(args.release.resolve(), args.sevenzip, temp)
