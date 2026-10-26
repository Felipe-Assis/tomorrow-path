import json
from contextlib import closing
from datetime import timedelta
from io import BytesIO
from zipfile import ZipFile

import httpx
import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.services.money.exports import export_data
from app.settings import Settings
from tests.test_weather import NOW, fixture

HEADERS = {"X-TomorrowPath": "1"}


@pytest.fixture
def api(tmp_path):
    config = Settings(app_db_path=tmp_path / "app.db", frontend_dist_path=tmp_path)
    app = create_app(config)
    with TestClient(app, base_url="http://127.0.0.1:8792", headers=HEADERS) as client:
        yield client, app, config.app_db_path


def inject(app, handler, now=NOW):
    from app.routers.weather import get_clock, get_weather_client

    async def mock_client():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            yield client

    app.dependency_overrides[get_clock] = lambda: lambda: now
    app.dependency_overrides[get_weather_client] = mock_client


def test_initial_state_and_get_never_writes_or_fetches(api):
    client, app, path = api
    with closing(get_conn(path)) as con:
        before = list(con.iterdump())
    response = client.get("/api/weather")
    assert response.status_code == 200
    data = response.json()
    assert data["enabled"] is True
    assert data["data"] is None
    assert data["integration"]["last_success_at"] is None
    assert response.headers["cache-control"] == "no-store"
    with closing(get_conn(path)) as con:
        assert before == list(con.iterdump())


def test_cache_raw_json_expiry_and_shared_throttle(api):
    client, app, path = api
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(200, json=fixture())

    inject(app, handler)
    first = client.post("/api/weather/refresh")
    assert first.status_code == 200
    assert first.json()["data"]["temperature_c"] == 24
    assert first.json()["integration"]["status"] == "ok"
    assert first.json()["integration"]["last_success_at"] == NOW.isoformat()
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT * FROM weather_cache").fetchone()
        assert json.loads(row["payload"]) == fixture()
        assert row["fetched_at"] == NOW.isoformat()
    inject(app, handler, NOW + timedelta(minutes=60))
    assert client.post("/api/weather/refresh").status_code == 200
    assert len(calls) == 1
    inject(app, handler, NOW + timedelta(minutes=60, seconds=1))
    assert client.post("/api/weather/refresh").status_code == 200
    assert len(calls) == 2


@pytest.mark.parametrize(
    "age,available", [(359, True), (360, True), (361, False)], ids=["before", "at", "after"]
)
def test_offline_retains_at_most_six_hours(api, age, available):
    client, app, path = api
    inject(app, lambda r: httpx.Response(200, json=fixture()))
    assert client.post("/api/weather/refresh").status_code == 200

    def offline(request):
        raise httpx.ConnectError("conteudo-privado-teste", request=request)

    inject(app, offline, NOW + timedelta(minutes=age))
    response = client.post("/api/weather/refresh", params={"at": NOW.isoformat()})
    assert response.status_code == 200
    data = response.json()
    assert (data["data"] is not None) is available
    assert data["integration"]["status"] == ("atrasada" if available else "erro")
    assert data["integration"]["last_success_at"] == NOW.isoformat()
    assert data["fetched_at"] == NOW.isoformat().replace("+00:00", "Z")
    assert "conteudo-privado-teste" not in response.text


def test_disable_keeps_history_but_blocks_http_and_cached_data(api):
    client, app, path = api
    calls = []

    def handler(request):
        calls.append(request)
        return httpx.Response(200, json=fixture())

    inject(app, handler)
    client.post("/api/weather/refresh")
    disabled = client.put("/api/weather/settings", json={"enabled": False})
    assert disabled.status_code == 200
    assert disabled.json()["integration"]["status"] == "desligada"
    assert disabled.json()["integration"]["last_success_at"] == NOW.isoformat()
    assert client.get("/api/weather").json()["data"] is None
    inject(app, handler, NOW + timedelta(hours=2))
    assert client.post("/api/weather/refresh").json()["data"] is None
    assert len(calls) == 1
    assert client.put("/api/weather/settings", json={"enabled": True}).json()["enabled"] is True
    assert client.post("/api/weather/refresh").status_code == 200
    assert len(calls) == 2


def test_hour_query_and_invalid_input(api):
    client, app, path = api
    inject(app, lambda r: httpx.Response(200, json=fixture()))
    client.post("/api/weather/refresh")
    night = client.get("/api/weather", params={"at": "2026-10-26T22:10:00-03:00"})
    assert night.json()["data"]["temperature_c"] == 22
    assert night.json()["data"]["is_day"] is False
    assert client.get("/api/weather", params={"at": "2026-10-26T22:10:00"}).status_code == 422
    assert client.put("/api/weather/settings", json={"enabled": "false"}).status_code == 422


def test_migration_upgrade_and_full_export(tmp_path):
    path = tmp_path / "upgrade.db"
    names = [file.name for _, file in _MIGRATIONS]
    assert "weather.sql" in names
    index = names.index("weather.sql")
    init_db(path, migrations=[(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS[:index]])
    with closing(get_conn(path)) as con:
        con.execute("UPDATE settings SET theme='dark',revision=8 WHERE id=1")
        con.commit()
    init_db(path)
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT * FROM settings").fetchone()
        assert row["theme"] == "dark" and row["revision"] == 8
        assert row["weather_enabled"] == 1
        assert (
            con.execute("SELECT status FROM integration_state WHERE name='weather'").fetchone()[0]
            == "atrasada"
        )
        with ZipFile(BytesIO(export_data(con, "csv"))) as archive:
            assert "weather_cache.csv" in archive.namelist()
            assert "weather_cache" in json.loads(archive.read("manifest.json"))["tables"]


def test_contact_default_and_configuration(monkeypatch):
    monkeypatch.delenv("TOMORROW_PATH_WEATHER_CONTACT", raising=False)
    assert getattr(Settings(), "weather_contact", None) == ""
    monkeypatch.setenv("TOMORROW_PATH_WEATHER_CONTACT", "weather@example.org")
    assert Settings().weather_contact == "weather@example.org"
    with pytest.raises(ValueError):
        Settings(weather_contact="invalid\r\nheader")


def test_unrelated_preference_change_during_fetch_keeps_weather(api):
    client, app, path = api

    def handler(request):
        with closing(get_conn(path)) as con:
            con.execute("UPDATE settings SET theme='dark',revision=revision+1 WHERE id=1")
            con.commit()
        return httpx.Response(200, json=fixture())

    inject(app, handler)
    response = client.post("/api/weather/refresh")
    assert response.json()["data"] is not None


def test_disabling_during_fetch_wins(api):
    client, app, path = api

    def handler(request):
        from app.services.weather import set_enabled

        with closing(get_conn(path)) as con:
            set_enabled(con, False, now=NOW)
        return httpx.Response(200, json=fixture())

    inject(app, handler)
    response = client.post("/api/weather/refresh").json()
    assert response["data"] is None
    assert response["integration"]["status"] == "desligada"
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT payload FROM weather_cache").fetchone()[0] is None
