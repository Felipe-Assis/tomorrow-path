# Origem: gaming-room@07eab5c, tests/e2e_server.py, 2026-10-26;
# banco descartável e cofre em memória.
import json
import os
import shutil
from datetime import date
from pathlib import Path

import httpx
import keyring
import uvicorn

from app.main import create_app
from app.routers.rooms import get_probe_client
from app.routers.rooms_summary import get_summary_client
from app.routers.weather import get_weather_client
from app.services.rituals import calendar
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
    # Os e2e usam outubro de 2026 (page.clock em 26/10). Contas fixas desativadas dependem do dia do
    # servidor, então o dia do calendário fica fixo, como em test_rituals_calendar.
    calendar.today = lambda: date(2026, 10, 26)
    port = int(os.environ.get("TOMORROW_PATH_E2E_PORT", "8793"))
    config = Settings(port=port, app_db_path=directory / "test.db")
    try:
        app = create_app(config)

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
