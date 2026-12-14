# Origem: gaming-room@07eab5c, tests/e2e_server.py, 2026-10-26;
# banco descartável e cofre em memória.
import json
import os
import re
import shutil
from datetime import UTC, datetime
from pathlib import Path

import httpx
import keyring
import uvicorn

from app.main import create_app
from app.routers.ai_settings import get_env_path
from app.routers.rooms import get_probe_client
from app.routers.rooms_summary import get_summary_client
from app.routers.weather import get_weather_client
from app.settings import ROOT, Settings
from core import clock
from tests.memory_keyring import MemoryKeyring


def temp_directory(value: str) -> Path:
    root_value = os.environ.get("TOMORROW_PATH_E2E_TEMP_ROOT", str(ROOT / "tmp"))
    root = Path(root_value)
    directory = Path(value)
    if (
        not root.is_absolute()
        or root_value.startswith(("//", "\\\\"))
        or not directory.is_absolute()
        or value.startswith(("//", "\\\\"))
        or directory.parent != root
    ):
        raise ValueError("Diretório temporário inválido.")
    resolved_root = root.resolve()
    protected = {
        ROOT.resolve(),
        *ROOT.resolve().parents,
        Path.home().resolve(),
        *Path.home().resolve().parents,
    }
    if (
        resolved_root in protected
        or resolved_root == Path(resolved_root.anchor)
        or directory.resolve().parent != resolved_root
        or directory.is_symlink()
        or not re.fullmatch(r"e2e-[A-Za-z0-9][A-Za-z0-9_-]*", directory.name)
    ):
        raise ValueError("Diretório temporário inválido.")
    return directory.resolve()


def main() -> None:
    directory = temp_directory(os.environ["TOMORROW_PATH_E2E_DATA_DIR"])
    directory.mkdir(parents=True, exist_ok=False)
    try:
        keyring.set_keyring(MemoryKeyring())
        instant = datetime(2026, 10, 26, 12, tzinfo=UTC)
        clock.now = instant.astimezone
        port = int(os.environ.get("TOMORROW_PATH_E2E_PORT", "18793"))
        dist = os.environ.get("TOMORROW_PATH_E2E_FRONTEND_DIST")
        config = Settings(
            port=port,
            app_db_path=directory / "test.db",
            frontend_dist_path=Path(dist) if dist else ROOT / "frontend" / "dist",
        )
        app = create_app(config)
        app.dependency_overrides[get_env_path] = lambda: None

        async def fake_probe_client():
            async with httpx.AsyncClient(
                transport=httpx.MockTransport(lambda request: httpx.Response(503))
            ) as client:
                yield client

        app.dependency_overrides[get_probe_client] = fake_probe_client
        app.dependency_overrides[get_summary_client] = fake_probe_client

        async def fake_weather_client():
            payload = json.loads(
                (ROOT / "tests/fixtures/weather/open_meteo.json").read_text(encoding="utf-8")
            )
            async with httpx.AsyncClient(
                transport=httpx.MockTransport(lambda request: httpx.Response(200, json=payload))
            ) as client:
                yield client

        app.dependency_overrides[get_weather_client] = fake_weather_client
        uvicorn.run(app, host="127.0.0.1", port=port, access_log=False)
    finally:
        if directory.exists():
            shutil.rmtree(directory)


if __name__ == "__main__":
    main()
