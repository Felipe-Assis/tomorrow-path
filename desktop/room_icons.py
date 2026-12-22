"""Gera ícones do Windows a partir das quatro portas usadas pelo hub.

uv run --no-project --python 3.12 --with pymupdf --with pillow python -I desktop/room_icons.py
"""

import io
from pathlib import Path

import pymupdf
from PIL import Image

HERE = Path(__file__).resolve().parent
ARTWORK = HERE.parent / "frontend" / "public" / "rooms"
SIZES = (16, 20, 24, 32, 40, 48, 64, 128, 256)


def render(page, size):
    zoom = size / page.rect.width
    pixels = page.get_pixmap(matrix=pymupdf.Matrix(zoom, zoom), alpha=True)
    return Image.open(io.BytesIO(pixels.tobytes("png"))).convert("RGBA")


def build(room):
    with pymupdf.open(ARTWORK / f"{room}.svg") as document:
        frames = [render(document[0], size) for size in SIZES]
    # O instalador e os atalhos também precisam dos quadros pequenos em BMP.
    frames[-1].save(
        HERE / "icons" / f"{room}.ico",
        format="ICO",
        sizes=[image.size for image in frames],
        append_images=frames[:-1],
        bitmap_format="bmp",
    )


if __name__ == "__main__":
    for name in ("watch", "social", "content", "finance"):
        build(name)
