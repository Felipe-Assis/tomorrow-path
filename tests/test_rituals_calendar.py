"""Cenário fictício de DD/D7, 26/10/2026; somente banco descartável."""

from contextlib import closing
from datetime import date

import pytest

from app.db import get_conn
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, patch, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
URL = "/api/rituals/months/2026-10/calendar"
BILLS = "/api/money/fixed-bills"


def entry(client, account, amount, day="2026-10-10", state="revisado", kind="despesa"):
    result = post(
        client,
        "/api/money/transactions",
        {
            "account_id": account,
            "posted_on": day,
            "amount_cents": amount,
            "kind": kind,
            "description": "Compra sintética",
        },
    )["transaction"]
    if state == "revisado":
        result = patch(
            client,
            f"/api/money/transactions/{result['id']}",
            {"expected_revision": result["revision"], "review_state": state},
        )
    return result


def bill(client, **changes):
    return post(
        client,
        BILLS,
        {"name": "Aluguel e condomínio", "day_of_month": 10, "amount_cents": 320000, **changes},
    )


@pytest.fixture(autouse=True)
def calendar_clock(monkeypatch):
    from app.services.rituals import calendar

    monkeypatch.setattr(calendar, "today", lambda: date(2026, 10, 26))


@pytest.mark.parametrize("refund", [10000, 5000], ids=["full", "partial"])
@pytest.mark.parametrize("later", [False, True], ids=["same", "later"])
def test_fixed_refund_preserves_variable_spending_and_history(client, monkeypatch, refund, later):
    from app.services.rituals import calendar

    monkeypatch.setattr(calendar, "today", lambda: date(2026, 9, 1))
    fixed = bill(client, amount_cents=10000)
    monkeypatch.setattr(calendar, "today", lambda: date(2026, 10, 26))
    account = post(client, "/api/money/accounts", CORRENTE)["id"]
    revision = 1
    for month in ("2026-09", "2026-10"):
        purchase = entry(client, account, -10000, day=f"{month}-10")
        assert (
            client.put(
                f"{BILLS}/{fixed['id']}/links/{month}",
                headers=HEADERS,
                json={"transaction_id": purchase["id"], "expected_revision": revision},
            ).status_code
            == 200
        )
        revision += 1
        refund_day = f"{month}-{'11' if later else '10'}"
        returned = entry(client, account, refund, day=refund_day, kind="estorno")
        patch(
            client,
            f"/api/money/transactions/{returned['id']}",
            {
                "expected_revision": returned["revision"],
                "reversal_of_id": purchase["id"],
            },
        )
        entry(client, account, -10000, day=refund_day)
    assert (
        client.delete(
            f"{BILLS}/{fixed['id']}?expected_revision={revision}",
            headers=HEADERS,
        ).status_code
        == 204
    )
    data = client.get(URL).json()
    day = data["days"][10 if later else 9]
    assert day["variable_cents"] == 10000
    assert day["fixed_cents"] == (0 if later else 10000) - refund
    assert day["spent_cents"] == day["variable_cents"] + day["fixed_cents"]
    assert day["heat"] == 1
    assert data["heat_cuts_cents"] == [10000] * 4
    assert next(e for e in day["entries"] if e["kind"] == "estorno")["fixed_bill_id"] == fixed["id"]


def test_fixed_bills_start_in_creation_month(client):
    bill(client)
    for month in ("2026-09", "2025-01"):
        data = client.get(f"/api/rituals/months/{month}/calendar").json()
        assert data["dues"] == []
        assert data["fixed_bills"] == []
        assert data["cycles"] == []
        assert all(not day["entries"] for day in data["days"])
    assert len(client.get(URL).json()["dues"]) == 1


def test_deactivation_preserves_occurrences_and_allows_past_link_correction(client, monkeypatch):
    from app.services.rituals import calendar

    monkeypatch.setattr(calendar, "today", lambda: date(2026, 9, 1))
    fixed = bill(client, day_of_month=30)
    monkeypatch.setattr(calendar, "today", lambda: date(2026, 10, 26))
    account = post(client, "/api/money/accounts", CORRENTE)["id"]
    payment = entry(client, account, -320000, day="2026-09-10")
    url = f"{BILLS}/{fixed['id']}/links/2026-09"
    assert (
        client.put(
            url,
            headers=HEADERS,
            json={
                "transaction_id": payment["id"],
                "expected_revision": 1,
            },
        ).status_code
        == 200
    )
    assert (
        client.delete(f"{BILLS}/{fixed['id']}?expected_revision=2", headers=HEADERS).status_code
        == 204
    )
    past = client.get("/api/rituals/months/2026-09/calendar").json()
    assert len(past["dues"]) == 1
    assert past["fixed_bills"][0]["active"] is False
    assert past["fixed_bills"][0]["revision"] == 3
    assert (
        client.put(
            url,
            headers=HEADERS,
            json={
                "transaction_id": None,
                "expected_revision": 2,
            },
        ).status_code
        == 409
    )
    response = client.put(
        url,
        headers=HEADERS,
        json={
            "transaction_id": None,
            "expected_revision": 3,
        },
    )
    assert response.status_code == 200
    past = client.get("/api/rituals/months/2026-09/calendar").json()
    assert past["days"][9]["variable_cents"] == 320000
    assert past["dues"][0]["transaction_id"] is None
    assert (
        client.put(
            url,
            headers=HEADERS,
            json={
                "transaction_id": payment["id"],
                "expected_revision": 4,
            },
        ).status_code
        == 200
    )
    assert client.get(URL).json()["dues"] == []
    assert client.get("/api/rituals/months/2026-11/calendar").json()["dues"] == []
    for month in ("2026-08", "2026-11"):
        assert (
            client.put(
                f"{BILLS}/{fixed['id']}/links/{month}",
                headers=HEADERS,
                json={
                    "transaction_id": None,
                    "expected_revision": 5,
                },
            ).status_code
            == 422
        )


def test_calendar_grid_invoice_cycles_and_read_only(client, db_path):
    card = post(client, "/api/money/accounts", CARTAO)
    post(
        client,
        "/api/money/invoices",
        {"account_id": card["id"], "competence_month": "2026-10", "informed_total_cents": 431280},
    )
    with closing(get_conn(db_path)) as con:
        before = list(con.iterdump())
    response = client.get(URL)
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    data = response.json()
    assert len(data["days"]) == 31
    assert data["leading_empty"] == 3
    assert data["trailing_empty"] == 1
    cycle = data["cycles"][0]
    assert (cycle["starts_on"], cycle["closes_on"], cycle["due_on"]) == (
        "2026-09-25",
        "2026-10-24",
        "2026-11-01",
    )
    assert cycle["next_closes_on"] == "2026-11-24"
    assert data["dues"][0]["amount_cents"] == 431280
    assert data["dues"][0]["date"] == "2026-11-01"
    with closing(get_conn(db_path)) as con:
        assert list(con.iterdump()) == before


def test_fixed_bill_keeps_total_but_leaves_heat_and_pending_separate(client):
    account = post(client, "/api/money/accounts", CORRENTE)["id"]
    payment = entry(client, account, -320000)
    entry(client, account, -28000)
    entry(client, account, 1000, kind="estorno")
    entry(client, account, -3800, state="pendente")
    fixed = bill(client)
    linked = client.put(
        f"{BILLS}/{fixed['id']}/links/2026-10",
        headers=HEADERS,
        json={"transaction_id": payment["id"], "expected_revision": 1},
    )
    assert linked.status_code == 200
    data = client.get(URL).json()
    day = data["days"][9]
    assert day["spent_cents"] == 347000
    assert day["variable_cents"] == 27000
    assert day["fixed_cents"] == 320000
    assert day["pending_cents"] == 3800
    assert data["dues"][0]["status"] == "paga"
    assert data["total_spent_cents"] == 347000


@pytest.mark.parametrize(
    "month,last", [("2028-02", 29), ("2027-02", 28), ("2026-12", 31)], ids=["leap", "feb", "dec"]
)
def test_recurring_bill_clamps_day_and_cycle_crosses_year(client, month, last):
    bill(client, day_of_month=31)
    post(client, "/api/money/accounts", {**CARTAO, "closing_day": 31})
    data = client.get(f"/api/rituals/months/{month}/calendar").json()
    assert len(data["days"]) == last
    assert data["dues"][0]["date"] == f"{month}-{last}"
    assert data["cycles"][0]["closes_on"] == f"{month}-{last}"
    if month == "2026-12":
        assert data["cycles"][0]["due_on"] == "2027-01-01"


def test_fixed_bill_revision_link_validation_and_deactivation(client):
    account = post(client, "/api/money/accounts", CORRENTE)["id"]
    pending = entry(client, account, -320000, state="pendente")
    payment = entry(client, account, -320000)
    fixed = bill(client)
    url = f"{BILLS}/{fixed['id']}/links/2026-10"
    assert (
        client.put(
            url, headers=HEADERS, json={"transaction_id": pending["id"], "expected_revision": 1}
        ).status_code
        == 422
    )
    assert (
        client.put(
            url, headers=HEADERS, json={"transaction_id": payment["id"], "expected_revision": 1}
        ).status_code
        == 200
    )
    assert (
        client.put(
            url, headers=HEADERS, json={"transaction_id": None, "expected_revision": 1}
        ).status_code
        == 409
    )
    second = bill(client, name="Outra conta")
    assert (
        client.put(
            f"{BILLS}/{second['id']}/links/2026-10",
            headers=HEADERS,
            json={"transaction_id": payment["id"], "expected_revision": 1},
        ).status_code
        == 409
    )
    assert (
        client.delete(f"{BILLS}/{fixed['id']}?expected_revision=2", headers=HEADERS).status_code
        == 204
    )
    # Desativar não apaga o vínculo histórico nem volta a pôr o pagamento no calor.
    data = client.get(URL).json()
    assert data["days"][9]["variable_cents"] == 0
    assert len(client.get(BILLS).json()) == 1


def test_real_invoice_dates_override_card_forecast(client):
    card = post(client, "/api/money/accounts", CARTAO)
    post(
        client,
        "/api/money/invoices",
        {
            "account_id": card["id"],
            "competence_month": "2026-10",
            "closes_on": "2026-10-23",
            "due_on": "2026-11-03",
        },
    )
    cycle = client.get(URL).json()["cycles"][0]
    assert cycle["closes_on"] == "2026-10-23"
    assert cycle["due_on"] == "2026-11-03"


def test_voided_and_future_entries_are_not_spent(client, db_path, monkeypatch):
    from app.services.rituals import calendar

    monkeypatch.setattr(calendar, "today", lambda: date(2026, 10, 24))
    account = post(client, "/api/money/accounts", CORRENTE)["id"]
    old = entry(client, account, -100)
    entry(client, account, -90900, day="2026-10-25")
    with closing(get_conn(db_path)) as con, con:
        con.execute("UPDATE [transaction] SET voided_at='2026-10-24' WHERE id=?", (old["id"],))
    assert client.get(URL).json()["total_spent_cents"] == 0


def test_bill_validation_safe_errors_and_no_payload_in_logs(client, caplog):
    response = client.post(
        BILLS,
        headers=HEADERS,
        json={"name": "Sentinela privada", "day_of_month": 32, "amount_cents": 100},
    )
    assert response.status_code == 422
    assert "Sentinela privada" not in response.text + caplog.text
    fixed = bill(client)
    changed = patch(
        client, f"{BILLS}/{fixed['id']}", {"expected_revision": 1, "amount_cents": 350000}
    )
    assert changed["revision"] == 2
    assert changed["amount_cents"] == 350000


def test_empty_calendar_and_invalid_month(client):
    result = client.get(URL)
    assert result.status_code == 200
    assert result.json()["total_spent_cents"] == 0
    assert result.json()["cycles"] == []
    assert client.get("/api/rituals/months/2026-13/calendar").status_code == 422


def test_dd_daily_totals_september_payment_and_pending_do_not_heat(client, db_path, monkeypatch):
    from app.services.rituals import calendar

    monkeypatch.setattr(calendar, "today", lambda: date(2026, 10, 24))
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    september = post(
        client,
        "/api/money/invoices",
        {
            "account_id": 2,
            "competence_month": "2026-09",
            "informed_total_cents": 396410,
            "statement_status": "fechada",
        },
    )
    amounts = [
        28000,
        8600,
        50473,
        6400,
        74590,
        48500,
        0,
        7640,
        31590,
        320000,
        46200,
        52280,
        57352,
        49847,
        28990,
        6890,
        58960,
        26500,
        24023,
        5999,
        18030,
        11111,
        25060,
    ]
    with closing(get_conn(db_path)) as con, con:
        for day, amount in enumerate(amounts, 1):
            if not amount:
                continue
            con.execute(
                "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,"
                "kind,description_original,description_normalized,review_state,source,content_key)"
                " VALUES(1,?,'2026-10',?,'despesa','Sintético','SINTÉTICO',"
                "'revisado','manual','dd')",
                (f"2026-10-{day:02}", -amount),
            )
        payment = con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
            "description_original,description_normalized,review_state,source,content_key)"
            " VALUES(1,'2026-10-01','2026-10',-396410,'transferencia','Pagamento','PAGAMENTO',"
            "'revisado','manual','pagamento')"
        ).lastrowid
        con.execute(
            "INSERT INTO transfer(from_account_id,to_account_id,amount_cents,out_transaction_id,"
            "invoice_id,kind,state) VALUES(1,2,396410,?,?,'pagamento_fatura','confirmada')",
            (payment, september["id"]),
        )
    fixed = bill(client)
    assert (
        client.put(
            f"{BILLS}/{fixed['id']}/links/2026-10",
            headers=HEADERS,
            json={"transaction_id": 9, "expected_revision": 1},
        ).status_code
        == 200
    )
    data = client.get(URL).json()
    assert data["total_spent_cents"] == 987035
    assert data["days"][0]["spent_cents"] == 28000
    assert data["days"][9]["heat"] == 0
    assert data["days"][23]["spent_cents"] == 0
    assert data["dues"][0]["status"] == "paga"
    assert data["dues"][0]["date"] == "2026-10-01"


@pytest.mark.parametrize("inactive", [False, True], ids=["active", "inactive"])
def test_unlink_also_respects_invoice_competence_closed_month(client, db_path, inactive):
    account = post(client, "/api/money/accounts", CARTAO)["id"]
    transaction = post(
        client,
        "/api/money/transactions",
        {
            "account_id": account,
            "posted_on": "2026-10-01",
            "competence_month": "2026-11",
            "amount_cents": -100,
            "kind": "despesa",
            "description": "Sintética",
        },
    )["transaction"]
    patch(
        client,
        f"/api/money/transactions/{transaction['id']}",
        {
            "expected_revision": 1,
            "review_state": "revisado",
        },
    )
    fixed = bill(client)
    url = f"{BILLS}/{fixed['id']}/links/2026-10"
    assert (
        client.put(
            url, headers=HEADERS, json={"transaction_id": transaction["id"], "expected_revision": 1}
        ).status_code
        == 200
    )
    if inactive:
        assert (
            client.delete(
                f"{BILLS}/{fixed['id']}?expected_revision=2",
                headers=HEADERS,
            ).status_code
            == 204
        )
    with closing(get_conn(db_path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-11','fechado')")
    assert (
        client.put(
            url,
            headers=HEADERS,
            json={"transaction_id": None, "expected_revision": 3 if inactive else 2},
        ).status_code
        == 409
    )


def due_months(client, months):
    return [
        month
        for month in months
        if client.get(f"/api/rituals/months/{month}/calendar").json()["dues"]
    ]


@pytest.mark.parametrize(
    "first,count,inside,outside",
    [
        # IPVA em 3 parcelas: janeiro a março, todo ano.
        (
            "2026-01",
            3,
            ["2026-01", "2026-03", "2027-01", "2027-03"],
            ["2025-12", "2025-01", "2026-04", "2026-12", "2027-04"],
        ),
        ("2026-02", 1, ["2026-02", "2027-02"], ["2026-01", "2026-03", "2025-02"]),
        # IPTU em 10 parcelas: fevereiro a novembro.
        ("2026-02", 10, ["2026-02", "2026-11", "2027-02"], ["2026-01", "2026-12", "2027-01"]),
        # A sequência atravessa a virada do ano.
        (
            "2026-11",
            3,
            ["2026-11", "2026-12", "2027-01", "2027-11", "2028-01"],
            ["2026-10", "2026-01", "2027-02", "2027-10"],
        ),
        ("2026-01", 12, ["2026-01", "2026-12", "2027-06"], ["2025-12"]),
    ],
    ids=["ipva-3", "unica", "iptu-10", "virada", "doze"],
)
def test_scheduled_bill_occurs_in_consecutive_months_every_year(
    client, first, count, inside, outside
):
    created = bill(client, name="IPVA", first_month=first, months_count=count)
    assert (created["first_month"], created["months_count"]) == (first, count)
    assert due_months(client, inside) == inside
    assert due_months(client, outside) == []


def test_bill_without_schedule_keeps_monthly_rule_and_patch_preserves_schedule(client):
    monthly = bill(client)
    assert (monthly["first_month"], monthly["months_count"]) == (None, None)
    scheduled = bill(client, name="IPTU", first_month="2026-02", months_count=10)
    changed = patch(
        client, f"{BILLS}/{scheduled['id']}", {"expected_revision": 1, "amount_cents": 41234}
    )
    assert (changed["first_month"], changed["months_count"]) == ("2026-02", 10)
    assert changed["amount_cents"] == 41234
    # O padrão não muda pelo PATCH: para trocar, desativa e cria de novo.
    response = client.patch(
        f"{BILLS}/{scheduled['id']}",
        headers=HEADERS,
        json={"expected_revision": 2, "months_count": 3},
    )
    assert response.status_code == 422
    listed = {item["name"]: item for item in client.get(BILLS).json()}
    assert listed["IPTU"]["months_count"] == 10


@pytest.mark.parametrize(
    "schedule",
    [
        {"months_count": 3},
        {"first_month": "2026-01"},
        {"first_month": "2026-01", "months_count": 0},
        {"first_month": "2026-01", "months_count": 13},
        {"first_month": "2026-13", "months_count": 3},
        {"first_month": "0001-01", "months_count": 3},
        {"first_month": "2026-01", "months_count": "3"},
    ],
    ids=["sem-mes", "sem-total", "zero", "treze", "mes-13", "ano-1", "texto"],
)
def test_bill_schedule_validation(client, schedule):
    response = client.post(
        BILLS,
        headers=HEADERS,
        json={"name": "IPVA", "day_of_month": 20, "amount_cents": 50000, **schedule},
    )
    assert response.status_code == 422
    assert client.get(BILLS).json() == []


def test_scheduled_bill_deactivation_removes_only_later_occurrences(client):
    fixed = bill(client, name="IPVA", first_month="2026-09", months_count=3)
    assert due_months(client, ["2026-09", "2026-10", "2026-11", "2026-12"]) == [
        "2026-09",
        "2026-10",
        "2026-11",
    ]
    assert (
        client.delete(f"{BILLS}/{fixed['id']}?expected_revision=1", headers=HEADERS).status_code
        == 204
    )
    assert due_months(client, ["2026-09", "2026-10", "2026-11", "2027-09"]) == [
        "2026-09",
        "2026-10",
    ]


def close_month(db_path, month):
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO month_close(month,state,snapshot_json,closed_at)"
            " VALUES(?,'fechado','{\"livre_cents\": 12345}','2026-02-01T00:00:00Z')",
            (month,),
        )


def link(client, fixed, month, transaction_id, revision):
    return client.put(
        f"{BILLS}/{fixed['id']}/links/{month}",
        headers=HEADERS,
        json={"transaction_id": transaction_id, "expected_revision": revision},
    )


def test_schedule_never_adds_a_due_to_a_month_closed_before_the_bill_existed(client, db_path):
    close_month(db_path, "2026-01")
    with closing(get_conn(db_path)) as con:
        before = tuple(con.execute("SELECT * FROM month_close").fetchone())
    # Criada em outubro com a primeira parcela em janeiro: janeiro está fechado, fevereiro não.
    fixed = bill(client, name="IPVA", first_month="2026-01", months_count=3)
    assert due_months(client, ["2026-01", "2026-02", "2026-03", "2027-01"]) == [
        "2026-02",
        "2026-03",
        "2027-01",
    ]
    assert client.get("/api/rituals/months/2026-01/calendar").json()["fixed_bills"] == []
    assert link(client, fixed, "2026-01", None, 1).status_code == 422
    with closing(get_conn(db_path)) as con:
        assert tuple(con.execute("SELECT * FROM month_close").fetchone()) == before
        assert con.execute("SELECT count(*) FROM month_event").fetchone()[0] == 0
    # O mês aberto anterior à criação aceita a parcela que já foi paga.
    account = post(client, "/api/money/accounts", CORRENTE)["id"]
    payment = entry(client, account, -320000, day="2026-02-10")
    assert link(client, fixed, "2026-02", payment["id"], 1).status_code == 200
    due = client.get("/api/rituals/months/2026-02/calendar").json()["dues"][0]
    assert (due["status"], due["transaction_id"]) == ("paga", payment["id"])
    # Fechar depois não apaga o vencimento que já tinha pagamento vinculado.
    close_month(db_path, "2026-02")
    close_month(db_path, "2026-03")
    assert due_months(client, ["2026-02", "2026-03"]) == ["2026-02"]


def test_closing_a_month_keeps_the_dues_of_bills_that_already_existed(client, db_path):
    # Hoje é 26/10/2026: outubro é o mês de criação e novembro vem depois.
    bill(client, name="IPVA", first_month="2026-09", months_count=3)
    monthly = bill(client)
    for month in ("2026-09", "2026-10", "2026-11"):
        close_month(db_path, month)
    assert [
        [due["name"] for due in client.get(f"/api/rituals/months/{m}/calendar").json()["dues"]]
        for m in ("2026-09", "2026-10", "2026-11")
    ] == [[], ["IPVA", monthly["name"]], ["IPVA", monthly["name"]]]
