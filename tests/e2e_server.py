# Origem: gaming-room@07eab5c, tests/e2e_server.py, 2026-10-26;
# banco descartável e cofre em memória.
import os
import shutil
from pathlib import Path

import keyring
import uvicorn

from app.main import create_app
from app.settings import ROOT, Settings
from tests.memory_keyring import MemoryKeyring


def main() -> None:
    directory = Path(os.environ["TOMORROW_PATH_E2E_DATA_DIR"])
    if directory.resolve().parent != (ROOT / "tmp").resolve() or not directory.name.startswith(
        "e2e-"
    ):
        raise ValueError("Diretório temporário inválido.")
    directory.mkdir(parents=True, exist_ok=False)
    keyring.set_keyring(MemoryKeyring())
    port = int(os.environ.get("TOMORROW_PATH_E2E_PORT", "8793"))
    config = Settings(port=port, app_db_path=directory / "test.db")
    try:
        uvicorn.run(create_app(config), host="127.0.0.1", port=port, access_log=False)
    finally:
        if directory.exists():
            shutil.rmtree(directory)


if __name__ == "__main__":
    main()
