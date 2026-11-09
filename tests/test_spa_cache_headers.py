"""Cabeçalhos de cache da rota SPA: só assets com hash são imutáveis."""

import pytest
from fastapi.testclient import TestClient

from app.main import create_app
from app.settings import Settings

NO_CACHE = "no-cache"
IMMUTABLE = "public, max-age=31536000, immutable"


@pytest.fixture
def client(tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<main>TomorrowPath</main>", encoding="utf-8")
    (dist / "assets" / "x.js").write_text("export {};", encoding="utf-8")
    (dist / "preferencias.js").write_text("// sem hash", encoding="utf-8")
    app = create_app(Settings(app_db_path=tmp_path / "test.db", frontend_dist_path=dist))
    with TestClient(app, base_url="http://127.0.0.1:8792") as test_client:
        yield test_client


@pytest.mark.parametrize("path", ["/qualquer-rota", "/index.html", "/"])
def test_html_shell_always_revalidates(client, path):
    response = client.get(path)
    assert response.status_code == 200
    assert "TomorrowPath" in response.text
    assert response.headers["cache-control"] == NO_CACHE


def test_hashed_asset_is_immutable(client):
    response = client.get("/assets/x.js")
    assert response.status_code == 200
    assert response.headers["cache-control"] == IMMUTABLE


def test_unhashed_file_outside_assets_revalidates(client):
    response = client.get("/preferencias.js")
    assert response.status_code == 200
    assert response.headers["cache-control"] == NO_CACHE


def test_missing_asset_falls_back_to_shell_without_immutable(client):
    # Um hash velho que sumiu do disco cai no index; não pode ficar preso no cache.
    response = client.get("/assets/antigo.js")
    assert response.headers["cache-control"] == NO_CACHE
