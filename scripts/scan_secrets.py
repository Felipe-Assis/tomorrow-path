"""Varre arquivos destinados ao git e linhas adicionadas no branch, sem ler .env."""

import math
import os
import re
import subprocess
from collections import Counter
from pathlib import Path

PATTERNS = {
    "private_key": re.compile(r"-----BEGIN [A-Z ]*PRIVATE KEY-----"),
    "anthropic": re.compile(r"sk-ant-[A-Za-z0-9_-]{10,}"),
    "google_secret": re.compile(r"GOCSPX-[A-Za-z0-9_-]{10,}"),
    "google_key": re.compile(r"AIza[A-Za-z0-9_-]{20,}"),
    "google_refresh": re.compile(r"1//[A-Za-z0-9_-]{30,}"),
    "github": re.compile(r"(?:ghp_|github_pat_)[A-Za-z0-9_]{20,}"),
    "aws": re.compile(r"AKIA[A-Z0-9]{16}"),
}
ASSIGNMENT = re.compile(
    r"""(?i)[\w-]*(?:api_key|apikey|secret|passphrase|password|senha|token|client_secret|OK-ACCESS-KEY)[\w-]*["']?\s*[:=]\s*(?:"([^"\s]+)"|'([^'\s]+)'|([^\s"',;]+))"""
)
PLACEHOLDER = re.compile(r"(?i)teste|fake|exemplo|dummy|xxxx|^<.*>$")


def git(*args: str) -> bytes:
    return subprocess.check_output(
        ["git", "-c", "core.quotepath=false", *args], stderr=subprocess.DEVNULL
    )


def env_file(path: str) -> bool:
    name = Path(path).name.lower()
    return (name == ".env" or name.startswith(".env.")) and name != ".env.example"


def rules(line: str) -> list[str]:
    if re.search(r"nao-e-segredo:\s*\S.+", line):
        return []
    found = [name for name, pattern in PATTERNS.items() if pattern.search(line)]
    if any(
        secret_literal(value, quoted=index < 2)
        for match in ASSIGNMENT.finditer(line)
        for index, value in enumerate(match.groups())
        if value
    ):
        found.append("atribuicao")
    return found


def secret_literal(value: str, quoted: bool = False) -> bool:
    if len(value) < 16 or PLACEHOLDER.search(value) or "://" in value:
        return False
    # Sem aspas, só o alfabeto de credencial conta (exclui prosa e referências a código);
    # entre aspas, senha com símbolo e JWT com ponto também são segredo.
    if not quoted and not re.fullmatch(r"[A-Za-z0-9_+/=-]+", value):
        return False
    if not re.search(r"[A-Za-z]", value) or not re.search(r"[0-9]", value):
        return False
    entropy = -sum((n / len(value)) * math.log2(n / len(value)) for n in Counter(value).values())
    return entropy >= 3.5


def decode_text(raw: bytes) -> str | None:
    if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
        return raw.decode("utf-16")
    if b"\0" in raw:
        return None
    try:
        return raw.decode("utf-8-sig")
    except UnicodeDecodeError:
        # Exportações bancárias usam ambos; latin-1 também preserva bytes indefinidos no cp1252.
        try:
            return raw.decode("cp1252")
        except UnicodeDecodeError:
            return raw.decode("latin-1")


def inspect(path: str, text: str, start: int = 1) -> list[tuple[str, int, str]]:
    findings = []
    for number, line in enumerate(text.splitlines(), start):
        if Path(path).name == ".env.example" and line.strip() and not line.lstrip().startswith("#"):
            if not re.fullmatch(r'\s*(?:export\s+)?[A-Za-z_][A-Za-z0-9_]*\s*=\s*""\s*', line):
                findings.append((path, number, "env_example"))
        findings.extend((path, number, rule) for rule in rules(line))
    return findings


def scan() -> tuple[list[tuple[str, int, str]], int, int]:
    root = Path(git("rev-parse", "--show-toplevel").decode().strip())
    paths = set(git("ls-files", "-z").decode().split("\0")) | set(
        git("ls-files", "--others", "--exclude-standard", "-z").decode().split("\0")
    )
    paths.discard("")
    findings = []
    for path in sorted(paths):
        if env_file(path):
            findings.append((path, 0, "env_no_git"))
            continue
        target = root / path
        if target.is_symlink():
            findings.append((path, 0, "link_nao_verificado"))
            continue
        if not target.is_file():
            continue
        raw = target.read_bytes()
        try:
            content = decode_text(raw)
        except UnicodeDecodeError:
            findings.append((path, 0, "nao_lido"))
            continue
        if content is not None:
            findings.extend(inspect(path, content))
    base = os.environ.get("TOMORROW_PATH_SCAN_BASE", "main")
    history = git(
        "log",
        "--format=commit %H",
        "--no-ext-diff",
        "--no-renames",
        "--unified=0",
        "-p",
        f"{base}..HEAD",
    ).decode("utf-8", errors="replace")
    count = int(git("rev-list", "--count", f"{base}..HEAD"))
    path = ""
    number = 0
    commit = ""
    for line in history.splitlines():
        if re.fullmatch(r"commit [0-9a-f]{40,64}", line):
            commit = line.split()[1]
        elif match := re.fullmatch(r"Binary files .+ and b/(.+) differ", line):
            binary_path = match[1]
            if env_file(binary_path):
                findings.append((binary_path, 0, "env_no_git"))
                continue
            # Git não fornece linhas para UTF-16. Verifica essa versão inteira do texto.
            raw = git("show", f"{commit}:{binary_path}")
            if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
                try:
                    content = decode_text(raw)
                except UnicodeDecodeError:
                    findings.append((binary_path, 0, "nao_lido"))
                else:
                    if content is not None:
                        findings.extend(inspect(binary_path, content))
        elif line.startswith("+++ b/"):
            path = line[6:]
        elif line.startswith("@@"):
            match = re.search(r"\+(\d+)", line)
            number = int(match[1]) if match else 0
        elif line.startswith("+") and not line.startswith("+++"):
            if env_file(path):
                findings.append((path, 0, "env_no_git"))
            else:
                findings.extend(inspect(path, line[1:], number))
            number += 1
    return sorted(set(findings)), len(paths), count


def main() -> int:
    try:
        findings, files, commits = scan()
    except (OSError, subprocess.CalledProcessError):
        print("Não foi possível verificar o repositório e a base do branch.")
        return 1
    for path, line, rule in findings:
        print(f"{path}:{line}  {rule}")
    print(f"{len(findings)} achados em {files} arquivos e {commits} commits")
    return int(bool(findings))


if __name__ == "__main__":
    raise SystemExit(main())
