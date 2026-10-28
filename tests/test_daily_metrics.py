"""X-3: passos e frequência cardíaca de repouso do Gadgetbridge, desligados por padrão."""

import json
import logging
from contextlib import closing
from datetime import UTC, date, datetime
from io import BytesIO
from zipfile import ZipFile

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.routers.time_band import get_clock
from app.routers.time_habits import get_today
from app.services.money.exports import EXPORT_TABLES, export_data
from tests.gadgetbridge_db import build, load
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
NOW = datetime(2026, 10, 26, 12, 0, tzinfo=UTC)
TODAY = date(2026, 10, 26)
GB = "/api/time/band"
WEEK = "/api/rituals/weeks/2026-10-19"
YEAR = "/api/rituals/years/2026"
AVERAGES = {"steps_avg": 8400, "steps_days": 5, "resting_hr_avg": 60, "resting_hr_days": 4}


@pytest.fixture
def folder(tmp_path):
    pasta = tmp_path / "export"
    pasta.mkdir()
    build(pasta / "Gadgetbridge")
    return pasta


@pytest.fixture(autouse=True)
def clock(client):
    client.app.dependency_overrides[get_clock] = lambda: lambda: NOW
    client.app.dependency_overrides[get_today] = lambda: TODAY


def configure(client, folder, enabled=None):
    body = {"folder": str(folder), "device_id": 1}
    if enabled is not None:
        body["daily_metrics_enabled"] = enabled
    response = client.put(GB, headers=HEADERS, json=body)
    assert response.status_code == 200, response.text
    return response.json()


def read(client):
    response = client.post(f"{GB}/read", headers=HEADERS)
    assert response.status_code == 200, response.text
    return response.json()


def rows(db_path):
    with closing(get_conn(db_path)) as con:
        sql = "SELECT local_date, kind, value, source FROM daily_metric ORDER BY 1, 2"
        return [tuple(r) for r in con.execute(sql)]


def year_blocks(client, year=2026):
    return {b["key"]: b["data"] for b in client.get(f"/api/rituals/years/{year}").json()["blocks"]}


def test_desligado_por_padrao_nao_le_nem_grava(client, folder, db_path):
    assert configure(client, folder)["daily_metrics_enabled"] is False
    read(client)
    assert rows(db_path) == []
    assert client.get(WEEK).json()["daily_metrics"] is None
    assert "passos_fc" not in year_blocks(client)


def test_ligado_grava_um_numero_por_dia_sem_hoje_e_so_do_aparelho(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    assert rows(db_path) == [
        ("2026-10-20", "fc_repouso", 60, "gadgetbridge"),
        ("2026-10-20", "passos", 8000, "gadgetbridge"),
        ("2026-10-21", "fc_repouso", 58, "gadgetbridge"),
        ("2026-10-21", "passos", 7000, "gadgetbridge"),
        ("2026-10-22", "passos", 9000, "gadgetbridge"),
        ("2026-10-23", "fc_repouso", 62, "gadgetbridge"),
        ("2026-10-23", "passos", 6000, "gadgetbridge"),
        ("2026-10-25", "fc_repouso", 59, "gadgetbridge"),
        ("2026-10-25", "passos", 12000, "gadgetbridge"),
    ]


def test_ligar_depois_da_primeira_leitura_le_o_mesmo_arquivo_de_novo(client, folder, db_path):
    configure(client, folder)
    read(client)
    assert rows(db_path) == []
    assert configure(client, folder, enabled=True)["daily_metrics_enabled"] is True
    read(client)
    assert len(rows(db_path)) == 9


def test_arquivo_novo_atualiza_o_dia_sem_duplicar(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    metrics = [m for m in load()["metricas"] if m["device_id"] == 1]
    metrics[0] = {**metrics[0], "steps": 8100}
    (folder / "Gadgetbridge").unlink()
    build(folder / "Gadgetbridge", metrics=metrics)
    read(client)
    found = rows(db_path)
    assert len(found) == 9
    assert ("2026-10-20", "passos", 8100, "gadgetbridge") in found


def test_desligar_apaga_o_que_foi_guardado(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    assert configure(client, folder, enabled=False)["daily_metrics_enabled"] is False
    assert rows(db_path) == []
    assert client.get(WEEK).json()["daily_metrics"] is None


def test_put_sem_o_campo_mantem_a_escolha(client, folder):
    configure(client, folder, enabled=True)
    assert configure(client, folder)["daily_metrics_enabled"] is True


def test_semana_traz_a_media_dos_dias_com_numero(client, folder):
    configure(client, folder, enabled=True)
    read(client)
    assert client.get(WEEK).json()["daily_metrics"] == AVERAGES
    # Semana sem nenhum dia: sem bloco, nunca zero.
    assert client.get("/api/rituals/weeks/2026-10-05").json()["daily_metrics"] is None


def test_ano_registra_o_bloco_pelo_ponto_de_extensao(client, folder):
    configure(client, folder, enabled=True)
    read(client)
    assert year_blocks(client)["passos_fc"] == AVERAGES
    assert "passos_fc" not in year_blocks(client, 2025)


def test_passos_e_fc_sem_pasta_mantem_ultimo_valor_com_data(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    (folder / "Gadgetbridge").unlink()
    body = read(client)
    assert body["status"] == "atrasada"
    assert body["last_success_at"] == "2026-10-26T12:00:00+00:00"
    assert len(rows(db_path)) == 9
    assert client.get(WEEK).json()["daily_metrics"] == AVERAGES
    assert client.get("/api/health").status_code == 200


def test_exportacao_completa_inclui_a_tabela(client, folder, db_path):
    assert "daily_metric" in EXPORT_TABLES
    configure(client, folder, enabled=True)
    read(client)
    with closing(get_conn(db_path)) as con:
        data = export_data(con, "csv")
    zipped = ZipFile(BytesIO(data))
    assert "daily_metric.csv" in zipped.namelist()
    assert b"passos" in zipped.read("daily_metric.csv")


def test_log_da_leitura_nao_traz_valores(client, folder, caplog):
    caplog.set_level(logging.DEBUG)
    configure(client, folder, enabled=True)
    read(client)
    text = " ".join(f"{r.getMessage()} {r.__dict__}" for r in caplog.records)
    assert "12000" not in text
    assert "8000" not in text


def test_fichas_do_mcp_nao_trazem_passos_nem_frequencia(client, folder, db_path):
    from core.reviews.sheets import month_sheet, week_sheet

    configure(client, folder, enabled=True)
    read(client)
    with closing(get_conn(db_path)) as con:
        sheets = [
            week_sheet(con, date(2026, 10, 19), today=TODAY),
            month_sheet(con, "2026-10", today=TODAY),
        ]
    text = json.dumps(sheets, default=str)
    for forbidden in ("passos", "steps", "fc_repouso", "resting", "12000", "daily_metric"):
        assert forbidden not in text


def test_migracao_cria_a_tabela_e_a_opcao_desligada(tmp_path):
    version = next(n for n, p in _MIGRATIONS if p.name == "daily_metrics.sql")
    path = tmp_path / "app.db"
    before = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    init_db(path, migrations=before)
    with closing(get_conn(path)) as con:
        found = con.execute("SELECT name FROM sqlite_master WHERE name='daily_metric'")
        assert found.fetchone() is None
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT daily_metrics_enabled FROM settings").fetchone()[0] == 0
        columns = [r[1] for r in con.execute("PRAGMA table_info(daily_metric)")]
        assert columns == ["local_date", "kind", "value", "source"]
