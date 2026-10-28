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
