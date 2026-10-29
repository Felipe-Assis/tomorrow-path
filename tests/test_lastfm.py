import asyncio
import io
import logging
import threading
from contextlib import closing, contextmanager
from datetime import UTC, datetime
from pathlib import Path
from zipfile import ZipFile

import httpx
import keyring
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from core.integrations.lastfm import LastFm, LastFmError
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path

FIXTURES = Path(__file__).parent / "fixtures/lastfm"
NOW = datetime(2026, 10, 28, 15, tzinfo=UTC)
KEY = "fake-lastfm-key-private"
BODY = {"username": "usuario-teste", "api_key": KEY}
METHODS = {
    "user.getweeklyartistchart": "artists.json",
    "user.getweeklytrackchart": "tracks.json",
    "user.getrecenttracks": "recent.json",
}


def handler(calls=None, name=None):
    def handle(request):
        if calls is not None:
            calls.append(request)
        assert request.method == "GET"
        assert request.url.host == "ws.audioscrobbler.com"
        file = name or METHODS[request.url.params["method"].lower()]
        return httpx.Response(200, text=(FIXTURES / file).read_text())

    return handle


def lastfm(handle, key=KEY):
    return LastFm(httpx.Client(transport=httpx.MockTransport(handle)), key)


def offline(request):
    raise httpx.ConnectError("sem rede")


@pytest.fixture
def injected(client):
    state = {"handler": handler()}

    @contextmanager
    def factory():
        with httpx.Client(transport=httpx.MockTransport(lambda r: state["handler"](r))) as http:
            yield http

    client.app.state.lastfm_client_factory = factory
    client.app.state.lastfm_now = lambda: NOW
    client.state = state
    return client


def sync(client):
    assert client.post("/api/lastfm/sync", headers=HEADERS).status_code == 202
    client.app.state.jobs.join()


def year_view(client):
    return client.get("/api/rituals/years/2026").json()


def test_client_reads_the_year_summary_from_the_fixtures():
    summary = lastfm(handler()).year_summary(
        "usuario-teste", datetime(2026, 1, 1, 3, tzinfo=UTC), NOW
    )
    assert summary.scrobbles == 4321
    assert [(a.name, a.plays) for a in summary.artists] == [
        ("Artista Um", 120),
        ("Artista Dois", 80),
    ]
    assert [(t.name, t.artist, t.plays) for t in summary.tracks] == [
        ("Faixa A", "Artista Um", 30),
        ("Faixa B", "Artista Dois", 25),
    ]


def test_client_only_reads_with_the_year_bounds_and_the_key():
    calls = []
    start = datetime(2026, 1, 1, 3, tzinfo=UTC)
    lastfm(handler(calls)).year_summary("usuario-teste", start, NOW)
    assert {c.url.params["method"] for c in calls} == {
        "user.getWeeklyArtistChart",
        "user.getWeeklyTrackChart",
        "user.getRecentTracks",
    }
    for call in calls:
        params = call.url.params
        assert call.url.scheme == "https"
        assert params["api_key"] == KEY
        assert params["user"] == "usuario-teste"
        assert params["format"] == "json"
        assert params["from"] == str(int(start.timestamp()))
        assert params["to"] == str(int(NOW.timestamp()))


@pytest.mark.parametrize(
    ("make", "code"),
    [
        (lambda: lastfm(handler(name="invalid_key.json")), "unauthorized"),
        (lambda: lastfm(lambda r: httpx.Response(500, text="x")), "unavailable"),
        (
            lambda: lastfm(
                lambda r: httpx.Response(403, text=(FIXTURES / "invalid_key.json").read_text())
            ),
            "unauthorized",
        ),
        (lambda: lastfm(lambda r: httpx.Response(200, text="não é json")), "invalid_response"),
        (lambda: lastfm(lambda r: httpx.Response(200, text='{"outra": 1}')), "invalid_response"),
        (lambda: lastfm(offline), "unavailable"),
        (lambda: lastfm(handler(), key="chave com espaço"), "unauthorized"),
    ],
    ids=[
        "chave-invalida",
        "http-500",
        "http-403-chave",
        "nao-json",
        "formato",
        "sem-rede",
        "chave-malformada",
    ],
)
def test_client_failures_carry_a_safe_code(make, code):
    with pytest.raises(LastFmError) as error:
        make().year_summary("usuario-teste", datetime(2026, 1, 1, 3, tzinfo=UTC), NOW)
    assert error.value.code == code
    assert KEY not in str(error.value)


def test_client_rejects_an_unsafe_username():
    with pytest.raises(LastFmError):
        lastfm(handler()).year_summary("a&b=c", datetime(2026, 1, 1, tzinfo=UTC), NOW)


def test_key_goes_only_to_the_vault_and_status_is_off_by_default(injected, db_path):
    assert injected.get("/api/lastfm").json()["enabled"] is False
    response = injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    assert response.status_code == 200
    assert response.json()["enabled"] is True
    assert response.json()["username"] == "usuario-teste"
    assert keyring.get_password("tomorrowpath", "lastfm.api_key") == KEY
    assert KEY not in response.text
    assert injected.put("/api/lastfm/credentials", json=BODY).status_code == 403
    assert injected.delete("/api/lastfm/credentials", headers=HEADERS).json()["enabled"] is False
    assert keyring.get_password("tomorrowpath", "lastfm.api_key") is None


def test_sync_stores_one_summary_per_year_and_the_year_shows_it(injected, db_path):
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    sync(injected)
    sync(injected)
    with closing(get_conn(db_path)) as con:
        rows = con.execute("SELECT year,scrobbles FROM lastfm_year").fetchall()
    assert [tuple(row) for row in rows] == [(2026, 4321)]
    (block,) = [b for b in year_view(injected)["blocks"] if b["key"] == "lastfm"]
    assert block["data"]["scrobbles"] == 4321
    assert block["data"]["artists"][0] == {"name": "Artista Um", "plays": 120}
    assert block["data"]["tracks"][0] == {"name": "Faixa A", "artist": "Artista Um", "plays": 30}
    assert block["data"]["stale"] is False
    assert block["data"]["fetched_at"].startswith("2026-10-28")
    status = injected.get("/api/lastfm").json()
    assert status["status"] == "ok"
    assert status["last_success_at"].startswith("2026-10-28")


def test_year_has_no_block_while_off_or_without_a_summary(injected):
    assert [b["key"] for b in year_view(injected)["blocks"]] == []
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    assert [b["key"] for b in year_view(injected)["blocks"]] == []


def test_lastfm_sem_rede_mantem_ultimo_valor_com_data(injected, db_path):
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    sync(injected)
    first = year_view(injected)["blocks"][0]["data"]
    injected.state["handler"] = offline
    injected.app.state.lastfm_now = lambda: datetime(2026, 10, 30, 15, tzinfo=UTC)
    sync(injected)
    again = year_view(injected)["blocks"][0]["data"]
    assert again["scrobbles"] == first["scrobbles"] == 4321
    assert again["fetched_at"] == first["fetched_at"]
    assert again["stale"] is True
    status = injected.get("/api/lastfm").json()
    assert status["status"] == "atrasada"
    assert status["error_code"] == "unavailable"
    assert status["last_success_at"] == first["fetched_at"]
    assert injected.get("/api/health").status_code == 200


def test_invalid_key_asks_to_sign_in_again_and_keeps_the_last_value(injected):
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    sync(injected)
    injected.state["handler"] = handler(name="invalid_key.json")
    sync(injected)
    status = injected.get("/api/lastfm").json()
    assert (status["status"], status["error_code"]) == ("precisa_entrar", "unauthorized")
    assert year_view(injected)["blocks"][0]["data"]["scrobbles"] == 4321


def test_sync_without_the_key_in_the_vault_makes_no_request(injected):
    calls = []
    injected.state["handler"] = handler(calls)
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    keyring.delete_password("tomorrowpath", "lastfm.api_key")
    sync(injected)
    assert calls == []
    assert injected.get("/api/lastfm").json()["error_code"] == "unauthorized"


def test_sync_is_refused_while_off(injected):
    assert injected.post("/api/lastfm/sync", headers=HEADERS).status_code == 409


def test_secret_never_reaches_db_export_log_api_or_mcp(injected, db_path, tmp_path, caplog):
    from mcp import Client

    from mcp_server.server import create_server

    caplog.set_level(logging.DEBUG)
    # Cliente real do httpx (MockTransport): o logger "httpx" imprime a URL, que leva a chave.
    response = injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    sync(injected)
    with closing(get_conn(db_path)) as con, con:
        dump = "\n".join(con.iterdump())
        con.execute("UPDATE settings SET mcp_enabled=1")
    exported = injected.get("/api/exports?format=csv")
    assert exported.status_code == 200
    with ZipFile(io.BytesIO(exported.content)) as archive:
        exported_text = "\n".join(
            archive.read(name).decode("utf-8-sig") for name in archive.namelist()
        )
    assert "Artista Um" in exported_text
    api = response.text + injected.get("/api/lastfm").text + injected.get("/api/settings").text
    from tests.mcp.proposal_args import proposal_arguments

    proposal_args = proposal_arguments(db_path)

    async def outputs():
        collected = []
        async with Client(create_server(db_path, tmp_path / "mcp-audit", now=lambda: NOW)) as mcp:
            for tool in (await mcp.list_tools()).tools:
                fields = tool.input_schema["properties"]
                args = (
                    {"mes": "2026-10"}
                    if "mes" in fields
                    else ({"inicio": "2026-10-19"} if "inicio" in fields else {})
                )
                result = await mcp.call_tool(tool.name, proposal_args.get(tool.name, args))
                assert not result.is_error, tool.name
                collected.append(result.model_dump_json())
        return "\n".join(collected)

    tools = asyncio.run(outputs())
    audit = "\n".join(
        p.read_text(encoding="utf8") for p in (tmp_path / "mcp-audit").glob("*.jsonl")
    )
    assert KEY not in dump + exported_text + api + caplog.text + tools + audit
    # Review Focus 4: o dado novo não aparece nas ferramentas nem nas fichas.
    for value in ("usuario-teste", "Artista Um", "Faixa A", "lastfm"):
        assert value not in tools + audit
    injected.delete("/api/lastfm/credentials", headers=HEADERS)
    assert keyring.get_password("tomorrowpath", "lastfm.api_key") is None


def test_httpx_log_hides_the_key_even_with_a_real_client(caplog):
    caplog.set_level(logging.INFO)
    lastfm(handler()).year_summary("usuario-teste", datetime(2026, 1, 1, 3, tzinfo=UTC), NOW)
    assert "HTTP Request" in caplog.text
    assert KEY not in caplog.text


def test_vault_failure_has_no_file_fallback(injected, db_path, monkeypatch, caplog):
    def fail(*args):
        raise RuntimeError("fake-sensitive-vault")

    monkeypatch.setattr(keyring, "set_password", fail)
    response = injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    assert response.status_code == 503
    assert response.json()["code"] == "lastfm_vault"
    assert "fake-sensitive-vault" not in response.text + caplog.text
    assert injected.get("/api/lastfm").json()["enabled"] is False


def test_year_bounds_follow_sao_paulo_and_stop_at_now(injected):
    calls = []
    injected.state["handler"] = handler(calls)
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    sync(injected)
    params = calls[0].url.params
    assert params["from"] == str(int(datetime(2026, 1, 1, 3, tzinfo=UTC).timestamp()))
    assert params["to"] == str(int(NOW.timestamp()))


def test_previous_year_is_closed_once_after_new_year(injected, db_path):
    calls = []
    injected.state["handler"] = handler(calls)
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    injected.app.state.lastfm_now = lambda: datetime(2026, 12, 20, 12, tzinfo=UTC)
    sync(injected)
    injected.app.state.lastfm_now = lambda: datetime(2027, 1, 2, 12, tzinfo=UTC)
    sync(injected)
    sync(injected)
    with closing(get_conn(db_path)) as con:
        years = [tuple(r) for r in con.execute("SELECT year,fetched_at FROM lastfm_year")]
    assert [y for y, _ in years] == [2026, 2027]
    # 2026 foi relido uma vez depois de virar o ano, e o fechamento termina no último segundo dele.
    year_end = str(int(datetime(2027, 1, 1, 3, tzinfo=UTC).timestamp()))
    # Artistas, faixas e total, uma única vez.
    assert len([c for c in calls if c.url.params["to"] == year_end]) == 3


def test_daily_job_runs_once_per_day_and_only_when_on(client, db_path):
    from app.jobs.lastfm import DailyLastFm
    from app.jobs.queue import JobQueue

    submitted = []
    queue = JobQueue(db_path)
    queue.submit = lambda kind, key, work: submitted.append((kind, key))
    day = {"now": datetime(2026, 10, 28, 12, tzinfo=UTC)}
    daily = DailyLastFm(queue, lambda run: None, clock=lambda: day["now"])
    daily.tick()
    assert submitted == []
    client.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    daily.tick()
    daily.tick()
    assert submitted == [("lastfm_sync", "2026-10-28")]
    day["now"] = datetime(2026, 10, 29, 12, tzinfo=UTC)
    daily.tick()
    assert submitted[-1] == ("lastfm_sync", "2026-10-29")


def test_migration_upgrade_creates_the_tables_off_by_default(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, p in _MIGRATIONS if p.name == "lastfm.sql")
    previous = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    init_db(path, migrations=previous)
    init_db(path)
    with closing(get_conn(path)) as conn:
        assert conn.execute("PRAGMA foreign_key_check").fetchall() == []
        assert conn.execute("SELECT count(*) FROM lastfm_config").fetchone()[0] == 0
        assert conn.execute("SELECT count(*) FROM lastfm_year").fetchone()[0] == 0
        state = conn.execute("SELECT status FROM integration_state WHERE name='lastfm'").fetchone()
        assert state["status"] == "desligada"


def gated(state, *, fail=False):
    """Segura a primeira chamada HTTP até o teste liberar, para desconectar no meio da leitura."""
    started, release = threading.Event(), threading.Event()
    inner = state["handler"]

    def handle(request):
        started.set()
        assert release.wait(10)
        if fail:
            raise httpx.ConnectError("sem rede")
        return inner(request)

    state["handler"] = handle
    return started, release


def lastfm_rows(db_path):
    with closing(get_conn(db_path)) as con:
        years = con.execute("SELECT year FROM lastfm_year").fetchall()
        state = con.execute(
            "SELECT status,last_success_at,last_error_code FROM integration_state"
            " WHERE name='lastfm'"
        ).fetchone()
    return len(years), tuple(state)


@pytest.mark.parametrize("fail", [False, True], ids=["resumo", "falha"])
@pytest.mark.parametrize(
    ("then", "username"),
    [("desconectar", None), ("outra-conta", "outro-usuario"), ("mesmo-usuario", "usuario-teste")],
)
def test_a_read_started_before_disconnecting_never_touches_the_new_state(
    injected, db_path, then, username, fail
):
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    started, release = gated(injected.state, fail=fail)
    assert injected.post("/api/lastfm/sync", headers=HEADERS).status_code == 202
    assert started.wait(10)
    injected.delete("/api/lastfm/credentials", headers=HEADERS)
    if username:
        injected.put(
            "/api/lastfm/credentials", headers=HEADERS, json={**BODY, "username": username}
        )
    release.set()
    injected.app.state.jobs.join()
    assert lastfm_rows(db_path) == (0, ("atrasada" if username else "desligada", None, None))
    assert [b["key"] for b in year_view(injected)["blocks"]] == []


def test_lastfm_has_a_row_in_the_common_integration_state(injected):
    def entry():
        found = [i for i in injected.get("/api/settings").json()["integrations"]]
        return next(i for i in found if i["name"] == "lastfm")

    assert entry()["status"] == "desligada"
    injected.put("/api/lastfm/credentials", headers=HEADERS, json=BODY)
    assert entry()["status"] == "atrasada"
    sync(injected)
    assert entry()["status"] == "ok"
    assert entry()["last_success_at"].startswith("2026-10-28")
    injected.state["handler"] = handler(name="invalid_key.json")
    sync(injected)
    assert (entry()["status"], entry()["last_error_code"]) == ("precisa_entrar", "unauthorized")
    injected.delete("/api/lastfm/credentials", headers=HEADERS)
    assert (entry()["status"], entry()["last_success_at"]) == ("desligada", None)
