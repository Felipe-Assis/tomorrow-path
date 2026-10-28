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
