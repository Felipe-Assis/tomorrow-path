"""Fatura inteiramente inventada; nenhum dado do PDF privado é fixture."""

from dataclasses import asdict
from datetime import date

import pytest

from core.imports.normalized import NormalizedRow
from core.imports.pdf import PdfReadError, extract_pdf, read_pdf
from tests.fixtures.pdf.gerador import gerar_pdf, linhas_inter


def parse(lines=None):
    from core.imports.pdf.inter import parse_text

    return parse_text("\n".join(linhas_inter() if lines is None else lines))


def test_golden_inventory_metadata_and_multiplicity():
    document = parse()
    assert (document.namespace, document.parser_version, document.period_key) == (
        "pdf:inter:card",
        "inter-card-v1",
        None,
    )
    rows = document.rows
    assert len(rows) == 116 and all(isinstance(r, NormalizedRow) for r in rows)
    assert sum(r.amount_cents for r in rows if r.kind == "despesa") == -16960
    assert sum(r.amount_cents for r in rows if r.kind == "estorno") == 80
    installments = [r for r in rows if r.installment_number is not None]
    assert len(installments) == 47
    assert all((r.installment_number, r.installment_total) == (3, 12) for r in installments)
    assert all(r.posted_on == date(2025, 12, 2) for r in installments)
    assert rows[47] == rows[48]  # Compras iguais legítimas não são eliminadas.
    assert [r.description_original for r in rows] == (
        [f"LOJA EXEMPLO {i:02d} (Parcela 03 de 12)" for i in range(47)]
        + ["MERCADO EXEMPLO 01", "MERCADO EXEMPLO 01"]
        + [f"MERCADO EXEMPLO {i:02d}" for i in range(2, 61)]
        + [f"IOF COMPRA EXTERIOR {i}" for i in range(6)]
        + ["ESTORNO EXEMPLO A", "ESTORNO EXEMPLO B"]
    )
    assert len([r for r in rows if r.description_original.startswith("IOF")]) == 6
    assert all(r.fitid is None for r in rows)
    assert asdict(document.card_statement) == {
        "bank": "inter",
        "competence_month": None,
        "closes_on": None,
        "due_on": date(2026, 11, 10),
        "informed_total_cents": 16880,
        "parsed_total_cents": 16880,
        "difference_cents": 0,
        "previous_payments": ({"posted_on": date(2026, 10, 10), "amount_cents": 8000},),
    }
    serialized = str(asdict(document))
    for excluded in ("0000****0000", "CLIENTE EXEMPLO", "FUTURA", "AUTOMATICO"):
        assert excluded not in serialized


def test_original_currency_and_rate_belong_only_to_explicit_purchase():
    rows = parse().rows
    assert rows[50].original_currency == "USD"
    assert rows[50].original_minor_units == -100
    assert rows[50].original_scale == 2
    assert rows[50].exchange_rate_decimal == "2.0000"
    assert sum(r.original_currency is not None for r in rows) == 1


def test_pdf_with_repeated_headers_pages_and_wrapped_description(tmp_path):
    assert read_pdf(gerar_pdf(linhas_inter(), tmp_path / "inter.pdf")) == parse()


def test_card_label_is_not_a_layout_identifier():
    assert (
        parse([line.replace("Virtual", "Cartão adicional") for line in linhas_inter()]) == parse()
    )


@pytest.mark.parametrize(
    "line",
    [
        "Ajuste desconhecido R$ 0,00",
        "03 de out. 2026 COMPRA IGNORADA - R$ 0,00",
        "03 de out. 2026 COMPRA INCOMPLETA",
        "03/10/2026",
    ],
)
def test_unknown_money_or_date_cannot_masquerade_as_repeated_page_holder(line):
    lines = linhas_inter()
    repeated_holder = [index for index, value in enumerate(lines) if value == "CLIENTE EXEMPLO"][1]
    lines[repeated_holder] = line
    with pytest.raises(PdfReadError, match="pdf_layout_unknown"):
        parse(lines)


@pytest.mark.parametrize(
    "label",
    [
        "Ajuste desconhecido R$ 0,00",
        "03 de out. 2026 COMPRA IGNORADA - R$ 0,00",
        "03 de out. 2026 COMPRA INCOMPLETA",
        "03/10/2026",
    ],
)
def test_unknown_money_or_date_cannot_masquerade_as_card_label(label):
    lines = linhas_inter()
    repeated_label = [
        index for index, value in enumerate(lines) if value == "Virtual 0000****0000"
    ][1]
    lines[repeated_label] = label + " 0000****0000"
    with pytest.raises(PdfReadError, match="pdf_layout_unknown"):
        parse(lines)


def test_explicit_current_dates_are_preserved():
    lines = linhas_inter()
    lines[1:1] = ["Competência: 2026-10", "Data de fechamento: 30/10/2026"]
    metadata = parse(lines).card_statement
    assert metadata.competence_month == "2026-10"
    assert metadata.closes_on == date(2026, 10, 30)


def test_interleaved_summary_columns_and_repeated_total():
    lines = linhas_inter()
    lines.insert(lines.index("R$ 168,80"), "R$ 90.000,00")
    lines.insert(lines.index("Despesas da fatura"), "Fatura atual R$ 168,80")
    assert parse(lines) == parse()


def test_current_printed_totals_must_agree():
    lines = linhas_inter()
    lines[lines.index("R$ 168,80")] = "R$ 168,81"
    lines.insert(lines.index("Despesas da fatura"), "Fatura atual R$ 168,80")
    with pytest.raises(PdfReadError, match="total_divergente"):
        parse(lines)


def test_description_can_continue_after_page_break(tmp_path):
    lines = linhas_inter()
    index = lines.index("(Parcela 03 de 12) - R$ 1,00")
    header_index = lines.index("Despesas da fatura")
    lines[index:index] = ["\f", *lines[header_index - 2 : header_index + 3]]
    assert read_pdf(gerar_pdf(lines, tmp_path / "wrapped.pdf")) == parse()


def _with_line(line, total="168,80"):
    lines = [value.replace("168,80", total) for value in linhas_inter()]
    lines.insert(lines.index("03 de out. 2026 MERCADO EXEMPLO 02 - R$ 2,00"), line)
    return lines


def test_pix_on_credit_keeps_the_payee_printed_in_the_beneficiary_column():
    rows = parse(
        _with_line("03 de out. 2026 PIX CRED A VISTA LOJA FICTICIA R$ 1,00", "169,80")
    ).rows
    pix = [row for row in rows if row.description_original.startswith("PIX")]
    assert [(r.description_original, r.amount_cents, r.kind) for r in pix] == [
        ("PIX CRED A VISTA LOJA FICTICIA", -100, "despesa")
    ]
    assert len(rows) == 117


def test_only_pix_on_credit_may_omit_the_empty_beneficiary_mark():
    with pytest.raises(PdfReadError, match="pdf_layout_unknown"):
        parse(_with_line("03 de out. 2026 COMPRA SEM MARCA R$ 1,00", "169,80"))


def test_unknown_zero_value_in_current_section_is_not_ignored():
    lines = linhas_inter()
    lines.insert(lines.index("(Parcela 03 de 12) - R$ 1,00") + 1, "Ajuste desconhecido R$ 0,00")
    with pytest.raises(PdfReadError, match="pdf_layout_unknown"):
        parse(lines)


def test_empty_text_is_not_a_statement():
    with pytest.raises(PdfReadError, match="pdf_layout_unknown"):
        parse([])


@pytest.mark.parametrize(
    "before,after,code",
    [
        ("R$ 168,80", "R$ 168,81", "total_divergente"),
        ("Data Movimentação Beneficiário Valor", "Data Descrição Valor", "pdf_layout_unknown"),
        (
            "03 de out. 2026 MERCADO EXEMPLO 02 - R$ 2,00",
            "Ajuste desconhecido R$ 2,00",
            "pdf_layout_unknown",
        ),
        ("02 de dez. 2025", "32 de dez. 2025", "pdf_layout_unknown"),
        ("Parcela 03 de 12", "Parcela 13 de 12", "pdf_layout_unknown"),
        ("R$ 2,0000", "R$ inválido", "pdf_layout_unknown"),
    ],
)
def test_malformed_or_unbalanced_document_is_refused(before, after, code):
    with pytest.raises(PdfReadError) as caught:
        parse("\n".join(linhas_inter()).replace(before, after).splitlines())
    assert caught.value.code == code


def test_compensated_loss_does_not_hide_inventory_change():
    lines = linhas_inter()
    # Mesmo total não prova o inventário: conferir também contagem e multiplicidade.
    index = lines.index("05 de out. 2026 ESTORNO EXEMPLO A - + R$ 0,50")
    lines[index : index + 1] = [
        "05 de out. 2026 ESTORNO EXEMPLO A - + R$ 0,25",
        "05 de out. 2026 ESTORNO EXEMPLO A - + R$ 0,25",
    ]
    assert parse(lines).card_statement.difference_cents == 0
    assert len(parse(lines).rows) == 117

    same_count = [line.replace("LOJA EXEMPLO 02", "LOJA EXEMPLO 01") for line in linhas_inter()]
    changed = parse(same_count)
    assert changed.card_statement.difference_cents == 0 and len(changed.rows) == 116
    descriptions = [r.description_original for r in changed.rows]
    assert descriptions.count("LOJA EXEMPLO 01 (Parcela 03 de 12)") == 2
    assert "LOJA EXEMPLO 02 (Parcela 03 de 12)" not in descriptions
    assert changed.rows != parse().rows


def test_registry_preserves_ambiguity_and_drivewealth_title(tmp_path):
    from core.imports.pdf import _READERS, ImportBatch, register

    assert ImportBatch((), "test", "test").card_statement is None
    register(r"Resumo da f.tura", lambda text: ImportBatch((), "ambiguous", "test"))
    try:
        with pytest.raises(PdfReadError, match="pdf_layout_unknown"):
            read_pdf(gerar_pdf(linhas_inter(), tmp_path / "ambiguous.pdf"))
    finally:
        del _READERS[r"Resumo da f.tura"]


@pytest.mark.parametrize(
    "lines,code",
    [([], "nao_suportado"), (["Resumo da fatura", "Outro layout"], "pdf_layout_unknown")],
)
def test_unsupported_text_is_safe(tmp_path, lines, code):
    with pytest.raises(PdfReadError) as caught:
        read_pdf(gerar_pdf(lines, tmp_path / "unsupported.pdf"))
    assert caught.value.code == code


def test_invalid_and_password_protected_pdf_are_safe(tmp_path, caplog):
    from reportlab.lib.pdfencrypt import StandardEncryption
    from reportlab.pdfgen.canvas import Canvas

    with pytest.raises(PdfReadError, match="pdf_invalid"):
        extract_pdf(b"invalid-private-document")
    path = tmp_path / "protected.pdf"
    canvas = Canvas(str(path), encrypt=StandardEncryption("synthetic-password"))
    canvas.drawString(20, 700, "Resumo da fatura")
    canvas.save()
    with pytest.raises(PdfReadError, match="pdf_password_required"):
        extract_pdf(path.read_bytes())
    assert "synthetic-password" not in caplog.text
