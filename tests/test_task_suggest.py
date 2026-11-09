"""Sugestão de duração e área pela captura rápida (W-4): tarefas parecidas já feitas."""

from contextlib import closing
from datetime import datetime, timedelta

from app.db import get_conn
from app.services.time.task_suggest import similar, tokens
from tests.test_mobile_security import MOBILE
from tests.test_mobile_security import mobile_client as mobile_client
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path

_next = iter(range(1, 10_000))


def done(db_path, title, minutes=30, area=None, state="feita"):
    n = next(_next)
    # Cada tarefa feita é um minuto mais recente que a anterior, para o desempate ser estável.
    stamp = (datetime(2026, 10, 1) + timedelta(minutes=n)).isoformat() + "+00:00"
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO task(client_id,title,state,estimate_min,area_id,done_at,"
            "created_at,updated_at)"
            " VALUES(?,?,?,?,?,?,?,?)",
            (
                f"00000000-0000-4000-8000-{n:012d}",
                title,
                state,
                minutes,
                area,
                stamp if state == "feita" else None,
                stamp,
                stamp,
            ),
        )


def area(db_path, name, archived=0):
    with closing(get_conn(db_path)) as con, con:
        return con.execute(
            "INSERT INTO life_area(name,archived) VALUES(?,?)", (name, archived)
        ).lastrowid


def ask(client, title):
    response = client.get("/api/time/tasks/suggest", params={"title": title})
    assert response.status_code == 200, response.text
    return response.json()


def test_limit_is_three_similar(client, db_path):
    for _ in range(2):
        done(db_path, "Revisar relatório semanal", 30)
    assert ask(client, "revisar relatorio semanal") == {
        "based_on": 0,
        "estimate_min": None,
        "area_id": None,
    }
    done(db_path, "Revisar relatório semanal", 30)
    assert ask(client, "revisar relatorio semanal") == {
        "based_on": 3,
        "estimate_min": 30,
        "area_id": None,
    }


def test_accents_and_case_do_not_matter(client, db_path):
    for title in ["Reunião SEMANAL", "reuniao semanal", "Reunião semanal!"]:
        done(db_path, title, 60)
    assert ask(client, "REUNIÃO semanal")["estimate_min"] == 60


def test_only_available_durations_of_finished_tasks_count(client, db_path):
    for _ in range(3):
        done(db_path, "Estudar inglês", 45)  # 45 não é opção da captura
    done(db_path, "Estudar inglês", 15, state="aberta")
    done(db_path, "Estudar inglês", 15, state="largada")
    assert ask(client, "estudar inglês")["estimate_min"] is None
    for minutes in (15, 15, 60):
        done(db_path, "Estudar inglês", minutes)
    result = ask(client, "estudar inglês")
    assert (result["based_on"], result["estimate_min"]) == (3, 15)


def test_duration_tie_goes_to_the_most_recent(client, db_path):
    for minutes in (30, 30, 60, 60):  # o último feito é de 60
        done(db_path, "Lavar roupa suja", minutes)
    assert ask(client, "lavar roupa suja")["estimate_min"] == 60


def test_area_is_the_most_common_active_one(client, db_path):
    casa = area(db_path, "Casa")
    velha = area(db_path, "Velha", archived=1)
    for chosen in (velha, velha, casa, None):
        done(db_path, "Organizar armário", 30, chosen)
    assert ask(client, "organizar armário")["area_id"] == casa


def test_dissimilar_and_short_words_do_not_suggest(client, db_path):
    for title in ["Comprar pão", "Ligar para mãe", "Pagar boleto"]:
        done(db_path, title, 30)
    assert ask(client, "Marcar dentista")["estimate_min"] is None
    # só palavras curtas: nada a comparar
    assert ask(client, "ir ao pé")["estimate_min"] is None


def test_similarity_threshold_is_half_the_words():
    assert similar(tokens("reunião semanal"), tokens("reunião"))
    assert not similar(tokens("reunião semanal equipe"), tokens("reunião"))
    assert not similar(frozenset(), tokens("reunião"))
    assert tokens("Ação de graças, PÃO!") == {"acao", "gracas"}


def test_title_is_required(client):
    assert client.get("/api/time/tasks/suggest", params={"title": ""}).status_code == 422
    assert client.get("/api/time/tasks/suggest").status_code == 422


def test_endpoint_is_not_on_the_phone(mobile_client):
    response = mobile_client.get(
        "/api/time/tasks/suggest", params={"title": "teste"}, headers=MOBILE
    )
    assert response.status_code == 403
    assert response.json()["code"] == "not_on_mobile"
