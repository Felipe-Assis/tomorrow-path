"""X-3: passos e frequência cardíaca de repouso do Gadgetbridge, desligados por padrão."""

import json
import logging
import sqlite3
from contextlib import closing
from datetime import UTC, date, datetime, timedelta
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


def count(db_path, table):
    with closing(get_conn(db_path)) as con:
        return con.execute(f"SELECT count(*) FROM {table}").fetchone()[0]


def rebuild(folder, metrics, sessions=None):
    """Troca o arquivo exportado por outro com as mesmas noites e estes números."""
    (folder / "Gadgetbridge").unlink()
    build(folder / "Gadgetbridge", metrics=metrics, sessions=sessions)


def device_metrics(device=1):
    return [m for m in load()["metricas"] if m["device_id"] == device]


def undo(client, body):
    response = client.post(f"{GB}/batches/{body['last_batch']['id']}/undo", headers=HEADERS)
    assert response.status_code == 200, response.text
    return response.json()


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


def log_text(records):
    # Só mensagem e argumentos: created, msecs e relativeCreated podem conter qualquer número.
    return " ".join(f"{r.getMessage()} {r.args}" for r in records)


def assert_log_sem_valores(records):
    text = log_text(records)
    assert "12000" not in text
    assert "8000" not in text


def make_record(**fields):
    base = {"name": "t", "levelno": logging.INFO, "pathname": "x", "lineno": 1}
    return logging.makeLogRecord({**base, **fields})


def test_log_ignora_campos_de_tempo():
    quiet = make_record(msg="leitura ok", relativeCreated=12000.5, msecs=8000.1, created=18000.0)
    assert_log_sem_valores([quiet])


def test_log_com_valor_so_na_mensagem_falha_a_checagem():
    leaky = make_record(msg="passos 12000")
    assert not leaky.args
    with pytest.raises(AssertionError):
        assert_log_sem_valores([leaky])


def test_log_com_valor_so_nos_args_falha_a_checagem():
    # Os args não entram na mensagem (sem %s): getMessage() não traz o valor.
    leaky = make_record(msg="leitura ok", args={"passos": 12000})
    assert "12000" not in leaky.getMessage()
    with pytest.raises(AssertionError):
        assert_log_sem_valores([leaky])


def test_log_da_leitura_nao_traz_valores(client, folder, caplog):
    caplog.set_level(logging.DEBUG)
    configure(client, folder, enabled=True)
    read(client)
    assert_log_sem_valores(caplog.records)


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
        assert columns == [
            "local_date",
            "kind",
            "value",
            "source",
            "device_id",
            "import_batch_id",
        ]


def test_dia_ignorado_como_hoje_entra_no_dia_seguinte_sem_mudar_o_arquivo(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    assert ("2026-10-26", "passos", 3000, "gadgetbridge") not in rows(db_path)
    nights = count(db_path, "sleep_night")
    # O arquivo é o mesmo (tamanho e data iguais); só o relógio andou um dia.
    client.app.dependency_overrides[get_clock] = lambda: lambda: NOW + timedelta(days=1)
    read(client)
    found = rows(db_path)
    assert ("2026-10-26", "passos", 3000, "gadgetbridge") in found
    assert ("2026-10-26", "fc_repouso", 57, "gadgetbridge") in found
    assert len(found) == 11
    assert count(db_path, "sleep_night") == nights


def test_resumo_diario_com_colunas_diferentes_para_a_leitura_e_mantem_os_numeros(
    client, folder, db_path
):
    configure(client, folder, enabled=True)
    before = read(client)
    rebuild(folder, device_metrics())
    with closing(sqlite3.connect(folder / "Gadgetbridge")) as con, con:
        con.execute('ALTER TABLE "XIAOMI_DAILY_SUMMARY_SAMPLE" RENAME COLUMN HR_RESTING TO HR_REST')
    after = read(client)
    assert after["status"] == "erro"
    assert after["last_error_code"] == "invalid_response"
    assert after["last_success_at"] == before["last_success_at"]
    assert len(rows(db_path)) == 9
    assert client.get(WEEK).json()["daily_metrics"] == AVERAGES


def test_correcao_para_sem_medida_retira_o_numero_antigo(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    metrics = device_metrics()
    metrics[0] = {**metrics[0], "steps": 8100, "hr_resting": 0}
    metrics[1] = {**metrics[1], "steps": 0, "hr_resting": 0}
    rebuild(folder, metrics)
    read(client)
    found = rows(db_path)
    assert ("2026-10-20", "passos", 8100, "gadgetbridge") in found
    assert not [r for r in found if r[0] == "2026-10-20" and r[1] == "fc_repouso"]
    assert not [r for r in found if r[0] == "2026-10-21"]
    assert len(found) == 6


def test_arquivo_com_menos_dias_nao_apaga_os_dias_que_ficaram_de_fora(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    rebuild(folder, device_metrics()[3:])
    read(client)
    assert len(rows(db_path)) == 9


def test_trocar_o_aparelho_nao_mistura_os_numeros_do_anterior(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    client.put(GB, headers=HEADERS, json={"folder": str(folder), "device_id": 2})
    read(client)
    assert rows(db_path) == [
        ("2026-10-24", "fc_repouso", 70, "gadgetbridge"),
        ("2026-10-24", "passos", 5000, "gadgetbridge"),
    ]


def test_desfazer_a_primeira_leitura_tira_os_numeros_que_ela_trouxe(client, folder, db_path):
    configure(client, folder, enabled=True)
    body = read(client)
    assert len(rows(db_path)) == 9
    undo(client, body)
    assert rows(db_path) == []
    assert client.get(WEEK).json()["daily_metrics"] is None


def test_leitura_so_com_numeros_vira_lote_e_desfazer_devolve_os_anteriores(client, folder, db_path):
    configure(client, folder, enabled=True)
    first = read(client)
    metrics = device_metrics()
    metrics[0] = {**metrics[0], "steps": 8100}
    rebuild(folder, metrics)
    body = read(client)
    assert body["last_batch"]["id"] != first["last_batch"]["id"]
    assert body["last_batch"]["night_count"] == 0
    assert ("2026-10-20", "passos", 8100, "gadgetbridge") in rows(db_path)
    undo(client, body)
    found = rows(db_path)
    assert ("2026-10-20", "passos", 8000, "gadgetbridge") in found
    assert len(found) == 9


def test_desfazer_a_troca_de_aparelho_devolve_os_numeros_do_anterior(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    client.put(GB, headers=HEADERS, json={"folder": str(folder), "device_id": 2})
    body = read(client)
    assert len(rows(db_path)) == 2
    undo(client, body)
    found = rows(db_path)
    assert len(found) == 9
    assert ("2026-10-24", "passos", 5000, "gadgetbridge") not in found


def test_leitura_sem_nada_novo_nao_cria_lote(client, folder, db_path):
    configure(client, folder, enabled=True)
    read(client)
    batches = count(db_path, "sleep_import_batch")
    rebuild(folder, device_metrics())
    read(client)
    assert count(db_path, "sleep_import_batch") == batches
