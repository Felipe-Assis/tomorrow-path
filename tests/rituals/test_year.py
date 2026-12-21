"""F-43: o Ano junta meses (snapshot do fechamento), dias, dinheiro e prateleira (V-3)."""

import logging
from contextlib import closing
from datetime import date

import pytest

from app.db import get_conn
from app.routers.time_habits import get_today
from app.services.rituals import year as service
from core.money.places import place_name, without_codes
from tests.test_money_api import CORRENTE, HEADERS, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path
from tests.year_ledger import add, close_months, seed

client = money_client
db_path = money_db_path
URL = "/api/rituals/years/2026"
TODAY = date(2026, 10, 24)


@pytest.fixture(autouse=True)
def clock(monkeypatch, client):
    from app.services.rituals import month

    monkeypatch.setattr(month, "_today", lambda: TODAY)
    client.app.dependency_overrides[get_today] = lambda: TODAY


@pytest.fixture(autouse=True)
def no_blocks(monkeypatch):
    monkeypatch.setattr(service, "_providers", {})


def category(con, name):
    return con.execute("INSERT INTO category(name,type) VALUES(?, 'despesa')", (name,)).lastrowid


def spend(con, on, amount, *, cat=None, state="revisado", kind="despesa", text="SINTETICO"):
    return con.execute(
        "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
        "description_original,description_normalized,category_id,review_state,source,content_key)"
        " VALUES(1,?,?,?,?,?,'SINTETICO',?,?,'manual','sintetico')",
        (on, on[:7], amount, kind, text, cat, state),
    ).lastrowid


def get(client, url=URL):
    response = client.get(url)
    assert response.status_code == 200, response.text
    return response.json()


def test_empty_year_has_no_fictitious_numbers_and_is_read_only(client, db_path):
    with closing(get_conn(db_path)) as con:
        before = "\n".join(con.iterdump())
    response = client.get(URL)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    data = response.json()
    assert (data["year"], data["today"], data["through"], data["days_left"]) == (
        2026,
        "2026-10-24",
        "2026-10-24",
        68,
    )
    assert [m["state"] for m in data["months"]] == ["sem_dado"] * 10 + ["futuro"] * 2
    assert all(m["sobra_cents"] is None for m in data["months"])
    assert data["saved_cents"] is None
    assert (data["fixed_day"], data["largest_outflow"], data["events"]) == (None, None, [])
    assert data["reviews"] == {"done": 0, "short": 0, "weeks": 42}
    assert len(data["days"]) == 365
    assert data["days"][0] == {
        "date": "2026-01-01",
        "saidas_cents": 0,
        "done_count": 0,
        "habit_count": 0,
    }
    assert data["days"][297] == {
        "date": "2026-10-25",
        "saidas_cents": None,
        "done_count": None,
        "habit_count": None,
    }
    with closing(get_conn(db_path)) as con:
        assert "\n".join(con.iterdump()) == before


@pytest.mark.parametrize(
    ("path", "status"),
    [("1999", 422), ("2101", 422), ("abc", 422), ("2026", 200)],
    ids=["antes", "depois", "texto", "ok"],
)
def test_year_range(client, path, status):
    assert client.get(f"/api/rituals/years/{path}").status_code == status


def test_past_and_future_years(client):
    past = get(client, "/api/rituals/years/2025")
    assert (past["through"], past["days_left"]) == ("2025-12-31", 0)
    assert "futuro" not in [m["state"] for m in past["months"]]
    future = get(client, "/api/rituals/years/2027")
    assert (future["through"], future["days_left"]) == (None, 365)
    assert {m["state"] for m in future["months"]} == {"futuro"}
    assert future["reviews"]["weeks"] == 0
    assert all(day["saidas_cents"] is None for day in future["days"])


def test_closed_month_comes_from_snapshot_and_open_month_is_live(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        moradia = category(con, "Moradia")
        mercado = category(con, "Mercado")
        salario = con.execute(
            "INSERT INTO category(name,type) VALUES('Salário','receita')"
        ).lastrowid
        spend(con, "2026-09-10", -320000, cat=moradia)
        spend(con, "2026-09-12", 1240000, kind="receita", cat=salario)
        spend(con, "2026-10-10", -320000, cat=moradia)
        spend(con, "2026-10-11", -148022, cat=mercado)
        spend(con, "2026-10-12", -5000, cat=mercado, state="pendente")
        spend(con, "2026-10-07", 1240000, kind="receita", cat=salario)
        spend(con, "2026-10-08", -99999, kind="transferencia")
    url = "/api/rituals/months/2026-09"
    assert (
        client.post(
            f"{url}/review",
            headers=HEADERS,
            json={"expected_revision": 0, "account_ids": [1], "invoice_ids": []},
        ).status_code
        == 200
    )
    assert (
        client.post(f"{url}/close", headers=HEADERS, json={"expected_revision": 1}).status_code
        == 200
    )
    # Lançamento tardio de setembro não muda o mês fechado.
    with closing(get_conn(db_path)) as con, con:
        spend(con, "2026-09-30", -77700, cat=mercado)
    data = get(client)
    september, october = data["months"][8], data["months"][9]
    assert september == {
        "month": "2026-09",
        "state": "fechado",
        "entradas_cents": 1240000,
        "saidas_cents": 320000,
        "sobra_cents": 920000,
        "spending": "registrado",
        "pending_count": 0,
        "categories": [{"category_id": moradia, "name": "Moradia", "saidas_cents": 320000}],
    }
    assert october["state"] == "importado"
    assert (october["entradas_cents"], october["saidas_cents"], october["sobra_cents"]) == (
        1240000,
        468022,
        771978,
    )
    assert october["pending_count"] == 1
    assert october["categories"] == [
        {"category_id": moradia, "name": "Moradia", "saidas_cents": 320000},
        {"category_id": mercado, "name": "Mercado", "saidas_cents": 148022},
    ]
    assert data["months"][0]["state"] == "sem_dado"
    assert data["categories"] == [
        {"category_id": moradia, "name": "Moradia", "saidas_cents": 640000},
        {"category_id": mercado, "name": "Mercado", "saidas_cents": 148022},
    ]


def test_closed_surplus_with_zero_expenses_is_independent_of_other_months(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con:
        with con:
            usd = con.execute(
                "INSERT INTO account(name,kind,currency,opening_date)"
                " VALUES('Conta legada de teste','corrente','USD','2026-01-01')"
            ).lastrowid
            expense = category(con, "Compras de teste")
            income = con.execute(
                "INSERT INTO category(name,type) VALUES('Renda de teste','receita')"
            ).lastrowid
            for month in ("2026-07", "2026-08"):
                spend(con, f"{month}-05", 10000, cat=income, kind="receita")
            purchase = add(
                con, "2026-08", 10, -2000, text="COMPRA", category=expense, account_id=usd
            )
            add(
                con,
                "2026-08",
                12,
                2000,
                text="ESTORNO",
                category=expense,
                account_id=usd,
                kind="estorno",
                reversal_of_id=purchase,
            )
        close_months(con, ["2026-08", "2026-09"])
        before = get(client)["months"]
        with con:
            spend(con, "2026-10-10", -3000, cat=expense)

    after = get(client)["months"]
    assert [
        (item["state"], item["spending"], item["saidas_cents"], item["sobra_cents"])
        for item in after[6:9]
    ] == [
        ("importado", "faltando", 0, None),
        ("fechado", "registrado", 0, 10000),
        ("fechado", "registrado", 0, 0),
    ]
    assert after[7:9] == before[7:9]
    assert (after[5]["state"], after[5]["sobra_cents"]) == ("sem_dado", None)


def test_previous_year_counts_the_same_months(client, db_path):
    post(client, "/api/money/accounts", {**CORRENTE, "opening_date": "2025-01-01"})
    with closing(get_conn(db_path)) as con, con:
        moradia = category(con, "Moradia")
        spend(con, "2025-02-10", -300000, cat=moradia)
        spend(con, "2025-10-10", -300000, cat=moradia)
        spend(con, "2025-11-10", -300000, cat=moradia)
        spend(con, "2026-02-10", -320000, cat=moradia)
    data = get(client)
    assert data["previous_months"] == 10
    assert data["previous_categories"] == [
        {"category_id": moradia, "name": "Moradia", "saidas_cents": 600000}
    ]


def test_days_count_reviewed_outflows_tasks_and_habits(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        spend(con, "2026-02-06", -138600, text="IPTU SINTETICO")
        spend(con, "2026-02-06", -24400)
        spend(con, "2026-02-06", 10000, kind="estorno")
        spend(con, "2026-02-07", -50000, state="pendente")
        spend(con, "2026-02-08", -70000, kind="transferencia")
        spend(con, "2026-02-09", 900000, kind="receita")
        con.execute(
            "INSERT INTO task(client_id,title,state,done_at,created_at,updated_at)"
            " VALUES('a','Tarefa','feita','2026-02-07T02:30:00+00:00','x','x')"
        )
        con.execute(
            "INSERT INTO habit(name,frequency_n,frequency_days,period_anchor,frequency_segments,"
            "start_date,created_at,updated_at) VALUES('Caminhada',1,1,'2026-01-01','[]',"
            "'2026-01-01','x','x')"
        )
        for day, result in (
            ("2026-02-06", "feito"),
            ("2026-02-07", "falta"),
            ("2026-02-08", "minimo"),
        ):
            con.execute(
                "INSERT INTO habit_record(habit_id,local_date,result,recorded_at)"
                " VALUES(1,?,?,'x')",
                (day, result),
            )
    days = {day["date"]: day for day in get(client)["days"]}
    # Estorno devolve; pendente e transferência ficam fora; o fuso leva a tarefa para o dia 6.
    assert days["2026-02-06"] == {
        "date": "2026-02-06",
        "saidas_cents": 153000,
        "done_count": 1,
        "habit_count": 1,
    }
    assert [days[d]["saidas_cents"] for d in ("2026-02-07", "2026-02-08", "2026-02-09")] == [
        0,
        0,
        0,
    ]
    assert [days[d]["habit_count"] for d in ("2026-02-07", "2026-02-08")] == [0, 1]


@pytest.mark.parametrize("count", [1, 3], ids=["unica", "parcelas"])
def test_fixed_day_ignores_bills_that_do_not_come_every_month(client, count):
    post(
        client, "/api/money/fixed-bills", {"name": "Luz", "day_of_month": 10, "amount_cents": 28640}
    )
    # IPVA maior que todas as contas do mês: não é o que sai "todo dia 20".
    post(
        client,
        "/api/money/fixed-bills",
        {
            "name": "IPVA",
            "day_of_month": 20,
            "amount_cents": 300000,
            "first_month": "2026-01",
            "months_count": count,
        },
    )
    assert get(client)["fixed_day"] == {"day": 10, "amount_cents": 28640}


def test_fixed_day_is_empty_when_only_scheduled_bills_exist(client):
    post(
        client,
        "/api/money/fixed-bills",
        {
            "name": "IPTU",
            "day_of_month": 10,
            "amount_cents": 41237,
            "first_month": "2026-02",
            "months_count": 10,
        },
    )
    assert get(client)["fixed_day"] is None


def test_fixed_day_and_largest_outflow_outside_fixed_bills(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    for name, amount in (("Aluguel", 245000), ("Condomínio", 75000)):
        post(
            client,
            "/api/money/fixed-bills",
            {"name": name, "day_of_month": 10, "amount_cents": amount},
        )
    post(
        client, "/api/money/fixed-bills", {"name": "Luz", "day_of_month": 30, "amount_cents": 28640}
    )
    with closing(get_conn(db_path)) as con, con:
        rent = spend(con, "2026-03-10", -245000, text="ALUGUEL SINTETICO")
        con.execute(
            "INSERT INTO fixed_bill_link(fixed_bill_id,month,transaction_id) VALUES(1,'2026-03',?)",
            (rent,),
        )
        spend(con, "2026-02-06", -138600, text="IPTU SINTETICO")
        spend(con, "2026-04-02", -200000, text="PENDENTE", state="pendente")
    data = get(client)
    assert data["fixed_day"] == {"day": 10, "amount_cents": 320000}
    assert data["largest_outflow"] == {
        "on": "2026-02-06",
        "description": "IPTU SINTETICO",
        "amount_cents": 138600,
    }


def test_events_from_lists_goals_installments_and_pauses(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO finite_list(title,domain) VALUES('Clássicos do Kurosawa','filme')")
        con.execute(
            "INSERT INTO list_item(list_id,title,state,completed_at) VALUES"
            "(1,'Rashomon','concluido','2026-01-31T15:00:00+00:00'),"
            "(1,'Ran','concluido','2025-12-20T15:00:00+00:00'),"
            "(1,'Kagemusha','quero',NULL)"
        )
        con.execute("INSERT INTO life_area(name) VALUES('Dinheiro')")
        con.execute(
            "INSERT INTO goal(area_id,title,unit,start_date,target,initial_value,tolerance,"
            "state,contribution_cents) VALUES(1,'Notebook novo','BRL','2025-01-01',1000000,0,0,"
            "'concluida',0)"
        )
        con.execute(
            "INSERT INTO goal_state_event(goal_id,from_state,to_state,happened_at,operation_id)"
            " VALUES(1,'ativa','concluida','2026-03-28T13:00:00+00:00','op')"
        )
        con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality,"
            "first_month) VALUES(1,'Sofá',12,'informado','2025-04')"
        )
        for number in range(1, 13):
            month = f"{2025 + (number + 2) // 12:04d}-{(number + 2) % 12 + 1:02d}"
            installment = con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(1,?,?,41000,'informado','lancada')",
                (number, month),
            ).lastrowid
        paid = spend(con, "2026-03-12", -41000)
        con.execute("UPDATE [transaction] SET installment_id=? WHERE id=?", (installment, paid))
        con.execute(
            "INSERT INTO habit(name,frequency_n,frequency_days,period_anchor,frequency_segments,"
            "start_date,created_at,updated_at) VALUES('Violão',3,7,'2026-01-05','[]',"
            "'2026-01-05','x','x')"
        )
        con.execute(
            "INSERT INTO pause(habit_id,start_date,created_at,updated_at)"
            " VALUES(1,'2026-10-02','x','x')"
        )
    assert get(client)["events"] == [
        {
            "on": "2026-01-31",
            "month": "2026-01",
            "kind": "item_lista",
            "title": "Rashomon",
            "domain": "filme",
            "list_title": "Clássicos do Kurosawa",
            "amount_cents": None,
        },
        {
            "on": None,
            "month": "2026-03",
            "kind": "ultima_parcela",
            "title": "Sofá",
            "domain": None,
            "list_title": None,
            "amount_cents": 41000,
        },
        {
            "on": "2026-03-28",
            "month": "2026-03",
            "kind": "meta_concluida",
            "title": "Notebook novo",
            "domain": None,
            "list_title": None,
            "amount_cents": None,
        },
        {
            "on": "2026-10-02",
            "month": "2026-10",
            "kind": "habito_pausado",
            "title": "Violão",
            "domain": None,
            "list_title": None,
            "amount_cents": None,
        },
    ]


def test_future_last_installment_is_not_an_event_yet(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality,"
            "first_month) VALUES(1,'Geladeira',2,'informado','2026-11')"
        )
        for number, month in ((1, "2026-11"), (2, "2026-12")):
            con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(1,?,?,50000,'informado','prevista')",
                (number, month),
            )
    assert get(client)["events"] == []


def last_installment(con, description, month, state, *, paid=None):
    purchase = con.execute(
        "INSERT INTO installment_purchase(account_id,description,total_count,quality,"
        "first_month) VALUES(1,?,1,'informado',?)",
        (description, month),
    ).lastrowid
    installment = con.execute(
        "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
        "quality,state) VALUES(?,1,?,50000,'informado',?)",
        (purchase, month, state),
    ).lastrowid
    if paid:
        on, review = paid
        transaction = spend(con, on, -50000, state=review)
        con.execute(
            "UPDATE [transaction] SET installment_id=? WHERE id=?", (installment, transaction)
        )


@pytest.mark.parametrize(
    ("month", "state", "paid"),
    [
        ("2026-10", "prevista", None),
        ("2026-05", "prevista", None),
        ("2026-05", "lancada", ("2026-05-10", "pendente")),
        ("2026-05", "lancada", ("2026-06-02", "revisado")),
    ],
    ids=["mes-atual", "mes-passado", "pendente", "outro-mes"],
)
def test_last_installment_only_counts_when_realized(client, db_path, month, state, paid):
    # Revisão I2: previsão cujo mês chegou não prova que a compra acabou.
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        last_installment(con, "Geladeira", month, state, paid=paid)
    assert get(client)["events"] == []


def test_realized_last_installment_is_an_event_with_the_paid_amount(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        last_installment(con, "Geladeira", "2026-05", "lancada", paid=("2026-05-10", "revisado"))
    assert [
        (e["kind"], e["month"], e["title"], e["amount_cents"]) for e in get(client)["events"]
    ] == [("ultima_parcela", "2026-05", "Geladeira", 50000)]


def test_weekly_reviews_of_the_year(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        for week, mode, finished in (
            ("2026-01-05", "completa", "x"),
            ("2026-01-12", "curta", "x"),
            ("2026-01-19", "completa", None),
            ("2025-12-29", "completa", "x"),
        ):
            con.execute(
                "INSERT INTO weekly_review(week_start,mode,step,finished_at,snapshot_json,"
                "updated_at) VALUES(?,?,'planejar',?,?,'x')",
                (week, mode, finished, finished and "{}"),
            )
    assert get(client)["reviews"] == {"done": 2, "short": 1, "weeks": 42}


def test_registered_blocks_keep_order_and_skip_empty(client, monkeypatch):
    calls = []

    def steps(con, year):
        calls.append(year)
        return service.YearBlock(key="passos", data={"media": 8200})

    service.register_year_block("passos", steps)
    service.register_year_block("humor", lambda con, year: None)
    service.register_year_block(
        "musica", lambda con, year: service.YearBlock(key="musica", data={})
    )
    assert get(client)["blocks"] == [
        {"key": "passos", "data": {"media": 8200}},
        {"key": "musica", "data": {}},
    ]
    assert calls == [2026]
    # Registrar de novo a mesma chave troca o provedor, sem duplicar o bloco.
    service.register_year_block("passos", lambda con, year: None)
    assert [block["key"] for block in get(client)["blocks"]] == ["musica"]


def test_saved_in_year_without_investments_is_null(client):
    assert get(client)["saved_cents"] is None


def test_saved_in_year_without_movement_history_is_unknown(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        investment(con, [])
    assert get(client)["saved_cents"] is None


def test_saved_in_year_with_only_previous_history_is_zero(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        investment(con, [("2025-06-10", 100000)])
    assert get(client)["saved_cents"] == 0


def test_rooms_come_from_the_cache_without_network(client):
    rooms = get(client)["rooms"]
    assert [(room["room"], room["state"], room["payload"]) for room in rooms] == [
        ("reading", "unknown", None),
        ("gaming", "unknown", None),
    ]


def test_log_has_no_values_or_descriptions(client, db_path, caplog):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        spend(con, "2026-02-06", -138623, text="DESCRICAO-PRIVADA-ANO")
    with caplog.at_level(logging.DEBUG):
        get(client)
    assert "DESCRICAO-PRIVADA-ANO" not in caplog.text
    assert "138623" not in caplog.text and "1386,23" not in caplog.text


def investment(con, moves, *, archived_at=None):
    account = con.execute(
        "INSERT INTO account(name,kind,currency,custodian,opening_balance_cents,opening_date,"
        "archived_at) VALUES('Corretora','investimento','BRL','Inter',0,'2025-01-01',?)",
        (archived_at,),
    ).lastrowid
    for on, amount in moves:
        con.execute(
            "INSERT INTO investment_movement(account_id,posted_on,kind,amount_cents,brl_quality)"
            " VALUES(?,?,'entrada_de_dinheiro',?,?)",
            (account, on, amount, None if amount is None else "medido"),
        )


def test_saved_in_year_is_what_entered_this_year(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        investment(con, [("2025-06-10", 6563000), ("2026-03-10", 1237000)])
    assert get(client)["saved_cents"] == 1237000


def test_saved_in_year_ignores_unknown_value_of_last_year(client, db_path):
    # Guardado no ano é o que entrou no ano; um valor desconhecido de 2025 não muda 2026.
    with closing(get_conn(db_path)) as con, con:
        investment(con, [("2025-06-10", None), ("2026-03-10", 1237000)])
    assert get(client)["saved_cents"] == 1237000


def test_saved_in_year_is_null_when_this_year_is_unknown(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        investment(con, [("2025-06-10", 6563000), ("2026-03-10", None), ("2026-04-10", 50000)])
    assert get(client)["saved_cents"] is None


def test_saved_in_year_with_unknown_account_does_not_sum_as_zero(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        investment(con, [("2025-06-10", 100000)], archived_at="2026-09-15T12:00:00+00:00")
        investment(con, [])
    assert get(client)["saved_cents"] is None


def test_only_account_archived_in_the_year_keeps_what_entered(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        investment(
            con,
            [("2025-06-10", 100000), ("2026-03-10", 40000)],
            archived_at="2026-09-15T12:00:00+00:00",
        )
    assert get(client)["saved_cents"] == 40000


def test_account_archived_before_the_year_is_left_out(client, db_path):
    with closing(get_conn(db_path)) as con, con:
        investment(con, [("2025-06-10", 100000)], archived_at="2025-12-01T12:00:00+00:00")
    assert get(client)["saved_cents"] is None


def detail(data, category_id):
    return next(item for item in data["details"] if item["category_id"] == category_id)


def test_rows_months_and_total_agree_with_1100_entries(client, db_path, monkeypatch):
    from app.services.rituals import month

    today = date(2026, 11, 29)
    monkeypatch.setattr(month, "_today", lambda: today)
    client.app.dependency_overrides[get_today] = lambda: today
    with closing(get_conn(db_path)) as con:
        with con:
            seed(con)
        close_months(con, ["2026-06", "2026-07"])
        count = con.execute("SELECT count(*) FROM [transaction]").fetchone()[0]
        # O total conferido direto nos lançamentos, sem passar pelo serviço.
        expected = con.execute(
            "SELECT -sum(amount_cents) FROM [transaction] WHERE voided_at IS NULL"
            " AND kind IN ('despesa','estorno') AND review_state='revisado'"
        ).fetchone()[0]
    assert count >= 1100
    data = get(client)
    known = [item for item in data["months"] if item["saidas_cents"] is not None]
    assert len(known) == 11
    for item in known:
        assert sum(row["saidas_cents"] for row in item["categories"]) == item["saidas_cents"]
        assert item["sobra_cents"] == item["entradas_cents"] - item["saidas_cents"]
    assert sum(item["saidas_cents"] for item in known) == expected
    assert sum(row["saidas_cents"] for row in data["categories"]) == expected
    assert len({item["entradas_cents"] for item in known}) > 1
    assert {row["category_id"] for row in data["categories"]} == {
        item["category_id"] for item in data["details"]
    }


def test_refund_follows_the_purchase_and_pending_or_transfer_stay_out(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        roupas = category(con, "Roupas")
        bought = spend(con, "2026-03-10", -30000, cat=roupas, text="MODA LAGUNA")
        back = spend(con, "2026-04-02", 10000, cat=roupas, kind="estorno", text="CREDITO AVULSO")
        con.execute("UPDATE [transaction] SET reversal_of_id=? WHERE id=?", (bought, back))
        spend(con, "2026-04-05", -2000, cat=roupas, text="MODA LAGUNA *4137")
        spend(con, "2026-04-06", -99900, cat=roupas, state="pendente", text="MODA LAGUNA")
        spend(con, "2026-04-07", -88800, kind="transferencia", text="MODA LAGUNA")
    data = get(client)
    # O estorno passa da compra do próprio mês: abril devolve dinheiro.
    assert [data["months"][n]["saidas_cents"] for n in (2, 3)] == [30000, -8000]
    assert data["categories"] == [{"category_id": roupas, "name": "Roupas", "saidas_cents": 22000}]
    assert detail(data, roupas)["places"] == [
        {"name": "Moda Laguna", "count": 2, "saidas_cents": 22000}
    ]


def test_installments_mark_their_months_and_count_as_one_purchase(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        casa = category(con, "Casa nova")
        con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality,"
            "first_month) VALUES(1,'SOFA',3,'informado','2026-02')"
        )
        for number in (1, 2, 3):
            month = f"2026-{number + 1:02d}"
            item = con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
                "quality,state) VALUES(1,?,?,50000,'informado','lancada')",
                (number, month),
            ).lastrowid
            paid = spend(
                con,
                f"{month}-10",
                -50000,
                cat=casa,
                text=f"MOVEIS JACARE (Parcela 0{number} de 03)",
            )
            con.execute("UPDATE [transaction] SET installment_id=? WHERE id=?", (item, paid))
        spend(con, "2026-04-20", -60000, cat=casa, text="CASA TIJOLO")
        spend(con, "2026-05-20", -10000, cat=None, text="SEM CATEGORIA")
    data = get(client)
    found = detail(data, casa)
    # Em abril a compra à vista pesa mais que a parcela.
    assert found["installment_months"] == ["2026-02", "2026-03"]
    assert found["mostly_installments"] is True
    assert found["places"] == [
        {"name": "Moveis Jacare", "count": 1, "saidas_cents": 150000},
        {"name": "Casa Tijolo", "count": 1, "saidas_cents": 60000},
    ]
    assert detail(data, None)["installment_months"] == []
    assert data["categories"][-1] == {"category_id": None, "name": None, "saidas_cents": 10000}


def test_month_without_expenses_is_not_a_surplus(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        for month in ("02", "03", "04"):
            spend(con, f"2026-{month}-05", 500000, kind="receita")
        spend(con, "2026-02-10", -120000)
        spend(con, "2026-03-11", -70000, kind="transferencia")
        spend(con, "2026-04-10", -120000, state="pendente")
    months = get(client)["months"]
    assert [(m["spending"], m["entradas_cents"], m["sobra_cents"]) for m in months[1:4]] == [
        ("registrado", 500000, 380000),
        ("faltando", 500000, None),
        ("a_revisar", 500000, None),
    ]


def test_ledger_with_income_only_does_not_ask_for_expenses(client, db_path):
    # Quem só registra entradas não tem fatura esquecida.
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        spend(con, "2026-02-05", 500000, kind="receita")
    february = get(client)["months"][1]
    assert (february["spending"], february["sobra_cents"]) == ("registrado", 500000)


def test_installments_of_the_month_and_when_they_drop(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    assert get(client)["installments"] is None
    with closing(get_conn(db_path)) as con, con:
        for total, amount in ((3, 70000), (14, 140000), (1, 99900)):
            purchase = con.execute(
                "INSERT INTO installment_purchase(account_id,description,total_count,quality,"
                "first_month) VALUES(1,'COMPRA',?,'informado','2026-10')",
                (total,),
            ).lastrowid
            for number in range(1, total + 1):
                month = f"{2026 + (number + 8) // 12}-{(number + 8) % 12 + 1:02d}"
                con.execute(
                    "INSERT INTO installment(purchase_id,number,expected_month,"
                    "expected_amount_cents,quality,state) VALUES(?,?,?,?,'informado','prevista')",
                    (purchase, number, month, amount),
                )
    assert get(client)["installments"] == {
        "month": "2026-10",
        "amount_cents": 210000,
        "rise_month": None,
        "rise_cents": None,
        "drop_month": "2027-01",
        "drop_cents": 140000,
    }
    # Ano passado não tem "mês atual".
    assert get(client, "/api/rituals/years/2025")["installments"] is None


@pytest.mark.parametrize(
    ("amounts", "rise", "drop"),
    [
        ((100000, 200000, 80000), ("2026-11", 200000), ("2026-12", 80000)),
        # Vale o mês de maior valor, não a primeira alta.
        ((100000, 101000, 300000, 80000), ("2026-12", 300000), ("2027-01", 80000)),
        ((100000, 100100, 80000), (None, None), ("2026-12", 80000)),
        ((100000, 109900, 80000), (None, None), ("2026-12", 80000)),
        ((100000, 110000, 80000), ("2026-11", 110000), ("2026-12", 80000)),
    ],
)
def test_installments_rise_before_they_drop(client, db_path, amounts, rise, drop):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        purchase = con.execute(
            "INSERT INTO installment_purchase(account_id,description,total_count,quality,"
            "first_month) VALUES(1,'COMPRA',?,'informado','2026-10')",
            (len(amounts),),
        ).lastrowid
        for number, amount in enumerate(amounts, 1):
            month = f"{2026 + (number + 8) // 12}-{(number + 8) % 12 + 1:02d}"
            con.execute(
                "INSERT INTO installment(purchase_id,number,expected_month,"
                "expected_amount_cents,quality,state) VALUES(?,?,?,?,'informado','prevista')",
                (purchase, number, month, amount),
            )
    found = get(client)["installments"]
    assert (found["rise_month"], found["rise_cents"]) == rise
    assert (found["drop_month"], found["drop_cents"]) == drop


def test_payment_methods_without_a_store_are_separate_places(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        casa = category(con, "Casa nova")
        spend(con, "2026-02-10", -30000, cat=casa, text="PAGTO BOLETO")
        spend(con, "2026-03-10", -20000, cat=casa, text="COMPRA NO DEBITO")
        spend(con, "2026-04-10", -10000, cat=casa, text="Pagto  boleto")
    assert detail(get(client), casa)["places"] == [
        {"name": "Pagto Boleto", "count": 2, "saidas_cents": 40000},
        {"name": "Compra no Debito", "count": 1, "saidas_cents": 20000},
    ]


def test_month_with_only_a_refund_keeps_its_value(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    with closing(get_conn(db_path)) as con, con:
        roupas = category(con, "Roupas")
        spend(con, "2026-02-10", -30000, cat=roupas)
        spend(con, "2026-03-05", 500000, kind="receita")
        spend(con, "2026-03-10", 8000, cat=roupas, kind="estorno")
    data = get(client)
    march = data["months"][2]
    assert (march["spending"], march["saidas_cents"], march["sobra_cents"]) == (
        "faltando",
        -8000,
        None,
    )
    assert sum(item["saidas_cents"] for item in data["categories"]) == 22000


@pytest.mark.parametrize(
    ("description", "name"),
    [
        ("LOJA TREVO *4100 (Parcela 10 de 10)", "Loja Trevo"),
        ("MERCADO FLOR DO VALE", "Mercado Flor do Vale"),
        ("IFD*CANTINA SOL", "Cantina Sol"),
        ("BK *102", "BK"),
        ("UBER *TRIP", "Uber"),
        ("Jae*-*pedido", "Jae"),
        ("AMAZON BR", "Amazon"),
        ("Quitanda Ipê", "Quitanda Ipê"),
        ("COMPRA NO DEBITO PADARIA NORTE", "Padaria Norte"),
        ("(Parcela 01 de 02)", "Parcela 01 de 02"),
        ("MP *", "MP *"),
    ],
)
def test_place_name(description, name):
    assert place_name([without_codes(description)]) == name
