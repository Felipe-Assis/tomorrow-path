import json
import re
import subprocess
import zipfile
from types import SimpleNamespace

import pytest

from desktop import build_family
from desktop.build_family import (
    BASE_PRODUCTS,
    DESKTOP,
    EXTRA_ROOMS,
    PORTABLE_MARKER,
    ROOM_ENTRY_FILES,
    archive,
    check_shell,
    installer_products,
    portable_room_pins,
    room_payload_identity,
)


def test_room_payload_identity_follows_content_and_requires_launcher_files(tmp_path):
    def payload(name):
        room = tmp_path / name / "watch"
        for file in ROOM_ENTRY_FILES:
            (room / file).parent.mkdir(parents=True, exist_ok=True)
            (room / file).write_bytes(b"synthetic")
        return room

    first, second = payload("first"), payload("second")
    identity = room_payload_identity(first)
    assert identity["installedBytes"] == 9 * len(ROOM_ENTRY_FILES)
    assert room_payload_identity(second) == identity

    # Same size, other content: the byte count alone would not notice.
    (second / "app/run.py").write_bytes(b"SYNTHETIC")
    changed = room_payload_identity(second)
    assert changed["installedBytes"] == identity["installedBytes"]
    assert changed["sha256"] != identity["sha256"]

    (first / "app/run.py").rename(first / "app/main.py")
    with pytest.raises(RuntimeError, match="app/run.py"):
        room_payload_identity(first)


def test_portable_rooms_follow_one_order_and_the_launcher_knows_the_marker():
    sha = "a" * 40
    pins = portable_room_pins([f"finance={sha}", f"watch={sha}"])
    assert list(pins) == ["watch", "finance"]
    assert f'"{PORTABLE_MARKER}"' in (DESKTOP / "rooms.js").read_text(encoding="utf-8")


def pins(*rooms):
    # Finance uses a SHA-256 repository.
    return {
        room: {"repository": f"{room}-room", "commit": "a" * (64 if room == "finance" else 40)}
        for room in rooms
    }


def test_installer_offers_the_hub_and_every_pinned_room():
    assert installer_products(pins("reading", "gaming")) == BASE_PRODUCTS
    everything = installer_products(pins("finance", "watch", "gaming", "reading"))
    assert everything == (*BASE_PRODUCTS, "watch", "finance")
    current = json.loads((DESKTOP / "rooms.lock.json").read_text(encoding="utf-8"))
    assert set(installer_products(current)) == {"hub", *current}

    short = pins("reading", "gaming", "watch")
    short["watch"]["commit"] = "a" * 7
    for lock in (pins("reading", "watch"), pins("reading", "gaming", "music"), short):
        with pytest.raises(ValueError, match="rooms.lock.json"):
            installer_products(lock)


def test_script_launcher_and_icons_describe_the_same_products(tmp_path):
    check_shell(DESKTOP, (*BASE_PRODUCTS, *EXTRA_ROOMS))
    script = (DESKTOP / "family.nsh").read_text(encoding="utf-8-sig")
    rows = re.findall(r'!insertmacro \$\{each\} (\w+) "([^"]+)" (\d+) "([^"]+)"', script)
    # products.ini of existing installations stores these bits.
    assert {id: int(bit) for id, _, bit, _ in rows} == {
        "reading": 1,
        "gaming": 2,
        "hub": 4,
        "watch": 8,
        "social": 16,
        "content": 32,
        "finance": 64,
    }
    launcher = (DESKTOP / "rooms.js").read_text(encoding="utf-8")
    for id, title, _, folder in rows:
        assert f'{id}: {{ name: "{title}"' in launcher
        assert folder == "$INSTDIR\\resources" + ("" if id == "hub" else f"\\{id}")

    (tmp_path / "family.nsh").write_text(script.replace("} watch ", "} other "), encoding="utf-8")
    (tmp_path / "rooms.js").write_text(launcher, encoding="utf-8")
    with pytest.raises(RuntimeError, match="does not know watch"):
        check_shell(tmp_path, ("watch",))


@pytest.mark.parametrize(
    ("locked", "portable"),
    [((), ()), (("watch", "finance"), ()), ((), ("watch",)), (("finance",), ("watch",))],
)
def test_release_manifest_separates_installer_and_portable_rooms(
    tmp_path, monkeypatch, locked, portable
):
    """Run package() with synthetic products instead of npm, uv and electron-builder."""
    desktop = tmp_path / "repo/desktop"
    builder = desktop / "node_modules/electron-builder/package.json"
    builder.parent.mkdir(parents=True)
    builder.write_text('{"version": "1.0.0"}', encoding="utf-8")
    stage = tmp_path / "stage"
    stage.mkdir()
    embedded = {}

    def fake_archive(_repo, _revision, snapshot, _paths):
        shell = snapshot / "desktop"
        (shell / "icons").mkdir(parents=True)
        for name in ("family.nsh", "rooms.js", "package.json"):
            (shell / name).write_bytes((DESKTOP / name).read_bytes())
        for product in (*BASE_PRODUCTS, *EXTRA_ROOMS):
            (shell / f"icons/{product}.ico").touch()
        lock = pins("reading", "gaming", *locked)
        (shell / "rooms.lock.json").write_text(json.dumps(lock), encoding="utf-8")
        node = {"packages": {"node_modules/electron-builder": {"version": "1.0.0"}}}
        (shell / "package-lock.json").write_text(json.dumps(node), encoding="utf-8")

    def fake_product(product, _repo, revision, _source, target, _home):
        for name in ROOM_ENTRY_FILES:
            (target / name).parent.mkdir(parents=True, exist_ok=True)
            (target / name).write_text(product, encoding="utf-8")
        return {"commit": revision}

    def fake_run(*args, cwd, capture=False):
        if args[0] == "git":
            return "b" * 40
        for payload in (stage / "payloads").iterdir():
            with zipfile.ZipFile(payload) as zipped:
                embedded[payload.stem] = set(zipped.namelist())
        version = json.loads((cwd / "package.json").read_text(encoding="utf-8"))["version"]
        (stage / "output/win-unpacked/resources").mkdir(parents=True)
        for suffix in ("exe", "exe.blockmap"):
            (stage / f"output/TomorrowPath Setup {version}.{suffix}").write_bytes(b"setup")

    for name in (
        "FAMILY_PAYLOADS",
        "TEMP",
        "TMP",
        "PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD",
        "UV_LINK_MODE",
        "VIRTUAL_ENV",
    ):
        monkeypatch.setenv(name, "restored after the test")
    monkeypatch.setattr(build_family, "DESKTOP", desktop)
    monkeypatch.setattr(build_family, "ROOT", desktop.parent)
    monkeypatch.setattr(build_family, "archive", fake_archive)
    monkeypatch.setattr(build_family, "make_product", fake_product)
    monkeypatch.setattr(build_family, "python_home", lambda *_: tmp_path)
    monkeypatch.setattr(build_family, "run", fake_run)
    release = tmp_path / "release"
    args = SimpleNamespace(
        output=release,
        python_home=None,
        reading_repo=None,
        gaming_repo=None,
        portable_rooms={room: "c" * 40 for room in portable},
    )
    build_family.package(stage, args)

    manifest = json.loads((release / "release.json").read_text(encoding="utf-8"))
    selectable = {*BASE_PRODUCTS, *locked}
    assert set(manifest["products"]) == set(embedded) == selectable
    assert all(files == set(ROOM_ENTRY_FILES) for files in embedded.values())
    assert set(manifest.get("portableRooms", {})) == set(portable)
    resources = release / "win-unpacked/resources"
    for room in (*locked, *portable):
        details = manifest["products" if room in locked else "portableRooms"][room]
        identity = room_payload_identity(resources / room)
        assert {key: details[key] for key in identity} == identity
    assert (resources / PORTABLE_MARKER).is_file() == bool(locked or portable)


def test_room_pinned_twice_stops_before_the_build(tmp_path, monkeypatch):
    shell = tmp_path / "source/desktop"
    shell.mkdir(parents=True)
    lock = json.dumps(pins("reading", "gaming", "watch"))
    (shell / "rooms.lock.json").write_text(lock, encoding="utf-8")
    monkeypatch.setattr(build_family, "archive", lambda *_: None)
    monkeypatch.setattr(build_family, "run", lambda *_, **__: "b" * 40)
    with pytest.raises(ValueError, match="Already in the installer.*watch"):
        build_family.package(tmp_path, SimpleNamespace(portable_rooms={"watch": "c" * 40}))


@pytest.mark.parametrize("object_format", ["sha1", "sha256"])
def test_room_payload_uses_the_complete_commit(tmp_path, object_format):
    repo = tmp_path / "room"
    repo.mkdir()

    def git(*args):
        return subprocess.check_output(["git", *args], cwd=repo, text=True).strip()

    git("init", "--quiet", f"--object-format={object_format}")
    source = repo / "run.py"
    source.write_text("pinned", encoding="utf-8")
    git("add", "run.py")
    git(
        "-c",
        "user.name=Test",
        "-c",
        "user.email=test@example.invalid",
        "-c",
        "commit.gpgsign=false",
        "-c",
        f"core.hooksPath={tmp_path / 'no-hooks'}",
        "commit",
        "--quiet",
        "-m",
        "Pinned source",
    )
    commit = git("rev-parse", "HEAD")
    source.write_text("worktree", encoding="utf-8")

    payload = tmp_path / "payload"
    archive(repo, commit, payload, ["run.py"])
    assert (payload / "run.py").read_text(encoding="utf-8") == "pinned"

    truncated = commit[:7] if object_format == "sha1" else commit[:40]
    rejected = tmp_path / "rejected"
    with pytest.raises(ValueError, match="commit SHA"):
        archive(repo, truncated, rejected, ["run.py"])
    assert not rejected.exists()
