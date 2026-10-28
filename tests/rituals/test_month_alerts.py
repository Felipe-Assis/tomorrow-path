"""F-45: os alertas chegam em `MonthView.alerts`, inclusive com o mês fechado."""

from contextlib import closing

from app.db import get_conn
from tests.rituals.test_month import action, review
from tests.test_money_api import CORRENTE, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
URL = "/api/rituals/months/2026-10"


def charge(con, month, day, cents, name="NETFLIX"):
    con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,review_state,source,content_key)"
        " VALUES(1,?,?,?,'despesa',?,?,'revisado','manual',?)",
        (f"{month}-{day:02d}", month, -cents, name, name, f"{name}{month}{day}"),
    )


def test_mes_traz_cobranca_duplicada_e_assinatura_que_subiu(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con:
        charge(con, "2026-08", 5, 3990)
        charge(con, "2026-09", 5, 3990)
        charge(con, "2026-10", 5, 4490)
        charge(con, "2026-10", 6, 1500, "SPOTIFY")
        charge(con, "2026-10", 7, 1500, "SPOTIFY")
        con.commit()
    alerts = client.get(URL).json()["alerts"]
    assert alerts == [
        {
            "kind": "cobranca_duplicada",
            "message": "Spotify cobrou duas vezes R$ 15,00, em 06/10 e 07/10.",
        },
        {"kind": "assinatura_subiu", "message": "Netflix subiu de R$ 39,90 para R$ 44,90."},
    ]


DUPLICATA = {
    "kind": "cobranca_duplicada",
    "message": "Netflix cobrou duas vezes R$ 44,90, em 05/10 e 07/10.",
}


def test_mes_fechado_mantem_os_alertas_ate_reabrir(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    assert review(client, accounts=[1]).status_code == 200
    closed = action(client, "close", 1).json()
    assert closed["alerts"] == []
    with closing(get_conn(db_path)) as con:
        frozen = con.execute("SELECT snapshot_json FROM month_close").fetchone()[0]
        charge(con, "2026-10", 5, 4490)
        charge(con, "2026-10", 7, 4490)
        con.commit()
    assert client.get(URL).json() == closed
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT snapshot_json FROM month_close").fetchone()[0] == frozen
    assert action(client, "reopen", 2, reason="Conferir cobranças").status_code == 200
    assert client.get(URL).json()["alerts"] == [DUPLICATA]


def test_alertas_do_fechamento_ficam_gravados_no_snapshot(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/categories", {"name": "Assinaturas", "type": "despesa"})
    with closing(get_conn(db_path)) as con:
        charge(con, "2026-10", 5, 4490)
        charge(con, "2026-10", 7, 4490)
        con.execute("UPDATE [transaction] SET category_id=1")
        con.commit()
    assert review(client, accounts=[1]).status_code == 200
    closed = action(client, "close", 1).json()
    assert closed["alerts"] == [DUPLICATA]
    with closing(get_conn(db_path)) as con:
        con.execute("UPDATE [transaction] SET voided_at='2026-11-01T00:00:00Z'")
        con.commit()
    assert client.get(URL).json() == closed
