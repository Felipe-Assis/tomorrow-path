"""Base do WP 0.1; termos privados e extração PDF/XLSX entram no WP 0.2."""

import re
import subprocess
from pathlib import Path

import pytest

from scripts.scan_secrets import decode_text

ROOT = Path(__file__).resolve().parents[1]


def valid_cpf(digits: str) -> bool:
    if len(set(digits)) == 1:
        return False
    for size in (9, 10):
        check = (sum(int(digits[i]) * (size + 1 - i) for i in range(size)) * 10) % 11 % 10
        if check != int(digits[size]):
            return False
    return True


def luhn(digits: str) -> bool:
    if len(set(digits)) == 1:
        return False
    total = 0
    for i, char in enumerate(reversed(digits)):
        n = int(char) * (2 if i % 2 else 1)
        total += n - 9 if n > 9 else n
    return total % 10 == 0


def inspect_fixture_text(text: str) -> list[tuple[int, str]]:
    findings = []
    for line, content in enumerate(text.splitlines(), 1):
        for match in re.finditer(r"(?<!\d)\d{3}[.\s]?\d{3}[.\s]?\d{3}[-.\s]?\d{2}(?!\d)", content):
            if valid_cpf(re.sub(r"\D", "", match[0])):
                findings.append((line, "cpf"))
        for match in re.finditer(r"(?<![\d-])\d(?:[ -]?\d){12,18}(?![ -]?\d)", content):
            if luhn(re.sub(r"\D", "", match[0])):
                findings.append((line, "cartao"))
        for match in re.finditer(r"[\w.+-]+@([\w.-]+\.[A-Za-z]{2,})", content):
            domain = match[1].lower()
            if (
                domain not in ("example.com", "example.org", "example.net")
                and not domain.startswith("exemplo.")
                and not domain.endswith((".test", ".example", ".invalid"))
            ):
                findings.append((line, "email"))
    return findings


def inspect_fixture_folder(folder: Path) -> list[tuple[str, int, str]]:
    findings = []
    if not (folder / "README.md").is_file():
        findings.append((folder.as_posix(), 0, "origem_readme"))
    for path in folder.iterdir():
        if not path.is_file() or path.suffix.lower() not in (
            ".txt",
            ".csv",
            ".json",
            ".md",
            ".xml",
            ".ofx",
            ".qfx",
        ):
            continue
        try:
            content = decode_text(path.read_bytes())
        except UnicodeDecodeError:
            content = None
        if content is None:
            findings.append((path.as_posix(), 0, "nao_lido"))
            continue
        findings.extend(
            (path.as_posix(), line, rule) for line, rule in inspect_fixture_text(content)
        )
    return findings


@pytest.mark.privacidade
def test_repository_fixtures_are_private():
    raw = subprocess.check_output(
        ["git", "ls-files", "--cached", "--others", "--exclude-standard", "-z"], cwd=ROOT
    ).decode()
    folders = set()
    for name in raw.split("\0"):
        if not name:
            continue
        path = Path(name)
        if any(
            part in ("fixtures", "demo", "demonstracao") or part.startswith("fixtures-")
            for part in path.parts
        ):
            folders.add((ROOT / path).parent)
    findings = [item for folder in sorted(folders) for item in inspect_fixture_folder(folder)]
    assert not findings, "\n".join(f"{path}:{line}  {rule}" for path, line, rule in findings)


@pytest.mark.privacidade
def test_fixture_folder_requires_origin_readme(tmp_path):
    assert inspect_fixture_folder(tmp_path) == [(tmp_path.as_posix(), 0, "origem_readme")]
    (tmp_path / "README.md").write_text(
        "Origem: sintética. Data: 2026-10-26. Todos os dados inventados.", encoding="utf-8"
    )
    assert inspect_fixture_folder(tmp_path) == []


@pytest.mark.privacidade
def test_inter_generated_pdf_is_synthetic(tmp_path):
    import pdfplumber

    from tests.fixtures.pdf.gerador import gerar_pdf, linhas_inter

    path = gerar_pdf(linhas_inter(), tmp_path / "inter-sintetico.pdf")
    with pdfplumber.open(path) as pdf:
        text = "\n".join(page.extract_text() or "" for page in pdf.pages)
        assert len(pdf.pages) > 2
        assert pdf.metadata["Author"] == "Exemplo"
        assert pdf.metadata["Title"] == "Documento sintético"
    assert inspect_fixture_text(text) == []
    assert "CLIENTE EXEMPLO" in text and "MERCADO EXEMPLO" in text
