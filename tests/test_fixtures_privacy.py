"""Verifica padrões nas fixtures e termos privados no texto rastreado e nas fixtures."""

import io
import os
import re
import subprocess
import unicodedata
import warnings
from pathlib import Path

import pdfplumber
import pytest
from openpyxl import load_workbook

from scripts.scan_secrets import decode_text, env_file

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


def read_text(path: Path) -> str | None:
    """Escolhe o leitor pelo conteúdo: um XLSX pode vir com outra extensão."""
    raw = path.read_bytes()
    if raw.startswith(b"%PDF"):
        with pdfplumber.open(path) as pdf:
            pages = [page.extract_text() or "" for page in pdf.pages]
            meta = [str(value) for value in (pdf.metadata or {}).values()]
        return "\n".join(pages + meta)
    if raw.startswith(b"PK"):
        # Sem read_only: os comentários só carregam no modo completo.
        book = load_workbook(io.BytesIO(raw))
        try:
            lines = [
                "\t".join(str(value) if value is not None else "" for value in row)
                for sheet in book.worksheets
                for row in sheet.iter_rows(values_only=True)
            ]
            lines += [sheet.title for sheet in book.worksheets]
            lines += [
                cell.comment.text
                for sheet in book.worksheets
                for row in sheet.iter_rows()
                for cell in row
                if cell.comment
            ]
            lines += [book.properties.creator or "", book.properties.lastModifiedBy or ""]
            return "\n".join(lines)
        finally:
            book.close()
    return decode_text(raw)


def inspect_fixture_folder(folder: Path) -> list[tuple[str, int, str]]:
    findings = []
    if not (folder / "README.md").is_file():
        findings.append((folder.as_posix(), 0, "origem_readme"))
    for path in folder.iterdir():
        if not path.is_file():
            continue
        try:
            content = read_text(path)
        except Exception:
            content = None
        if content is None:
            findings.append((path.as_posix(), 0, "nao_lido"))
            continue
        findings.extend(
            (path.as_posix(), line, rule) for line, rule in inspect_fixture_text(content)
        )
    return findings


def normalize(text: str) -> str:
    # Células vizinhas viram texto separado por tabulação; o espaço único as junta.
    text = re.sub(r"\s+", " ", text.casefold()).strip()
    return "".join(c for c in unicodedata.normalize("NFD", text) if not unicodedata.combining(c))


def only_digits(text: str) -> str:
    return re.sub(r"[\W_]", "", text)


def inspect_private_terms(paths: list[Path]) -> list[tuple[str, int, str]]:
    try:
        raw = Path(os.environ["TOMORROW_PATH_TERMOS_PROIBIDOS"]).read_text(encoding="utf-8-sig")
    except (OSError, UnicodeError):
        pytest.fail("Não foi possível ler a lista de termos proibidos.", pytrace=False)
    terms = [(i, normalize(line)) for i, line in enumerate(raw.splitlines(), 1) if line.strip()]
    if not terms:
        pytest.fail("A lista de termos proibidos não tem nenhum termo.", pytrace=False)
    findings = []
    for path in paths:
        try:
            content = read_text(path)
        except Exception:
            findings.append((path.as_posix(), 0, "nao_lido"))
            continue
        if content is None:
            # Binário fora de fixture (imagem, fonte) não guarda texto de extrato.
            if is_fixture(path.relative_to(ROOT) if path.is_relative_to(ROOT) else path):
                findings.append((path.as_posix(), 0, "nao_lido"))
            continue
        for line, value in enumerate(content.splitlines(), 1):
            value = normalize(value)
            digits = only_digits(value)
            for number, term in terms:
                term_digits = only_digits(term)
                if (term_digits in digits) if term_digits.isdigit() else (term in value):
                    findings.append((path.as_posix(), line, f"termo {number}"))
    return findings


def is_fixture(path: Path) -> bool:
    return any(
        part in ("fixtures", "demo", "demonstracao") or part.startswith("fixtures-")
        for part in path.parts
    )


def git_paths(*flags: str) -> list[Path]:
    raw = subprocess.check_output(["git", "ls-files", "-z", *flags], cwd=ROOT).decode()
    return [Path(name) for name in raw.split("\0") if name and not env_file(name)]


@pytest.mark.privacidade
@pytest.mark.filterwarnings("always:TOMORROW_PATH_TERMOS_PROIBIDOS")
def test_repository_private_terms():
    if not os.environ.get("TOMORROW_PATH_TERMOS_PROIBIDOS"):
        warnings.warn(
            "TOMORROW_PATH_TERMOS_PROIBIDOS ausente. Verificação da lista pulada.", stacklevel=1
        )
        pytest.skip("Lista de termos proibidos ausente.")
    paths = git_paths("--cached") + [
        path for path in git_paths("--others", "--exclude-standard") if is_fixture(path)
    ]
    readable = []
    for name in paths:
        path = ROOT / name
        if path.is_symlink() or not path.is_file():
            continue
        if not is_fixture(name):
            with path.open("rb") as file:
                if file.read(4).startswith((b"PK", b"%PDF")):
                    continue
        readable.append(path)
    findings = inspect_private_terms(readable)
    if findings:
        pytest.fail(
            "\n".join(f"{path}:{line}  {rule}" for path, line, rule in findings), pytrace=False
        )


@pytest.mark.privacidade
def test_repository_fixtures_are_private():
    folders = {
        (ROOT / path).parent
        for path in git_paths("--cached", "--others", "--exclude-standard")
        if is_fixture(path)
    }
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


@pytest.mark.privacidade
def test_scans_binary_fixtures_and_private_list(tmp_path, monkeypatch):
    from openpyxl import Workbook

    from tests.fixtures.pdf.gerador import gerar_pdf

    fixtures = tmp_path / "fixtures"
    fixtures.mkdir()
    (fixtures / "README.md").write_text("Origem sintética.", encoding="utf-8")
    book = Workbook()
    book.create_sheet("Outra").append(["contato@dominio.com", "ARVORE FICTICIA"])
    sheet = fixtures / "amostra.xlsx"
    book.save(sheet)
    pdf = gerar_pdf(
        ["Primeira página", "\f", "Conta 12345-6", "contato@dominio.com"], fixtures / "amostra.pdf"
    )
    private = tmp_path / "lista.txt"
    private.write_text("Árvore fictícia\n\n123456\n", encoding="utf-8")
    monkeypatch.setenv("TOMORROW_PATH_TERMOS_PROIBIDOS", str(private))
    assert sorted(inspect_fixture_folder(fixtures)) == sorted(
        [(sheet.as_posix(), 1, "email"), (pdf.as_posix(), 3, "email")]
    )
    assert sorted(inspect_private_terms([pdf, sheet])) == sorted(
        [(sheet.as_posix(), 1, "termo 1"), (pdf.as_posix(), 2, "termo 3")]
    )


@pytest.mark.privacidade
def test_private_terms_report_only_locations(tmp_path, monkeypatch):
    repo = tmp_path / "repo"
    fixtures = repo / "fixtures"
    fixtures.mkdir(parents=True)
    subprocess.run(["git", "init", "-q", repo], check=True)
    text = repo / "doc.md"
    text.write_text("Dados inventados\nÁRVORE FICTÍCIA", encoding="utf-8")
    subprocess.run(["git", "add", "doc.md"], cwd=repo, check=True)
    csv = fixtures / "nova.csv"
    csv.write_text("conta\n12345-6", encoding="utf-8")
    private = tmp_path / "lista.txt"
    private.write_text("arvore ficticia\n123456", encoding="utf-8")
    monkeypatch.setenv("TOMORROW_PATH_TERMOS_PROIBIDOS", str(private))
    monkeypatch.setitem(globals(), "ROOT", repo)
    with pytest.raises(pytest.fail.Exception) as failure:
        test_repository_private_terms()
    assert sorted(str(failure.value).splitlines()) == sorted(
        [f"{text.as_posix()}:2  termo 1", f"{csv.as_posix()}:2  termo 2"]
    )


@pytest.mark.privacidade
def test_disguised_xlsx_and_pdf_are_read_by_content(tmp_path, monkeypatch):
    from openpyxl import Workbook

    from tests.fixtures.pdf.gerador import gerar_pdf

    fixtures = tmp_path / "fixtures"
    fixtures.mkdir()
    (fixtures / "README.md").write_text("Origem sintética.", encoding="utf-8")
    book = Workbook()
    book.active.append(["contato@dominio.com", "ARVORE FICTICIA"])
    sheet = fixtures / "extrato.xls"
    book.save(sheet)
    pdf = gerar_pdf(["contato@dominio.com", "ARVORE FICTICIA"], fixtures / "extrato.dat")
    broken = fixtures / "quebrado.xlsx"
    broken.write_bytes(b"PK\x03\x04 sem zip")
    private = tmp_path / "lista.txt"
    private.write_text("arvore ficticia\n", encoding="utf-8")
    monkeypatch.setenv("TOMORROW_PATH_TERMOS_PROIBIDOS", str(private))
    assert sorted(inspect_fixture_folder(fixtures)) == sorted(
        [
            (sheet.as_posix(), 1, "email"),
            (pdf.as_posix(), 1, "email"),
            (broken.as_posix(), 0, "nao_lido"),
        ]
    )
    assert sorted(inspect_private_terms([sheet, pdf, broken])) == sorted(
        [
            (sheet.as_posix(), 1, "termo 1"),
            (pdf.as_posix(), 2, "termo 1"),
            (broken.as_posix(), 0, "nao_lido"),
        ]
    )


@pytest.mark.privacidade
def test_unreadable_fixture_is_reported_by_private_terms(tmp_path, monkeypatch):
    fixtures = tmp_path / "fixtures"
    fixtures.mkdir()
    binary = fixtures / "dados.bin"
    binary.write_bytes(b"\0\1\2")
    private = tmp_path / "lista.txt"
    private.write_text("arvore ficticia\n", encoding="utf-8")
    monkeypatch.setenv("TOMORROW_PATH_TERMOS_PROIBIDOS", str(private))
    assert inspect_private_terms([binary]) == [(binary.as_posix(), 0, "nao_lido")]


@pytest.mark.privacidade
def test_private_terms_ignore_spacing_and_adjacent_cells(tmp_path, monkeypatch):
    from openpyxl import Workbook

    book = Workbook()
    book.active.append(["Nome", "Sobrenome"])
    sheet = tmp_path / "nomes.xlsx"
    book.save(sheet)
    text = tmp_path / "texto.txt"
    text.write_text("Nome   Sobrenome\nconta 12 34 56\n", encoding="utf-8")
    private = tmp_path / "lista.txt"
    private.write_text("nome  sobrenome\n123 456\n", encoding="utf-8")
    monkeypatch.setenv("TOMORROW_PATH_TERMOS_PROIBIDOS", str(private))
    assert sorted(inspect_private_terms([sheet, text])) == sorted(
        [
            (sheet.as_posix(), 1, "termo 1"),
            (text.as_posix(), 1, "termo 1"),
            (text.as_posix(), 2, "termo 2"),
        ]
    )


@pytest.mark.privacidade
def test_empty_private_list_fails(tmp_path, monkeypatch):
    private = tmp_path / "lista.txt"
    private.write_text("\n  \n", encoding="utf-8")
    monkeypatch.setenv("TOMORROW_PATH_TERMOS_PROIBIDOS", str(private))
    with pytest.raises(pytest.fail.Exception) as failure:
        inspect_private_terms([])
    assert "nenhum termo" in str(failure.value)


@pytest.mark.privacidade
def test_private_terms_check_document_metadata(tmp_path, monkeypatch):
    from openpyxl import Workbook
    from openpyxl.comments import Comment

    from tests.fixtures.pdf.gerador import gerar_pdf

    book = Workbook()
    book.properties.creator = "Autora Ficticia"
    book.properties.lastModifiedBy = "Revisor Ficticio"
    book.active.title = "Aba Ficticia"
    book.active["A1"] = "valor"
    book.active["A1"].comment = Comment("Nota Ficticia", "Exemplo")
    sheet = tmp_path / "meta.xlsx"
    book.save(sheet)
    pdf = gerar_pdf(["valor"], tmp_path / "meta.pdf")
    private = tmp_path / "lista.txt"
    private.write_text(
        "autora ficticia\nrevisor ficticio\naba ficticia\nnota ficticia\nsintetico\n",
        encoding="utf-8",
    )
    monkeypatch.setenv("TOMORROW_PATH_TERMOS_PROIBIDOS", str(private))
    found = {(path, rule) for path, _, rule in inspect_private_terms([sheet, pdf])}
    assert found == {
        (sheet.as_posix(), "termo 1"),
        (sheet.as_posix(), "termo 2"),
        (sheet.as_posix(), "termo 3"),
        (sheet.as_posix(), "termo 4"),
        (pdf.as_posix(), "termo 5"),
    }
