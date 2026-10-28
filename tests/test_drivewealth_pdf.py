"""Extrato sintético: contrato dourado de R15 §10, sem dados do dono."""

import json
from dataclasses import asdict
from datetime import date
from decimal import Decimal
from pathlib import Path

import pytest

from core.imports.investment_rows import MovementRow, PositionRow, PriceRow

FIXTURE = Path(__file__).parent / "fixtures/investimentos/drivewealth/extrato-mensal"
TEXT = (FIXTURE / "drivewealth-extrato-mensal.sintetico.txt").read_text(encoding="utf-8")
EXPECTED = json.loads((FIXTURE / "esperado.json").read_text(encoding="utf-8"))


def parse(text=TEXT):
    from core.imports.pdf.drivewealth import parse_text

    return parse_text(text)


def test_golden_positions_prices_and_dividends():
    document = parse()
    positions = [r for r in document.rows if isinstance(r, PositionRow)]
    prices = [r for r in document.rows if isinstance(r, PriceRow)]
    movements = [r for r in document.rows if isinstance(r, MovementRow)]
    assert document.period_key == "2026-09"
    assert len(positions) == 7 and len(prices) == 7 and len(movements) == 4
    for position, expected in zip(positions, EXPECTED["posicoes"], strict=True):
        assert position.asset.symbol == expected["simbolo"]
        assert position.quantity == expected["quantidade"]
        assert Decimal(position.value_native) * 100 == expected["valor_centavos"]
        assert position.applied_cents is None and position.value_cents is None
        assert position.as_of == date(2026, 9, 30)
    assert positions[-1].asset.kind == "moeda" and positions[-1].situation == "livre"
    assert all(p.source == "drivewealth-extrato" for p in prices)
    assert sum(Decimal(r.native_amount) for r in movements) == Decimal("8.61")
    assert document.ending_value_cents == 1056916
    assert document.holdings_value_cents == 711583
    assert document.difference_cents == 345333
    assert "drivewealth_total_mismatch" in document.warnings
    serialized = str(asdict(document))
    for private in ("EXEMPLO0000-000", "FULANO", "suporte@", "Rua Exemplo"):
        assert private not in serialized


def test_dividend_symbol_comes_from_code_and_composite_key_deduplicates():
    changed = TEXT.replace("USD DIV XDDD", "USD DIV DECOY")
    activity = next(line for line in changed.splitlines() if "USD DIV DECOY" in line)
    document = parse(changed.replace(activity, activity + "\n" + activity))
    movements = [r for r in document.rows if isinstance(r, MovementRow)]
    assert len(movements) == 4
    assert movements[0].asset.symbol == "XDDD"
    assert movements[0].posted_on == date(2026, 9, 3)


def test_composite_key_compares_numeric_value_not_decimal_spelling():
    line = next(line for line in TEXT.splitlines() if "USD DIV XDDD" in line)
    document = parse(TEXT.replace(line, line + "\n" + line.removesuffix("3.00") + "3.0"))
    assert len([r for r in document.rows if isinstance(r, MovementRow)]) == 4


def test_unknown_activity_stays_in_preview_without_description_or_import():
    line = "09/03/2026 09/03/2026 USD UNKNOWN XDDD private-description 0 0.15 (5.00)"
    document = parse(TEXT.replace("Page 8 of 11", line + "\nPage 8 of 11"))
    assert len(document.unknown_activities) == 1
    assert document.unknown_activities[0].activity_type == "UNKNOWN"
    assert len([r for r in document.rows if isinstance(r, MovementRow)]) == 4
    assert "private-description" not in str(asdict(document))


@pytest.mark.parametrize(
    "change", ["title", "holdings", "activity", "row", "date", "number"], ids=str
)
def test_changed_layout_or_malformed_row_is_refused(change):
    from core.imports.pdf import PdfReadError

    before, after = {
        "title": ("Account Statement", "Other Statement"),
        "holdings": ("Unit Cost Total Cost", "Cost Basis Total"),
        "activity": ("Symbol / Description", "Description Changed"),
        "row": ("720.15 720.15 M", "720.15 M"),
        "date": ("09/03/2026", "09/31/2026"),
        "number": ("2,409.04", "2,40.04"),
    }[change]
    with pytest.raises(PdfReadError):
        parse(TEXT.replace(before, after))


def test_real_pdf_extraction_matches_text_and_registry(tmp_path):
    from core.imports.pdf import read_pdf
    from tests.fixtures.pdf.gerador import gerar_pdf

    path = gerar_pdf(TEXT.splitlines(), tmp_path / "sintetico.pdf")
    assert read_pdf(path) == parse()


def test_empty_image_only_corrupt_and_unknown_pdf_are_safe(tmp_path):
    from core.imports.pdf import PdfReadError, read_pdf
    from tests.fixtures.pdf.gerador import gerar_pdf

    for lines, code in [([], "nao_suportado"), (["Outro documento"], "pdf_layout_unknown")]:
        path = gerar_pdf(lines, tmp_path / "sintetico.pdf")
        with pytest.raises(PdfReadError) as caught:
            read_pdf(path)
        assert caught.value.code == code
    path.write_bytes(b"private-corrupt-pdf")
    with pytest.raises(PdfReadError) as caught:
        read_pdf(path)
    assert caught.value.code == "pdf_invalid" and "private" not in str(caught.value)


def test_password_stays_in_memory_and_failure_is_safe(tmp_path, caplog):
    from reportlab.lib.pdfencrypt import StandardEncryption
    from reportlab.pdfgen.canvas import Canvas

    from core.imports.pdf import PdfReadError, extract_pdf

    path = tmp_path / "sintetico.pdf"
    canvas = Canvas(str(path), encrypt=StandardEncryption("senha-fake-v8"))
    canvas.drawString(20, 700, "Outro documento")
    canvas.save()
    for secret in (None, "senha-fake-errada"):
        with pytest.raises(PdfReadError) as caught:
            extract_pdf(path.read_bytes(), password=secret)
        assert caught.value.code == "pdf_password_required"
    with pytest.raises(PdfReadError) as caught:
        extract_pdf(path.read_bytes(), password="senha-fake-v8")
    assert caught.value.code == "pdf_layout_unknown"
    assert "senha-fake" not in caplog.text
