"""O harness só pode criar e apagar um filho descartável do root autorizado."""

import os
import subprocess
from pathlib import Path

import pytest

from tests import e2e_server


def run_cleanup(root: str | None, directory: Path, *, validation_only=False):
    env = {**os.environ, "TOMORROW_PATH_E2E_DATA_DIR": str(directory)}
    env.pop("TOMORROW_PATH_E2E_TEMP_ROOT", None)
    if root is not None:
        env["TOMORROW_PATH_E2E_TEMP_ROOT"] = root
    cleanup = (e2e_server.ROOT / "frontend/e2e/cleanup.ts").as_uri()
    script = (
        f"import {{ tempDirectory }} from '{cleanup}'; tempDirectory();"
        if validation_only
        else f"import cleanup from '{cleanup}'; cleanup();"
    )
    return subprocess.run(
        ["node", "--input-type=module", "-e", script],
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
    )


def test_node_cleanup_removes_only_authorized_child(tmp_path):
    child = tmp_path / "e2e-cleanup"
    child.mkdir()
    (child / "marker").write_text("synthetic", encoding="utf-8")
    sibling = tmp_path / "keep"
    sibling.mkdir()
    result = run_cleanup(str(tmp_path), child)
    assert result.returncode == 0, result.stderr
    assert not child.exists() and sibling.exists()


@pytest.mark.parametrize(
    "root",
    [".", "//server/share", str(Path.home()), str(e2e_server.ROOT), str(e2e_server.ROOT.anchor)],
)
def test_node_cleanup_rejects_unsafe_override(root):
    result = run_cleanup(root, Path(root) / "e2e-danger")
    assert result.returncode != 0 and "inválido" in result.stderr


def test_node_cleanup_rejects_nested_and_empty_suffix(tmp_path):
    for child in (tmp_path / "e2e-", tmp_path / "nested/e2e-danger"):
        child.mkdir(parents=True)
        result = run_cleanup(str(tmp_path), child)
        assert result.returncode != 0 and child.exists()


def test_node_cleanup_legacy_default():
    result = run_cleanup(None, e2e_server.ROOT / "tmp/e2e-missing-synthetic")
    assert result.returncode == 0, result.stderr


def test_legacy_e2e_directory_remains_supported(monkeypatch, tmp_path):
    monkeypatch.setattr(e2e_server, "ROOT", tmp_path)
    monkeypatch.delenv("TOMORROW_PATH_E2E_TEMP_ROOT", raising=False)
    directory = tmp_path / "tmp" / "e2e-legacy"
    assert e2e_server.temp_directory(str(directory)) == directory.resolve()


def test_explicit_root_accepts_only_its_direct_child(monkeypatch, tmp_path):
    monkeypatch.setenv("TOMORROW_PATH_E2E_TEMP_ROOT", str(tmp_path))
    directory = tmp_path / "e2e-p4"
    assert e2e_server.temp_directory(str(directory)) == directory.resolve()


@pytest.mark.parametrize("validator", ["python", "node"])
def test_rejects_temp_drive_root_without_mutating_it(monkeypatch, tmp_path, validator):
    root = Path(tmp_path.anchor)
    directory = root / "e2e-path-validation-missing-synthetic"
    monkeypatch.setenv("TOMORROW_PATH_E2E_TEMP_ROOT", str(root))
    if validator == "python":
        with pytest.raises(ValueError, match="temporário inválido"):
            e2e_server.temp_directory(str(directory))
    else:
        result = run_cleanup(str(root), directory, validation_only=True)
        assert result.returncode != 0 and "inválido" in result.stderr


@pytest.mark.parametrize("name", ["e2e-", "app.db", "e2e-p4/nested", "../e2e-escape", "."])
def test_rejects_unsafe_directory(monkeypatch, tmp_path, name):
    monkeypatch.setenv("TOMORROW_PATH_E2E_TEMP_ROOT", str(tmp_path))
    with pytest.raises(ValueError, match="temporário inválido"):
        e2e_server.temp_directory(str(tmp_path / name))


@pytest.mark.parametrize(
    "root",
    [
        ".",
        "relative/path",
        "//server/share",
        str(Path.home()),
        str(e2e_server.ROOT),
        str(e2e_server.ROOT.parent),
        str(e2e_server.ROOT.anchor),
    ],
)
def test_rejects_unsafe_override_roots(monkeypatch, root):
    monkeypatch.setenv("TOMORROW_PATH_E2E_TEMP_ROOT", root)
    with pytest.raises(ValueError, match="temporário inválido"):
        e2e_server.temp_directory(str(Path(root) / "e2e-danger"))


def test_rejects_symlink_outside_authorized_root(monkeypatch, tmp_path):
    root = tmp_path / "authorized"
    outside = tmp_path / "outside"
    root.mkdir()
    outside.mkdir()
    marker = outside / "keep.txt"
    marker.write_text("synthetic", encoding="utf-8")
    link = root / "e2e-link"
    try:
        link.symlink_to(outside, target_is_directory=True)
    except OSError:
        pytest.skip("A sessão não permite criar links simbólicos.")
    monkeypatch.setenv("TOMORROW_PATH_E2E_TEMP_ROOT", str(root))
    with pytest.raises(ValueError, match="temporário inválido"):
        e2e_server.temp_directory(str(link))
    assert run_cleanup(str(root), link).returncode != 0
    assert link.exists() and marker.read_text(encoding="utf-8") == "synthetic"
