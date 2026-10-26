# Origem: gaming-room@07eab5c, tests/test_openapi_sync.py, 2026-10-26; factory sem I/O.
import json

from app.main import create_app
from app.settings import ROOT, Settings


def test_openapi_sync(tmp_path):
    path = tmp_path / "never-created.db"
    app = create_app(Settings(app_db_path=path))
    assert not path.exists()
    assert json.loads((ROOT / "frontend/openapi.json").read_text(encoding="utf-8")) == app.openapi()
