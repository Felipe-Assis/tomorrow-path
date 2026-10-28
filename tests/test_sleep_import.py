"""V-10: noites do Gadgetbridge, sempre a partir do SQLite sintético da fixture."""

import logging
import os
from contextlib import closing
from datetime import UTC, date, datetime
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.jobs.band_watch import check_once
from app.routers.time_band import get_clock
from app.routers.time_habits import get_today
from app.services.money.exports import export_data
from core.time.capacity import FUSO
from tests.gadgetbridge_db import build, load
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
NOW = datetime(2026, 10, 26, 12, 0, tzinfo=UTC)
GB = "/api/time/band"


@pytest.fixture
def folder(tmp_path):
    pasta = tmp_path / "export"
    pasta.mkdir()
    return pasta


@pytest.fixture(autouse=True)
def clock(client):
    client.app.dependency_overrides[get_clock] = lambda: lambda: NOW
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 26)


def configure(client, folder, device_id=None):
    response = client.put(GB, headers=HEADERS, json={"folder": str(folder), "device_id": device_id})
    assert response.status_code == 200, response.text
    return response.json()


def read(client):
    response = client.post(f"{GB}/read", headers=HEADERS)
    assert response.status_code == 200, response.text
    return response.json()


def nights(client):
    return client.get("/api/time/sleep?from=2026-10-01&to=2026-10-31").json()


def only_device_1():
    return [s for s in load()["sessions"] if s["device_id"] == 1]


def rebuild(file, sessions):
    file.unlink()
    build(file, sessions)


def test_importa_noites_do_aparelho_unico_como_lote(client, folder):
    build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    body = read(client)
    assert body["status"] == "ok"
    assert body["last_batch"]["night_count"] == 3
    found = nights(client)
    expected = load()["esperado_aparelho_1"]
    assert [n["wake_date"] for n in found] == [e["wake_date"] for e in expected]
    assert {n["source"] for n in found} == {"gadgetbridge"}
    assert [n["asleep_min"] for n in found] == [e["asleep_min"] for e in expected]
    assert [datetime.fromisoformat(n["bed_at"]) for n in found] == [
        datetime.fromisoformat(e["bed_at"]) for e in expected
    ]


def test_arquivo_novo_so_traz_o_que_veio_depois(client, folder, db_path):
    file = build(folder / "Gadgetbridge", only_device_1()[:2])
    configure(client, folder)
    assert read(client)["last_batch"]["night_count"] == 2
    assert read(client)["last_batch"]["night_count"] == 2
    rebuild(file, only_device_1())
    assert read(client)["last_batch"]["night_count"] == 1
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT count(*) FROM sleep_night").fetchone()[0] == 3
        assert con.execute("SELECT count(*) FROM sleep_import_batch").fetchone()[0] == 2


def test_nao_abre_o_arquivo_da_pasta_e_nao_deixa_copia(client, folder):
    file = build(folder / "Gadgetbridge", only_device_1())
    before = (file.read_bytes(), os.stat(file).st_mtime_ns)
    configure(client, folder)
    read(client)
    assert (file.read_bytes(), os.stat(file).st_mtime_ns) == before
    assert [p.name for p in folder.iterdir()] == ["Gadgetbridge"]


def test_registro_manual_vence_e_sobrevive_ao_desfazer(client, folder):
    put = client.put(
        "/api/time/sleep/2026-10-22",
        headers=HEADERS,
        json={"bed_at": "2026-10-22T01:00:00-03:00", "wake_at": "2026-10-22T08:00:00-03:00"},
    )
    assert put.status_code == 200
    build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    batch = read(client)["last_batch"]
    by_day = {n["wake_date"]: n for n in nights(client)}
    assert by_day["2026-10-22"]["source"] == "manual"
    assert by_day["2026-10-21"]["source"] == "gadgetbridge"
    client.post(f"{GB}/batches/{batch['id']}/undo", headers=HEADERS)
    assert [(n["wake_date"], n["source"]) for n in nights(client)] == [("2026-10-22", "manual")]


def test_desfazer_apaga_so_as_noites_do_lote_e_nao_reimporta(client, folder):
    file = build(folder / "Gadgetbridge", only_device_1()[:2])
    configure(client, folder)
    first = read(client)["last_batch"]
    rebuild(file, only_device_1())
    second = read(client)["last_batch"]
    body = client.post(f"{GB}/batches/{second['id']}/undo", headers=HEADERS).json()
    assert [n["wake_date"] for n in nights(client)] == ["2026-10-21", "2026-10-22"]
    assert body["last_batch"]["id"] == first["id"]
    assert client.post(f"{GB}/batches/{second['id']}/undo", headers=HEADERS).status_code == 409
    assert client.post(f"{GB}/batches/999/undo", headers=HEADERS).status_code == 404
    rebuild(file, only_device_1())
    read(client)
    assert [n["wake_date"] for n in nights(client)] == ["2026-10-21", "2026-10-22"]


def test_marca_automatica_do_habito_de_acordar_usa_auto_rule(client, folder):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 1)
    habit = client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Acordar até 07:00",
            "start_date": "2026-10-01",
            "auto_rule": {"kind": "acordar_ate", "time": "07:00", "tolerance_min": 0},
        },
    )
    assert habit.status_code in (200, 201), habit.text
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 26)
    build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    batch = read(client)["last_batch"]
    page = client.get("/api/time/habits?date=2026-10-26").json()["habits"][0]
    marks = {d["date"]: d["result"] for d in page["days"] if d.get("result")}
    assert marks.get("2026-10-21") == "feito"
    assert marks.get("2026-10-22") == "feito"
    client.post(f"{GB}/batches/{batch['id']}/undo", headers=HEADERS)
    page = client.get("/api/time/habits?date=2026-10-26").json()["habits"][0]
    assert not [d for d in page["days"] if d.get("result")]


def test_mais_de_um_aparelho_espera_a_escolha(client, folder):
    build(folder / "Gadgetbridge")
    configure(client, folder)
    body = read(client)
    assert body["devices_seen"] == [1, 2]
    assert body["last_batch"] is None
    assert nights(client) == []
    configure(client, folder, device_id=2)
    assert read(client)["status"] == "ok"
    assert [n["wake_date"] for n in nights(client)] == ["2026-10-24"]


def test_tabela_diferente_para_a_importacao_e_mantem_as_noites(client, folder):
    file = build(folder / "Gadgetbridge", only_device_1()[:1])
    configure(client, folder)
    read(client)
    file.unlink()
    build(file, schema='CREATE TABLE "DEVICE" ("_id" INTEGER PRIMARY KEY);')
    body = read(client)
    assert body["status"] == "erro"
    assert body["last_error_code"] == "invalid_response"
    assert body["unreadable_file_date"] == datetime.now(FUSO).date().isoformat()
    assert [n["wake_date"] for n in nights(client)] == ["2026-10-21"]
    assert client.get("/api/health").status_code == 200


def test_pulseira_sem_pasta_mantem_ultimo_valor_com_data(client, folder, tmp_path):
    build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    read(client)
    (folder / "Gadgetbridge").unlink()
    body = read(client)
    assert body["status"] == "atrasada"
    assert body["last_success_at"] == "2026-10-26T12:00:00+00:00"
    assert len(nights(client)) == 3
    integrations = client.get("/api/settings").json()["integrations"]
    band = next(i for i in integrations if i["name"] == "band")
    assert band["status"] == "atrasada"
    assert client.get("/api/health").status_code == 200
    configure(client, tmp_path / "nao_existe")
    assert read(client)["status"] == "atrasada"
    assert client.get("/api/health").status_code == 200


@pytest.mark.parametrize(
    "folder_text",
    [
        "\\\\servidor\\share",
        "//servidor/share",
        "/\\servidor.invalido/share",
        "\\/servidor.invalido/share",
        "relativa/pasta",
        "C:\\a\\..\\b",
        "",
    ],
    ids=[
        "unc",
        "unc_barra",
        "unc_barra_e_contra",
        "unc_contra_e_barra",
        "relativa",
        "ponto_ponto",
        "vazio",
    ],
)
def test_pasta_invalida_e_recusada(client, folder_text, monkeypatch):
    # Nenhum acesso a disco antes de recusar: um stat em UNC já falaria com a rede.
    touched = []
    original = Path.stat

    def spy(self, *args, **kwargs):
        if "servidor" in str(self):
            touched.append(str(self))
        return original(self, *args, **kwargs)

    monkeypatch.setattr(Path, "stat", spy)
    response = client.put(GB, headers=HEADERS, json={"folder": folder_text})
    assert response.status_code == 422
    assert response.json()["code"] == "band_folder"
    assert touched == []
    assert client.get(GB).json()["folder"] is None


def test_get_nao_escreve_e_sem_pasta_a_fonte_fica_desligada(client, db_path):
    with closing(get_conn(db_path)) as con:
        before = list(con.iterdump())
    body = client.get(GB).json()
    assert body["status"] == "desligada"
    assert body["folder"] is None
    with closing(get_conn(db_path)) as con:
        assert list(con.iterdump()) == before
    assert client.post(f"{GB}/read", headers=HEADERS).status_code == 200


def test_vigia_nao_derruba_o_app_e_nao_loga_conteudo(client, folder, db_path, caplog):
    (folder / "Gadgetbridge").write_bytes(b"segredo-sintetico" * 30)
    configure(client, folder)
    with caplog.at_level(logging.DEBUG):
        check_once(db_path)
    assert "segredo-sintetico" not in caplog.text
    assert str(folder) not in caplog.text
    assert client.get(GB).json()["status"] == "erro"


def test_exportacao_completa_inclui_as_tabelas_novas(client, folder, db_path):
    build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    read(client)
    with closing(get_conn(db_path)) as con:
        data = export_data(con, "csv")
    names = set(ZipFile(BytesIO(data)).namelist())
    assert {"sleep_import_batch.csv", "band_import_state.csv"} <= names


def test_migracao_preserva_noites_e_integracao_band(tmp_path):
    path = tmp_path / "upgrade.db"
    old = [(v, f.read_text(encoding="utf-8")) for v, f in _MIGRATIONS[:-1]]
    init_db(path, migrations=old)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO sleep_night(wake_date,bed_at,wake_at,source,recorded_at)"
            " VALUES ('2026-10-20','2026-10-19T23:00:00-03:00','2026-10-20T07:00:00-03:00',"
            "'manual','2026-10-20T10:00:00Z')"
        )
    init_db(path)
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT * FROM sleep_night").fetchone()
        assert row["import_batch_id"] is None and row["source"] == "manual"
        detail = con.execute("SELECT detail FROM integration_state WHERE name='band'").fetchone()
        assert detail[0] == "arquivo"
        assert con.execute("SELECT folder FROM band_import_state").fetchone()[0] is None


def session(bed, wake, **extra):
    return {
        "device_id": 1, "bed": bed, "wake": wake, "total": 420, "deep": 90, "light": 250,
        "rem": 60, "awake": 20, **extra,
    }  # fmt: skip


def acordar_ate_7h(client):
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 1)
    habit = client.post(
        "/api/time/habits",
        headers=HEADERS,
        json={
            "name": "Acordar até 07:00",
            "start_date": "2026-10-01",
            "auto_rule": {"kind": "acordar_ate", "time": "07:00", "tolerance_min": 0},
        },
    )
    assert habit.status_code in (200, 201), habit.text
    client.app.dependency_overrides[get_today] = lambda: date(2026, 10, 26)


def marks(client):
    page = client.get("/api/time/habits?date=2026-10-26").json()["habits"][0]
    return {d["date"]: d["result"] for d in page["days"] if d.get("result")}


def test_desfazer_atualizacao_devolve_a_noite_do_lote_anterior(client, folder):
    acordar_ate_7h(client)
    first = session("2026-10-20T23:30:00-03:00", "2026-10-21T06:30:00-03:00")
    file = build(folder / "Gadgetbridge", [first])
    configure(client, folder)
    read(client)
    before = nights(client)
    assert marks(client) == {"2026-10-21": "feito"}
    # Exportação posterior estende o despertar da mesma noite; o lote B atualiza a noite do A.
    rebuild(file, [session("2026-10-20T23:30:00-03:00", "2026-10-21T07:30:00-03:00")])
    second = read(client)["last_batch"]
    assert nights(client)[0]["wake_at"].startswith("2026-10-21T07:30")
    assert marks(client) == {"2026-10-21": "falta"}
    body = client.post(f"{GB}/batches/{second['id']}/undo", headers=HEADERS).json()
    assert nights(client) == before
    assert marks(client) == {"2026-10-21": "feito"}
    assert body["last_batch"]["night_count"] == 1


def test_so_a_ultima_leitura_pode_ser_desfeita(client, folder):
    file = build(folder / "Gadgetbridge", only_device_1()[:2])
    configure(client, folder)
    first = read(client)["last_batch"]
    rebuild(file, only_device_1())
    second = read(client)["last_batch"]
    response = client.post(f"{GB}/batches/{first['id']}/undo", headers=HEADERS)
    assert response.status_code == 409
    assert response.json()["code"] == "band_batch_not_latest"
    assert len(nights(client)) == 3
    assert client.post(f"{GB}/batches/{second['id']}/undo", headers=HEADERS).status_code == 200


def test_arquivo_restaurado_com_os_mesmos_metadados_volta_a_ok(client, folder):
    file = build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    read(client)
    hidden = folder / "oculto"
    file.rename(hidden)
    assert read(client)["status"] == "atrasada"
    hidden.rename(file)
    body = read(client)
    assert body["status"] == "ok"
    assert body["last_error_code"] is None
    assert body["last_batch"]["night_count"] == 3
    assert len(nights(client)) == 3


def test_arquivo_ilegivel_que_volta_continua_com_erro(client, folder):
    file = build(
        folder / "Gadgetbridge", schema='CREATE TABLE "DEVICE" ("_id" INTEGER PRIMARY KEY);'
    )
    configure(client, folder)
    assert read(client)["status"] == "erro"
    hidden = folder / "oculto"
    file.rename(hidden)
    assert read(client)["status"] == "atrasada"
    hidden.rename(file)
    body = read(client)
    assert body["status"] == "erro"
    assert body["unreadable_file_date"] is not None


def test_segundo_aparelho_depois_do_primeiro_nao_entra_sem_escolha(client, folder):
    file = build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    assert read(client)["device_id"] == 1
    # Só o aparelho 2 tem sessão nova: o filtro incremental esconde o 1 da próxima leitura.
    rebuild(file, load()["sessions"])
    body = read(client)
    assert body["devices_seen"] == [1, 2]
    assert body["device_id"] == 1
    last = nights(client)[-1]
    assert (last["wake_date"], last["wake_at"][:16]) == ("2026-10-24", "2026-10-24T05:30")


def test_trocar_de_aparelho_olha_as_noites_antigas_dele(client, folder):
    build(
        folder / "Gadgetbridge",
        [
            session("2026-10-24T23:00:00-03:00", "2026-10-25T07:00:00-03:00"),
            session("2026-10-22T23:00:00-03:00", "2026-10-23T07:00:00-03:00", device_id=2),
        ],
    )
    configure(client, folder, device_id=1)
    read(client)
    configure(client, folder, device_id=2)
    read(client)
    assert [n["wake_date"] for n in nights(client)] == ["2026-10-23", "2026-10-25"]


def test_ultima_noite_e_exposta_para_o_aviso_de_noites_paradas(client, folder):
    build(folder / "Gadgetbridge", only_device_1())
    configure(client, folder)
    assert client.get(GB).json()["last_night_date"] is None
    assert read(client)["last_night_date"] == "2026-10-24"
