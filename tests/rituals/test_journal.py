"""Diário: semanas com o gasto do dia da compra, sem gravar nada (dados sintéticos)."""

import time
from contextlib import closing
from datetime import date, timedelta

import pytest

from app.db import get_conn
from app.routers.time_habits import get_today
from app.security import mobile_route
from tests.test_money_api import CARTAO, CORRENTE, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
URL = "/api/rituals/journal"
TODAY = date(2026, 11, 25)  # quarta-feira


@pytest.fixture(autouse=True)
def clock(client):
    client.app.dependency_overrides[get_today] = lambda: TODAY


@pytest.fixture
def con(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    with closing(get_conn(db_path)) as con:
        yield con


def close_day(con, day, *, diary=None, mood=None, state="encerrado"):
    closed_at = "2026-01-01T00:00:00+00:00" if state == "encerrado" else None
    con.execute(
        "INSERT INTO day_close(local_date,state,diary,mood,closed_at) VALUES(?,?,?,?,?)",
        (day, state, diary, mood, closed_at),
    )


def spend(con, on, amount, text="LOJA FAROL", *, kind="despesa", state="revisado", **extra):
    row = {
        "account_id": 1, "posted_on": str(on), "competence_month": str(on)[:7],
        "amount_cents": amount, "kind": kind, "description_original": text,
        "description_normalized": text.upper(), "review_state": state, "source": "ofx",
        "content_key": "sintetico", **extra,
    }  # fmt: skip
    return con.execute(
        f"INSERT INTO [transaction]({','.join(row)}) VALUES({','.join('?' * len(row))})",
        tuple(row.values()),
    ).lastrowid


def parcel(con, purchase, number, on, amount, *, source="pdf", month="2026-11", **extra):
    installment = con.execute(
        "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,quality,"
        "state) VALUES(?,?,?,?,'informado','lancada')",
        (purchase, number, month, -amount),
    ).lastrowid
    text = f"LOJA SOL (Parcela {number:02} de 10)"
    values = {"account_id": 2, "source": source, "installment_id": installment, **extra}
    return spend(con, on, amount, text, competence_month=month, **values)


def purchase(con, *, count=10, total=None, on=None, cancelled=None):
    return con.execute(
        "INSERT INTO installment_purchase(account_id,description,purchased_on,total_count,"
        "total_cents,quality,cancelled_at) VALUES(2,'LOJA SOL',?,?,?,'estimado',?)",
        (on, count, total, cancelled),
    ).lastrowid


def get(client, path=""):
    response = client.get(f"{URL}{path}")
    assert response.status_code == 200, response.text
    return response.json()


def all_days(client):
    view = get(client)
    weeks = [
        week for item in view["months"] for week in get(client, f"/weeks?month={item['month']}")
    ]
    return {day["date"]: day for week in weeks for day in week["days"]}


def test_empty_answers_nothing_and_writes_nothing(client, db_path):
    with closing(get_conn(db_path)) as con:
        before = "\n".join(con.iterdump())
    response = client.get(URL)
    assert response.headers["cache-control"] == "no-store"
    assert response.json() == {
        "today": "2026-11-25", "today_closed": False, "covered_until": None, "findings": [],
        "months": [], "weeks": [], "total_stones": 0, "pending_count": 0, "pending_month": None,
    }  # fmt: skip
    assert get(client, "/weeks?month=2026-11") == []
    day = get(client, "/days/2026-11-20")
    assert (day["state"], day["purchases"], day["habits"]) == ("sem_dados", [], [])
    with closing(get_conn(db_path)) as con:
        assert "\n".join(con.iterdump()) == before


def test_states_tell_no_purchase_from_no_import(client, con):
    with con:
        spend(con, "2026-11-17", -5000)
        spend(con, "2026-11-19", -700, "PENDENTE", state="pendente")
        spend(con, "2026-11-20", -90000, "TRANSFERENCIA", kind="transferencia")
        spend(con, "2026-11-23", -100)
    weeks = get(client)["weeks"]
    assert [week["start"] for week in weeks] == ["2026-11-23", "2026-11-16"]
    states = [[day["state"] for day in week["days"]] for week in weeks]
    assert states[0] == ["compra", "sem_dados", "sem_dados", *["futuro"] * 4]
    assert states[1] == [
        "sem_dados", "compra", "sem_compra", "revisar", "sem_compra", "sem_compra", "sem_compra",
    ]  # fmt: skip
    assert (weeks[1]["total_cents"], weeks[1]["complete"]) == (5000, False)
    assert weeks[1]["pending_count"] == 1
    assert weeks[1]["fact"]["kind"] == "parcial"
    assert weeks[0]["pending_count"] == 0
    view = get(client)
    assert (view["pending_count"], view["pending_month"]) == (1, "2026-11")
    assert view["covered_until"] == "2026-11-23"


def test_month_without_import_is_not_a_month_without_spending(client, con):
    with con:
        for on in ("2026-08-31", "2026-10-30", "2026-11-02"):
            spend(con, on, -5000)
    days = all_days(client)
    assert days["2026-11-01"]["state"] == "sem_compra"
    assert [item["month"] for item in get(client)["months"]] == ["2026-11", "2026-10", "2026-09"]
    assert days["2026-09-01"]["state"] == "sem_dados"


def test_day_gathers_purchases_sleep_habits_goals_mood_and_line(client, con):
    with con:
        close_day(con, "2026-11-19", diary=" Linha sintética. ", mood="leve")
        mercado = con.execute("SELECT id FROM category WHERE name='Mercado'").fetchone()[0]
        spend(con, "2026-11-19", -5000, "DL*CURSO ALFA")
        spend(con, "2026-11-19", -8450, "MERCADO LUA", category_id=mercado)
        spend(con, "2026-11-19", 1000, "ESTORNO LOJA NEVE", kind="estorno")
        spend(con, "2026-11-19", -99999, "PENDENTE", state="pendente")
        # 01:30 UTC do dia 20 ainda é dia 19 em São Paulo.
        con.execute(
            "INSERT INTO task(client_id,title,state,done_at,created_at,updated_at)"
            " VALUES('t','Sintética','feita','2026-11-20T01:30:00+00:00','x','x')"
        )
        con.execute(
            "INSERT INTO habit(name,frequency_n,frequency_days,period_anchor,frequency_segments,"
            "start_date,created_at,updated_at) VALUES"
            "('Caminhada',1,1,'2026-01-01','[]','2026-01-01','x','x'),"
            "('Leitura',1,1,'2026-01-01','[]','2026-01-01','x','x'),"
            "('Violão',1,1,'2026-01-01','[]','2026-01-01','x','x')"
        )
        con.executemany(
            "INSERT INTO habit_record(habit_id,local_date,result,recorded_at)"
            " VALUES(?,'2026-11-19',?,'x')",
            [(1, "feito"), (2, "minimo"), (3, "falta")],
        )
        con.execute(
            "INSERT INTO sleep_night(wake_date,bed_at,wake_at,source,recorded_at) VALUES"
            "('2026-11-19','2026-11-18T23:20:00-03:00','2026-11-19T07:00:00-03:00','manual','2026-11-19T07:05:00-03:00')"
        )
        con.execute("UPDATE settings SET sleep_enabled=1")
        con.execute("INSERT INTO life_area(name) VALUES('Área')")
        con.execute(
            "INSERT INTO goal(area_id,title,unit,start_date,target,initial_value,tolerance,"
            "state,contribution_cents) VALUES(1,'Meta sintética','BRL','2025-01-01',1000,0,0,"
            "'concluida',0)"
        )
        con.execute(
            "INSERT INTO goal_state_event(goal_id,from_state,to_state,happened_at,operation_id)"
            " VALUES(1,'ativa','concluida','2026-11-19T13:00:00+00:00','op')"
        )
    base = {"refund": False, "installments": None, "estimated": False}
    assert get(client, "/days/2026-11-19") == {
        "date": "2026-11-19", "state": "compra", "closed": True, "line": "Linha sintética.",
        "mood": "leve",
        "purchases": [
            {**base, "name": "MERCADO LUA", "cents": 8450, "category": "Mercado"},
            {**base, "name": "CURSO ALFA", "cents": 5000, "category": None},
            {**base, "name": "LOJA NEVE", "cents": 1000, "category": None, "refund": True},
        ],
        "total_cents": 12450, "pending_count": 1, "sleep_minutes": 460,
        "habits": [{"name": "Caminhada", "minimum": False}, {"name": "Leitura", "minimum": True}],
        "tasks_done": 1, "goals_done": ["Meta sintética"],
    }  # fmt: skip
    week = get(client)["weeks"][0]
    assert (week["line"], week["goals_done"]) == ("Linha sintética.", ["Meta sintética"])
    assert (get(client)["total_stones"], get(client)["months"][0]["stones"]) == (1, 1)
    with con:
        con.execute("UPDATE settings SET sleep_enabled=0")
    assert get(client, "/days/2026-11-19")["sleep_minutes"] is None


def test_works_with_no_closed_day_and_with_no_money(client, con):
    with con:
        close_day(con, "2026-11-12", state="rascunho")
        close_day(con, "2026-11-19", diary="Só a linha.", state="rascunho")
    view = get(client)
    assert [week["start"] for week in view["weeks"]] == ["2026-11-16"]
    assert (view["weeks"][0]["line"], view["total_stones"]) == ("Só a linha.", 0)
    assert view["weeks"][0]["fact"] is None


def test_linked_refund_and_iof_follow_the_purchase(client, con):
    with con:
        first = spend(con, "2026-11-16", -10000)
        spend(con, "2026-11-19", 4000, kind="estorno", reversal_of_id=first)
        spend(con, "2026-11-19", -350, "IOF", iof_of_id=first)
        whole = spend(con, "2026-11-17", -3000, "LOJA NEVE")
        spend(con, "2026-11-20", 3000, kind="estorno", reversal_of_id=whole)
    days = all_days(client)
    assert (days["2026-11-16"]["cents"], days["2026-11-16"]["purchases"]) == (6350, 1)
    assert (days["2026-11-17"]["cents"], days["2026-11-17"]["state"]) == (0, "sem_compra")
    assert days["2026-11-19"]["cents"] == 0


# Parcelas: a compra no dia dela, uma vez


def test_installments_count_once_on_the_purchase_day(client, con):
    with con:
        item = purchase(con, total=123456)
        for number, month in ((2, "2026-10"), (3, "2026-11")):
            parcel(con, item, number, "2026-09-10", -12346, month=month)
    days = all_days(client)
    assert {on: day["cents"] for on, day in days.items() if day["cents"]} == {"2026-09-10": 123456}
    [bought] = get(client, "/days/2026-09-10")["purchases"]
    assert (bought["name"], bought["installments"], bought["estimated"]) == ("LOJA SOL", 10, False)


def test_some_installments_estimate_the_total_from_the_ones_seen(client, con):
    with con:
        item = purchase(con)
        parcel(con, item, 4, "2026-09-10", -10002, month="2026-10")
        parcel(con, item, 5, "2026-09-10", -10000, month="2026-11", review_state="pendente")
    [bought] = get(client, "/days/2026-09-10")["purchases"]
    assert (bought["cents"], bought["estimated"]) == (100002, True)


def test_cancelled_purchase_counts_only_what_was_charged(client, con):
    with con:
        item = purchase(con, cancelled="2026-10-01T00:00:00Z")
        parcel(con, item, 1, "2026-09-10", -10000)
    [bought] = get(client, "/days/2026-09-10")["purchases"]
    assert (bought["cents"], bought["estimated"]) == (10000, False)


def test_cancelled_purchase_still_billed_is_one_purchase(client, con):
    with con:
        first = purchase(con, cancelled="2026-11-01T00:00:00Z")
        for number, month in ((1, "2026-09"), (2, "2026-10")):
            parcel(con, first, number, "2026-09-10", -10000, month=month)
        # A fatura seguinte ainda trouxe a 3ª, e a importação abriu outra compra para ela.
        parcel(con, purchase(con), 3, "2026-09-10", -10000)
    [bought] = get(client, "/days/2026-09-10")["purchases"]
    assert (bought["cents"], bought["estimated"]) == (30000, False)


def test_equal_purchase_made_again_after_a_cancellation_stays_apart(client, con):
    with con:
        parcel(con, purchase(con, cancelled="2026-11-01T00:00:00Z"), 1, "2026-09-10", -10000)
        parcel(con, purchase(con), 1, "2026-09-10", -10000)
    cents = [item["cents"] for item in get(client, "/days/2026-09-10")["purchases"]]
    assert cents == [100000, 10000]


def test_spreadsheet_installment_only_counts_when_the_day_is_known(client, con):
    with con:
        parcel(con, purchase(con, count=3), 1, "2026-09-10", -1000, source="csv")
        # Cada arquivo cria a sua compra; a 2ª parcela cai em outra data e não pode somar de novo.
        parcel(con, purchase(con, count=3), 2, "2026-10-10", -1000, source="csv")
        parcel(con, purchase(con, count=3, on="2026-09-12"), 2, "2026-10-12", -500, source="csv")
    days = all_days(client)
    spent = {on: day["cents"] for on, day in days.items() if day["cents"]}
    assert spent == {"2026-09-10": 3000, "2026-09-12": 1500}


def test_old_installment_does_not_open_months_before_the_import(client, con):
    with con:
        parcel(con, purchase(con), 9, "2026-03-10", -1000)
        close_day(con, "2026-02-10")
        spend(con, "2026-11-19", -100)
    # O dia encerrado continua na lista; a compra antiga só aparece indo até a data.
    assert [item["month"] for item in get(client)["months"]] == ["2026-11", "2026-02"]
    day = get(client, "/days/2026-03-10")
    assert (day["state"], day["total_cents"]) == ("compra", 10000)
    assert get(client, "/days/2026-03-11")["state"] == "sem_dados"


def test_missing_card_invoice_is_not_a_week_without_spending(client, con):
    with con:
        con.execute("UPDATE account SET closing_day=10 WHERE id=2")
        for start, end, month in (
            (date(2026, 8, 11), date(2026, 9, 10), "2026-09"),
            (date(2026, 10, 11), date(2026, 11, 10), "2026-11"),
        ):
            for n in range((end - start).days + 1):
                on = start + timedelta(days=n)
                spend(con, on, -5000, f"L{n}X", account_id=2, competence_month=month)
    states = [get(client, f"/days/2026-{on}")["state"] for on in ("09-10", "09-11", "10-10")]
    assert states == ["compra", "sem_dados", "sem_dados"]
    assert "2026-09-14" not in all_days(client)


# Semanas, meses e parâmetros


def test_week_across_year_stays_in_the_month_with_most_days(client, con):
    with con:
        close_day(con, "2026-01-01")
        close_day(con, "2025-12-29")
    view = get(client)
    assert view["months"] == [{"month": "2026-01", "closed": False, "weeks": 1, "stones": 2}]
    assert (view["weeks"][0]["start"], view["weeks"][0]["end"]) == ("2025-12-29", "2026-01-04")


def test_opens_the_newest_months_until_four_weeks(client, con):
    with con:
        for back in range(12):
            close_day(con, str(date(2026, 11, 19) - timedelta(weeks=back)))
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")
    view = get(client)
    assert [(item["month"], item["weeks"], item["closed"]) for item in view["months"]] == [
        ("2026-11", 3, False),
        ("2026-10", 5, True),
        ("2026-09", 4, False),
    ]
    assert [week["month"] for week in view["weeks"]] == ["2026-11"] * 3 + ["2026-10"] * 5


def test_finding_carries_the_category_name(client, con):
    with con:
        mercado = con.execute("SELECT id FROM category WHERE name='Mercado'").fetchone()[0]
        spend(con, "2026-04-30", -100)
        for month in range(5, 12):
            cents = -90000 if month >= 8 else -40000
            spend(con, f"2026-{month:02}-10", cents, f"L{month}X", category_id=mercado)
    [found] = [item for item in get(client)["findings"] if item["kind"] == "categoria"]
    assert (found["name"], found["percent"], found["end"]) == ("Mercado", 125, "2026-10-31")


@pytest.mark.parametrize(
    ("path", "status"),
    [
        ("/weeks", 422),
        ("/weeks?month=2026-13", 422),
        ("/weeks?month=2020-01", 200),
        ("/days/ontem", 422),
        ("/days/1999-12-31", 422),
        ("/days/2026-11-26", 422),
        ("/days/2026-11-25", 200),
    ],
)
def test_params_are_validated(client, path, status):
    assert client.get(f"{URL}{path}").status_code == status


def test_a_full_year_answers_quickly(client, con):
    with con:
        for n in range(1100):
            on = date(2025, 12, 1) + timedelta(days=n * 355 // 1100)
            spend(con, on, -1000 - n % 97 * 50, f"LOJA {n % 40} SINTETICA")
    started = time.perf_counter()
    view = get(client)
    assert time.perf_counter() - started < 2
    assert len(view["months"]) == 12


def test_journal_is_not_on_the_phone_list():
    for path in ("", "/weeks", "/days/2026-11-25"):
        assert not mobile_route("GET", f"{URL}{path}")
