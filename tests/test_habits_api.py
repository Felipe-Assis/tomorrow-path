"""API de hábitos e pausas (WP 2.4, F-23).

Fontes: docs/plan/03-arquitetura.md §4.2 (`habit`, `habit_record`, `pause`), §5.2 e §6
(`/time/habits`, `/pauses`); docs/adr/09-habitos-sem-streak.md;
docs/research/11-sono-e-smart-band.md §3.3 (`auto_rule`); global-constraints §6 (erro
`{code, message}`, cabeçalho nas mutações).
"""

import json
import re
import sqlite3
import threading
from contextlib import closing
from datetime import date, timedelta
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.db import _MIGRATIONS, get_conn, init_db
from app.main import create_app
from app.routers.time_habits import get_today
from app.settings import Settings
from core.time.habits import multiplier

HOJE = date(2026, 10, 24)
H = {"X-TomorrowPath": "1"}
ROOT = Path(__file__).resolve().parents[1]


def dia(offset: int) -> str:
    return (HOJE + timedelta(days=offset)).isoformat()


@pytest.fixture
def relogio():
    return {"hoje": HOJE}


@pytest.fixture
def client(tmp_path, relogio):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "index.html").write_text("<main>TomorrowPath</main>", encoding="utf-8")
    app = create_app(Settings(app_db_path=tmp_path / "test.db", frontend_dist_path=dist))
    app.dependency_overrides[get_today] = lambda: relogio["hoje"]
    with TestClient(app, base_url="http://127.0.0.1:8792") as test_client:
        yield test_client


def criar(client, **extra):
    body = {"name": "Caminhada", "trigger": "depois do café", "minimum": "10 min", **extra}
    response = client.post("/api/time/habits", json=body, headers=H)
    assert response.status_code == 201, response.text
    return response.json()


def lista(client, **params):
    response = client.get("/api/time/habits", params=params)
    assert response.status_code == 200, response.text
    return response.json()


def test_migracao_sobe_da_versao_anterior_sem_perder_dados(tmp_path):
    path = tmp_path / "upgrade.db"
    # Relativo à posição de habits.sql na lista: o número muda quando outra migração entra antes.
    versao = next(n for n, file in _MIGRATIONS if file.name == "habits.sql")
    todas = [(n, file.read_text(encoding="utf-8")) for n, file in _MIGRATIONS if n <= versao]
    init_db(path, migrations=todas[:-1])
    with closing(get_conn(path)) as con:
        con.execute("INSERT INTO job(kind, dedup_key, status) VALUES ('x', 'a', 'queued')")
        con.commit()
    init_db(path, migrations=todas)
    with closing(get_conn(path)) as con:
        assert con.execute("PRAGMA user_version").fetchone()[0] == versao
        assert con.execute("SELECT count(*) FROM job").fetchone()[0] == 1
        tables = {row[0] for row in con.execute("SELECT name FROM sqlite_master")}
        assert {"habit", "habit_record", "pause"} <= tables
        columns = {row[1] for row in con.execute("PRAGMA table_info(habit)")}
        assert "auto_rule" in columns


def test_banco_recusa_frequencia_invalida_e_pausa_com_dois_alvos(tmp_path):
    path = tmp_path / "check.db"
    init_db(path)
    with closing(get_conn(path)) as con:
        segmentos = json.dumps([{"start": dia(0), "n": 4, "d": 3}])
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO habit(name, frequency_n, frequency_days, period_anchor, "
                "frequency_segments, start_date, created_at, updated_at) "
                "VALUES ('x', 4, 3, ?, ?, ?, 'a', 'a')",
                (dia(0), segmentos, dia(0)),
            )
        with pytest.raises(sqlite3.IntegrityError):
            con.execute(
                "INSERT INTO pause(start_date, created_at, updated_at) VALUES (?, 'a', 'a')",
                (dia(0),),
            )


def test_cria_habito_diario_com_forca_zero(client):
    habito = criar(client)
    assert habito["frequency_n"] == 1 and habito["frequency_days"] == 1
    assert habito["start_date"] == dia(0)
    assert habito["strength"] == 0.0
    assert habito["missed_in_row"] == 0
    assert habito["paused"] is False
    assert [d["date"] for d in habito["days"]] == [dia(i) for i in range(-6, 1)]
    assert lista(client)["habits"][0]["id"] == habito["id"]


def test_marcar_hoje_sobe_a_forca_e_repetir_nao_duplica(client, tmp_path):
    habito = criar(client)
    url = f"/api/time/habits/{habito['id']}/records/{dia(0)}"
    primeira = client.put(url, json={"result": "feito"}, headers=H)
    segunda = client.put(url, json={"result": "feito"}, headers=H)
    assert primeira.status_code == segunda.status_code == 200
    assert primeira.json()["strength"] == segunda.json()["strength"] > 0
    with closing(get_conn(tmp_path / "test.db")) as con:
        assert con.execute("SELECT count(*) FROM habit_record").fetchone()[0] == 1
    assert segunda.json()["days"][-1]["result"] == "feito"


def test_trocar_a_marca_e_apagar_recalculam(client):
    habito = criar(client)
    url = f"/api/time/habits/{habito['id']}/records/{dia(0)}"
    assert (
        client.put(url, json={"result": "minimo"}, headers=H).json()["days"][-1]["result"]
        == "minimo"
    )
    apagado = client.delete(url, headers=H)
    assert apagado.status_code == 200
    assert apagado.json()["strength"] == 0.0
    assert apagado.json()["days"][-1]["result"] is None
    assert client.delete(url, headers=H).status_code == 200


def test_dia_aberto_nao_reduz_e_dia_encerrado_reduz(client, relogio):
    habito = criar(client)
    url = f"/api/time/habits/{habito['id']}/records/{dia(0)}"
    forca = client.put(url, json={"result": "feito"}, headers=H).json()["strength"]
    relogio["hoje"] = HOJE + timedelta(days=1)
    amanha = lista(client)["habits"][0]
    assert amanha["strength"] == forca
    relogio["hoje"] = HOJE + timedelta(days=2)
    depois = lista(client)["habits"][0]
    assert 0 < depois["strength"] < forca
    assert depois["missed_in_row"] == 1


def test_aviso_so_depois_de_duas_oportunidades_vencidas(client, relogio):
    criar(client)
    relogio["hoje"] = HOJE + timedelta(days=1)
    assert lista(client)["habits"][0]["missed_in_row"] == 1
    relogio["hoje"] = HOJE + timedelta(days=2)
    assert lista(client)["habits"][0]["missed_in_row"] == 2


def test_marca_no_futuro_ou_antes_do_inicio_e_recusada(client):
    habito = criar(client)
    base = f"/api/time/habits/{habito['id']}/records"
    futuro = client.put(f"{base}/{dia(1)}", json={"result": "feito"}, headers=H)
    antes = client.put(f"{base}/{dia(-1)}", json={"result": "feito"}, headers=H)
    for response in (futuro, antes):
        assert response.status_code == 422
        assert set(response.json()) == {"code", "message"}


def test_resultado_invalido_e_habito_inexistente(client):
    habito = criar(client)
    invalido = client.put(
        f"/api/time/habits/{habito['id']}/records/{dia(0)}", json={"result": "pulei"}, headers=H
    )
    assert invalido.status_code == 422
    ausente = client.put(
        f"/api/time/habits/999/records/{dia(0)}", json={"result": "feito"}, headers=H
    )
    assert ausente.status_code == 404
    assert ausente.json()["code"] == "habit_not_found"


def test_frequencia_valida_no_cadastro(client):
    for n, d in [(0, 7), (8, 7), (1, 400)]:
        response = client.post(
            "/api/time/habits",
            json={"name": "Violão", "frequency_n": n, "frequency_days": d},
            headers=H,
        )
        assert response.status_code == 422


def test_tres_por_semana_mostra_periodo_aberto(client):
    habito = criar(client, name="Violão", frequency_n=3, frequency_days=7)
    url = f"/api/time/habits/{habito['id']}/records/{dia(0)}"
    marcado = client.put(url, json={"result": "feito"}, headers=H).json()
    assert marcado["strength"] == 0.0
    assert marcado["open_period"] == {"start": dia(0), "end": dia(6), "done": 1, "target": 3}


def test_mudar_frequencia_cria_segmento_sem_reescrever_o_passado(client, relogio, tmp_path):
    habito = criar(client)
    for offset in (0, 1, 2):
        relogio["hoje"] = HOJE + timedelta(days=offset)
        client.put(
            f"/api/time/habits/{habito['id']}/records/{dia(offset)}",
            json={"result": "feito"},
            headers=H,
        )
    relogio["hoje"] = HOJE + timedelta(days=3)
    antes = lista(client)["habits"][0]
    response = client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": antes["revision"], "frequency_n": 3, "frequency_days": 7},
        headers=H,
    )
    assert response.status_code == 200, response.text
    depois = response.json()
    assert depois["strength"] == antes["strength"]
    assert depois["frequency_n"] == 3 and depois["frequency_days"] == 7
    assert depois["revision"] == antes["revision"] + 1
    with closing(get_conn(tmp_path / "test.db")) as con:
        row = con.execute("SELECT frequency_segments, period_anchor FROM habit").fetchone()
    assert json.loads(row[0]) == [
        {"start": dia(0), "n": 1, "d": 1},
        {"start": dia(3), "n": 3, "d": 7},
    ]
    assert row[1] == dia(3)


def test_mudar_frequencia_no_mesmo_dia_troca_o_segmento_de_hoje(client, tmp_path):
    habito = criar(client)
    response = client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": habito["revision"], "frequency_n": 2, "frequency_days": 7},
        headers=H,
    )
    assert response.status_code == 200
    with closing(get_conn(tmp_path / "test.db")) as con:
        segmentos = json.loads(con.execute("SELECT frequency_segments FROM habit").fetchone()[0])
    assert segmentos == [{"start": dia(0), "n": 2, "d": 7}]


@pytest.mark.parametrize("antes_n, antes_d, n, d", [(1, 1, 2, 7), (2, 7, 1, 1), (2, 7, 3, 7)])
def test_mudar_frequencia_antes_do_inicio_preserva_a_data_futura(
    client, relogio, tmp_path, antes_n, antes_d, n, d
):
    relogio["hoje"] = date(2026, 11, 8)
    habito = criar(client, start_date="2026-11-20", frequency_n=antes_n, frequency_days=antes_d)
    response = client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": habito["revision"], "frequency_n": n, "frequency_days": d},
        headers=H,
    )
    assert response.status_code == 200, response.text
    depois = response.json()
    assert depois["start_date"] == "2026-11-20"
    assert (depois["frequency_n"], depois["frequency_days"]) == (n, d)
    assert depois["revision"] == habito["revision"] + 1
    assert depois["strength"] == 0.0
    assert depois["missed_in_row"] == 0
    assert depois["open_period"] is None
    with closing(get_conn(tmp_path / "test.db")) as con:
        row = con.execute("SELECT frequency_segments, period_anchor FROM habit").fetchone()
        assert json.loads(row[0]) == [{"start": "2026-11-20", "n": n, "d": d}]
        assert row[1] == "2026-11-20"
        assert con.execute("SELECT COUNT(*) FROM habit_record").fetchone()[0] == 0
    relogio["hoje"] = date(2026, 11, 20)
    iniciado = lista(client)["habits"][0]
    assert iniciado["strength"] == 0.0
    assert iniciado["missed_in_row"] == 0
    assert iniciado["open_period"] == (
        {"start": "2026-11-20", "end": "2026-11-26", "done": 0, "target": n} if d > 1 else None
    )


def test_mudar_frequencia_no_meio_do_periodo_mantem_as_marcas(client, relogio, tmp_path):
    # Revisão 2.4 M1: 3×/semana com a meta já batida; passar para 4×/semana não apaga as marcas
    # do período aberto. O segmento novo começa no início desse período; os fechados ficam.
    relogio["hoje"] = HOJE - timedelta(days=11)
    habito = criar(client, frequency_n=3, frequency_days=7)
    relogio["hoje"] = HOJE
    for offset in (-4, -3, -2):
        url = f"/api/time/habits/{habito['id']}/records/{dia(offset)}"
        assert client.put(url, json={"result": "feito"}, headers=H).status_code == 200
    antes = lista(client)["habits"][0]
    assert antes["open_period"] == {"start": dia(-4), "end": dia(2), "done": 3, "target": 3}
    response = client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": antes["revision"], "frequency_n": 4, "frequency_days": 7},
        headers=H,
    )
    assert response.status_code == 200, response.text
    depois = response.json()
    assert depois["open_period"] == {"start": dia(-4), "end": dia(2), "done": 3, "target": 4}
    assert depois["strength"] == antes["strength"]
    with closing(get_conn(tmp_path / "test.db")) as con:
        row = con.execute("SELECT frequency_segments, period_anchor FROM habit").fetchone()
    assert json.loads(row[0]) == [
        {"start": dia(-11), "n": 3, "d": 7},
        {"start": dia(-4), "n": 4, "d": 7},
    ]
    assert row[1] == dia(-4)
    # Quando o período fecha, as três marcas entram: x = 3/4.
    relogio["hoje"] = HOJE + timedelta(days=3)
    m7 = multiplier(4, 7) ** 7
    assert lista(client)["habits"][0]["strength"] == pytest.approx((1 - m7) * 0.75, abs=1e-12)


def test_mudar_de_semanal_para_diario_comeca_hoje_sem_punir_o_periodo(client, relogio, tmp_path):
    # Reagrupar o período aberto como dias diários puniria os dias de descanso (ADR-09).
    relogio["hoje"] = HOJE - timedelta(days=4)
    habito = criar(client, frequency_n=3, frequency_days=7)
    relogio["hoje"] = HOJE
    response = client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": habito["revision"], "frequency_n": 1, "frequency_days": 1},
        headers=H,
    )
    assert response.status_code == 200, response.text
    assert response.json()["missed_in_row"] == 0
    with closing(get_conn(tmp_path / "test.db")) as con:
        segmentos = json.loads(con.execute("SELECT frequency_segments FROM habit").fetchone()[0])
    assert segmentos == [{"start": dia(-4), "n": 3, "d": 7}, {"start": dia(0), "n": 1, "d": 1}]


def test_criar_com_inicio_no_passado_e_recusado(client):
    # Revisão 2.4 M3: o cadastro não simula faltas anteriores (03 §5.2); a API é contrato da 2.6.
    response = client.post(
        "/api/time/habits", json={"name": "Caminhada", "start_date": dia(-5)}, headers=H
    )
    assert response.status_code == 422
    assert response.json()["code"] == "before_today"
    futuro = client.post(
        "/api/time/habits", json={"name": "Leitura", "start_date": dia(2)}, headers=H
    )
    assert futuro.status_code == 201


def test_editar_com_revisao_vencida_da_conflito(client):
    habito = criar(client)
    ok = client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": habito["revision"], "name": "Caminhada leve"},
        headers=H,
    )
    assert ok.status_code == 200 and ok.json()["name"] == "Caminhada leve"
    velho = client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": habito["revision"], "name": "Outra"},
        headers=H,
    )
    assert velho.status_code == 409
    assert velho.json()["code"] == "revision_conflict"


def test_arquivar_tira_da_lista(client):
    habito = criar(client)
    client.patch(
        f"/api/time/habits/{habito['id']}",
        json={"expected_revision": habito["revision"], "archived": True},
        headers=H,
    )
    assert lista(client)["habits"] == []


def test_auto_rule_existe_para_a_janela_de_sono(client):
    regra = {"kind": "acordar_ate", "time": "07:30", "tolerance_min": 30}
    habito = criar(client, name="Acordar no horário", auto_rule=regra)
    assert habito["auto_rule"] == regra
    sem = criar(client, name="Leitura")
    assert sem["auto_rule"] is None
    errada = client.post(
        "/api/time/habits",
        json={"name": "x", "auto_rule": {"kind": "nota_do_sono", "time": "07:30"}},
        headers=H,
    )
    assert errada.status_code == 422


def test_pausa_congela_e_retomar_volta_a_contar(client, relogio):
    habito = criar(client)
    client.put(
        f"/api/time/habits/{habito['id']}/records/{dia(0)}", json={"result": "feito"}, headers=H
    )
    relogio["hoje"] = HOJE + timedelta(days=1)
    pausa = client.post(
        "/api/pauses", json={"habit_id": habito["id"], "start_date": dia(1)}, headers=H
    )
    assert pausa.status_code == 201, pausa.text
    forca = lista(client)["habits"][0]
    assert forca["paused"] is True
    assert forca["pause"]["start_date"] == dia(1)
    relogio["hoje"] = HOJE + timedelta(days=10)
    parado = lista(client)["habits"][0]
    assert parado["strength"] == forca["strength"]
    assert parado["missed_in_row"] == 0
    retomada = client.patch(
        f"/api/pauses/{pausa.json()['id']}",
        json={"expected_revision": pausa.json()["revision"], "end_date": dia(10)},
        headers=H,
    )
    assert retomada.status_code == 200
    assert retomada.json()["end_date"] == dia(10)
    voltou = lista(client)["habits"][0]
    assert voltou["paused"] is False
    assert voltou["strength"] == forca["strength"]


def test_pausa_e_retomada_no_mesmo_dia(client):
    habito = criar(client)
    pausa = client.post(
        "/api/pauses", json={"habit_id": habito["id"], "start_date": dia(0)}, headers=H
    ).json()
    retomada = client.patch(
        f"/api/pauses/{pausa['id']}",
        json={"expected_revision": pausa["revision"], "end_date": dia(0)},
        headers=H,
    )
    assert retomada.status_code == 200
    assert lista(client)["habits"][0]["paused"] is False
    nova = client.post(
        "/api/pauses", json={"habit_id": habito["id"], "start_date": dia(0)}, headers=H
    )
    assert nova.status_code == 201


def test_pausas_nao_se_sobrepoem(client, relogio):
    relogio["hoje"] = HOJE - timedelta(days=30)
    habito = criar(client)
    relogio["hoje"] = HOJE
    primeira = client.post(
        "/api/pauses",
        json={"habit_id": habito["id"], "start_date": dia(-20), "end_date": dia(-10)},
        headers=H,
    )
    assert primeira.status_code == 201
    sobreposta = client.post(
        "/api/pauses", json={"habit_id": habito["id"], "start_date": dia(-15)}, headers=H
    )
    assert sobreposta.status_code == 409
    assert sobreposta.json()["code"] == "pause_overlap"
    encostada = client.post(
        "/api/pauses", json={"habit_id": habito["id"], "start_date": dia(-10)}, headers=H
    )
    assert encostada.status_code == 201


def test_pausa_invalida(client):
    habito = criar(client)
    invertida = client.post(
        "/api/pauses",
        json={"habit_id": habito["id"], "start_date": dia(0), "end_date": dia(-1)},
        headers=H,
    )
    assert invertida.status_code == 422
    ausente = client.post("/api/pauses", json={"habit_id": 999, "start_date": dia(0)}, headers=H)
    assert ausente.status_code == 404


def test_mutacoes_exigem_o_cabecalho(client):
    habito = criar(client)
    sem = client.put(f"/api/time/habits/{habito['id']}/records/{dia(0)}", json={"result": "feito"})
    assert sem.status_code == 403


def test_erros_nao_ecoam_o_nome_do_habito(client, caplog):
    nome = "habito-sintetico-confidencial"
    response = client.post(
        "/api/time/habits", json={"name": nome, "frequency_n": 9, "frequency_days": 7}, headers=H
    )
    assert response.status_code == 422
    assert nome not in response.text + caplog.text


PROIBIDOS = (
    "streak",
    "sequência",
    "sequencia",
    "ofensiva",
    "recorde",
    "dias seguidos",
    "quebrou",
    "zerou",
    "zerar",
)


def test_nenhum_texto_de_streak_no_backend_de_habitos():
    # 01 Princípio 4: nada de streak que zera; a voz (02 §3) troca "sequência" por "força".
    arquivos = [
        ROOT / "app/routers/time_habits.py",
        ROOT / "app/routers/pauses.py",
        ROOT / "app/services/time/habits.py",
        ROOT / "app/services/time/pauses.py",
    ]
    for arquivo in arquivos:
        texto = arquivo.read_text(encoding="utf-8").lower()
        for numero, termo in enumerate(PROIBIDOS, 1):
            assert not re.search(rf"\b{termo}\b", texto), f"{arquivo.name}: termo {numero}"


def test_leituras_simultaneas_nao_falham(client):
    # A conexão abria numa thread do pool e era usada em outra: 500 intermitente no e2e.
    criar(client)
    erros: list[int] = []

    def ler():
        for _ in range(15):
            response = client.get("/api/time/habits")
            if response.status_code != 200:
                erros.append(response.status_code)

    threads = [threading.Thread(target=ler) for _ in range(6)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join()
    assert erros == []
