import subprocess

import pytest

from desktop.build_family import (
    DESKTOP,
    PORTABLE_MARKER,
    ROOM_ENTRY_FILES,
    archive,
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
