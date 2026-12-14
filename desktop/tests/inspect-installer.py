"""Compare the offline payloads embedded in an NSIS installer with its portable release."""

import argparse
import json
import os
import subprocess
import sys
import tempfile
import zipfile
import zlib
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from build_family import PORTABLE_MARKER, PORTABLE_ROOMS, room_payload_identity  # noqa: E402


def verify(release, sevenzip, temporary):
    manifest = json.loads((release / "release.json").read_text(encoding="utf-8"))
    setup = release / manifest["installer"]["file"]
    resources = release / "win-unpacked/resources"
    embedded = Path(temporary)
    names = ["app-64.7z", "hub.zip", "reading.zip", "gaming.zip"]
    components = ("hub", "reading", "gaming")
    if set(manifest["products"]) != set(components):
        raise RuntimeError("Wrong selectable products in release.json")
    entries = subprocess.check_output([sevenzip, "l", "-slt", setup], encoding="utf-8")
    prefix = "Path = $PLUGINSDIR\\"
    payloads = {
        line.removeprefix(prefix)
        for line in entries.splitlines()
        if line.startswith(prefix) and line.endswith(".zip")
    }
    if payloads != set(names[1:]):
        raise RuntimeError(f"Wrong selectable payloads: {payloads}")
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
    shell_files = {
        line[7:].replace("\\", "/") for line in shell.splitlines() if line.startswith("Path = ")
    }
    required = {
        "TomorrowPath.exe",
        "resources/app.asar",
        "resources/import-room-data.py",
        *(f"resources/icons/{id}.ico" for id in ("hub", "reading", "gaming")),
    }
    if not required.issubset(shell_files):
        raise RuntimeError(f"Missing shell resources: {required - shell_files}")
    payload_dirs = ("app", "python", "reading", "gaming", "watch", "social", "content", "finance")
    payload_prefixes = tuple(f"resources/{part}/" for part in payload_dirs)
    if any(file.startswith(payload_prefixes) for file in shell_files):
        raise RuntimeError("Optional product inside the common shell")
    if f"resources/{PORTABLE_MARKER}" in shell_files:
        raise RuntimeError("Portable profile marker inside the installer")
    portable_rooms = manifest.get("portableRooms", {})
    mounted_rooms = {id for id in PORTABLE_ROOMS if (resources / id).exists()}
    if mounted_rooms != set(portable_rooms):
        raise RuntimeError(f"Portable rooms differ from release.json: {mounted_rooms}")
    if (resources / PORTABLE_MARKER).is_file() != bool(portable_rooms):
        raise RuntimeError("The portable profile marker must exist only beside portable rooms")
    for id, details in portable_rooms.items():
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
                with file.open("rb") as stream:
                    crc = 0
                    for data in iter(lambda: stream.read(1024 * 1024), b""):
                        crc = zlib.crc32(data, crc)
                if crc != info.CRC or file.stat().st_size != info.file_size:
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
