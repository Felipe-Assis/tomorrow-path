import os
import subprocess
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


@pytest.mark.parametrize(("switch", "steps"), [(None, 12), ("-SemE2E", 10), ("-SoDocs", 2)])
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
