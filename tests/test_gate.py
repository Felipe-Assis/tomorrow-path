import os
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize(("switch", "steps"), [(None, 11), ("-SemE2E", 10), ("-SoDocs", 2)])
def test_gate_runs_selected_steps_and_prints_summary(tmp_path, switch, steps):
    result = run_gate(tmp_path, switch=switch)
    assert result.returncode == 0, result.stdout + result.stderr
    assert result.stdout.count("==> Etapa") == steps
    assert "Resumo do gate" in result.stdout
    assert "Tudo verde." in result.stdout


def run_gate(tmp_path, switch=None, fail=False):
    script = ROOT / "scripts/check.ps1"
    assert script.exists(), "Falta implementar o gate único."
    for name in ("uv", "npm", "npx"):
        (tmp_path / f"{name}.cmd").write_text(
            f"@echo off\necho ferramenta sintetica\nexit /b {7 if fail and name == 'uv' else 0}\n",
            encoding="ascii",
        )
    env = dict(os.environ, PATH=str(tmp_path) + os.pathsep + os.environ["PATH"])
    return subprocess.run(
        [
            "powershell",
            "-NoProfile",
            "-ExecutionPolicy",
            "Bypass",
            "-File",
            str(script),
            *([switch] if switch else []),
        ],
        env=env,
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
    )


def test_gate_stops_at_first_failure_and_preserves_exit_code(tmp_path):
    result = run_gate(tmp_path, fail=True)
    assert result.returncode == 7
    assert result.stdout.count("==> Etapa") == 1
    assert "FALHOU (código 7)" in result.stdout
    assert "não rodou" in result.stdout
    assert "Falhou em 'varredura de segredos'." in result.stdout


def test_frontend_lint_fails_on_warnings(tmp_path):
    import shutil

    probe = tmp_path / "lint-warning.js"
    probe.write_text("debugger;\n", encoding="utf-8")
    result = subprocess.run(
        [shutil.which("npm.cmd") or "npm", "run", "lint", "--", str(probe)],
        cwd=ROOT / "frontend",
        capture_output=True,
        text=True,
    )
    assert "no-debugger" in result.stdout + result.stderr
    assert result.returncode != 0
