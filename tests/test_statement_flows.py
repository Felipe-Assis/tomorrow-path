"""Ordens de uso dos extratos: prévia antiga, devolução tardia, fatura quitada por outro caminho.

Cada gasto conta uma vez ou aparece em um aviso, qualquer que seja a ordem. Tudo é inventado.
"""

import random
from contextlib import closing

import pytest

from app.db import get_conn
from app.services.money.duplicates import decided_pairs
from tests.test_account_statement_import import (
    PAYMENT,
    accounts,
    active,
    card_file,
    card_item,
    category_of,
    client,
    commit,
    confirm_group,
    confirm_payment,
    db_path,
    flow,
    groups,
    patch,
    payments,
    post,
    preview,
    read,
    undo,
)
from tests.test_bb_account import CUT
from tests.test_bb_account import HOLDER as BB_HOLDER
from tests.test_bb_account_import import BB, bb, reasons, suggestions
from tests.test_money_api import HEADERS
from tests.test_money_duplicates import decide, undo_decision
from tests.test_money_duplicates import pairs as duplicates

__all__ = ["accounts", "client", "db_path"]
DETAIL = [("20261010", "-100.00", "LOJA A"), ("20261011", "-200.00", "LOJA B")]
RECEIPT = ("20261101", "300.00", "PAGAMENTO RECEBIDO")


def undo_plan(client, batch_id):
    return client.post(f"/api/imports/{batch_id}/undo-preview", headers=HEADERS).json()


def unlink(client, transfers):
    response = client.post(
        "/api/money/transfers/undo",
        json={
            "transfers": [
                {"id": t["id"], "expected_revision": t.get("expected_revision", t.get("revision"))}
                for t in transfers
            ]
        },
        headers=HEADERS,
    )
    assert response.status_code == 204, response.text


def settle(client, month="2026-10", cents=30_000):
    """Quita a fatura por Transferências, com outra conta, sem lançamento do lado de lá."""
    [receipt] = [t for t in active(client, 2) if t["amount_cents"] == cents]
    [invoice] = client.get("/api/money/invoices").json()
    return post(
        client,
        "/api/money/transfers",
        {
            "from_account_id": BB,
            "to_account_id": 2,
            "amount_cents": cents,
            "in_transaction_id": receipt["id"],
            "invoice_id": invoice["id"],
            "kind": "pagamento_fatura",
            "leg_revisions": {str(receipt["id"]): receipt["revision"]},
        },
    )


def invoice(client, total=None):
    body = {"account_id": 2, "competence_month": "2026-10"}
    return post(client, "/api/money/invoices", {**body, "informed_total_cents": total})


# Pagamento de fatura


def test_old_preview_is_resolved_again_at_commit(client, accounts):
    card = card_file(client, DETAIL)
    data = preview(client, [PAYMENT])
    assert "fatura_detalhada" in groups(data)
    undo(client, card)
    commit(client, data)
    [payment] = active(client)
    assert (payment["kind"], category_of(client, payment)) == ("despesa", "Fatura sem detalhe")
    assert flow(client, "2026-11") == (0, 30_000)
    undo(client, data["batch"]["id"])


def test_invoice_imported_after_the_preview_is_used_at_commit(client, accounts):
    data = preview(client, [PAYMENT])
    card_file(client, DETAIL)
    commit(client, data)
    assert active(client)[0]["kind"] == "transferencia"
    assert len(payments(client)) == 1


def test_invoice_settled_by_another_account_gives_the_expense_back(client, accounts):
    card_file(client, [*DETAIL, RECEIPT])
    invoice(client)
    commit(client, preview(client, [PAYMENT]))
    assert active(client)[0]["kind"] == "transferencia"
    settle(client)
    [payment] = active(client)
    assert (payment["kind"], category_of(client, payment)) == ("despesa", "Fatura sem detalhe")


def test_archived_card_keeps_the_payment_visible(client, accounts):
    card_file(client, DETAIL)
    invoice(client)
    commit(client, preview(client, [PAYMENT]))
    card = client.get("/api/money/accounts").json()[1]
    patch(
        client,
        "/api/money/accounts/2",
        {"expected_revision": card["revision"], "archived": True},
    )
    # As compras do cartão arquivado continuam nos gastos: o pagamento não pode virar outro gasto.
    [item] = payments(client)
    assert (active(client)[0]["kind"], item["certain"]) == ("transferencia", True)
    confirm_payment(client, item, item["candidates"][0])
    assert flow(client, "2026-11") == (0, 0)


def test_undoing_a_payment_never_creates_income(client, accounts):
    card = card_file(client, [*DETAIL, RECEIPT])
    commit(client, preview(client, [PAYMENT]))
    [item] = payments(client)
    done = confirm_payment(client, item, item["candidates"][0])
    unlink(client, done)
    assert {t["kind"] for t in active(client, 2)} == {"despesa", "transferencia"}
    assert flow(client, "2026-11") == (0, 0)
    assert undo_plan(client, card)["can_undo"] is True
    undo(client, card)
    assert active(client, 2) == []
    assert active(client)[0]["kind"] == "despesa"


def test_incomplete_invoice_is_never_a_sure_match(client, accounts):
    invoice(client, 30_000)
    card_item(client, "2026-10-10", -3_000)
    commit(client, preview(client, [PAYMENT]))
    [item] = payments(client)
    assert (item["certain"], item["counts_as_expense"]) == (False, True)
    assert item["candidates"][0]["missing_cents"] == 27_000
    # A pessoa ainda pode decidir.
    confirm_payment(client, item, item["candidates"][0])


def test_invoice_total_raised_later_gives_the_expense_back(client, accounts):
    card_file(client, DETAIL)
    commit(client, preview(client, [PAYMENT]))
    created = invoice(client)
    patch(
        client,
        f"/api/money/invoices/{created['id']}",
        {"expected_revision": created["revision"], "informed_total_cents": 50_000},
    )
    assert active(client)[0]["kind"] == "despesa"
    assert payments(client)[0]["counts_as_expense"] is True


def test_invoice_of_another_value_does_not_hold_the_payment(client, accounts):
    october = card_file(client, DETAIL)
    bought(client, "2026-11-10", -50_000)
    commit(client, preview(client, [PAYMENT]))
    assert active(client)[0]["kind"] == "transferencia"
    undo(client, october)
    assert active(client)[0]["kind"] == "despesa"
    assert flow(client, "2026-11")[1] == 30_000 + 50_000
    assert payments(client)[0]["counts_as_expense"] is True


def test_two_payments_do_not_share_the_invoice_that_is_left(client, accounts):
    october = card_file(client, [("20261010", "-300.00", "LOJA A")])
    commit(client, preview(client, [PAYMENT]))
    [item] = payments(client)
    confirm_payment(client, item, item["candidates"][0])
    bought(client, "2026-11-10", -30_000, "LOJA C")
    commit(client, preview(client, [("01/12/2026", *PAYMENT[1:])]))
    assert {t["kind"] for t in active(client)} == {"transferencia"}
    undo(client, october)
    # Uma fatura só não explica os dois: voltam a gasto, com o aviso de contagem dupla.
    assert {t["kind"] for t in active(client)} == {"despesa"}
    assert all(item["counts_as_expense"] for item in payments(client))


def test_batch_cannot_pay_the_same_invoice_twice(client, accounts):
    card_file(client, DETAIL)
    commit(client, preview(client, [PAYMENT, ("30/10/2026", *PAYMENT[1:])]))
    listed = payments(client)
    body = {
        "payments": [
            {
                "transaction_id": item["leg"]["id"],
                "expected_revision": item["leg"]["revision"],
                "account_id": 2,
                "competence_month": "2026-10",
            }
            for item in listed
        ]
    }
    refused = post(client, "/api/money/invoice-payments/confirm", body, 409)
    assert refused["code"] == "invoice_excess"
    assert client.get("/api/money/transfers").json() == []


def test_choice_changed_later_never_hides_a_pending_leg(client, accounts):
    row = ("08/10/2026", "Pagamento efetuado", "Empresa Exemplo", -40_000)
    commit(client, preview(client, [row], choices={"Empresa Exemplo": "transferencia"}))
    newer = ("09/10/2026", *row[1:])
    preview(client, [newer], choices={"Empresa Exemplo": "fatura"})
    [group] = client.get("/api/money/transfer-groups").json()
    assert [leg["posted_on"] for leg in group["legs"]] == ["2026-10-08"]


# Devolução que chega em outro arquivo

SENT = ("05/01/2026", "Pix - Enviado", "05/01 10:00 PESSOA EXEMPLO", -1_000)
BACK = ("06/01/2026", "Pix - Rejeitado", "TEMPO EXCEDIDO", 1_000)


def test_late_return_cancels_the_pix_already_imported(client, accounts):
    first = bb(client, [SENT])
    commit(client, first)
    [sent] = active(client, BB)
    patch(
        client,
        f"/api/money/transactions/{sent['id']}",
        {"expected_revision": sent["revision"], "category_id": 2, "review_state": "revisado"},
    )
    second = bb(client, [SENT, BACK])
    commit(client, second)
    assert {(t["kind"], t["review_state"]) for t in active(client, BB)} == {
        ("transferencia", "revisado")
    }
    assert flow(client, "2026-01") == (0, 0)
    # Um terceiro arquivo com os dois não mexe em nada.
    third = bb(client, [SENT, BACK, ("07/01/2026", "Tarifa", "", -5)])
    commit(client, third)
    undo(client, third["batch"]["id"])
    undo(client, second["batch"]["id"])
    [restored] = active(client, BB)
    assert (restored["kind"], restored["category_id"], restored["review_state"]) == (
        "despesa",
        2,
        "revisado",
    )


def test_undoing_both_files_in_any_order_leaves_nothing(client, accounts):
    for order in ((0, 1), (1, 0)):
        batches = []
        for rows in ([SENT], [SENT, BACK]):
            data = bb(client, rows)
            commit(client, data)
            batches.append(data["batch"]["id"])
        for index in order:
            undo(client, batches[index])
        assert active(client, BB) == []


def test_late_return_also_cancels_a_manual_entry(client, accounts):
    manual = {"account_id": BB, "posted_on": "2026-01-05", "amount_cents": -1_000}
    post(
        client,
        "/api/money/transactions",
        {**manual, "kind": "despesa", "description": "Pix - Enviado: PESSOA EXEMPLO"},
    )
    data = bb(client, [SENT, BACK])
    for row in data["rows"]:
        if row["decision"] == "revisar":
            patch(
                client,
                f"/api/imports/{data['batch']['id']}/rows/{row['row_number']}",
                {"expected_revision": data["batch"]["revision"], "decision": "duplicata"},
            )
    data = read(client, data["batch"]["id"])
    commit(client, data)
    assert len(active(client, BB)) == 2
    assert {t["kind"] for t in active(client, BB)} == {"transferencia"}
    undo(client, data["batch"]["id"])
    [restored] = active(client, BB)
    assert restored["kind"] == "despesa"


def test_return_of_a_linked_pix_waits_for_the_person(client, accounts):
    own = ("05/01/2026", "Pix - Enviado", f"05/01 10:00 {CUT}", -1_000)
    commit(client, bb(client, [own]))
    confirm_group(client, reasons(client)[BB, "propria"], 1)
    commit(client, bb(client, [own, BACK]))
    back = next(t for t in active(client, BB) if t["amount_cents"] > 0)
    # O envio já está numa transferência confirmada: nada muda sem a pessoa, e nada some.
    assert (back["kind"], back["review_state"]) == ("transferencia", "pendente")
    assert [leg["id"] for g in reasons(client).values() for leg in g["legs"]] == [back["id"]]


FEE = ("07/01/2026", "Tarifa", "", -5)


def files(client, *contents):
    batches = []
    for rows in contents:
        data = bb(client, rows)
        commit(client, data)
        batches.append(data["batch"]["id"])
    return batches


def spent(client):
    """O que os Pix somam no mês: gasto menos devolução por revisar."""
    return -sum(
        t["amount_cents"]
        for t in active(client, BB)
        if t["kind"] != "transferencia" and t["amount_cents"] != -5
    )


def refused_until(client, batch_id, other):
    plan = undo_plan(client, batch_id)
    assert (plan["can_undo"], plan["undo_first"]["id"]) == (False, other)
    response = client.post(
        f"/api/imports/{batch_id}/undo",
        json={"expected_revision": read(client, batch_id)["batch"]["revision"]},
        headers=HEADERS,
    )
    assert response.status_code == 409
    assert plan["undo_first"]["display_name"] in response.json()["message"]


@pytest.mark.parametrize("kept", [SENT, BACK])
def test_undo_waits_for_the_file_that_lists_one_side(client, accounts, kept):
    first, second = files(client, [SENT, BACK], [kept])
    refused_until(client, first, second)
    undo(client, second)
    undo(client, first)
    assert active(client, BB) == []


def test_undo_of_the_file_that_paired_waits_for_the_next(client, accounts):
    _, second, third = files(client, [SENT], [SENT, BACK], [SENT, BACK, FEE])
    refused_until(client, second, third)
    undo(client, third)
    undo(client, second)
    assert spent(client) == 1_000


def test_undo_in_the_middle_of_successive_rejections_waits(client, accounts):
    sent = [SENT] * 5
    _, second, third = files(client, sent, [*sent, *[BACK] * 3], [*sent, *[BACK] * 4])
    assert spent(client) == 1_000
    refused_until(client, second, third)
    undo(client, third)
    assert spent(client) == 2_000
    undo(client, second)
    assert spent(client) == 5_000


def test_return_already_used_does_not_cancel_another_pix(client, accounts):
    """O arquivo novo não traz o envio já anulado: a devolução dele não vale para outro."""
    other = ("06/01/2026", *SENT[1:])
    files(client, [SENT, BACK], [BACK, other])
    assert spent(client) == 1_000


@pytest.mark.parametrize("seed", range(6))
def test_pairs_stay_whole_in_any_order(client, accounts, seed):
    """Nunca sobra meio par resolvido, e sempre há uma importação que pode ser desfeita."""
    pick = random.Random(seed)
    live = []

    def whole():
        settled = [
            t
            for t in active(client, BB)
            if (t["kind"], t["review_state"]) == ("transferencia", "revisado")
        ]
        assert sum(t["amount_cents"] for t in settled) == 0, log

    log = []
    for _ in range(9):
        if live and pick.random() < 0.4:
            batch = pick.choice(live)
            log.append(("desfazer", batch))
            if undo_plan(client, batch)["can_undo"]:
                undo(client, batch)
                live.remove(batch)
        else:
            rows = [SENT] * pick.randint(0, 3) + [BACK] * pick.randint(0, 3)
            rows.append(("07/01/2026", "Tarifa", str(len(log)), -5))
            log.append(rows)
            live += files(client, rows)
        whole()
    while live:
        batch = next((b for b in live if undo_plan(client, b)["can_undo"]), None)
        assert batch is not None, log
        undo(client, batch)
        live.remove(batch)
        whole()
    assert active(client, BB) == []


# O outro extrato chega depois da confirmação

INTER = ("10/01/2026", "Pix recebido", BB_HOLDER, 2_500)
OWN = ("09/01/2026", "Pix - Enviado", f"09/01 07:51 {CUT}", -2_500)


def test_second_statement_completes_the_confirmed_transfer(client, accounts):
    inter = preview(client, [INTER, INTER], holder=BB_HOLDER)
    commit(client, inter)
    [done, _] = confirm_group(client, reasons(client)[1, "propria"], BB)
    data = bb(client, [OWN, OWN])
    commit(client, data)
    linked = client.get("/api/money/transfers").json()
    assert len(linked) == 2 and all(t["out_transaction_id"] for t in linked)
    assert reasons(client) == {} and suggestions(client) == []
    # Desfazer o segundo extrato devolve as transferências a uma ponta só.
    plan = undo_plan(client, data["batch"]["id"])
    assert (plan["can_undo"], plan["transfers"]) == (True, [])
    undo(client, data["batch"]["id"])
    linked = client.get("/api/money/transfers").json()
    assert [t["out_transaction_id"] for t in linked] == [None, None]
    assert active(client, BB) == []
    unlink(client, linked)
    undo(client, inter["batch"]["id"])
    assert active(client) == [] and done["id"]


def test_uncertain_second_leg_is_not_linked_nor_confirmed_twice(client, accounts):
    commit(client, preview(client, [INTER], holder=BB_HOLDER))
    confirm_group(client, reasons(client)[1, "propria"], BB)
    commit(client, bb(client, [("08/01/2026", *OWN[1:]), OWN]))
    group = reasons(client)[BB, "propria"]
    assert [leg["pair_account_ids"] for leg in group["legs"]] == [[1], [1]]
    assert confirm_group(client, group, 1, 409)["code"] == "transfer_pair"


def test_undo_lists_only_transfers_of_entries_that_leave(client, accounts):
    commit(client, preview(client, [INTER], holder=BB_HOLDER))
    second = preview(client, [("11/01/2026", "Juros", "", -5), INTER], holder=BB_HOLDER)
    commit(client, second)
    confirm_group(client, reasons(client)[1, "propria"], BB)
    plan = undo_plan(client, second["batch"]["id"])
    assert (plan["can_undo"], plan["transfers"]) == (True, [])


# Com os possíveis repetidos


def bought(client, day, cents, description="LOJA A"):
    body = {"account_id": 2, "posted_on": day, "amount_cents": cents, "kind": "despesa"}
    return post(client, "/api/money/transactions", {**body, "description": description})[
        "transaction"
    ]


MARKET = ("05/01/2026", "Compra com Cartão", "05/01 10:00 MERCADO EXEMPLO", -4_590)


def open_rows(client, data):
    return [r for r in read(client, data["batch"]["id"])["rows"] if r["decision"] == "revisar"]


def answer(client, data, decision):
    for row in open_rows(client, data):
        batch = read(client, data["batch"]["id"])["batch"]
        patch(
            client,
            f"/api/imports/{batch['id']}/rows/{row['row_number']}",
            {"expected_revision": batch["revision"], "decision": decision},
        )
    return read(client, data["batch"]["id"])


def test_statement_does_not_bring_a_voided_copy_back(client, accounts):
    first = bb(client, [MARKET, MARKET])
    commit(client, first)
    [pair] = duplicates(client)["items"]
    decision = decide(client, pair, pair["first"]["transaction"]["id"])

    again = bb(client, [MARKET, MARKET, MARKET])
    # A primeira é a que ficou, a segunda é a anulada e a terceira é uma compra nova.
    assert [row["decision"] for row in again["rows"]] == ["duplicata", "revisar", "nova"]
    commit(client, answer(client, again, "duplicata"))
    assert len(active(client, BB)) == 2

    undo_decision(client, decision["id"])
    assert len(active(client, BB)) == 3
    undo(client, again["batch"]["id"])
    undo(client, first["batch"]["id"])
    assert active(client, BB) == []


def test_two_legitimate_lines_stay_two_after_a_decision(client, accounts):
    """A digitada foi anulada: ela não vale por uma segunda linha do banco."""
    body = {"account_id": BB, "posted_on": "2026-01-05", "amount_cents": -4_590}
    post(
        client,
        "/api/money/transactions",
        {**body, "kind": "despesa", "description": "Mercado Exemplo"},
    )
    commit(client, bb(client, [MARKET]))
    [pair] = duplicates(client)["items"]
    bank = next(t for t in active(client, BB) if t["source"] != "manual")
    decide(client, pair, bank["id"])
    again = bb(client, [MARKET, MARKET])
    assert [row["decision"] for row in again["rows"]] == ["duplicata", "nova"]


def test_voiding_the_only_purchase_of_an_invoice_gives_the_expense_back(client, accounts):
    """A compra que ficou é da fatura seguinte: a deste mês deixa de existir."""
    old, new = (bought(client, day, -30_000) for day in ("2026-10-24", "2026-10-25"))
    assert (old["competence_month"], new["competence_month"]) == ("2026-10", "2026-11")
    commit(client, preview(client, [("02/10/2026", *PAYMENT[1:])]))
    assert active(client)[0]["kind"] == "transferencia"
    [pair] = duplicates(client)["items"]
    decision = decide(client, pair, new["id"])
    [payment] = active(client)
    assert (payment["kind"], payments(client)) == ("despesa", [])
    undo_decision(client, decision["id"])
    # De volta, a fatura pode ser a deste gasto: a tela avisa.
    assert payments(client)[0]["counts_as_expense"] is True


def test_statement_payment_is_kept_over_the_typed_one(client, accounts):
    """Só o pagamento do extrato é conferido com a fatura; o digitado contaria em dobro, calado."""
    commit(client, preview(client, [PAYMENT]))
    [bank] = active(client)
    body = {"account_id": 1, "posted_on": bank["posted_on"], "amount_cents": -30_000}
    typed = post(
        client,
        "/api/money/transactions",
        {**body, "kind": "despesa", "description": bank["description_original"]},
    )["transaction"]
    [pair] = duplicates(client)["items"]
    assert pair["suggested_keep_id"] == bank["id"]
    assert decide(client, pair, typed["id"], 409)["code"] == "duplicate_blocked"
    decide(client, pair, bank["id"])


def test_restored_purchase_joins_the_invoice_and_its_import_can_be_undone(client, accounts):
    """A fatura nasce ao ligar o pagamento, depois da decisão: entrar nela não é edição."""
    bought(client, "2026-10-10", -10_000, "Compra Loja A")
    card = card_file(client, [*DETAIL, RECEIPT])
    commit(client, preview(client, [PAYMENT]))
    [pair] = duplicates(client)["items"]
    decision = decide(client, pair, pair["first"]["transaction"]["id"])
    [item] = payments(client)
    done = confirm_payment(client, item, item["candidates"][0])
    undo_decision(client, decision["id"])
    unlink(client, done)
    assert undo_plan(client, card)["can_undo"] is True
    undo(client, card)
    assert [t["source"] for t in active(client, 2)] == ["manual"]


def test_typed_payment_is_compared_with_the_statement_transfer(client, accounts):
    """O pagamento do extrato já é transferência, e o digitado soma às compras do cartão."""
    card_file(client, DETAIL)
    body = {"account_id": 1, "posted_on": "2026-10-31", "amount_cents": -30_000}
    typed = post(
        client,
        "/api/money/transactions",
        {**body, "kind": "despesa", "description": "Cartão de crédito"},
    )["transaction"]
    commit(client, preview(client, [PAYMENT]))
    bank = next(t for t in active(client) if t["id"] != typed["id"])
    assert bank["kind"] == "transferencia"
    [pair] = duplicates(client)["items"]
    assert (pair["level"], pair["suggested_keep_id"]) == ("possivel", bank["id"])
    assert decide(client, pair, typed["id"], 409)["code"] == "duplicate_blocked"
    decision = decide(client, pair, bank["id"])
    assert [t["id"] for t in active(client)] == [bank["id"]]
    undo_decision(client, decision["id"])
    assert len(active(client)) == 2


def typed_payment(client, description="Cartão de crédito"):
    body = {"account_id": 1, "posted_on": "2026-10-31", "amount_cents": -30_000}
    return post(
        client,
        "/api/money/transactions",
        {**body, "kind": "despesa", "description": description},
    )["transaction"]


def test_typed_payment_is_still_compared_after_the_link(client, accounts):
    card_file(client, DETAIL)
    typed = typed_payment(client)
    commit(client, preview(client, [PAYMENT]))
    [item] = payments(client)
    confirm_payment(client, item, item["candidates"][0])
    [pair] = duplicates(client)["items"]
    bank = item["leg"]["id"]
    assert (pair["level"], pair["suggested_keep_id"]) == ("possivel", bank)
    assert decide(client, pair, typed["id"], 409)["code"] == "duplicate_blocked"
    # Decidir com o pagamento ligado só tira o digitado, e desfazer o devolve.
    decision = decide(client, pair, bank)
    assert [t["id"] for t in active(client)] == [bank]
    assert len(client.get("/api/money/transfers").json()) == 1
    undo_decision(client, decision["id"])
    assert {t["id"]: t["kind"] for t in active(client)} == {
        typed["id"]: "despesa",
        bank: "transferencia",
    }
    assert duplicates(client)["total"] == 1


def link_typed(client, typed):
    [bill] = client.get("/api/money/invoices").json()
    return post(
        client,
        "/api/money/transfers",
        {
            "from_account_id": 1,
            "to_account_id": 2,
            "amount_cents": 30_000,
            "out_transaction_id": typed["id"],
            "invoice_id": bill["id"],
            "kind": "pagamento_fatura",
            "leg_revisions": {str(typed["id"]): typed["revision"]},
        },
    )


def month_messages(client, month="2026-11"):
    alerts = client.get(f"/api/rituals/months/{month}").json()["alerts"]
    return [a["message"] for a in alerts if a["kind"] == "fatura_em_dobro"]


@pytest.mark.parametrize("statement_first", [False, True])
def test_typed_payment_already_linked_is_warned_and_has_a_way_out(
    client, accounts, statement_first
):
    card_file(client, DETAIL)
    invoice(client)
    typed = typed_payment(client)
    if statement_first:
        commit(client, preview(client, [PAYMENT]))
        done = link_typed(client, typed)
    else:
        done = link_typed(client, typed)
        commit(client, preview(client, [PAYMENT]))
    bank = next(t for t in active(client) if t["id"] != typed["id"])
    assert bank["kind"] == "despesa"
    [message] = month_messages(client)
    assert "digitado" in message and "Possíveis repetidos" in message

    # A saída do aviso: desligar o digitado, decidir o par e ligar o do extrato.
    unlink(client, [done])
    [pair] = duplicates(client)["items"]
    decide(client, pair, bank["id"])
    [item] = payments(client)
    confirm_payment(client, item, item["candidates"][0])
    assert month_messages(client) == []
    assert flow(client, "2026-11") == (0, 0)


def test_linked_payment_of_another_day_or_already_answered_is_not_warned(client, accounts):
    card_file(client, DETAIL)
    invoice(client)
    typed = typed_payment(client)
    commit(client, preview(client, [PAYMENT, ("05/11/2026", *PAYMENT[1:])]))
    near = next(t for t in active(client) if t["posted_on"] == "2026-11-01")
    link_typed(client, typed)
    [message] = month_messages(client)
    assert message.startswith("Um pagamento")
    unlink(client, client.get("/api/money/transfers").json())
    pair = next(
        p
        for p in duplicates(client)["items"]
        if near["id"] in (p["first"]["transaction"]["id"], p["second"]["transaction"]["id"])
    )
    decide(client, pair, None)
    link_typed(client, next(t for t in active(client) if t["id"] == typed["id"]))
    assert month_messages(client) == []


def test_typed_payment_is_compared_with_the_undetailed_expense(client, accounts):
    typed = typed_payment(client)
    commit(client, preview(client, [PAYMENT]))
    [pair] = duplicates(client)["items"]
    bank = next(t for t in active(client) if t["id"] != typed["id"])
    assert (bank["kind"], pair["level"], pair["suggested_keep_id"]) == (
        "despesa",
        "possivel",
        bank["id"],
    )
    assert decide(client, pair, typed["id"], 409)["code"] == "duplicate_blocked"


def test_typed_expense_with_its_own_match_is_not_the_payment(client, accounts):
    """O mercado digitado é o mercado do banco, mesmo que o pagamento venha em outro arquivo."""
    typed = typed_payment(client, "Mercado Exemplo")
    commit(client, preview(client, [PAYMENT]))
    market = ("01/11/2026", "Compra no débito", "MERCADO EXEMPLO", -30_000)
    commit(client, preview(client, [market]))
    [pair] = duplicates(client)["items"]
    sides = [pair[side]["transaction"] for side in ("first", "second")]
    assert typed["id"] in [t["id"] for t in sides]
    assert any("MERCADO" in t["description_original"] for t in sides if t["id"] != typed["id"])


def test_late_return_holds_the_decision_it_came_through(client, accounts):
    """O Pix anulado trouxe a devolução até o que ficou: desfazer a decisão espera o arquivo."""
    body = {"account_id": BB, "posted_on": "2026-01-05", "amount_cents": -1_000}
    typed = post(
        client,
        "/api/money/transactions",
        {**body, "kind": "despesa", "description": "Pessoa Exemplo"},
    )["transaction"]
    first = bb(client, [SENT])
    commit(client, first)
    [pair] = duplicates(client)["items"]
    decision = decide(client, pair, typed["id"])
    second = bb(client, [SENT, BACK])
    commit(client, second)
    assert flow(client, "2026-01") == (0, 0)
    assert undo_decision(client, decision["id"], 409)["code"] == "duplicate_blocked"
    undo(client, second["batch"]["id"])
    undo_decision(client, decision["id"])
    assert {t["kind"] for t in active(client, BB)} == {"despesa"}
    undo(client, first["batch"]["id"])
    assert [t["id"] for t in active(client, BB)] == [typed["id"]]


def test_typed_income_and_the_imported_one_are_a_possible_pair(client, accounts):
    body = {"account_id": BB, "posted_on": "2026-01-05", "amount_cents": 500_000}
    post(
        client,
        "/api/money/transactions",
        {**body, "kind": "receita", "description": "Salário de janeiro"},
    )
    commit(client, bb(client, [("07/01/2026", "Recebimentos Diversos", "ORGAO X", 500_000)]))
    [pair] = duplicates(client)["items"]
    assert (pair["level"], pair["reason"]) == (
        "possivel",
        "Mesmo valor, dois dias de diferença, um digitado e outro importado",
    )


# Qualquer ordem


@pytest.mark.parametrize("seed", range(12))
def test_any_order_counts_each_expense_once_or_warns(client, accounts, db_path, seed):
    pick = random.Random(seed)
    # A mesma compra e o mesmo pagamento, digitados à mão: os arquivos trazem repetidos.
    bought(client, "2026-10-10", -10_000, "Compra Loja A")
    body = {"account_id": 1, "posted_on": "2026-11-01", "amount_cents": -30_000}
    post(
        client,
        "/api/money/transactions",
        {**body, "kind": "despesa", "description": "Fatura cartão Inter"},
    )
    state = {"card": None, "statement": None, "preview": None}
    log = []

    def drop(key):
        plan = undo_plan(client, state[key])
        if plan["transfers"]:
            unlink(client, plan["transfers"])
            plan = undo_plan(client, state[key])
        if plan["can_undo"]:
            undo(client, state[key])
            state[key] = None
        else:
            # Só um vínculo ou uma decisão da pessoa segura a importação, e ela pode desfazê-los.
            open_decisions = [d for d in duplicates(client)["decided"] if not d["ended"]]
            assert client.get("/api/money/transfers").json() or open_decisions, (log, plan)

    def step():
        choice = pick.choice(
            ["card", "card", "open", "commit", "commit", "undo", "pay", "pay", "unlink", "settle"]
            + ["same", "same", "split"]
        )
        if choice == "card":
            if state["card"] is None:
                state["card"] = card_file(client, [*DETAIL, RECEIPT])
            else:
                drop("card")
        elif choice == "open" and state["statement"] is None and state["preview"] is None:
            state["preview"] = preview(client, [PAYMENT])
        elif choice == "commit" and state["preview"] is not None:
            commit(client, state["preview"])
            state["statement"] = state["preview"]["batch"]["id"]
            state["preview"] = None
        elif choice == "undo" and state["statement"] is not None:
            drop("statement")
        elif choice == "pay":
            for item in payments(client)[:1]:
                # Pagar mais do que falta é recusado; quitar a parte que cabe, não.
                if any(m["remaining_cents"] >= 30_000 for m in item["candidates"][:1]):
                    confirm_payment(client, item, item["candidates"][0])
        elif choice == "unlink":
            unlink(client, client.get("/api/money/transfers").json()[:1]) if client.get(
                "/api/money/transfers"
            ).json() else None
        elif choice == "same" and (found := duplicates(client)["items"]):
            pair = pick.choice(found)
            free = [
                side["transaction"]["id"]
                for side, other in (("first", "second"), ("second", "first"))
                if pair[other]["void_blocked"] is None
                for side in [pair[side]]
            ]
            if free:
                decide(client, pair, pick.choice(free))
        elif choice == "split" and (made := duplicates(client)["decided"]):
            made = [item for item in made if not item["ended"]]
            if made:
                taken = pick.choice(made)
                response = client.delete(
                    f"/api/money/duplicates/decisions/{taken['id']}", headers=HEADERS
                )
                assert response.status_code in (204, 409), (log, response.text)
        elif choice == "settle" and state["card"] and client.get("/api/money/invoices").json():
            taken = {t["in_transaction_id"] for t in client.get("/api/money/transfers").json()}
            paid = client.get("/api/money/invoices").json()[0]["paid_cents"]
            receipt = next(t for t in active(client, 2) if t["amount_cents"] > 0)
            if receipt["id"] not in taken and not paid:
                settle(client)
        else:
            return
        log.append(choice)

    for _ in range(25):
        step()
        check(client, db_path, log)

    # Desfeito tudo, em qualquer ordem, sobra o que foi digitado, como era.
    for _ in range(4):
        for item in duplicates(client)["decided"]:
            if not item["ended"]:
                client.delete(f"/api/money/duplicates/decisions/{item['id']}", headers=HEADERS)
        if transfers := client.get("/api/money/transfers").json():
            unlink(client, transfers)
        for key in ("card", "statement"):
            if state[key] is not None and undo_plan(client, state[key])["can_undo"]:
                drop(key)
    left = [t for account in (1, 2) for t in active(client, account)]
    assert [(t["source"], t["kind"], t["amount_cents"]) for t in left] == [
        ("manual", "despesa", -30_000),
        ("manual", "despesa", -10_000),
    ], log


def check(client, db_path, log):
    with closing(get_conn(db_path)) as con:
        rows = con.execute(
            "SELECT t.*, EXISTS(SELECT 1 FROM transfer f WHERE t.id IN"
            " (f.out_transaction_id, f.in_transaction_id)) AS linked"
            " FROM [transaction] t WHERE voided_at IS NULL"
        ).fetchall()
        settled = con.execute(
            "SELECT COUNT(*) FROM transfer WHERE invoice_id IS NOT NULL AND from_account_id = 4"
        ).fetchone()[0]
    assert all(row["kind"] != "receita" for row in rows), log
    card = any(row["account_id"] == 2 and row["kind"] == "despesa" for row in rows)
    listed = {item["leg"]["id"]: item for item in payments(client)}
    for row in rows:
        if row["account_id"] != 1 or row["source"] == "manual":
            continue
        if row["kind"] == "transferencia":
            # Fora dos gastos só se as compras estão no app, e à vista enquanto não for ligada.
            assert card and (row["linked"] or row["id"] in listed), log
        elif card:
            assert row["id"] in listed or settled, log
    # Nenhuma compra ou pagamento some, e duas cópias ativas aparecem como par ou já têm resposta.
    with closing(get_conn(db_path)) as con:
        known = decided_pairs(con)
    known |= {
        (pair["first"]["transaction"]["id"], pair["second"]["transaction"]["id"])
        for pair in duplicates(client)["items"]
    }
    for account, cents in ((1, -30_000), (2, -10_000)):
        copies = [r for r in rows if (r["account_id"], r["amount_cents"]) == (account, cents)]
        assert copies, log
        # O pagamento do banco segue comparado com o digitado, mesmo já como transferência.
        spent = [row["id"] for row in copies if row["kind"] == "despesa" or account == 1]
        if len(spent) > 1:
            assert all(any(item in pair for pair in known) for item in spent), log
