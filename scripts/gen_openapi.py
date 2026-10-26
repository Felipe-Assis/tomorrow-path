# Origem: gaming-room@07eab5c, scripts/gen_openapi.py, 2026-10-26;
# --check e factory sem acesso ao banco.
import argparse
import json
import os
import sys
import tempfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
if str(ROOT) not in sys.path:
    sys.path.insert(0, str(ROOT))

from app.main import create_app  # noqa: E402

TARGET = ROOT / "frontend" / "openapi.json"


def render_schema() -> str:
    return json.dumps(create_app().openapi(), indent=2, ensure_ascii=False) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()
    content = render_schema()
    if args.check:
        if not TARGET.exists() or TARGET.read_text(encoding="utf-8") != content:
            print("openapi.json desatualizado; rode uv run python scripts/gen_openapi.py")
            return 1
        print("openapi.json em dia")
        return 0
    fd, name = tempfile.mkstemp(dir=TARGET.parent, prefix=".openapi.", suffix=".tmp")
    try:
        with os.fdopen(fd, "w", encoding="utf-8", newline="\n") as stream:
            stream.write(content)
        os.replace(name, TARGET)
    finally:
        if os.path.exists(name):
            os.remove(name)
    print("schema escrito em frontend/openapi.json")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
