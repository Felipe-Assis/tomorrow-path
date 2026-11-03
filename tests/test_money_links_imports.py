"""Leitor sintético usa o contrato 1.2; o WP 1.6 adiciona vínculos após a gravação."""

from contextlib import closing
from dataclasses import replace
from datetime import date

import pytest
from fastapi import HTTPException

from app.db import get_conn, write_tx
from app.models.money_links import PurchasePatch
from app.services.imports import batches
from app.services.imports.readers import READERS, ParsedDocument
from app.services.money import installments, transfers
from core.imports.normalized import NormalizedRow
from core.money.types import TransactionKind
from tests.test_imports_service import commit, preview, undo
from tests.test_imports_service import path as import_path

path = import_path


def test_card_pdf_installments_are_forecasts_and_keep_original_purchase_date(path, monkeypatch):
    from tests.test_card_statement_import import confirm, pdf_preview

    rows = [
        NormalizedRow(
            date(2025, 12, 2),
            -1200,
            "COMPRA PARC 3/5",
            "COMPRA PARC 3/5",
            kind=TransactionKind.despesa,
            installment_number=3,
            installment_total=5,
        )
    ]
    batch_id = pdf_preview(path, monkeypatch, rows=rows)
    confirm(path, batch_id)
    commit(path, batch_id)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 1
        item = con.execute("SELECT posted_on,competence_month FROM [transaction]").fetchone()
        assert tuple(item) == ("2025-12-02", "2026-10")
        future = installments.list_installments(con, "2026-11", "2026-12")
        assert len(future) == 2
        assert all(row.source == "previsao" for row in future)


def test_undo_of_import_linked_to_closed_statement_is_atomic_conflict(path, monkeypatch):
    monkeypatch.setitem(READERS, "ofx", parcel_reader)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO invoice(account_id, competence_month, closes_on, due_on, statement_status)"
            " VALUES(2, '2026-10', '2026-10-24', '2026-11-01', 'fechada')"
        )
    batch = preview(path, b"2", account_id=2)
    commit(path, batch)
    with pytest.raises(HTTPException) as exc:
        undo(path, batch)
    assert exc.value.status_code == 409
    assert exc.value.detail["code"] == "undo_dependency"
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT voided_at FROM [transaction]").fetchone()[0] is None
        assert batches.get_batch(con, batch).state == "committed"


def test_reviewed_purchase_blocks_atomic_import_undo(path, monkeypatch):
    monkeypatch.setitem(READERS, "ofx", parcel_reader)
    batch = preview(path, b"2", account_id=2)
    commit(path, batch)
    with closing(get_conn(path)) as con, write_tx(con):
        installments.update_purchase(
            con, 1, PurchasePatch(expected_revision=1, description="Revisada")
        )
    with pytest.raises(HTTPException) as exc:
        undo(path, batch)
    assert exc.value.status_code == 409
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT voided_at FROM [transaction]").fetchone()[0] is None
        assert batches.get_batch(con, batch).state == "committed"


def test_cancel_future_preserves_observed_installment(path, monkeypatch):
    monkeypatch.setitem(READERS, "ofx", parcel_reader)
    batch = preview(path, b"2", account_id=2)
    commit(path, batch)
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute("UPDATE [transaction] SET review_state = 'revisado'")
        installments.update_purchase(con, 1, PurchasePatch(expected_revision=1, cancelled=True))
        rows = installments.list_installments(con, "2026-10", "2026-11")
        assert len(rows) == 1
        assert rows[0].source == "realizado"


@pytest.mark.parametrize(
    "description", ["APLICAÇÃO DE VACINA", "RESGATE DE ANIMAIS", "REMESSA DE PRODUTOS"]
)
def test_unrelated_descriptions_are_not_investment_transfers(description):
    assert transfers.recognized_reason(description) is None


@pytest.mark.parametrize(
    "amount,kind", [(-500, TransactionKind.estorno), (500, TransactionKind.despesa)]
)
def test_reader_invalid_sign_fails_safely_before_preview(path, monkeypatch, amount, kind, caplog):
    def invalid_reader(data):
        valid = NormalizedRow(date(2026, 10, 20), -100, "Linha sintética", "LINHA SINTÉTICA")
        return ParsedDocument(
            rows=[replace(valid, amount_cents=amount, kind=kind)],
            namespace="csv:077",
            parser_version="fake-1",
        )

    monkeypatch.setitem(READERS, "csv", invalid_reader)
    batch_id = preview(path, b"invalid-row", fmt="csv")
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, batch_id)
        assert batch.state == "failed"
        assert batch.error_code == "reader_failed"
        assert con.execute("SELECT COUNT(*) FROM [transaction]").fetchone()[0] == 0
    assert str(amount) not in caplog.text
    assert "Linha sintética" not in caplog.text


def parcel_reader(data):
    number = int(data)
    return ParsedDocument(
        rows=[
            NormalizedRow(
                date(2026, 10 + number - 2, 20),
                -15790,
                f"COMPRA PARC {number}/3",
                f"COMPRA PARC {number}/3",
                installment_number=number,
                installment_total=3,
            )
        ],
        namespace="teste:cartao",
        parser_version="sintetico-1",
        competence_month=f"2026-{10 + number - 2:02d}",
    )


@pytest.mark.parametrize(
    "description,amount",
    [
        ("APLICAÇÃO CDB", -98000),
        ("RESGATE TESOURO", 98000),
        ("REMESSA AO EXTERIOR", -98000),
        ("PAGAMENTO DE FATURA", -431280),
    ],
)
def test_recognized_bank_operations_only_propose_transfer(path, description, amount, caplog):
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO account(name, kind, opening_date) VALUES('Investimento"
            " sintético', 'investimento', '2026-01-01')"
        )
    batch = preview(path, f"2026-10-20;{amount};{description}".encode())
    commit(path, batch)
    with closing(get_conn(path)) as con:
        row = con.execute("SELECT * FROM [transaction]").fetchone()
        assert (row["kind"], row["review_state"]) == ("transferencia", "pendente")
        assert con.execute("SELECT COUNT(*) FROM transfer").fetchone()[0] == 0
        assert transfers.suggestions(con, 200, 0)
    assert description not in caplog.text
    assert str(amount) not in caplog.text


def test_import_generates_future_then_explicitly_replaces_it(path, monkeypatch):
    monkeypatch.setitem(READERS, "ofx", parcel_reader)
    first = preview(path, b"2", account_id=2)
    commit(path, first)
    with closing(get_conn(path)) as con:
        future = installments.list_installments(con, "2026-11", "2026-11")
        assert len(future) == 1
        assert future[0].obligation_cents == 15790
        assert future[0].quality == "estimado"
        target_installment = future[0].id
    second = preview(path, b"3", account_id=2)
    commit(path, second)
    with closing(get_conn(path)) as con, write_tx(con):
        target = con.execute("SELECT * FROM [transaction] ORDER BY id DESC").fetchone()
        installments.update_purchase(
            con,
            1,
            PurchasePatch(
                expected_revision=1,
                links=[
                    dict(
                        installment_id=target_installment,
                        transaction_id=target["id"],
                        expected_revision=target["revision"],
                    )
                ],
            ),
        )
        con.execute(
            "UPDATE [transaction] SET review_state = 'revisado' WHERE id = ?", (target["id"],)
        )
        future = installments.list_installments(con, "2026-11", "2026-11")
        assert len(future) == 1
        assert future[0].obligation_cents == 15790
        assert future[0].committed_cents == 0


def test_undo_import_removes_forecast_and_modified_purchase_blocks_undo(path, monkeypatch):
    monkeypatch.setitem(READERS, "ofx", parcel_reader)
    batch = preview(path, b"2", account_id=2)
    commit(path, batch)
    with closing(get_conn(path)) as con:
        assert len(installments.list_installments(con, "2026-11", "2026-11")) == 1
    undo(path, batch)
    with closing(get_conn(path)) as con:
        assert installments.list_installments(con, "2026-11", "2026-11") == []


def test_forecast_rounding_preserves_informed_installment(path):
    with closing(get_conn(path)) as con, write_tx(con):
        con.execute(
            "INSERT INTO installment_purchase(account_id, description, total_count,"
            " total_cents, quality, first_month)"
            " VALUES(2, 'Sintético', 3, 100, 'informado', '2026-11')"
        )
        installments.revalidate_forecasts(con, 1)
        assert [
            i.obligation_cents for i in installments.list_installments(con, "2026-11", "2027-01")
        ] == [34, 33, 33]
        con.execute(
            "UPDATE installment SET expected_amount_cents = 35, quality = 'informado'"
            " WHERE number = 1"
        )
        installments.revalidate_forecasts(con, 1)
        assert [
            i.obligation_cents for i in installments.list_installments(con, "2026-11", "2027-01")
        ] == [35, 33, 33]
