"""Fatura PDF: confirmação, deduplicação, vínculo restrito e desfazer atômico."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from dataclasses import replace
from datetime import date

import pytest
from fastapi import HTTPException

from app.db import get_conn, write_tx
from app.models.money_links import InvoiceIn, InvoicePatch, PurchasePatch
from app.services.imports import batches
from app.services.imports.readers import READERS, ParsedDocument
from app.services.money import installments, invoices
from core.imports.normalized import NormalizedRow
from core.imports.pdf.card_statement import CardStatementMetadata, StatementPayment
from core.money.types import Source, TransactionKind
from tests.test_imports_service import commit, preview, undo
from tests.test_imports_service import path as path


def document(*, rows=None, total=None, **metadata):
    if rows is None:
        rows = [
            NormalizedRow(
                date(2026, 9, 20), -1200, "COMPRA", "COMPRA", kind=TransactionKind.despesa
            )
        ]
    total = -sum(row.amount_cents for row in rows) if total is None else total
    statement = CardStatementMetadata(
        bank="inter",
        competence_month=None,
        closes_on=None,
        due_on=date(2026, 11, 5),
        informed_total_cents=total,
        parsed_total_cents=total,
        difference_cents=0,
        previous_payments=(StatementPayment(posted_on=date(2026, 10, 5), amount_cents=999),),
    )
    statement = replace(statement, **metadata)
    return ParsedDocument(
        rows=rows,
        namespace="pdf:inter:card",
        parser_version="inter-card-v1",
        card_statement=statement,
    )


def pdf_preview(path, monkeypatch, content=b"synthetic-pdf", **kwargs):
    monkeypatch.setitem(READERS, Source.pdf, lambda data: document(**kwargs))
    return preview(path, content, fmt=Source.pdf, account_id=2, name="fatura.pdf")


def confirm(path, batch_id, month="2026-10", closes=date(2026, 10, 25)):
    with closing(get_conn(path)) as con, write_tx(con):
        current = batches.get_batch(con, batch_id)
        return batches.confirm_card_statement(
            con,
            batch_id,
            expected_revision=current.revision,
            competence_month=month,
            closes_on=closes,
        )


def fail_code(call, code):
    with pytest.raises(HTTPException) as exc:
        call()
    assert exc.value.detail["code"] == code


def invoice(path, **kwargs):
    with closing(get_conn(path)) as con, write_tx(con):
        return invoices.create_invoice(
            con,
            InvoiceIn(
                account_id=2,
                competence_month="2026-10",
                closes_on=date(2026, 10, 25),
                due_on=date(2026, 11, 5),
                informed_total_cents=1200,
                **kwargs,
            ),
        )


def test_statement_requires_confirmation_then_creates_only_current_items(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, batch_id)
        assert batch.card_statement.confirmed is False
        assert batch.card_statement.previous_payments[0].amount_cents == 999
    fail_code(lambda: commit(path, batch_id), "card_statement_unconfirmed")
    checked = confirm(path, batch_id)
    assert checked.card_statement.confirmed is True
    assert checked.card_statement.invoice_id is None
    assert checked.period_key is None
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM invoice").fetchone()[0] == 0
    result = commit(path, batch_id)
    assert result.card_statement.invoice_id is not None
    with closing(get_conn(path)) as con:
        items = con.execute("SELECT * FROM [transaction] WHERE voided_at IS NULL").fetchall()
        assert len(items) == 1
        assert (items[0]["competence_month"], items[0]["amount_cents"], items[0]["kind"]) == (
            "2026-10",
            -1200,
            "despesa",
        )
        assert items[0]["invoice_id"] == result.card_statement.invoice_id
        assert con.execute("SELECT COUNT(*) FROM transfer").fetchone()[0] == 0
        assert invoices.get_invoice(con, items[0]["invoice_id"]).reconciled_at is None
        assert con.execute("SELECT COUNT(*) FROM import_upload").fetchone()[0] == 0
    assert commit(path, batch_id).revision == result.revision


def test_reissued_pdf_links_existing_items_and_undo_keeps_them(path, monkeypatch):
    first = pdf_preview(path, monkeypatch)
    confirm(path, first)
    commit(path, first)
    second = pdf_preview(path, monkeypatch, b"regenerated")
    confirm(path, second)
    result = commit(path, second)
    assert (result.created_count, result.linked_count) == (0, 1)
    undo(path, second)
    with closing(get_conn(path)) as con:
        assert (
            con.execute("SELECT COUNT(*) FROM [transaction] WHERE voided_at IS NULL").fetchone()[0]
            == 1
        )
        assert con.execute("SELECT COUNT(*) FROM invoice").fetchone()[0] == 1


def test_manual_unrelated_expense_is_not_attached_by_statement(path, monkeypatch):
    manual = preview(path, b"2026-10-12;-300;ALHEIO", account_id=2)
    commit(path, manual)
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    result = commit(path, batch_id)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT invoice_id FROM [transaction] WHERE id=1").fetchone()[0] is None
        view = invoices.get_invoice(con, result.card_statement.invoice_id)
        assert [item.amount_cents for item in view.items] == [-1200]


def test_preexisting_duplicate_link_is_restored_without_voiding_transaction(path, monkeypatch):
    existing = preview(path, b"2026-09-20;-1200;COMPRA", account_id=2)
    commit(path, existing)
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET competence_month='2026-10'")
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    assert commit(path, batch_id).linked_count == 1
    undo(path, batch_id)
    with closing(get_conn(path)) as con:
        item = con.execute("SELECT * FROM [transaction]").fetchone()
        assert item["invoice_id"] is None and item["voided_at"] is None
        assert item["revision"] == 3
        assert con.execute("SELECT COUNT(*) FROM invoice").fetchone()[0] == 0


def test_duplicate_with_other_competence_requires_explicit_correction(path, monkeypatch):
    existing = preview(path, b"2026-09-20;-1200;COMPRA", account_id=2)
    commit(path, existing)
    batch_id = pdf_preview(path, monkeypatch)
    fail_code(lambda: confirm(path, batch_id), "card_statement_competence_conflict")
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT competence_month FROM [transaction]").fetchone()[0] == "2026-09"
        assert batches.get_batch(con, batch_id).card_statement.confirmed is False


@pytest.mark.parametrize("change", ["revision", "dates", "previous_balance", "adjustments"])
def test_existing_invoice_must_match_and_keep_its_revision(path, monkeypatch, change):
    target = invoice(path)
    batch_id = pdf_preview(path, monkeypatch)
    checked = confirm(path, batch_id)
    assert checked.card_statement.invoice_revision == target.revision
    sql = {
        "revision": "revision=revision+1",
        "dates": "due_on='2026-11-06'",
        "previous_balance": "previous_balance_cents=100",
        "adjustments": "informed_adjustments_cents=100",
    }[change]
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE invoice SET " + sql)
    fail_code(
        lambda: commit(path, batch_id),
        "invoice_revision_conflict" if change == "revision" else "card_statement_invoice_conflict",
    )
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 0


def test_invoice_created_after_confirmation_conflicts_without_partial_effect(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    invoice(path)
    fail_code(lambda: commit(path, batch_id), "invoice_revision_conflict")
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 0
    confirm(path, batch_id)
    assert commit(path, batch_id).created_count == 1


@pytest.mark.parametrize(
    "change", ["invoice_edit", "payment", "other_batch", "transaction_edit", "closed_month"]
)
def test_undo_blocks_later_dependencies(path, monkeypatch, change):
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    result = commit(path, batch_id)
    if change == "payment":
        payment_batch = preview(path, b"2026-11-05;-1200;PAGAMENTO DE FATURA", account_id=1)
        commit(path, payment_batch)
    with closing(get_conn(path)) as con, con:
        if change == "invoice_edit":
            con.execute("UPDATE invoice SET revision=revision+1")
        elif change == "payment":
            con.execute(
                "INSERT INTO transfer(from_account_id,to_account_id,amount_cents,invoice_id,"
                " out_transaction_id,kind,state)"
                " VALUES(1,2,1200,?,2,'pagamento_fatura','confirmada')",
                (result.card_statement.invoice_id,),
            )
        elif change == "transaction_edit":
            con.execute("UPDATE [transaction] SET revision=revision+1")
        elif change == "closed_month":
            con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")
    if change == "other_batch":
        another = pdf_preview(path, monkeypatch, b"other-batch")
        confirm(path, another)
        commit(path, another)
    fail_code(lambda: undo(path, batch_id), "undo_dependency")
    with closing(get_conn(path)) as con:
        assert batches.get_batch(con, batch_id).state == "committed"
        assert (
            con.execute(
                "SELECT COUNT(*) FROM [transaction] WHERE account_id=2 AND voided_at IS NULL"
            ).fetchone()[0]
            == 1
        )


def test_created_statement_can_be_undone_and_reimported(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    commit(path, batch_id)
    undo(path, batch_id)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM invoice").fetchone()[0] == 0
        assert (
            con.execute("SELECT COUNT(*) FROM [transaction] WHERE voided_at IS NULL").fetchone()[0]
            == 0
        )
    replacement = pdf_preview(path, monkeypatch)
    confirm(path, replacement)
    assert commit(path, replacement).created_count == 1


def test_changing_month_recomputes_duplicate_decisions(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE import_row SET decided_by='usuario', decision='distinta'")
    changed = confirm(path, batch_id, "2026-11")
    assert changed.competence_month == "2026-11"
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT decided_by FROM import_row").fetchone()[0] == "auto"


def test_closed_month_and_archived_card_are_checked_again_at_commit(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE account SET archived_at='2026-11-03' WHERE id=2")
    fail_code(lambda: commit(path, batch_id), "invoice_account")


def test_old_purchase_preserves_existing_opening_balance_policy(path, monkeypatch):
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE account SET opening_date='2026-10-01' WHERE id=2")
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    assert commit(path, batch_id).before_opening_count == 1
    with closing(get_conn(path)) as con:
        account = con.execute(
            "SELECT opening_date,opening_balance_cents FROM account WHERE id=2"
        ).fetchone()
        assert tuple(account) == ("2026-10-01", 0)


def test_two_identical_purchases_preserve_multiplicity(path, monkeypatch):
    row = document().rows[0]
    batch_id = pdf_preview(path, monkeypatch, rows=[row, row])
    confirm(path, batch_id)
    assert commit(path, batch_id).created_count == 2
    second = pdf_preview(path, monkeypatch, b"two-again", rows=[row, row])
    confirm(path, second)
    assert commit(path, second).linked_count == 2


def test_full_rollback_if_a_row_fails_after_invoice_creation(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)

    def broken(*args):
        raise RuntimeError("synthetic row failure")

    monkeypatch.setattr(batches, "apply_row", broken)
    with pytest.raises(RuntimeError):
        commit(path, batch_id)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM invoice").fetchone()[0] == 0
        assert batches.get_batch(con, batch_id).state == "preview"


def test_dates_cannot_follow_due_date(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    fail_code(lambda: confirm(path, batch_id, closes=date(2026, 11, 6)), "invoice_dates")


def test_pdf_rejects_non_card_destination(path):
    with closing(get_conn(path)) as con, write_tx(con):
        fail_code(
            lambda: batches.create_preview(
                con, account_id=1, fmt=Source.pdf, display_name="fatura.pdf", content=b"%PDF-1.4"
            ),
            "invoice_account",
        )


@pytest.mark.parametrize("same_batch", [True, False])
def test_concurrent_commits_do_not_duplicate_invoice_or_items(path, monkeypatch, same_batch):
    first = pdf_preview(path, monkeypatch)
    confirm(path, first)
    second = first
    if not same_batch:
        second = pdf_preview(path, monkeypatch, b"second-copy")
        confirm(path, second)

    def apply(batch_id):
        try:
            return commit(path, batch_id).state
        except HTTPException as exc:
            return exc.detail["code"]

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(apply, [first, second]))
    assert results.count("committed") == (2 if same_batch else 1)
    if not same_batch:
        assert "invoice_revision_conflict" in results
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM invoice").fetchone()[0] == 1
        assert con.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 1


def test_closed_month_blocks_date_confirmation_and_commit(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    with closing(get_conn(path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")
    fail_code(lambda: commit(path, batch_id), "month_closed")
    fail_code(lambda: confirm(path, batch_id), "month_closed")


def test_metadata_cannot_fake_a_checked_total(path, monkeypatch):
    batch_id = pdf_preview(path, monkeypatch, total=1201)
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, batch_id)
        assert batch.state == "failed" and batch.error_code == "total_divergente"
        assert batch.card_statement is None


def test_same_pdf_hash_reuses_preview_and_committed_batch(path, monkeypatch):
    first = pdf_preview(path, monkeypatch)
    assert pdf_preview(path, monkeypatch) == first
    confirm(path, first)
    commit(path, first)
    assert pdf_preview(path, monkeypatch) == first


def test_manual_duplicate_keeps_category_and_is_restored_on_undo(path, monkeypatch):
    existing = preview(path, b"2026-09-20;-1200;COMPRA", account_id=2)
    commit(path, existing)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET competence_month='2026-10', source='manual',"
            " category_id=2, category_source='manual'"
        )
    batch_id = pdf_preview(path, monkeypatch)
    checked = confirm(path, batch_id)
    assert checked.pending_count == 1
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(
            con,
            batch_id,
            1,
            decision="duplicata",
            transaction_id=1,
            expected_revision=checked.revision,
        )
    assert commit(path, batch_id).linked_count == 1
    undo(path, batch_id)
    with closing(get_conn(path)) as con:
        item = con.execute("SELECT * FROM [transaction]").fetchone()
        assert item["category_id"] == 2 and item["category_source"] == "manual"
        assert item["invoice_id"] is None and item["voided_at"] is None


def test_duplicate_transaction_edited_after_confirmation_conflicts(path, monkeypatch):
    existing = preview(path, b"2026-09-20;-1200;COMPRA", account_id=2)
    commit(path, existing)
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET competence_month='2026-10'")
    batch_id = pdf_preview(path, monkeypatch)
    confirm(path, batch_id)
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET revision=revision+1")
    fail_code(lambda: commit(path, batch_id), "preview_stale")


@pytest.mark.parametrize("source", ["ofx", "manual"])
@pytest.mark.parametrize("stage", ["confirmation", "commit"])
def test_receipt_cannot_be_linked_as_statement_refund(path, monkeypatch, source, stage):
    existing = preview(path, b"2026-10-05;2000;ESTORNO EXEMPLO", account_id=2)
    commit(path, existing)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET source=?, category_id=2, category_source='manual'",
            (source,),
        )
        if stage == "commit":
            con.execute("UPDATE [transaction] SET kind='estorno'")
    batch_id = pdf_preview(
        path,
        monkeypatch,
        rows=[
            NormalizedRow(
                date(2026, 10, 4), -10000, "COMPRA", "COMPRA", kind=TransactionKind.despesa
            ),
            NormalizedRow(
                date(2026, 10, 5),
                2000,
                "ESTORNO EXEMPLO",
                "ESTORNO EXEMPLO",
                kind=TransactionKind.estorno,
            ),
        ],
    )
    if source == "manual" or stage == "commit":
        checked = confirm(path, batch_id)
        if source == "manual":

            def link():
                with closing(get_conn(path)) as con, write_tx(con):
                    return batches.decide_row(
                        con,
                        batch_id,
                        2,
                        decision="duplicata",
                        transaction_id=1,
                        expected_revision=checked.revision,
                    )

            if stage == "confirmation":
                fail_code(link, "card_statement_kind_conflict")
            else:
                link()
        if stage == "commit":
            with closing(get_conn(path)) as con, con:
                con.execute("UPDATE [transaction] SET kind='receita'")
            fail_code(lambda: commit(path, batch_id), "card_statement_kind_conflict")
    else:
        fail_code(lambda: confirm(path, batch_id), "card_statement_kind_conflict")
    with closing(get_conn(path)) as con:
        items = con.execute("SELECT * FROM [transaction]").fetchall()
        assert len(items) == 1
        assert items[0]["kind"] == "receita" and items[0]["invoice_id"] is None
        assert items[0]["category_id"] == 2 and items[0]["category_source"] == "manual"
        assert items[0]["source"] == source and items[0]["voided_at"] is None
        assert con.execute("SELECT COUNT(*) FROM invoice").fetchone()[0] == 0
        assert batches.get_batch(con, batch_id).state == "preview"
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET kind='estorno', revision=revision+1")
    corrected = confirm(path, batch_id)
    if source == "manual":
        with closing(get_conn(path)) as con, write_tx(con):
            batches.decide_row(
                con,
                batch_id,
                2,
                decision="duplicata",
                transaction_id=1,
                expected_revision=corrected.revision,
            )
    applied = commit(path, batch_id)
    assert (applied.created_count, applied.linked_count) == (1, 1)
    with closing(get_conn(path)) as con:
        item = con.execute("SELECT * FROM [transaction] WHERE id=1").fetchone()
        assert item["kind"] == "estorno" and item["source"] == source
        assert item["category_id"] == 2 and item["category_source"] == "manual"


def test_later_installment_does_not_merge_with_prior_number(path, monkeypatch):
    third = NormalizedRow(
        date(2025, 12, 2),
        -1200,
        "COMPRA",
        "COMPRA",
        kind=TransactionKind.despesa,
        installment_number=3,
        installment_total=5,
    )
    first = pdf_preview(path, monkeypatch, rows=[third])
    confirm(path, first)
    commit(path, first)
    fourth = replace(third, installment_number=4)
    second = pdf_preview(path, monkeypatch, b"next-cycle", rows=[fourth], due_on=date(2026, 12, 5))
    checked = confirm(path, second, month="2026-11", closes=date(2026, 11, 25))
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(con, second, 1, decision="distinta", expected_revision=checked.revision)
    assert commit(path, second).created_count == 1
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 2


@pytest.mark.parametrize("closed", [True, False])
def test_undo_link_only_reconciled_statement_respects_closed_month_and_revision(
    path, monkeypatch, closed
):
    first = pdf_preview(path, monkeypatch)
    confirm(path, first)
    applied = commit(path, first)
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute("UPDATE [transaction] SET review_state='revisado',revision=revision+1")
        view = invoices.get_invoice(con, applied.card_statement.invoice_id)
        invoices.update_invoice(
            con, view.id, InvoicePatch(expected_revision=view.revision, reconcile=True)
        )
    second = pdf_preview(path, monkeypatch, b"reconciled-copy")
    confirm(path, second)
    committed = commit(path, second)
    with closing(get_conn(path)) as con, con:
        before = invoices.get_invoice(con, committed.card_statement.invoice_id)
        if closed:
            con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")
    if closed:
        with closing(get_conn(path)) as con:
            plan = batches.undo_preview(con, second)
            assert plan.closed_months == ["2026-10"] and plan.can_undo is False
        fail_code(lambda: undo(path, second), "undo_dependency")
    else:
        undo(path, second)
    with closing(get_conn(path)) as con:
        after = invoices.get_invoice(con, before.id)
        assert after.revision == before.revision
        assert after.reconciled_at == before.reconciled_at


def parcel(number, *, amount=-1000, total=5):
    text = f"LOJA FICTICIA (PARCELA {number:02d} DE {total:02d})"
    return NormalizedRow(
        date(2026, 6, 2),
        amount,
        text,
        text,
        kind=TransactionKind.despesa,
        installment_number=number,
        installment_total=total,
    )


def import_cycle(path, monkeypatch, month, rows):
    batch_id = confirmed_cycle(path, monkeypatch, month, rows)
    commit(path, batch_id)
    return batch_id


def forecast(path, start, end="2027-12"):
    with closing(get_conn(path)) as con:
        return [
            (item.expected_month, item.number, item.obligation_cents)
            for item in installments.list_installments(con, start, end)
            if item.transaction_id is None
        ]


@pytest.mark.parametrize("order", [("2026-07", "2026-08"), ("2026-08", "2026-07")])
def test_consecutive_statements_project_each_remaining_installment_once(path, monkeypatch, order):
    rows = {"2026-07": [parcel(1, amount=-1003)], "2026-08": [parcel(2)]}
    for month in order:
        import_cycle(path, monkeypatch, month, rows[month])
    assert forecast(path, "2026-01") == [
        ("2026-09", 3, 1000),
        ("2026-10", 4, 1000),
        ("2026-11", 5, 1000),
    ]


def test_forecast_follows_a_statement_cycle_that_skipped_a_month(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-05", [parcel(1)])
    import_cycle(path, monkeypatch, "2026-07", [parcel(2)])
    assert [month for month, _, _ in forecast(path, "2026-01")] == ["2026-08", "2026-09", "2026-10"]


def test_identical_and_different_purchases_keep_their_own_forecasts(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1), parcel(1), parcel(1, amount=-5000)])
    import_cycle(path, monkeypatch, "2026-08", [parcel(2, amount=-5000), parcel(2), parcel(2)])
    assert sorted(cents for month, _, cents in forecast(path, "2026-09", "2026-09")) == [
        1000,
        1000,
        5000,
    ]


def test_undoing_one_statement_keeps_the_purchase_seen_in_the_others(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    second = import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    undo(path, second)
    expected = [("2026-08", 2), ("2026-09", 3), ("2026-10", 4), ("2026-11", 5)]
    assert [item[:2] for item in forecast(path, "2026-01")] == expected
    import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    assert [item[:2] for item in forecast(path, "2026-01")] == expected[1:]


def test_undoing_the_older_statement_does_not_bring_back_a_past_forecast(path, monkeypatch):
    first = import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    undo(path, first)
    assert [number for _, number, _ in forecast(path, "2026-01")] == [3, 4, 5]


def undo_plan(path, batch_id):
    with closing(get_conn(path)) as con:
        return batches.undo_preview(con, batch_id)


def execute(path, sql):
    with closing(get_conn(path)) as con, con:
        con.execute(sql)


def test_undoing_statements_one_by_one_restores_every_later_forecast(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    second = import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    third = import_cycle(path, monkeypatch, "2026-09", [parcel(3)])
    undo(path, second)
    assert [number for _, number, _ in forecast(path, "2026-01")] == [4, 5]
    undo(path, third)
    assert [item[:2] for item in forecast(path, "2026-01")] == [
        ("2026-08", 2),
        ("2026-09", 3),
        ("2026-10", 4),
        ("2026-11", 5),
    ]


@pytest.mark.parametrize("numbers", [[2], [2, 3], [3, 2]])
def test_undo_preview_sees_the_closed_month_that_would_receive_a_forecast(
    path, monkeypatch, numbers
):
    import_cycle(path, monkeypatch, "2026-05", [parcel(1)])
    second = import_cycle(path, monkeypatch, "2026-07", [parcel(number) for number in numbers])
    execute(path, "INSERT INTO month_close(month,state) VALUES('2026-06','fechado')")
    plan = undo_plan(path, second)
    assert (plan.can_undo, plan.closed_months) == (False, ["2026-06"])
    fail_code(lambda: undo(path, second), "undo_dependency")
    execute(path, "DELETE FROM month_close")
    undo(path, second)
    assert [item[:2] for item in forecast(path, "2026-01")] == [
        ("2026-06", 2),
        ("2026-07", 3),
        ("2026-08", 4),
        ("2026-09", 5),
    ]


def test_edited_purchase_only_blocks_the_undo_that_would_cancel_it(path, monkeypatch):
    first = import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    second = import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    execute(path, "UPDATE installment_purchase SET revision = 2")
    undo(path, second)
    assert [number for _, number, _ in forecast(path, "2026-01")] == [2, 3, 4, 5]
    assert undo_plan(path, first).dependent_count == 1
    fail_code(lambda: undo(path, first), "undo_dependency")


def test_undo_does_not_revive_forecasts_of_a_cancelled_purchase(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    second = import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    with closing(get_conn(path)) as con, write_tx(con):
        installments.update_purchase(con, 1, PurchasePatch(expected_revision=1, cancelled=True))
    undo(path, second)
    with closing(get_conn(path)) as con:
        states = con.execute("SELECT number, state FROM installment ORDER BY number").fetchall()
    assert [tuple(row) for row in states] == [
        (1, "lancada"),
        *((number, "cancelada") for number in range(2, 6)),
    ]


def test_installment_entered_by_hand_still_blocks_the_undo(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    second = import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    execute(path, "UPDATE [transaction] SET source = 'manual' WHERE competence_month = '2026-07'")
    assert undo_plan(path, second).dependent_count == 1
    fail_code(lambda: undo(path, second), "undo_dependency")


def categorize(path, month, category_id, source="manual"):
    with closing(get_conn(path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET category_id = ?, category_source = ?, category_automatic = ?"
            " WHERE competence_month = ? AND voided_at IS NULL",
            (category_id, source if category_id else None, int(source == "regra"), month),
        )


def category_rule(path, category_id=1):
    execute(
        path,
        "INSERT INTO category_rule(description, match_mode, category_id, origin)"
        f" VALUES('LOJA FICTICIA', 'contains', {category_id}, 'manual')",
    )


def confirmed_cycle(path, monkeypatch, month, rows):
    year, number = map(int, month.split("-"))
    batch_id = pdf_preview(
        path, monkeypatch, month.encode(), rows=rows, due_on=date(year, number, 28)
    )
    confirm(path, batch_id, month=month, closes=date(year, number, 20))
    return batch_id


def previewed(path, batch_id):
    with closing(get_conn(path)) as con:
        rows = batches.list_rows(con, batch_id, limit=50, offset=0).rows
    return [(row.category_id, row.category_source) for row in rows]


def recorded(path, month):
    with closing(get_conn(path)) as con:
        return [
            tuple(row)
            for row in con.execute(
                "SELECT category_id, category_source, category_automatic FROM [transaction]"
                " WHERE competence_month = ? AND voided_at IS NULL ORDER BY id",
                (month,),
            )
        ]


def joined(path, batch_id):
    """Compra, categoria e origem gravadas, na ordem das linhas do arquivo."""
    with closing(get_conn(path)) as con:
        return [
            tuple(row)
            for row in con.execute(
                "SELECT i.purchase_id, t.category_id, t.category_source FROM import_row r"
                " JOIN [transaction] t ON t.id = r.transaction_id"
                " LEFT JOIN installment i ON i.id = t.installment_id"
                " WHERE r.batch_id = ? ORDER BY r.row_number",
                (batch_id,),
            )
        ]


@pytest.mark.parametrize(("source", "automatic"), [("manual", 0), ("regra", 1)])
def test_installment_inherits_the_purchase_category_over_the_rule(
    path, monkeypatch, source, automatic
):
    category_rule(path, 1)
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    categorize(path, "2026-07", 2, source)
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    assert previewed(path, second) == [(2, source)]
    commit(path, second)
    assert recorded(path, "2026-08") == [(2, source, automatic)]


def test_installment_inherits_from_the_latest_active_one(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    categorize(path, "2026-07", 2)
    undo(path, import_cycle(path, monkeypatch, "2026-08", [parcel(2)]))
    categorize(path, "2026-07", 3)
    import_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    assert recorded(path, "2026-08") == [(3, "manual", 0)]
    categorize(path, "2026-08", 4)
    import_cycle(path, monkeypatch, "2026-09", [parcel(3)])
    assert recorded(path, "2026-09") == [(4, "manual", 0)]


@pytest.mark.parametrize("previous", ["none", "archived", "other_type"])
def test_rule_applies_when_the_purchase_category_cannot_be_inherited(path, monkeypatch, previous):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    if previous == "archived":
        categorize(path, "2026-07", 2)
        execute(path, "UPDATE category SET archived_at = '2026-08-01' WHERE id = 2")
    elif previous == "other_type":
        categorize(path, "2026-07", 12)
    category_rule(path, 1)
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    assert previewed(path, second) == [(1, "regra")]
    commit(path, second)
    assert recorded(path, "2026-08") == [(1, "regra", 1)]


def test_identical_purchases_in_one_statement_each_keep_their_category(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1), parcel(1)])
    execute(path, "UPDATE [transaction] SET category_id = id + 1, category_source = 'manual'")
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2), parcel(2), parcel(2)])
    assert previewed(path, second) == [(2, "manual"), (3, "manual"), (None, None)]
    commit(path, second)
    assert joined(path, second) == [(1, 2, "manual"), (2, 3, "manual"), (3, None, None)]


def test_installments_of_one_purchase_in_the_same_statement_share_its_category(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1), parcel(1, amount=-1004)])
    execute(path, "UPDATE [transaction] SET category_id = id + 1, category_source = 'manual'")
    # A parcela 2 entra na compra 1 e aproxima o valor dela do da parcela 3.
    rows = [parcel(2, amount=-1002), parcel(3, amount=-1003)]
    second = import_cycle(path, monkeypatch, "2026-08", rows)
    assert joined(path, second) == [(1, 2, "manual"), (1, 2, "manual")]


@pytest.mark.parametrize("before", [None, 2])
@pytest.mark.parametrize("after", [None, 3])
def test_installment_is_saved_with_the_current_category_of_the_purchase(
    path, monkeypatch, before, after
):
    category_rule(path, 1)
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    categorize(path, "2026-07", before)
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    categorize(path, "2026-07", after)
    commit(path, second)
    assert recorded(path, "2026-08") == [(3, "manual", 0) if after else (1, "regra", 1)]


def test_change_only_in_the_category_source_does_not_refuse_the_statement(path, monkeypatch):
    category_rule(path, 1)
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    categorize(path, "2026-07", 1, "manual")
    commit(path, second)
    assert joined(path, second) == [(1, 1, "manual")]
    assert recorded(path, "2026-08") == [(1, "manual", 0)]


def test_changed_rule_still_requires_a_new_preview(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    category_rule(path, 1)
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    categorize(path, "2026-07", 2)
    execute(path, "UPDATE category_rule SET category_id = 3, revision = revision + 1")
    fail_code(lambda: commit(path, second), "preview_stale")


def test_statements_confirmed_together_commit_when_the_category_is_the_same(path, monkeypatch):
    category_rule(path, 1)
    first = confirmed_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2)])
    commit(path, first)
    commit(path, second)
    assert recorded(path, "2026-08") == [(1, "regra", 1)]


@pytest.mark.parametrize("decision", ["duplicata", "distinta"])
def test_after_deciding_one_row_the_other_gets_the_category_of_its_own_purchase(
    path, monkeypatch, decision
):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1), parcel(1)])
    execute(path, "UPDATE [transaction] SET category_id = id + 1, category_source = 'manual'")
    text = parcel(2).description_original
    commit(path, preview(path, f"2026-06-02;-1000;{text}".encode(), account_id=2))
    execute(
        path,
        "UPDATE [transaction] SET source = 'manual', competence_month = '2026-08',"
        " category_id = 4, category_source = 'manual' WHERE id = 3",
    )
    second = confirmed_cycle(path, monkeypatch, "2026-08", [parcel(2), parcel(2, amount=-1001)])
    with closing(get_conn(path)) as con, write_tx(con):
        pending = [
            row.row_number
            for row in batches.list_rows(con, second, limit=9, offset=0).rows
            if row.decision in batches.PENDING
        ]
        assert pending == [1]
        batches.decide_row(
            con,
            second,
            1,
            decision=decision,
            transaction_id=3 if decision == "duplicata" else None,
            expected_revision=batches.get_batch(con, second).revision,
        )
    commit(path, second)
    assert joined(path, second) == (
        [(None, 4, "manual"), (1, 2, "manual")]
        if decision == "duplicata"
        else [(1, 2, "manual"), (2, 3, "manual")]
    )


def test_other_formats_do_not_inherit_the_installment_category(path, monkeypatch):
    import_cycle(path, monkeypatch, "2026-07", [parcel(1)])
    categorize(path, "2026-07", 2)
    monkeypatch.setitem(
        READERS, Source.ofx, lambda data: ParsedDocument([parcel(2)], "ofx:077", "v1")
    )
    other = preview(path, b"synthetic-ofx", account_id=2)
    assert previewed(path, other) == [(None, None)]
    commit(path, other)
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT category_id FROM [transaction] WHERE source = 'ofx'").fetchone()
    assert row["category_id"] is None
