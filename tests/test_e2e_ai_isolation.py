"""O servidor de E2E não consulta o .env do checkout ao abrir Ajustes."""

from fastapi.testclient import TestClient

from app.services.ai import settings as ai_keys
from tests import e2e_server


def test_e2e_ai_settings_never_reads_checkout_env(tmp_path, monkeypatch):
    root = tmp_path / "e2e-root"
    monkeypatch.setenv("TOMORROW_PATH_E2E_TEMP_ROOT", str(root))
    monkeypatch.setenv("TOMORROW_PATH_E2E_DATA_DIR", str(root / "e2e-isolation"))
    monkeypatch.setenv("TOMORROW_PATH_E2E_PORT", "8793")
    calls = []

    def read_env(path):
        calls.append(path)
        assert path is None, "O servidor de testes tentou consultar o .env real."
        return None

    def run(app, **kwargs):
        with TestClient(app, base_url="http://127.0.0.1:8793") as client:
            response = client.get("/api/settings/ai")
        assert response.status_code == 200
        assert response.json()["env_key_available"] is False

    monkeypatch.setattr(ai_keys, "read_env_key", read_env)
    monkeypatch.setattr(e2e_server.uvicorn, "run", run)
    monkeypatch.setattr(e2e_server.calendar, "today", e2e_server.calendar.today)
    e2e_server.main()
    assert calls == [None]
