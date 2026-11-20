"""Gera os ícones da família: SVGs das salas, ICOs do desktop e a prancha de conferência.

    uv run --no-project --python 3.12 --with pymupdf --with pillow `
        python -I gerar.py <saida> [reading-room] [gaming-room]

<saida> recebe os PNGs intermediários (use uma pasta temporária). Com os caminhos dos clones das
salas, grava também o favicon de cada uma em frontend/public/favicon.svg.
"""

import io
import sys
from pathlib import Path

import pymupdf
from PIL import Image, ImageDraw, ImageOps

HERE = Path(__file__).resolve().parent
TP = HERE.parents[2]
OUT = Path(sys.argv[1])
ROOMS = {
    "reading": sys.argv[2] if len(sys.argv) > 2 else None,
    "gaming": sys.argv[3] if len(sys.argv) > 3 else None,
}
OUT.mkdir(parents=True, exist_ok=True)

# Construção comum, na grade de 128 do símbolo TomorrowPath: o arco da porta e o chão.
ARCH = (
    '<path d="M32 104V54a32 32 0 0 1 64 0v50" stroke-width="12" stroke-linejoin="round"/>'
    '<path d="M20 104h88" stroke-width="10" stroke-linecap="round"/>'
)
# O que há dentro de cada porta, preenchido com a cor do traço. O hub é o símbolo original.
CONTENT = {
    "reading": (
        '<path d="M41 99V52h10v47Z M41 58h10v3.5H41Z M55 99V61h10v38Z M55 67h10v3.5H55Z"'
        ' fill-rule="evenodd"/>'
        '<path d="M79.04 99 69.38 96.42 78.96 60.68 88.62 63.26Z"/>'
    ),
    "gaming": (
        '<path d="M41 75h10V65h10v10h10v10H61v10H51V85H41Z"/>'
        '<circle cx="79.5" cy="72" r="5.5"/><circle cx="80.5" cy="88" r="5.5"/>'
    ),
}
# Desenho próprio para 16 e 20 px, como o favicon do hub, alinhado à grade de pixels. Abaixo de
# 24 px os botões do controle e o livro inclinado viram ruído; ficam a cruz e as duas lombadas.
SMALL_ARCH = (
    '<path d="M4 13V7a4 4 0 0 1 8 0v6" fill="none" stroke="{fg}" stroke-width="2"/>'
    '<path d="M2 13h12" fill="none" stroke="{fg}" stroke-width="2" stroke-linecap="round"/>'
)
SMALL = {
    "reading": '<path d="M5 12V7h2v5Z M8 12V9h2v3Z"/>',
    "gaming": '<path d="M6 8h1V7h2v1h1v2H9v1H7v-1H6Z"/>',
}
NAMES = {"hub": "TomorrowPath", "reading": "Reading Room", "gaming": "Gaming Room"}
# Placa e traço: douração sobre tecido nos livros, azul de tela nos jogos (os acentos de cada sala).
PLATE = {"reading": ("#2B2232", "#D8B66C"), "gaming": ("#11263A", "#8ED6FF")}
SIZES = (16, 20, 24, 32, 40, 48, 64, 128, 256)


def svg_open(box):
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{box}" role="img" aria-labelledby="t">'
    )


def body(key, color):
    return f'<g fill="none" stroke="{color}">{ARCH}</g><g fill="{color}">{CONTENT[key]}</g>'


def app_icon(key):
    bg, fg = PLATE[key]
    return (
        svg_open("0 0 512 512")
        + f'<title id="t">{NAMES[key]}</title><rect width="512" height="512" rx="112" fill="{bg}"/>'
        f'<g transform="translate(80 84.1) scale(2.8)">{body(key, fg)}</g></svg>'
    )


def favicon(key):
    bg, fg = PLATE[key]
    return (
        svg_open("0 0 16 16")
        + f'<title id="t">{NAMES[key]}</title><rect width="16" height="16" rx="3.5" fill="{bg}"/>'
        f'{SMALL_ARCH.format(fg=fg)}<g fill="{fg}">{SMALL[key]}</g></svg>'
    )


def symbol(key):
    return (
        svg_open("0 0 128 128")
        + f'<title id="t">{NAMES[key]}</title>{body(key, PLATE[key][0])}</svg>'
    )


def render(svg, size):
    page = pymupdf.open(stream=svg.encode(), filetype="svg")[0]
    zoom = size / page.rect.width
    pix = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=True)
    return Image.open(io.BytesIO(pix.tobytes("png"))).convert("RGBA")


sources = {
    "hub": (
        (TP / "assets/brand/favicon.svg").read_text("utf-8"),
        (TP / "assets/brand/app-icon.svg").read_text("utf-8"),
    )
}
for key in ("reading", "gaming"):
    sources[key] = (favicon(key), app_icon(key))
    for suffix, text in (
        ("icone", app_icon(key)),
        ("favicon", favicon(key)),
        ("simbolo", symbol(key)),
    ):
        (HERE / f"{key}-room-{suffix}.svg").write_text(text + "\n", encoding="utf-8")
    if ROOMS[key]:
        public = Path(ROOMS[key]) / "frontend/public"
        public.mkdir(parents=True, exist_ok=True)
        (public / "favicon.svg").write_text(favicon(key) + "\n", encoding="utf-8")

# ICO multi-resolução. Quadros em BMP: o recurso do .exe e os atalhos não dependem de PNG embutido.
frames = {}
for key, (small, big) in sources.items():
    frames[key] = {s: render(small if s <= 20 else big, s) for s in SIZES}
    ims = list(frames[key].values())
    ims[-1].save(
        TP / f"desktop/icons/{key}.ico",
        format="ICO",
        sizes=[im.size for im in ims],
        append_images=ims[:-1],
        bitmap_format="bmp",
    )
    for s, im in frames[key].items():
        im.save(OUT / f"{key}-{s}.png")


def tone(im, mode):
    if mode == "cor":
        return im
    gray = ImageOps.grayscale(im.convert("RGB"))
    if mode == "silhueta":
        gray = gray.point(lambda v: 255 if v > 110 else 0)
    return Image.merge("RGBA", (gray, gray, gray, im.getchannel("A")))


# Prancha: cor, cinza e silhueta; 128 px e, ampliados 3x sem suavização, 48/32/24/16 px.
small_sizes = (48, 32, 24, 16)
row_h = 150
sheet = Image.new(
    "RGB", (154 + sum(s * 3 + 12 for s in small_sizes) + 130, row_h * 9 + 10), "#ffffff"
)
draw = ImageDraw.Draw(sheet)
for row, (mode, key) in enumerate((m, k) for m in ("cor", "cinza", "silhueta") for k in NAMES):
    y = 10 + row * row_h
    big = tone(frames[key][256].resize((128, 128), Image.LANCZOS), mode)
    sheet.paste(big, (10, y), big)
    x = 154
    for s in small_sizes:
        im = tone(frames[key][s], mode).resize((s * 3, s * 3), Image.NEAREST)
        sheet.paste(im, (x, y), im)
        x += s * 3 + 12
    draw.text((x + 4, y + 4), f"{NAMES[key]}\n{mode}", fill="#333333")
sheet.save(HERE / "prancha.png")
print("ok")
