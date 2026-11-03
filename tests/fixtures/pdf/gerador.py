"""PDF textual sintético, sem copiar metadados ou arquivos do dono."""

from pathlib import Path

from reportlab.lib.pagesizes import landscape, letter
from reportlab.pdfgen.canvas import Canvas


def gerar_pdf(linhas: list[str], destino: Path) -> Path:
    destino.parent.mkdir(parents=True, exist_ok=True)
    canvas = Canvas(str(destino), pagesize=landscape(letter), invariant=1)
    canvas.setTitle("Documento sintético")
    canvas.setAuthor("Exemplo")
    y = 580
    for line in linhas:
        if line == "\f":
            canvas.showPage()
            y = 580
            continue
        if y < 24:
            canvas.showPage()
            y = 580
        canvas.setFont("Helvetica", 5)
        canvas.drawString(24, y, line)
        y -= 8
    # Mesmo vazio, gera uma página válida para testar PDF sem texto.
    canvas.showPage()
    canvas.save()
    return destino


def linhas_inter() -> list[str]:
    """Layout Inter inventado, com 117 linhas atuais, sendo 47 parceladas."""
    header = [
        "CLIENTE EXEMPLO",
        "0000****0000 10/11/2026 R$ 168,80",
        "Despesas da fatura",
        "Virtual 0000****0000",
        "Data Movimentação Beneficiário Valor",
    ]
    lines = [
        "Resumo da fatura",
        "Total da sua fatura",
        "R$ 168,80",
        "Limite de crédito total",
        "R$ 90.000,00",
        "Data de Vencimento",
        "10/11/2026",
        "Pagamento mínimo: R$ 10,00",
        "Encargos em caso de pagamento parcial da fatura",
        "IOF diário 0,008% R$ 1,00",
        "\f",
        *header,
        "10 de out. 2026 PAGTO DEBITO AUTOMATICO - + R$ 80,00",
    ]
    entries = [
        f"02 de dez. 2025 LOJA EXEMPLO {i:02d} (Parcela 03 de 12) - R$ 1,00" for i in range(47)
    ]
    entries += [f"03 de out. 2026 MERCADO EXEMPLO {max(i, 1):02d} - R$ 2,00" for i in range(61)]
    entries += [f"04 de out. 2026 IOF COMPRA EXTERIOR {i} - R$ 0,10" for i in range(6)]
    entries += [
        "05 de out. 2026 ESTORNO EXEMPLO A - + R$ 0,50",
        "05 de out. 2026 ESTORNO EXEMPLO B - + R$ 0,30",
    ]
    for i, entry in enumerate(entries):
        if i and i % 17 == 0:
            lines += ["\f", *header]
        if i == 20:
            # Descrição quebrada antes do marcador monetário.
            lines += [entry.split(" (Parcela")[0], "(Parcela 03 de 12) - R$ 1,00"]
        else:
            lines.append(entry)
        if i == 50:
            lines += [
                "Valor e símbolo da moeda de origem: 1,00 USD",
                "Valor em dólar americano: $ 1,00",
                "Cotação do dólar americano: R$ 2,0000",
            ]
    lines += [
        "Total Virtual 0000****0000 R$ 168,80",
        "\f",
        "Próxima fatura",
        "Data de corte: 04/11/2026",
        "LOJA FUTURA (Parcela 04 de 12) R$ 1,00",
        "06 de nov. 2026 COMPRA FUTURA - R$ 99,00",
        "Saldo total de compras parceladas R$ 999,00",
        "Resumo de encargos",
        "IOF R$ 0,60",
        "Juros R$ 20,00",
    ]
    return lines
