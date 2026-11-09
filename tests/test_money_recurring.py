"""Contas que se repetem (W-4): despesa igual em 3 meses seguidos, ainda fora das contas fixas."""

from contextlib import closing
from datetime import date

import pytest

from app.db import get_conn
from app.services.money import recurring
from core.imports.normalized import normalize_description
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path

TODAY = date(2026, 11, 9)
ACCOUNTS = (
    "INSERT INTO account(name,kind,opening_date) VALUES('Inter','corrente','2026-01-01');"
    "INSERT INTO account(name,kind,opening_date) VALUES('Nubank','cartao','2026-01-01');"
    "INSERT INTO account(name,kind,currency,opening_date)"
    " VALUES('Dólar','corrente','USD','2026-01-01');"
)


@pytest.fixture
def con(db_path):
    with closing(get_conn(db_path)) as con:
        con.executescript(ACCOUNTS)
        yield con


def category(con, name):
    cursor = con.execute("INSERT INTO category(name,type) VALUES(?,'despesa')", (name,))
    con.commit()
    return cursor.lastrowid


def add(con, posted_on, cents=-3990, desc="Netflix", account=1, **extra):
    row = {
        "account_id": account,
        "posted_on": posted_on,
        "competence_month": posted_on[:7],
        "amount_cents": cents,
        "kind": "despesa",
        "description_original": desc,
        "description_normalized": normalize_description(desc),
        "review_state": "revisado",
        "source": "manual",
        "content_key": f"k{posted_on}{desc}{account}{cents}{len(extra)}",
        **extra,
    }
    cursor = con.execute(
        f"INSERT INTO [transaction]({','.join(row)}) VALUES({','.join('?' * len(row))})",
        tuple(row.values()),
    )
    con.commit()
    return cursor.lastrowid


def months(con, dates, cents=-3990, **kwargs):
    return [add(con, day, cents, **kwargs) for day in dates]


def found(con, today=TODAY):
    return recurring.suggestions(con, today)


def test_three_months_in_a_row_are_suggested(con):
    streaming = category(con, "Streaming")
    months(con, ["2026-08-12", "2026-09-12", "2026-10-13"], category_id=streaming)
    [item] = found(con)
    assert (item.description, item.amount_cents, item.day_of_month) == ("Netflix", 3990, 12)
    assert (item.category_id, item.category_name, item.account_id) == (streaming, "Streaming", 1)
    assert item.months == ["2026-08", "2026-09", "2026-10"]


def test_run_may_end_in_the_current_month(con):
    months(con, ["2026-09-05", "2026-10-05", "2026-11-05"])
    assert found(con)[0].months == ["2026-09", "2026-10", "2026-11"]


def test_two_months_are_not_enough(con):
    months(con, ["2026-09-12", "2026-10-12"])
    assert found(con) == []


def test_a_gap_breaks_the_run(con):
    months(con, ["2026-07-12", "2026-08-12", "2026-10-12"])
    assert found(con) == []


def test_old_run_is_not_suggested(con):
    months(con, ["2026-05-12", "2026-06-12", "2026-07-12"])
    assert found(con) == []


@pytest.mark.parametrize(
    ("cents", "suggested"),
    [
        ((-10000, -11500, -10000), True),  # 15% acima do menor: limite
        ((-10000, -11501, -10000), False),
        ((-11500, -10000, -10750), True),
        ((-10000, -10000, -11501), False),
    ],
)
def test_value_may_vary_up_to_15_percent(con, cents, suggested):
    for day, value in zip(["2026-08-10", "2026-09-10", "2026-10-10"], cents, strict=True):
        add(con, day, value)
    assert bool(found(con)) is suggested
    if suggested:
        assert found(con)[0].amount_cents == sorted(-c for c in cents)[1]


@pytest.mark.parametrize(
    ("days", "suggested"),
    [
        (("10", "12", "13"), True),  # 3 dias entre o primeiro e o último: limite
        (("10", "12", "14"), False),
        (("28", "28", "28"), True),
    ],
)
def test_day_may_vary_up_to_3_days(con, days, suggested):
    months(con, [f"2026-{m}-{d}" for m, d in zip(["08", "09", "10"], days, strict=True)])
    assert bool(found(con)) is suggested


def test_only_reviewed_expenses_count(con):
    months(con, ["2026-08-12", "2026-09-12"])
    add(con, "2026-10-12", review_state="pendente")
    assert found(con) == []


@pytest.mark.parametrize(
    "extra",
    [
        {"kind": "transferencia"},
        {"kind": "receita", "cents": 3990},
        {"voided_at": "2026-10-20T00:00:00Z"},
        {"account": 3},  # em dólar, fora de uma conta fixa em reais
    ],
)
def test_other_kinds_never_suggest(con, extra):
    extra = dict(extra)
    cents = extra.pop("cents", -3990)
    months(con, ["2026-08-12", "2026-09-12", "2026-10-12"], cents, **extra)
    assert found(con) == []


def test_installments_are_not_suggested(con):
    con.execute(
        "INSERT INTO installment_purchase(account_id,description,total_count,quality)"
        " VALUES(2,'Geladeira',3,'estimado')"
    )
    for number, month in enumerate(["2026-08", "2026-09", "2026-10"], 1):
        con.execute(
            "INSERT INTO installment(purchase_id,number,expected_month,expected_amount_cents,"
            "quality,state) VALUES(1,?,?,3990,'estimado','lancada')",
            (number, month),
        )
        add(con, f"{month}-12", account=2, desc="Geladeira", installment_id=number)
    assert found(con) == []


def test_reversed_charge_breaks_the_run(con):
    ids = months(con, ["2026-08-12", "2026-09-12", "2026-10-12"])
    add(con, "2026-10-14", 3990, kind="estorno", reversal_of_id=ids[2])
    assert found(con) == []


def test_same_description_on_two_accounts_is_not_one_bill(con):
    add(con, "2026-08-12", account=1)
    add(con, "2026-09-12", account=2)
    add(con, "2026-10-12", account=1)
    assert found(con) == []


def test_two_charges_in_a_month_do_not_count(con):
    months(con, ["2026-08-12", "2026-09-12", "2026-10-12", "2026-10-13"])
    assert found(con) == []


def test_already_linked_to_a_fixed_bill_is_left_out(con):
    ids = months(con, ["2026-08-12", "2026-09-12", "2026-10-12"])
    con.execute(
        "INSERT INTO fixed_bill(name,day_of_month,amount_cents,created_on)"
        " VALUES('Outra',5,100,'2026-01-01')"
    )
    con.execute(
        "INSERT INTO fixed_bill_link(fixed_bill_id,month,transaction_id) VALUES(1,'2026-10',?)",
        (ids[2],),
    )
    con.commit()
    assert found(con) == []


@pytest.mark.parametrize("active", [1, 0])
def test_bill_with_the_same_name_hides_it(con, active):
    months(con, ["2026-08-12", "2026-09-12", "2026-10-12"])
    con.execute(
        "INSERT INTO fixed_bill(name,day_of_month,amount_cents,created_on,active)"
        " VALUES(' netflix ',12,3990,'2026-11-01',?)",
        (active,),
    )
    con.commit()
    assert found(con) == []


def test_category_is_the_most_common_one_or_none(con):
    streaming, lazer = category(con, "Streaming"), category(con, "Lazer")
    for day, chosen in zip(
        ["2026-08-12", "2026-09-12", "2026-10-12"], [lazer, streaming, streaming], strict=True
    ):
        add(con, day, category_id=chosen)
    assert found(con)[0].category_name == "Streaming"
    con.execute("UPDATE category SET archived_at='2026-11-01T00:00:00Z' WHERE id=?", (streaming,))
    con.commit()
    assert found(con)[0].category_name == "Lazer"
    con.execute("UPDATE [transaction] SET category_id=NULL")
    con.commit()
    assert found(con)[0].category_id is None


def test_endpoint_and_creating_the_bill_removes_the_suggestion(client, db_path, monkeypatch):
    monkeypatch.setattr("app.services.rituals.calendar.today", lambda: TODAY)
    with closing(get_conn(db_path)) as con:
        con.executescript(ACCOUNTS)
        months(con, ["2026-08-12", "2026-09-12", "2026-10-12"])
    response = client.get("/api/money/recurring-suggestions")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    [item] = response.json()
    assert item["description"] == "Netflix"
    assert item["months"] == ["2026-08", "2026-09", "2026-10"]
    body = {k: item[k] for k in ("day_of_month", "amount_cents")} | {"name": item["description"]}
    created = client.post("/api/money/fixed-bills", json=body, headers={"X-TomorrowPath": "1"})
    assert created.status_code == 201
    assert client.get("/api/money/recurring-suggestions").json() == []
