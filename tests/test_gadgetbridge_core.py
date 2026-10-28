from datetime import UTC, datetime

import pytest

from core.integrations.gadgetbridge import GadgetbridgeUnreadable, read_sessions
from tests.gadgetbridge_db import build, load


def test_le_noites_do_aparelho_e_ignora_cochilo(tmp_path):
    path = build(tmp_path / "Gadgetbridge")
    found = [s for s in read_sessions(path, None) if s.device_id == 1]
    expected = load()["esperado_aparelho_1"]
    assert [(s.bed_at, s.wake_at, s.asleep_min) for s in found] == [
        (datetime.fromisoformat(e["bed_at"]), datetime.fromisoformat(e["wake_at"]), e["asleep_min"])
        for e in expected
    ]
    assert all(s.bed_at.tzinfo is not None for s in found)


def test_since_traz_so_o_que_veio_depois(tmp_path):
    path = build(tmp_path / "Gadgetbridge")
    since = datetime(2026, 10, 22, 12, 0, tzinfo=UTC)
    found = read_sessions(path, since)
    assert {s.wake_at.date().isoformat() for s in found} == {"2026-10-24"}
    assert {s.device_id for s in found} == {1, 2}


def test_abre_so_para_leitura(tmp_path):
    path = build(tmp_path / "Gadgetbridge")
    before = path.read_bytes()
    read_sessions(path, None)
    assert path.read_bytes() == before
    assert not list(tmp_path.glob("Gadgetbridge-*"))


@pytest.mark.parametrize(
    "schema",
    [
        'CREATE TABLE "DEVICE" ("_id" INTEGER PRIMARY KEY);',
        'CREATE TABLE "XIAOMI_SLEEP_TIME_SAMPLE" ("TIMESTAMP" INTEGER, "DEVICE_ID" INTEGER);',
    ],
    ids=["sem_tabela", "coluna_ausente"],
)
def test_tabela_ausente_ou_diferente_e_recusada(tmp_path, schema):
    path = build(tmp_path / "Gadgetbridge", schema=schema)
    with pytest.raises(GadgetbridgeUnreadable):
        read_sessions(path, None)


def test_arquivo_que_nao_e_sqlite_e_recusado(tmp_path):
    path = tmp_path / "Gadgetbridge"
    path.write_bytes(b"isto nao e um banco" * 20)
    with pytest.raises(GadgetbridgeUnreadable):
        read_sessions(path, None)


def test_le_passos_e_frequencia_por_dia_e_trata_zero_como_sem_medida(tmp_path):
    from datetime import date

    from core.integrations.gadgetbridge import DailyMetric, read_daily_metrics

    found = [m for m in read_daily_metrics(build(tmp_path / "Gadgetbridge")) if m.device_id == 1]
    assert found == [
        DailyMetric(1, date(2026, 10, 20), 8000, 60),
        DailyMetric(1, date(2026, 10, 21), 7000, 58),
        DailyMetric(1, date(2026, 10, 22), 9000, None),
        DailyMetric(1, date(2026, 10, 23), 6000, 62),
        # Sem nenhuma medida: o dia fica na lista para a importação retirar o número antigo.
        DailyMetric(1, date(2026, 10, 24), None, None),
        DailyMetric(1, date(2026, 10, 25), 12000, 59),
        DailyMetric(1, date(2026, 10, 26), 3000, 57),
    ]


def test_arquivo_sem_resumo_diario_nao_tem_passos_nem_frequencia(tmp_path):
    import sqlite3
    from contextlib import closing

    from core.integrations.gadgetbridge import read_daily_metrics

    path = build(tmp_path / "Gadgetbridge")
    with closing(sqlite3.connect(path)) as con, con:
        con.execute('DROP TABLE "XIAOMI_DAILY_SUMMARY_SAMPLE"')
    assert read_daily_metrics(path) == []
    assert read_sessions(path, None)


def test_resumo_diario_com_colunas_diferentes_e_recusado(tmp_path):
    import sqlite3
    from contextlib import closing

    from core.integrations.gadgetbridge import read_daily_metrics

    path = build(tmp_path / "Gadgetbridge")
    with closing(sqlite3.connect(path)) as con, con:
        con.execute('ALTER TABLE "XIAOMI_DAILY_SUMMARY_SAMPLE" RENAME COLUMN HR_RESTING TO HR_REST')
    with pytest.raises(GadgetbridgeUnreadable):
        read_daily_metrics(path)
    assert read_sessions(path, None)


def test_modulo_usa_so_fim_de_linha_lf():
    from pathlib import Path

    import core.integrations.gadgetbridge as module

    assert b"\r" not in Path(module.__file__).read_bytes()
