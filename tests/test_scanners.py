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
        'api_key = "' + "aB3dE6gH9jK2mN5pQ8sT1vW4" + '"',
        '"OK-ACCESS-KEY": "' + "aB3dE6gH9jK2mN5pQ8sT1vW4" + '"',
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
        ("529" + "982247-25", "cpf"),
        ("529" + ".982247-25", "cpf"),
        ("529" + ".982.247.25", "cpf"),
        ("529" + " 982 247 25", "cpf"),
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
            "a@dominio.example a@dominio.invalid 0000000000000000000 "
            "ana@exemplo.com ana@exemplo.com.br ana@EXEMPLO.org"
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


@pytest.mark.parametrize(
    "assignment",
    [
        "OKX_API_KEY={value}",
        "export OKX_SECRET_KEY={value}",
        "secret: {value}",
        "password = {value}",
        "//registry.npmjs.org/:_authToken={value}",
        "$env:TOMORROW_PATH_OKX_SECRET_KEY={value}",
        "OK-ACCESS-PASSPHRASE: {value}",
    ],
)
@pytest.mark.parametrize(
    "value",
    [
        "aB3dE6gH9jK2mN5pQ",
        "e39d5c8a-40b6-4172-a9f0-c12e73b68d54",
        "e39d5c8a40b64172a9f0c12e73b68d54a0f12c89",
    ],
)
def test_unquoted_assignments_fail_without_echo(repo, assignment, value):
    (repo / "config.txt").write_text(assignment.format(value=value), encoding="utf-8")
    result = scan(repo)
    assert result.returncode == 1
    assert "config.txt:1  atribuicao" in result.stdout
    assert value not in result.stdout + result.stderr


@pytest.mark.parametrize(
    "value",
    [
        "a" * 24,
        "a1" * 12,
        "documentacaoconfiguracao",
        "abcdefghijklmnop",
        "https://example.com/9F3kdA7Qz2LmXp8V",
        "$env:OTHER_SECRET_KEY",
        "[...document.querySelectorAll('token')]",
        "settings.integration_token",
        "aB3dE6gH9jK2mN5",
    ],
)
def test_nonsecret_assignment_values_pass(repo, value):
    (repo / "safe.txt").write_text(f'token={value}\npassword="{value}"\n', encoding="utf-8")
    assert scan(repo).returncode == 0


@pytest.mark.parametrize("encoding", ["cp1252", "latin-1", "utf-16", "utf-16-be"])
def test_non_utf8_text_is_scanned(repo, encoding):
    value = "aB3dE6gH9jK2mN5pQ8sT1vW4"
    raw = ('ação\npassword="' + value + '"').encode(encoding)
    if encoding == "utf-16-be":
        raw = b"\xfe\xff" + raw
    (repo / "config.txt").write_bytes(raw)
    result = scan(repo)
    assert result.returncode == 1
    assert "config.txt:2  atribuicao" in result.stdout
    assert value not in result.stdout + result.stderr


@pytest.mark.parametrize("encoding", ["cp1252", "latin-1", "utf-16", "utf-16-be"])
def test_non_utf8_fixture_is_checked_without_echo(tmp_path, encoding):
    from tests.test_fixtures_privacy import inspect_fixture_folder

    (tmp_path / "README.md").write_text("Origem: sintética; 2026-10-26.", encoding="utf-8")
    value = "529" + "98224725"
    raw = ("ação\n" + value).encode(encoding)
    if encoding == "utf-16-be":
        raw = b"\xfe\xff" + raw
    path = tmp_path / "data.csv"
    path.write_bytes(raw)
    findings = inspect_fixture_folder(tmp_path)
    assert findings == [(path.as_posix(), 2, "cpf")]
    assert value not in repr(findings)


def test_example_domain_must_be_the_first_label():
    assert privacy()("a@notexemplo.com a@exemplo-pessoal.com a@sub.exemplo.com") == [
        (1, "email"),
        (1, "email"),
        (1, "email"),
    ]


def test_removed_utf16_secret_in_history_is_detected(repo):
    value = "aB3dE6gH9jK2mN5pQ8sT1vW4"
    (repo / "removed.txt").write_bytes(('ação\npassword="' + value + '"').encode("utf-16"))
    git(repo, "add", "removed.txt")
    git(repo, "commit", "-m", "Adiciona texto sintetico UTF-16")
    git(repo, "rm", "removed.txt")
    git(repo, "commit", "-m", "Remove texto sintetico")
    result = scan(repo)
    assert result.returncode == 1
    assert "removed.txt:2  atribuicao" in result.stdout
    assert value not in result.stdout + result.stderr


def test_malformed_utf16_is_reported_without_echo(repo):
    (repo / "broken.txt").write_bytes(b"\xff\xfe\x00")
    result = scan(repo)
    assert result.returncode == 1
    assert "broken.txt:0  nao_lido" in result.stdout


def test_unreadable_fixture_is_reported(tmp_path):
    from tests.test_fixtures_privacy import inspect_fixture_folder

    (tmp_path / "README.md").write_text("Origem: sintética; 2026-10-26.", encoding="utf-8")
    path = tmp_path / "broken.csv"
    path.write_bytes(b"\xff\xfe\x00")
    assert inspect_fixture_folder(tmp_path) == [(path.as_posix(), 0, "nao_lido")]


@pytest.mark.parametrize(
    "value",
    [
        "Kp9!x#Lm2$Qw7@Rt4%",
        "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkwIn0.dBjftJeZ4CVPmB92K27uhbUJU1p1r",
    ],
)
def test_quoted_secret_with_symbols_or_dots_fails_without_echo(repo, value):
    (repo / "config.txt").write_text(f'okx_passphrase = "{value}"\n', encoding="utf-8")
    result = scan(repo)
    assert result.returncode == 1
    assert value not in result.stdout + result.stderr
