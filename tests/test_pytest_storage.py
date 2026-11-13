import os
import subprocess
import sys
from pathlib import Path

import pytest

REPO = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize(("fails", "explicit"), [(False, False), (True, False), (False, True)])
def test_pytest_cleans_only_its_own_session(tmp_path, fails, explicit):
    (tmp_path / "tmp").mkdir()
    storage = tmp_path / "storage"
    storage.mkdir()
    sentinel = storage / "another-session.txt"
    sentinel.write_text("preserve", encoding="utf-8")
    record = tmp_path / "created-path.txt"
    test_file = tmp_path / "test_child.py"
    test_file.write_text(
        "from pathlib import Path\n"
        "def test_temporary_database(tmp_path):\n"
        "    (tmp_path / 'synthetic.db').write_bytes(b'test')\n"
        f"    Path({str(record)!r}).write_text(str(tmp_path), encoding='utf-8')\n"
        f"    assert {not fails!r}\n",
        encoding="utf-8",
    )
    env = dict(os.environ, PYTHONPATH=str(REPO), PYTEST_DEBUG_TEMPROOT=str(storage))
    result = subprocess.run(
        [
            sys.executable,
            "-m",
            "pytest",
            "-p",
            "tests.conftest",
            "-c",
            str(REPO / "pyproject.toml"),
            "-q",
            str(test_file),
            *(
                ["--basetemp", str(storage / "manual"), "-o", "tmp_path_retention_policy=all"]
                if explicit
                else []
            ),
        ],
        cwd=tmp_path,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
    )
    assert result.returncode == int(fails), result.stdout + result.stderr
    created = Path(record.read_text(encoding="utf-8"))
    assert created.is_relative_to(storage)
    assert created.exists() is explicit
    assert sentinel.read_text(encoding="utf-8") == "preserve"
    assert set(storage.iterdir()) == ({sentinel, storage / "manual"} if explicit else {sentinel})
