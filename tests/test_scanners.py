import importlib.util
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[1]


def git(repo, *args):
    return subprocess.run(["git", "-C", str(repo), *args], check=True, capture_output=True)


@pytest.fixture
def repo(tmp_path, monkeypatch):
    # Cada repositório sintético tem sua base; não herda o remoto do checkout verificado.
    monkeypatch.setenv("TOMORROW_PATH_SCAN_BASE", "main")
    git(tmp_path, "init", "-b", "main")
    git(tmp_path, "config", "user.name", "Teste")
    git(tmp_path, "config", "user.email", "teste@example.com")
    (tmp_path / ".gitignore").write_text(".env\n.env.*\n!.env.example\n", encoding="utf-8")
    git(tmp_path, "add", ".gitignore")
    git(tmp_path, "commit", "-m", "Base de teste")
    git(tmp_path, "checkout", "-b", "wp/teste")
    return tmp_path


def scan(repo):
    script = ROOT / "scripts" / "scan_secrets.py"
    assert script.exists(), "Falta implementar o scanner de segredos."
    return subprocess.run([sys.executable, str(script)], cwd=repo, capture_output=True, text=True)


@pytest.mark.parametrize(
    "secret",
    [
        "-----BEGIN " + "RSA PRIVATE KEY-----",
        "sk-" + "ant-" + "A" * 35,
        "GOC" + "SPX-" + "A" * 24,
        "AI" + "za" + "A" * 35,
        "1" + "//" + "A" * 32,
        "gh" + "p_" + "A" * 36,
        "github" + "_pat_" + "A" * 40,
        "AK" + "IA" + "A" * 16,
        'api_key = "' + "A" * 24 + '"',
        '"OK-ACCESS-KEY": "' + "A" * 24 + '"',
    ],
)
def test_secret_formats_fail_without_printing_value(repo, secret):
    (repo / "new.txt").write_text(secret, encoding="utf-8")
    result = scan(repo)
    assert result.returncode == 1
    assert "new.txt:1" in result.stdout
    assert secret not in result.stdout + result.stderr


def test_removed_secret_in_branch_history_is_still_detected(repo):
    value = "gh" + "p_" + "A" * 36
    (repo / "removed.txt").write_text(value, encoding="utf-8")
    git(repo, "add", "removed.txt")
    git(repo, "commit", "-m", "Adiciona dado sintetico")
    git(repo, "rm", "removed.txt")
    git(repo, "commit", "-m", "Remove dado sintetico")
    result = scan(repo)
    assert result.returncode == 1
    assert "removed.txt:1" in result.stdout
    assert value not in result.stdout + result.stderr


def test_env_is_checked_by_name_never_contents(repo):
    (repo / ".env").write_text("valor que não pode sair", encoding="utf-8")
    assert scan(repo).returncode == 0
    git(repo, "add", "-f", ".env")
    result = scan(repo)
    assert result.returncode == 1
    assert ".env:0" in result.stdout
    assert "valor que" not in result.stdout


def test_unignored_env_and_nonempty_example_fail(repo):
    (repo / ".gitignore").write_text("", encoding="utf-8")
    (repo / ".env.local").write_text("não ler", encoding="utf-8")
    assert scan(repo).returncode == 1
    (repo / ".env.local").unlink()
    (repo / ".env.example").write_text('TOMORROW_PATH_TEST="nao-vazio"', encoding="utf-8")
    assert scan(repo).returncode == 1


def test_placeholders_and_justified_exception_are_allowed(repo):
    (repo / "safe.txt").write_text(
        'token="teste-valor-sintetico"\nsecret="<valor-sintetico>"\n'
        'password="abcdefghijklmnop" # nao-e-segredo: exemplo de documentação\n',
        encoding="utf-8",
    )
    assert scan(repo).returncode == 0


def privacy():
    spec = importlib.util.find_spec("tests.test_fixtures_privacy")
    assert spec is not None, "Falta implementar a base da privacidade."
    from tests.test_fixtures_privacy import inspect_fixture_text

    return inspect_fixture_text


@pytest.mark.parametrize(
    ("text", "rule"),
    [
        ("529" + ".982.247-25", "cpf"),
        ("4111 " + "1111 " * 2 + "1111", "cartao"),
        ("pessoa@banco.com", "email"),
    ],
)
def test_privacy_detects_personal_data_without_echo(text, rule):
    findings = privacy()(text)
    assert (1, rule) in findings
    assert text not in repr(findings)


def test_privacy_accepts_masked_and_example_data():
    assert (
        privacy()(
            "**** 1234 teste@example.com a@dominio.test "
            "a@dominio.example a@dominio.invalid 0000000000000000000"
        )
        == []
    )


def test_prose_urls_and_code_references_are_not_secret_literals(repo):
    lines = []
    for name, numbers in [
        ("assets/icons/catalogo.html", [56]),
        ("docs/research/02-rotina-e-agenda.md", [207, 233]),
        ("docs/research/10-ceu-vivo.md", [427]),
    ]:
        content = (ROOT / name).read_text(encoding="utf-8").splitlines()
        lines.extend(content[number - 1] for number in numbers)
    (repo / "references.txt").write_text("\n".join(lines), encoding="utf-8")
    assert scan(repo).returncode == 0
