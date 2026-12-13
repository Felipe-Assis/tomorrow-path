"""Extrato do Banco do Brasil pela API, sozinho e junto com o do Inter. Tudo é inventado."""

from tests.test_account_statement_import import (
    accounts,
    active,
    client,
    commit,
    confirm_group,
    db_path,
    flow,
    groups,
    patch,
    post,
    preview,
    read,
    undo,
    upload,
)
from tests.test_bb_account import CUT, HOLDER, bb_statement

__all__ = ["accounts", "client", "db_path"]
BB = 4


def bb(client, rows, *, holder=HOLDER, **kwargs):
    response = upload(client, bb_statement(rows, **kwargs), account_id=BB, name="bb.csv")
    assert response.status_code == 202, response.text
    batch = read(client, response.json()["batch_id"])["batch"]
    patch(
        client,
        f"/api/imports/{batch['id']}/account-statement",
        {"expected_revision": batch["revision"], "holder_name": holder},
    )
    return read(client, batch["id"])


def suggestions(client):
    return client.get("/api/money/transfer-suggestions").json()


def reasons(client):
    listed = client.get("/api/money/transfer-groups").json()
    return {(g["account_id"], g["reason"]): g for g in listed}


def test_automatic_investment_is_one_group_to_confirm(client, accounts):
    rows = []
    for day in range(1, 31):
        rows.append((f"{day:02d}/01/2026", "BB Rende Fácil", "Rende Facil", -5_000 - day))
        rows.append((f"{day:02d}/01/2026", "BB Rende Fácil", "Rende Facil", 5_000 + day))
    data = bb(client, rows)
    total = sum(5_000 + day for day in range(1, 31))
    assert groups(data) == {"automatica": (60, total, total, True)}
    commit(client, data)
    assert flow(client, "2026-01") == (0, 0)
    # O mesmo valor em outra conta é coincidência: aplicação automática não tem par.
    post(
        client,
        "/api/money/transactions",
        {
            "account_id": 1,
            "posted_on": "2026-01-01",
            "amount_cents": 5_001,
            "kind": "receita",
            "description": "OUTRA COISA",
        },
    )
    assert suggestions(client) == []
    group = reasons(client)[BB, "automatica"]
    assert len(confirm_group(client, group, 3)) == 60


def test_returned_pix_is_settled_at_import(client, accounts):
    rows = [
        ("05/01/2026", "Pix - Enviado", f"05/01 10:00 {CUT}", -1_000),
        ("06/01/2026", "Pix - Rejeitado", "", 1_000),
        ("07/01/2026", "Pix-Envio devolvido", "", 9_900),
    ]
    data = bb(client, rows)
    assert groups(data) == {
        "devolvido": (2, 1_000, 1_000, True),
        "devolucao": (1, 9_900, 0, False),
    }
    commit(client, data)
    assert {(t["amount_cents"], t["kind"], t["review_state"]) for t in active(client, BB)} == {
        (-1_000, "transferencia", "revisado"),
        (1_000, "transferencia", "revisado"),
        # Sem par, nunca parece renda e fica para revisar.
        (9_900, "estorno", "pendente"),
    }
    assert reasons(client) == {} and suggestions(client) == []
    undo(client, data["batch"]["id"])
    assert active(client, BB) == []


def test_next_month_remembers_the_name_and_overlap_does_not_duplicate(client, accounts):
    # O nome confirmado no extrato do Inter já vale no primeiro arquivo do Banco do Brasil.
    preview(client, [("05/01/2026", "Pix enviado", "Loja Exemplo", -100)], holder=HOLDER)
    own = ("08/01/2026", "Pix - Enviado", f"08/01 07:51 {CUT}", -2_500)
    response = upload(client, bb_statement([own]), account_id=BB)
    first = read(client, response.json()["batch_id"])
    assert groups(first) == {"propria": (1, 0, 2_500, True)}
    commit(client, first)
    again = bb(client, [own, ("09/01/2026", "Tarifa Pacote", "", -50)])
    assert [row["decision"] for row in again["rows"]] == ["duplicata", "nova"]


def test_pix_between_banks_is_one_transfer(client, accounts):
    other = ("10/01/2026", "Pix recebido", "Pessoa Exemplo", 2_500)
    data = preview(
        client,
        [
            ("20/01/2026", "Pix recebido", HOLDER, 7_000),
            ("20/01/2026", "Pix recebido", HOLDER, 7_000),
            # Mesmo valor e data, mas de outra pessoa e de um resgate: não são o par.
            other,
            ("11/01/2026", "Resgate", "CDB FICTICIO", 2_500),
            ("11/01/2026", "Pix recebido", HOLDER, 2_500),
        ],
        holder=HOLDER,
    )
    commit(client, data)
    commit(
        client,
        bb(
            client,
            [
                ("08/01/2026", "Pix - Enviado", f"08/01 07:51 {CUT}", -2_500),
                ("19/01/2026", "Pix - Enviado", f"19/01 07:51 {CUT}", -7_000),
                ("20/01/2026", "Pix - Agendamento", f"20/01 07:51 {CUT}", -7_000),
            ],
        ),
    )
    found = suggestions(client)
    assert [(s["amount_cents"], s["ambiguous"], s["between_own_accounts"]) for s in found] == [
        (2_500, False, True),
        # Dois pares possíveis com o mesmo valor ficam para revisão.
        *[(7_000, True, True)] * 4,
    ]
    pair = found[0]
    post(
        client,
        "/api/money/transfers",
        {
            **{
                key: pair[key]
                for key in (
                    "from_account_id",
                    "to_account_id",
                    "amount_cents",
                    "out_transaction_id",
                    "in_transaction_id",
                )
            },
            "kind": "propria",
            "leg_revisions": {
                str(leg["id"]): leg["revision"] for leg in (pair["out_leg"], pair["in_leg"])
            },
        },
    )
    assert flow(client, "2026-01") == (2_500, 0)


def test_blank_name_leaves_the_pair_for_the_person(client, accounts):
    commit(client, preview(client, [("09/01/2026", "Pix recebido", HOLDER, 2_500)], holder=HOLDER))
    commit(client, bb(client, [("08/01/2026", "Pix - Enviado", "", -2_500)]))
    [pair] = suggestions(client)
    assert (pair["between_own_accounts"], pair["ambiguous"]) == (False, False)


def test_broken_file_says_the_line(client, accounts):
    response = upload(client, bb_statement([("08/01/2026", "X", "", -1)], final=5), account_id=BB)
    assert (response.status_code, response.json()["code"]) == (422, "saldo_quebrado")
