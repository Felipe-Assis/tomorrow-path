"""Extrato da conta do Inter pela API: prévia em grupos, lote, transferências, faturas e desfazer.

Tudo é inventado. As faturas do cartão entram por OFX sintético ou por lançamentos à mão.
"""

import time
from contextlib import closing

import pytest

from app.db import get_conn
from core.money.cents import JS_SAFE_MAX
from tests.test_inter_account import HOLDER, statement
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, patch, post
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
RAW = {**HEADERS, "Content-Type": "application/octet-stream"}

ROWS = [
    ("12/10/2026", "Pix enviado", HOLDER, -100_000),
    ("11/10/2026", "Pix enviado", "Loja Exemplo", -2_500),
    ("11/10/2026", "Pix enviado", "Loja Exemplo", -2_500),
    ("10/10/2026", "Aplicação", "CDB FICTICIO", -300_000),
    ("09/10/2026", "Resgate", "CDB FICTICIO", 50_000),
    ("08/10/2026", "Débito automático", "Previdência Fictícia", -40_000),
    ("07/10/2026", "Estorno", "Loja Exemplo", 1_000),
    ("06/10/2026", "Histórico novo", "ALGO", -700),
    ("05/10/2026", "Pix recebido", "Pessoa Exemplo", 8_000),
]


@pytest.fixture
def accounts(client):
    post(client, "/api/money/accounts", CORRENTE)
    post(client, "/api/money/accounts", CARTAO)
    for name, kind in (("Corretora", "investimento"), ("Outro banco", "corrente")):
        post(
            client,
            "/api/money/accounts",
            {"name": name, "kind": kind, "opening_date": "2026-01-01"},
        )


def upload(client, content, *, fmt="csv", account_id=1, name="extrato.csv"):
    response = client.post(
        "/api/imports/preview",
        params={"filename": name, "format": fmt, "account_id": account_id},
        content=content,
        headers=RAW,
    )
    client.app.state.jobs.join()
    return response


def preview(client, rows, *, holder=HOLDER, choices=None, **kwargs):
    response = upload(client, statement(rows, **kwargs))
    assert response.status_code == 202, response.text
    batch = read(client, response.json()["batch_id"])["batch"]
    patch(
        client,
        f"/api/imports/{batch['id']}/account-statement",
        {
            "expected_revision": batch["revision"],
            "holder_name": holder,
            "choices": choices or {},
        },
    )
    return read(client, batch["id"])


def read(client, batch_id):
    response = client.get(f"/api/imports/{batch_id}?limit=500")
    assert response.status_code == 200, response.text
    return response.json()


def commit(client, data, *, status=200, **body):
    batch = data["batch"]
    return post(
        client,
        f"/api/imports/{batch['id']}/commit",
        {"expected_revision": batch["revision"], **body},
        status,
    )


def undo(client, batch_id, status=200):
    revision = read(client, batch_id)["batch"]["revision"]
    return post(client, f"/api/imports/{batch_id}/undo", {"expected_revision": revision}, status)


def groups(data):
    return {
        item["key"]: (item["count"], item["in_cents"], item["out_cents"], item["transfer"])
        for item in data["statement"]["groups"]
    }


def active(client, account_id=1):
    items = client.get(f"/api/money/transactions?account_id={account_id}&limit=500").json()["items"]
    return items


def flow(client, month="2026-10"):
    data = client.get(f"/api/rituals/months/{month}").json()["flow"]
    return (data["entradas_pendentes_cents"], data["saidas_pendentes_cents"])


def names(con, sql, *params):
    return [tuple(row) for row in con.execute(sql, params)]


# Prévia


def test_inspection_recognizes_the_statement_and_refuses_broken_balance(client, accounts):
    def inspect(content):
        return client.post(
            "/api/imports/inspect?filename=extrato.csv", content=content, headers=RAW
        )

    assert inspect(statement(ROWS)).json()["statement"] == "inter_conta"
    broken = statement(ROWS[:2], balances=[100_000, 1])
    for response in (inspect(broken), upload(client, broken)):
        assert response.status_code == 422
        assert response.json()["code"] == "saldo_quebrado"
        assert "linhas 7 e 8" in response.json()["message"]
    assert client.get("/api/imports").json() == []


def test_statement_needs_a_checking_account(client, accounts):
    response = upload(client, statement(ROWS), account_id=2)
    assert (response.status_code, response.json()["code"]) == (422, "statement_account")


def test_preview_groups_then_commit_matches_it(client, accounts):
    first = read(client, upload(client, statement(ROWS)).json()["batch_id"])
    assert first["statement"]["holder_name"] is None
    # Sem o nome, o Pix para a própria conta aparece como gasto, à vista.
    assert "propria" not in groups(first)
    data = preview(client, ROWS)
    assert data["batch"]["id"] == first["batch"]["id"]
    assert groups(data) == {
        "propria": (1, 0, 100_000, True),
        "investimento": (2, 50_000, 300_000, True),
        "estorno": (1, 1_000, 0, False),
        "gasto": (3, 0, 45_000, False),
        "entrada": (1, 8_000, 0, False),
        "desconhecido": (1, 0, 700, False),
    }
    spent = next(g for g in data["statement"]["groups"] if g["key"] == "gasto")
    assert [(p["name"], p["count"], p["out_cents"]) for p in spent["parties"]] == [
        ("Previdência Fictícia", 1, 40_000),
        ("Loja Exemplo", 2, 5_000),
    ]
    commit(client, data)
    assert {(t["description_original"], t["kind"], t["review_state"]) for t in active(client)} == {
        (f"Pix enviado: {HOLDER}", "transferencia", "pendente"),
        ("Pix enviado: Loja Exemplo", "despesa", "pendente"),
        ("Aplicação: CDB FICTICIO", "transferencia", "pendente"),
        ("Resgate: CDB FICTICIO", "transferencia", "pendente"),
        ("Débito automático: Previdência Fictícia", "despesa", "pendente"),
        ("Estorno: Loja Exemplo", "estorno", "pendente"),
        ("Histórico novo: ALGO", "despesa", "pendente"),
        ("Pix recebido: Pessoa Exemplo", "receita", "pendente"),
    }
    # Só a pessoa e as compras entram no mês; transferência e investimento ficam fora.
    assert flow(client) == (8_000, 45_000 + 700 - 1_000)


def test_choice_by_counterparty_is_kept_for_the_next_file(client, accounts):
    data = preview(client, ROWS, choices={"Previdência Fictícia": "transferencia"})
    assert groups(data)["escolha"] == (1, 0, 40_000, True)
    commit(client, data)
    later = read(
        client,
        upload(
            client,
            statement([("08/11/2026", "Débito automático", "PREVIDENCIA FICTICIA", -41_000)]),
        ).json()["batch_id"],
    )
    assert later["statement"]["holder_name"] == HOLDER
    assert groups(later) == {"escolha": (1, 0, 41_000, True)}


def test_profile_can_be_renamed_and_stale_preview_is_refused(client, accounts):
    data = preview(client, ROWS)
    [profile] = client.get("/api/imports/profiles").json()
    patch(
        client,
        f"/api/imports/profiles/{profile['id']}",
        {"expected_revision": profile["revision"], "name": "Minha conta"},
    )
    assert commit(client, data, status=409)["code"] == "preview_stale"


def test_unknown_history_waits_for_review_in_historical_mode(client, accounts):
    for text in ("Histórico novo: ALGO", "Pix enviado: Loja Exemplo"):
        post(client, "/api/money/category-rules", {"description": text, "category_id": 2})
    commit(client, preview(client, ROWS), historical=True)
    states = {t["description_original"]: t["review_state"] for t in active(client)}
    assert states["Pix enviado: Loja Exemplo"] == "revisado"
    assert states["Histórico novo: ALGO"] == "pendente"
    assert states["Aplicação: CDB FICTICIO"] == "pendente"


# Reimportação e desfazer


def test_overlapping_statement_counts_identical_lines(client, accounts):
    same = ("11/10/2026", "Pix enviado", "Loja Exemplo", -2_500)
    commit(client, preview(client, [same, ROWS[-1]]))
    # O segundo arquivo começa depois e traz o mesmo dia completo, mais o dia seguinte igual.
    newer = ("12/10/2026", "Pix enviado", "Loja Exemplo", -2_500)
    data = preview(client, [newer, same, same, same])
    assert [row["decision"] for row in data["rows"]] == ["nova", "duplicata", "nova", "nova"]
    assert data["batch"]["pending_count"] == 0
    commit(client, data)
    assert len(active(client)) == 5
    again = preview(client, [same, same, same], final=99_000)
    assert {row["decision"] for row in again["rows"]} == {"duplicata"}


def test_undo_import_and_import_again(client, accounts):
    data = preview(client, ROWS)
    commit(client, data)
    undo(client, data["batch"]["id"])
    assert active(client) == []
    assert commit(client, preview(client, ROWS))["created_count"] == len(ROWS)


# Transferências em lote


def confirm_group(client, group, account_id, status=201):
    return post(
        client,
        "/api/money/transfer-groups/confirm",
        {
            "other_account_id": account_id,
            "legs": [
                {"transaction_id": leg["id"], "expected_revision": leg["revision"]}
                for leg in group["legs"]
            ],
        },
        status,
    )


def test_groups_confirm_in_batch_undo_and_release_the_import(client, accounts):
    other = post(
        client,
        "/api/money/accounts",
        dict(
            name="Investimento USD", kind="investimento", opening_date="2026-01-01", currency="USD"
        ),
    )
    data = preview(client, ROWS, choices={"Previdência Fictícia": "transferencia"})
    commit(client, data)
    batch_id = data["batch"]["id"]
    assert client.get("/api/money/transfer-suggestions").json() == []
    listed = {g["reason"]: g for g in client.get("/api/money/transfer-groups").json()}
    assert {k: (len(g["legs"]), g["party"]) for k, g in listed.items()} == {
        "propria": (1, None),
        "investimento": (2, None),
        "escolha": (1, "Previdência Fictícia"),
    }
    assert confirm_group(client, listed["investimento"], 2, 422)["code"] == "transfer_target"
    assert confirm_group(client, listed["investimento"], other["id"], 422)["code"] == (
        "transfer_currency"
    )
    done = confirm_group(client, listed["investimento"], 3)
    assert len(done) == 2
    assert {t["review_state"] for t in active(client) if "CDB" in t["description_original"]} == {
        "revisado"
    }
    simulated = client.post(f"/api/imports/{batch_id}/undo-preview", headers=HEADERS).json()
    assert (simulated["can_undo"], simulated["transfers"]) == (False, done)
    response = client.post("/api/money/transfers/undo", json={"transfers": done}, headers=HEADERS)
    assert response.status_code == 204
    # Desfeita, a aplicação continua transferência à espera da conta, não vira gasto.
    assert {t["kind"] for t in active(client) if "CDB" in t["description_original"]} == {
        "transferencia"
    }
    assert len(client.get("/api/money/transfer-groups").json()) == 3
    undo(client, batch_id)
    assert active(client) == []


def test_group_confirmation_is_all_or_nothing(client, accounts):
    commit(client, preview(client, ROWS))
    group = next(
        g for g in client.get("/api/money/transfer-groups").json() if g["reason"] == "investimento"
    )
    group["legs"][1]["revision"] += 1
    assert confirm_group(client, group, 3, 409)["code"] == "revision_conflict"
    assert client.get("/api/money/transfers").json() == []


@pytest.mark.parametrize(
    "sign,overflow,within_range", [(-1, "out_cents", "in_cents"), (1, "in_cents", "out_cents")]
)
def test_transfer_group_preserves_legs_when_only_one_subtotal_overflows(
    client, accounts, db_path, sign, overflow, within_range
):
    rows = [
        (f"{day}/10/2026", "Aplicação" if value < 0 else "Resgate", "CDB FICTICIO", value)
        for day, value in zip((12, 11, 10), (sign * 100, sign * 2, -sign * 2), strict=True)
    ]
    commit(client, preview(client, rows))
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET amount_cents = ? WHERE account_id = 1 AND amount_cents = ?",
            (sign * JS_SAFE_MAX, sign * 100),
        )
    expected = {leg["id"]: leg["amount_cents"] for leg in active(client)}
    response = client.get("/api/money/transfer-groups")
    assert response.status_code == 200
    [group] = response.json()
    assert group["reason"] == "investimento"
    assert group[overflow] is None and group[within_range] == 2
    assert {leg["id"]: leg["amount_cents"] for leg in group["legs"]} == expected
    assert sorted(expected.values()) == sorted((sign * JS_SAFE_MAX, sign * 2, -sign * 2))

    [extra] = [leg for leg in group["legs"] if leg["amount_cents"] == sign * 2]
    confirm_group(client, {"legs": [extra]}, 3)
    [remaining] = client.get("/api/money/transfer-groups").json()
    assert remaining[overflow] == JS_SAFE_MAX and remaining[within_range] == 2


@pytest.mark.parametrize("currency", ["BRL", "USD"])
def test_recognized_remittance_from_inter_is_confirmed_as_one_brl_debit(client, accounts, currency):
    commit(
        client,
        preview(
            client,
            [("12/10/2026", "Remessa internacional", "Corretora sintética", -100), ROWS[3]],
            choices={"Corretora sintética": "transferencia"},
        ),
    )
    out = next(row for row in active(client) if row["amount_cents"] == -100)
    assert out["kind"] == "transferencia"
    assert client.get("/api/money/transfer-suggestions").json() == []
    usd_account = post(
        client,
        "/api/money/accounts",
        dict(name="Corretora USD", kind="investimento", currency="USD", opening_date="2026-01-01"),
    )
    credit = post(
        client,
        "/api/money/transactions",
        dict(
            account_id=usd_account["id"],
            posted_on="2026-10-12",
            amount_cents=100,
            kind="receita",
            description="Crédito USD sintético",
        ),
    )["transaction"]
    url = "/api/money/transfer-suggestions?limit=1"
    [brl] = client.get(url).json()
    [usd] = client.get(f"{url}&offset=1").json()
    assert [brl["to_account_id"], usd["to_account_id"]] == [3, usd_account["id"]]
    assert client.get(f"{url}&offset=2").json() == []
    for suggestion in (brl, usd):
        assert (
            suggestion["reason"],
            suggestion["from_account_id"],
            suggestion["out_transaction_id"],
            suggestion["in_transaction_id"],
            suggestion["amount_cents"],
            suggestion["ambiguous"],
        ) == ("investimento", 1, out["id"], None, 100, True)
    [group] = client.get("/api/money/transfer-groups").json()
    assert group["reason"] == "investimento"
    assert [leg["amount_cents"] for leg in group["legs"]] == [-300_000]

    body = dict(
        from_account_id=1,
        to_account_id=3 if currency == "BRL" else usd_account["id"],
        amount_cents=100,
        out_transaction_id=out["id"],
        leg_revisions={out["id"]: out["revision"]},
    )
    linked = post(client, "/api/money/transfers", body)
    assert linked["in_transaction_id"] is None
    [observed_credit] = active(client, usd_account["id"])
    assert (observed_credit["id"], observed_credit["kind"]) == (credit["id"], "receita")
    removed = client.delete(
        f"/api/money/transfers/{linked['id']}?expected_revision={linked['revision']}",
        headers=HEADERS,
    )
    assert removed.status_code == 204
    restored = client.get("/api/money/transfer-suggestions").json()
    assert [item["to_account_id"] for item in restored] == [3, usd_account["id"]]
    assert {item["out_transaction_id"] for item in restored} == {out["id"]}


def test_leg_with_the_other_side_imported_goes_through_the_pair(client, accounts):
    commit(client, preview(client, ROWS[:1]))
    post(
        client,
        "/api/money/transactions",
        {
            "account_id": 4,
            "posted_on": "2026-10-13",
            "amount_cents": 100_000,
            "kind": "receita",
            "description": "RECEBIDO",
        },
    )
    [group] = client.get("/api/money/transfer-groups").json()
    assert group["legs"][0]["pair_account_ids"] == [4]
    assert confirm_group(client, group, 4, 409)["code"] == "transfer_pair"
    assert client.get("/api/money/transfer-suggestions").json()[0]["reason"] == "par"


@pytest.mark.parametrize("currency", ["BRL", "USD"])
def test_statement_pair_requires_same_currency_before_own_account_batch(
    client, accounts, db_path, currency
):
    other = post(
        client, "/api/money/accounts", {**CORRENTE, "name": "Outra conta", "currency": currency}
    )
    commit(client, preview(client, ROWS[:1]))
    incoming = post(
        client,
        "/api/money/transactions",
        dict(
            account_id=other["id"],
            posted_on="2026-10-13",
            amount_cents=100_000,
            kind="receita",
            description=f"Pix recebido: {HOLDER}",
        ),
    )["transaction"]
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia',"
            " external_namespace = 'csv:inter:conta' WHERE id = ?",
            (incoming["id"],),
        )
    choices = client.get("/api/money/transfer-suggestions?limit=1").json()
    group = next(g for g in client.get("/api/money/transfer-groups").json() if g["account_id"] == 1)
    if currency == "BRL":
        [pair] = choices
        assert pair["between_own_accounts"] and not pair["ambiguous"]
        assert group["legs"][0]["pair_account_ids"] == [other["id"]]
        assert confirm_group(client, group, other["id"], 409)["code"] == "transfer_pair"
    else:
        assert choices == []
        assert group["legs"][0]["pair_account_ids"] == []
        assert confirm_group(client, group, other["id"], 422)["code"] == "transfer_currency"
        assert client.get("/api/money/transfers").json() == []


@pytest.mark.parametrize("currency", ["BRL", "USD"])
def test_import_keeps_legacy_half_and_only_completes_same_currency(
    client, accounts, db_path, currency
):
    other = post(
        client, "/api/money/accounts", {**CORRENTE, "name": "Outra conta", "currency": currency}
    )
    outgoing = post(
        client,
        "/api/money/transactions",
        dict(
            account_id=other["id"],
            posted_on="2026-10-11",
            amount_cents=-100_000,
            kind="despesa",
            description="Pix sintético",
        ),
    )["transaction"]
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia', review_state = 'revisado'"
            " WHERE id = ?",
            (outgoing["id"],),
        )
        con.execute(
            "INSERT INTO transfer(from_account_id, to_account_id, amount_cents, out_transaction_id,"
            " kind, state) VALUES(?, 1, 100000, ?, 'propria', 'confirmada')",
            (other["id"], outgoing["id"]),
        )
    commit(client, preview(client, [("12/10/2026", "Pix recebido", HOLDER, 100_000)]))
    [linked] = client.get("/api/money/transfers").json()
    [incoming] = active(client)
    assert linked["out_leg"]["id"] == outgoing["id"]
    if currency == "BRL":
        assert linked["in_leg"]["id"] == incoming["id"]
    else:
        assert linked["in_leg"] is None
        [group] = client.get("/api/money/transfer-groups").json()
        assert group["legs"][0]["pair_account_ids"] == []
        denied = post(
            client,
            "/api/money/transfers",
            {
                "from_account_id": other["id"],
                "to_account_id": 1,
                "out_transaction_id": outgoing["id"],
                "in_transaction_id": incoming["id"],
                "amount_cents": 100_000,
                "transfer_id": linked["id"],
                "expected_revision": linked["revision"],
                "leg_revisions": {
                    outgoing["id"]: outgoing["revision"],
                    incoming["id"]: incoming["revision"],
                },
            },
            422,
        )
        assert denied["code"] == "transfer_currency"
    removed = client.delete(
        f"/api/money/transfers/{linked['id']}?expected_revision={linked['revision']}",
        headers=HEADERS,
    )
    assert removed.status_code == 204
    assert client.get("/api/money/transfers").json() == []


def test_pix_on_credit_never_pairs_with_the_card_purchase(client, accounts):
    card_item(client, "2026-10-10", -5_000)
    rows = [
        ("10/10/2026", "Pix enviado", "Loja Exemplo", -5_000),
        ("10/10/2026", "Crédito liberado", "Pix no Crédito", 5_000),
    ]
    data = preview(client, rows)
    assert groups(data) == {"pix_credito": (2, 5_000, 5_000, True)}
    commit(client, data)
    assert client.get("/api/money/transfer-suggestions").json() == []
    [group] = client.get("/api/money/transfer-groups").json()
    assert group["reason"] == "pix_credito"
    confirm_group(client, group, 2)
    # A compra conta uma vez, no cartão.
    assert flow(client) == (0, 5_000)


# Pagamento de fatura


def card_item(client, day, cents, kind="despesa"):
    return post(
        client,
        "/api/money/transactions",
        {
            "account_id": 2,
            "posted_on": day,
            "amount_cents": cents,
            "kind": kind,
            "description": f"COMPRA {day}",
        },
    )["transaction"]


def test_statement_payment_matching_excludes_usd_invoices_and_legacy_usd_legs(
    client, accounts, db_path
):
    usd_account = post(
        client, "/api/money/accounts", {**CORRENTE, "name": "Corrente USD", "currency": "USD"}
    )
    usd_card = post(
        client, "/api/money/accounts", {**CARTAO, "name": "Cartão USD", "currency": "USD"}
    )
    card_item(client, "2026-10-12", -5000)
    usd_charge = post(
        client,
        "/api/money/transactions",
        dict(
            account_id=usd_card["id"],
            posted_on="2026-10-12",
            amount_cents=-5000,
            kind="despesa",
            description="Compra USD sintética",
        ),
    )["transaction"]
    brl_payment = [("03/11/2026", "Pagamento", "Pagamento fatura cartão Inter", -5000)]
    commit(client, preview(client, brl_payment))
    [payment] = payments(client)
    [candidate] = payment["candidates"]
    assert payment["certain"] and candidate["account_id"] == 2

    # Simula um extrato legado vinculado a conta USD, que a importação de hoje já recusa.
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET account_id = ? WHERE id = ?",
            (usd_account["id"], payment["leg"]["id"]),
        )
    assert payments(client) == []
    for target in (candidate, {**candidate, "account_id": usd_charge["account_id"]}):
        assert confirm_payment(client, payment, target, 409)["code"] == "preview_stale"
    assert client.get("/api/money/transfers").json() == []

    another = [("04/11/2026", "Pagamento", "Pagamento fatura cartão Inter", -5000)]
    commit(client, preview(client, another))
    [brl] = payments(client)
    [match] = brl["candidates"]
    assert brl["certain"] and match["account_id"] == 2
    confirm_payment(client, brl, match)

    [restored] = active(client, usd_account["id"])
    assert restored["id"] == payment["leg"]["id"]
    assert restored["kind"] == "despesa"
    assert category_of(client, restored) == "Fatura sem detalhe"
    with closing(get_conn(db_path)) as con:
        assert (
            con.execute(
                "SELECT after_revision FROM import_row WHERE transaction_id = ?", (restored["id"],)
            ).fetchone()[0]
            == restored["revision"]
        )


def ofx(items):
    body = "".join(
        f"<STMTTRN><TRNTYPE>OTHER</TRNTYPE><DTPOSTED>{day}</DTPOSTED><TRNAMT>{value}</TRNAMT>"
        f"<FITID>{index}</FITID><MEMO>{memo}</MEMO></STMTTRN>"
        for index, (day, value, memo) in enumerate(items, start=1)
    )
    return (
        "OFXHEADER:100\r\nDATA:OFXSGML\r\nVERSION:102\r\nSECURITY:NONE\r\nENCODING:USASCII\r\n"
        "CHARSET:1252\r\nCOMPRESSION:NONE\r\nOLDFILEUID:NONE\r\nNEWFILEUID:NONE\r\n\r\n"
        "<OFX><SIGNONMSGSRSV1><SONRS><FI><ORG>Ficticio</ORG><FID>999</FID></FI></SONRS>"
        "</SIGNONMSGSRSV1><CREDITCARDMSGSRSV1><CCSTMTTRNRS><CCSTMTRS><CURDEF>BRL</CURDEF>"
        "<CCACCTFROM><ACCTID>0</ACCTID></CCACCTFROM><BANKTRANLIST>"
        f"{body}</BANKTRANLIST></CCSTMTRS></CCSTMTTRNRS></CREDITCARDMSGSRSV1></OFX>"
    ).encode("ascii")


def card_file(client, items):
    response = upload(client, ofx(items), fmt="ofx", account_id=2, name="cartao.ofx")
    assert response.status_code == 202, response.text
    data = read(client, response.json()["batch_id"])
    assert data["batch"]["state"] == "preview", data["batch"]["error_code"]
    commit(client, data)
    return data["batch"]["id"]


PAYMENT = ("01/11/2026", "Pagamento efetuado", "Fatura cartão Inter", -30_000)


def payments(client):
    return client.get("/api/money/invoice-payments").json()


def confirm_payment(client, item, match, status=201):
    return post(
        client,
        "/api/money/invoice-payments/confirm",
        {
            "payments": [
                {
                    "transaction_id": item["leg"]["id"],
                    "expected_revision": item["leg"]["revision"],
                    "account_id": match["account_id"],
                    "competence_month": match["competence_month"],
                }
            ]
        },
        status,
    )


def category_of(client, transaction):
    found = {c["id"]: c["name"] for c in client.get("/api/money/categories").json()}
    return found.get(transaction["category_id"])


def test_payment_without_detail_is_one_expense(client, accounts):
    data = preview(client, [PAYMENT])
    assert groups(data) == {"fatura_sem_detalhe": (1, 0, 30_000, False)}
    commit(client, data)
    [payment] = active(client)
    assert (payment["kind"], category_of(client, payment)) == ("despesa", "Fatura sem detalhe")
    assert flow(client, "2026-11") == (0, 30_000)
    assert payments(client) == []


def test_invoice_with_only_the_total_is_not_detail(client, accounts):
    post(
        client,
        "/api/money/invoices",
        {"account_id": 2, "competence_month": "2026-10", "informed_total_cents": 30_000},
    )
    assert "fatura_sem_detalhe" in groups(preview(client, [PAYMENT]))


def test_payment_of_detailed_invoice_is_a_transfer(client, accounts):
    card_file(client, [("20261010", "-100.00", "LOJA A"), ("20261011", "-200.00", "LOJA B")])
    data = preview(client, [PAYMENT])
    assert groups(data) == {"fatura_detalhada": (1, 0, 30_000, True)}
    commit(client, data)
    assert flow(client, "2026-11") == (0, 0)
    [item] = payments(client)
    assert (item["certain"], item["counts_as_expense"]) == (True, False)


def test_invoice_imported_later_asks_then_undo_gives_the_expense_back(client, accounts):
    data = preview(client, [PAYMENT])
    commit(client, data)
    items = [
        ("20261010", "-100.00", "LOJA A"),
        ("20261011", "-200.00", "LOJA B"),
        ("20261101", "300.00", "PAGAMENTO RECEBIDO"),
    ]
    card = card_file(client, items)
    [item] = payments(client)
    assert (item["certain"], item["counts_as_expense"]) == (True, True)
    [match] = item["candidates"]
    assert (match["competence_month"], match["total_cents"], match["invoice_id"]) == (
        "2026-10",
        30_000,
        None,
    )
    # Até confirmar, o mês avisa que pode haver contagem dupla.
    alerts = client.get("/api/rituals/months/2026-11").json()["alerts"]
    assert [a["kind"] for a in alerts] == ["fatura_em_dobro"]
    assert flow(client, "2026-11") == (0, 30_000)

    confirm_payment(client, item, match)
    assert payments(client) == []
    assert flow(client, "2026-11") == (0, 0)
    [linked] = client.get("/api/money/transfers").json()
    # O recebimento que o cartão trouxe fecha o mesmo par.
    assert linked["kind"] == "pagamento_fatura" and linked["in_transaction_id"] is not None

    simulated = client.post(f"/api/imports/{card}/undo-preview", headers=HEADERS).json()
    assert (simulated["can_undo"], simulated["released_payment_count"]) == (True, 1)
    undo(client, card)
    [payment] = active(client)
    assert (payment["kind"], category_of(client, payment)) == ("despesa", "Fatura sem detalhe")
    assert flow(client, "2026-11") == (0, 30_000)
    assert active(client, 2) == []
    # O extrato continua podendo ser desfeito.
    undo(client, data["batch"]["id"])


def test_undoing_the_invoice_also_restores_a_payment_still_waiting(client, accounts):
    card = card_file(client, [("20261010", "-300.00", "LOJA A")])
    commit(client, preview(client, [PAYMENT]))
    assert active(client)[0]["kind"] == "transferencia"
    undo(client, card)
    assert active(client)[0]["kind"] == "despesa"
    assert flow(client, "2026-11") == (0, 30_000)


def test_ambiguous_partial_and_double_payments_go_to_review(client, accounts):
    card_file(
        client,
        [("20261010", "-300.00", "LOJA A"), ("20261110", "-500.00", "LOJA B")],
    )
    rows = [
        ("02/12/2026", "Pagamento efetuado", "Fatura cartão Inter", -20_000),
        ("01/11/2026", "Pagamento efetuado", "Fatura cartão Inter", -10_000),
        ("15/10/2026", "Pagamento efetuado", "Fatura cartão Inter", -20_000),
        ("01/03/2026", "Pagamento efetuado", "Fatura cartão Inter", -30_000),
    ]
    commit(client, preview(client, rows))
    listed = payments(client)
    assert {item["certain"] for item in listed} == {False}
    assert [
        (item["leg"]["posted_on"], [c["competence_month"] for c in item["candidates"]])
        for item in listed
    ] == [
        ("2026-12-02", ["2026-10", "2026-11"]),
        ("2026-11-01", ["2026-10", "2026-11"]),
        ("2026-10-15", ["2026-10"]),
    ]
    # Antecipado e o resto no vencimento quitam a mesma fatura, um de cada vez.
    confirm_payment(client, listed[2], listed[2]["candidates"][0])
    listed = payments(client)
    assert [c["remaining_cents"] for c in listed[1]["candidates"]] == [10_000]
    assert listed[1]["certain"] is True
    confirm_payment(client, listed[1], listed[1]["candidates"][0])
    [invoice] = client.get("/api/money/invoices").json()
    assert (invoice["competence_month"], invoice["paid_cents"]) == ("2026-10", 30_000)
    assert [c["competence_month"] for c in payments(client)[0]["candidates"]] == ["2026-11"]


def test_two_payments_of_the_same_value_do_not_match_alone(client, accounts):
    card_file(client, [("20261010", "-300.00", "LOJA A")])
    data = preview(client, [PAYMENT, ("30/10/2026", *PAYMENT[1:])])
    assert groups(data) == {"fatura_sem_detalhe": (2, 0, 60_000, False)}


def test_payment_left_without_invoice_is_an_expense_again(client, accounts):
    card_file(client, [("20261010", "-300.00", "LOJA A")])
    commit(client, preview(client, [PAYMENT]))
    commit(client, preview(client, [("03/11/2026", *PAYMENT[1:])]))
    later = next(i for i in payments(client) if i["leg"]["posted_on"] == "2026-11-03")
    confirm_payment(client, later, later["candidates"][0])
    # A fatura já foi quitada: o primeiro não fica preso como transferência sem destino.
    assert {(t["posted_on"], t["kind"]) for t in active(client)} == {
        ("2026-11-01", "despesa"),
        ("2026-11-03", "transferencia"),
    }


def test_card_without_cycle_says_what_is_missing(client, accounts):
    post(
        client,
        "/api/money/accounts",
        {"name": "Cartão sem ciclo", "kind": "cartao", "opening_date": "2026-01-01"},
    )
    post(
        client,
        "/api/money/transactions",
        {
            "account_id": 5,
            "posted_on": "2026-10-10",
            "amount_cents": -30_000,
            "kind": "despesa",
            "description": "COMPRA",
        },
    )
    commit(client, preview(client, [PAYMENT]))
    [item] = payments(client)
    refused = confirm_payment(client, item, item["candidates"][0], 422)
    assert refused["code"] == "card_cycle_missing"


def test_other_bank_payment_marked_by_the_person(client, accounts):
    card_file(client, [("20261010", "-300.00", "LOJA A")])
    row = ("01/11/2026", "Pagamento efetuado", "Banco Fictício SA", -30_000)
    data = preview(client, [row], choices={"Banco Fictício SA": "fatura"})
    assert groups(data) == {"fatura_detalhada": (1, 0, 30_000, True)}


# Volume


def test_two_thousand_lines_in_acceptable_time(client, accounts, db_path):
    rows = []
    for index in range(2_000):
        day = f"{28 - index % 2_000 // 72:02d}/{12 - index % 12:02d}/2026"
        history, party, cents = [
            ("Pix enviado", HOLDER, -10_000),
            ("Aplicação", "CDB FICTICIO", -20_000),
            ("Resgate", "CDB FICTICIO", 20_000),
            ("Pix enviado", f"Loja {index % 90}", -1_500),
        ][index % 4]
        rows.append((day, history, party, cents - index if cents < 0 else cents + index))
    started = time.perf_counter()
    data = preview(client, rows)
    commit(client, data)
    listed = {g["reason"]: g for g in client.get("/api/money/transfer-groups").json()}
    done = confirm_group(client, listed["investimento"], 3)
    assert len(done) == 1_000
    client.post("/api/money/transfers/undo", json={"transfers": done}, headers=HEADERS)
    undo(client, data["batch"]["id"])
    elapsed = time.perf_counter() - started
    with closing(get_conn(db_path)) as con:
        assert names(con, "SELECT COUNT(*) FROM [transaction] WHERE voided_at IS NULL") == [(0,)]
    print(f"2000 linhas: {elapsed:.1f} s")
    assert elapsed < 60
