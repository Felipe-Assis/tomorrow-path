"""Varre arquivos destinados ao git e linhas adicionadas no branch, sem ler .env."""

import os
import re
import subprocess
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
    r"""(?i)[\w-]*(?:api_key|apikey|secret|passphrase|password|senha|token|client_secret|OK-ACCESS-KEY)[\w-]*["']?\s*[:=]\s*["']([^"'\s]{16,})["']"""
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
    if any(not PLACEHOLDER.search(match[1]) for match in ASSIGNMENT.finditer(line)):
        found.append("atribuicao")
    return found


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
        if b"\0" in raw:
            continue
        try:
            content = raw.decode("utf-8-sig")
        except UnicodeDecodeError:
            continue
        findings.extend(inspect(path, content))
    base = os.environ.get("TOMORROW_PATH_SCAN_BASE", "main")
    history = git(
        "log", "--format=", "--no-ext-diff", "--no-renames", "--unified=0", "-p", f"{base}..HEAD"
    ).decode("utf-8", errors="replace")
    count = int(git("rev-list", "--count", f"{base}..HEAD"))
    path = ""
    number = 0
    for line in history.splitlines():
        if line.startswith("+++ b/"):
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
