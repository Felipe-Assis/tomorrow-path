"""Importação, deduplicação e desfazer no serviço (03 §4.1, §9; ADR-05; ADR-11 item 10).

Os leitores reais chegam nas WPs 1.3 a 1.5: aqui um leitor falso lê linhas
`data;centavos;descrição[;fitid]` e entrega `NormalizedRow`, que é o contrato.
"""

import logging
from contextlib import closing
from dataclasses import replace
from datetime import date

import pytest
from fastapi import HTTPException

from app.db import get_conn, init_db, write_tx
from app.models.import_profiles import ProfileIn
from app.services.imports import batches
from app.services.imports.profiles import create_profile
from app.services.imports.readers import READERS, ParsedDocument, ReaderError
from core.imports.normalized import NormalizedRow, content_key, normalize_description
from core.imports.tabular import PARSER_VERSION as TABULAR_PARSER_VERSION
from core.money.types import Source
from tests.test_tabular import mapping as tabular_mapping

OFX = Source.ofx
CSV = Source.csv


def parse_lines(text, namespace, *, period_key=None):
    rows = []
    for line in text.decode("utf-8").splitlines():
        if not line.strip():
            continue
        parts = line.split(";")
        rows.append(
            NormalizedRow(
                posted_on=date.fromisoformat(parts[0]),
                amount_cents=int(parts[1]),
                description_original=parts[2],
                description_normalized=normalize_description(parts[2]),
                fitid=parts[3] if len(parts) > 3 else None,
            )
        )
    if not rows:
        raise ReaderError("arquivo_vazio")
    return ParsedDocument(
        rows=rows, namespace=namespace, parser_version="fake-1", period_key=period_key
    )


@pytest.fixture
def path(tmp_path, monkeypatch):
    db = tmp_path / "imports.db"
    init_db(db)
    with closing(get_conn(db)) as con, con:
        for name, kind in (("Inter", "corrente"), ("Nubank", "cartao")):
            con.execute(
                "INSERT INTO account(name, kind, currency, opening_balance_cents, opening_date)"
                " VALUES (?, ?, 'BRL', 0, '2026-01-01')",
                (name, kind),
            )
        create_profile(
            con,
            ProfileIn(
                name="Leitor simulado",
                header_fingerprint="a" * 64,
                mapping=tabular_mapping(),
                origin="manual",
            ),
        )
    monkeypatch.setitem(READERS, OFX, lambda data: parse_lines(data, "ofx:077"))
    monkeypatch.setitem(READERS, CSV, lambda data: parse_lines(data, "csv:077"))
    # Estes testes isolam o pipeline usando leitores falsos; o leitor real tem fixtures próprias.
    monkeypatch.setattr(
        batches,
        "read_tabular",
        lambda content, mapping, *, account_currency: replace(
            READERS[CSV](content), parser_version=TABULAR_PARSER_VERSION
        ),
    )
    return db


def preview(path, content, *, fmt=OFX, account_id=1, name="extrato.ofx"):
    with closing(get_conn(path)) as con:
        with write_tx(con):
            created = batches.create_preview(
                con,
                account_id=account_id,
                fmt=fmt,
                display_name=name,
                content=content,
                profile_id=1 if fmt == CSV else None,
            )
        batches.parse_batch(path, created.batch_id)
        return created.batch_id


def commit(path, batch_id):
    with closing(get_conn(path)) as con, write_tx(con):
        batch = batches.get_batch(con, batch_id)
        return batches.commit_batch(con, batch_id, expected_revision=batch.revision)


def undo(path, batch_id):
    with closing(get_conn(path)) as con, write_tx(con):
        batch = batches.get_batch(con, batch_id)
        return batches.undo_batch(con, batch_id, expected_revision=batch.revision)


def active(path, account_id=None):
    sql = (
        "SELECT id, account_id, posted_on, competence_month, amount_cents, kind,"
        " description_original, category_id, review_state, external_namespace, fitid,"
        " content_key FROM [transaction] WHERE voided_at IS NULL"
    )
    with closing(get_conn(path)) as con:
        if account_id is not None:
            sql += f" AND account_id = {int(account_id)}"
        return [tuple(row) for row in con.execute(sql + " ORDER BY id")]


def rows(path, batch_id):
    with closing(get_conn(path)) as con:
        return [
            dict(row)
            for row in con.execute(
                "SELECT * FROM import_row WHERE batch_id = ? ORDER BY row_number", (batch_id,)
            )
        ]


def error(call):
    with pytest.raises(HTTPException) as info:
        call()
    return info.value.status_code, info.value.detail["code"], info.value.detail["message"]


def test_statement_undo_restoration_does_not_block_original_import_undo(path, monkeypatch):
    from tests.test_card_statement_import import confirm, pdf_preview

    existing = preview(path, b"2026-09-20;-1200;COMPRA", account_id=2)
    commit(path, existing)
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE [transaction] SET competence_month='2026-10'")
    statement = pdf_preview(path, monkeypatch)
    confirm(path, statement)
    commit(path, statement)
    undo(path, statement)
    assert undo(path, existing).state == "undone"


OUTUBRO = b"""
2026-10-20;-10915;STEAMGAMES.COM;F1
2026-10-21;-4599;PADARIA DO BAIRRO;F2
2026-10-22;350000;SALARIO;F3
"""
PADARIA = b"2026-10-21;-4599;PADARIA DO BAIRRO\n"


# Prévia e commit


def test_preview_parses_rows_without_creating_transactions(path):
    batch_id = preview(path, OUTUBRO)
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, batch_id)
    assert batch.state == "preview"
    assert batch.row_count == 3
    assert [r["decision"] for r in rows(path, batch_id)] == ["nova", "nova", "nova"]
    assert active(path) == []


def test_commit_creates_transactions_with_provenance_and_drops_upload(path):
    batch_id = preview(path, OUTUBRO)
    batch = commit(path, batch_id)
    assert batch.state == "committed"
    assert (batch.created_count, batch.linked_count, batch.ignored_count) == (3, 0, 0)
    created = active(path)
    assert [t[4] for t in created] == [-10915, -4599, 350000]
    assert [t[5] for t in created] == ["despesa", "despesa", "receita"]
    assert [t[3] for t in created] == ["2026-10"] * 3
    assert {t[8] for t in created} == {"pendente"}
    assert {t[9] for t in created} == {"ofx:077"}
    assert [t[10] for t in created] == ["F1", "F2", "F3"]
    assert [r["effect"] for r in rows(path, batch_id)] == ["criar"] * 3
    assert all(r["transaction_id"] for r in rows(path, batch_id))
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM import_upload").fetchone()[0] == 0


def test_same_file_in_same_account_is_represented_not_reapplied(path):
    first = preview(path, OUTUBRO)
    commit(path, first)
    with closing(get_conn(path)) as con, write_tx(con):
        again = batches.create_preview(
            con, account_id=1, fmt=OFX, display_name="extrato.ofx", content=OUTUBRO
        )
    assert again.batch_id == first
    assert again.reused is True
    assert len(active(path)) == 3


def test_same_file_in_another_account_is_a_new_batch(path):
    first = preview(path, OUTUBRO)
    second = preview(path, OUTUBRO, account_id=2)
    assert second != first


def test_commit_twice_does_not_reapply(path):
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    before = active(path)
    batch = commit(path, batch_id)
    assert batch.state == "committed"
    assert active(path) == before


def test_commit_with_stale_revision_is_refused(path):
    batch_id = preview(path, OUTUBRO)
    with closing(get_conn(path)) as con:
        status, code, _ = error(lambda: batches.commit_batch(con, batch_id, expected_revision=99))
    assert (status, code) == (409, "revision_conflict")
    assert active(path) == []


def test_crash_before_commit_leaves_no_effect_and_after_commit_nothing_reapplies(path, monkeypatch):
    batch_id = preview(path, OUTUBRO)
    original = batches.apply_row
    calls = []

    def crash_on_second(con, *args, **kwargs):
        calls.append(1)
        if len(calls) == 2:
            raise RuntimeError("queda simulada")
        return original(con, *args, **kwargs)

    monkeypatch.setattr(batches, "apply_row", crash_on_second)
    with closing(get_conn(path)) as con:
        with pytest.raises(RuntimeError), write_tx(con):
            batches.commit_batch(con, batch_id, expected_revision=1)
    assert active(path) == []
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, batch_id)
        assert batch.state == "preview"
        assert con.execute("SELECT COUNT(*) FROM import_upload").fetchone()[0] == 1
    monkeypatch.setattr(batches, "apply_row", original)
    commit(path, batch_id)
    assert len(active(path)) == 3
    monkeypatch.setattr(batches, "apply_row", crash_on_second)
    commit(path, batch_id)
    assert len(active(path)) == 3


# Deduplicação


def test_overlapping_ofx_and_csv_create_zero_duplicates_and_send_ambiguous_to_review(path):
    commit(path, preview(path, OUTUBRO))
    csv = b"""
2026-10-20;-10915;STEAMGAMES.COM
2026-10-21;-4599;PADARIA DO BAIRRO
2026-10-23;350000;SALARIO
2026-10-24;-1200;FARMACIA
"""
    batch_id = preview(path, csv, fmt=CSV, name="extrato.csv")
    decisions = [(r["decision"], r["effect"]) for r in rows(path, batch_id)]
    assert decisions == [
        ("duplicata", "vincular"),
        ("duplicata", "vincular"),
        ("revisar", None),
        ("nova", "criar"),
    ]
    with closing(get_conn(path)) as con:
        status, code, _ = error(lambda: batches.commit_batch(con, batch_id, expected_revision=1))
    assert (status, code) == (409, "rows_pending")
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(
            con, batch_id, 3, decision="duplicata", transaction_id=3, expected_revision=1
        )
    batch = commit(path, batch_id)
    assert (batch.created_count, batch.linked_count) == (1, 3)
    assert len(active(path)) == 4
    linked = [r["transaction_id"] for r in rows(path, batch_id)]
    assert linked[:3] == [1, 2, 3]


def test_same_fitid_with_different_content_is_a_conflict_and_never_overwrites(path):
    commit(path, preview(path, OUTUBRO))
    before = active(path)
    changed = b"2026-10-20;-12000;STEAMGAMES.COM;F1\n"
    batch_id = preview(path, changed, name="extrato2.ofx")
    row = rows(path, batch_id)[0]
    assert (row["decision"], row["effect"]) == ("conflito", None)
    with closing(get_conn(path)) as con:
        status, code, _ = error(lambda: batches.commit_batch(con, batch_id, expected_revision=1))
    assert (status, code) == (409, "rows_pending")
    assert active(path) == before
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(con, batch_id, 1, decision="duplicata", expected_revision=1)
    commit(path, batch_id)
    assert active(path) == before


@pytest.mark.parametrize("overlapping_previews", [False, True])
def test_two_identical_purchases_in_distinct_documents_confirmed_distinct_stay_two(
    path, overlapping_previews
):
    first = preview(path, PADARIA, fmt=CSV, name="a.csv")
    if not overlapping_previews:
        commit(path, first)
    batch_id = preview(path, b"\n" + PADARIA, fmt=CSV, name="b.csv")
    assert rows(path, batch_id)[0]["decision"] == ("nova" if overlapping_previews else "duplicata")
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(con, batch_id, 1, decision="distinta", expected_revision=1)
    assert rows(path, batch_id)[0]["effect"] == "criar"
    if overlapping_previews:
        commit(path, first)
    commit(path, batch_id)
    assert len(active(path)) == 2
    assert len({t[11] for t in active(path)}) == 1


def test_two_identical_rows_in_the_same_file_are_both_created(path):
    batch_id = preview(path, PADARIA + PADARIA, fmt=CSV, name="a.csv")
    assert [r["decision"] for r in rows(path, batch_id)] == ["nova", "nova"]
    commit(path, batch_id)
    assert len(active(path)) == 2


def test_linking_a_row_with_fitid_to_a_transaction_without_one_fills_the_fitid(path):
    commit(path, preview(path, PADARIA, fmt=CSV, name="a.csv"))
    batch_id = preview(path, b"2026-10-21;-4599;PADARIA DO BAIRRO;F9\n")
    row = rows(path, batch_id)[0]
    assert (row["decision"], row["effect"]) == ("duplicata", "alterar")
    commit(path, batch_id)
    assert active(path)[0][9:11] == ("ofx:077", "F9")
    row = rows(path, batch_id)[0]
    assert row["before_json"] is not None and row["after_revision"] == 2


@pytest.mark.parametrize("fmt", [OFX, CSV])
def test_card_purchase_after_closing_day_enters_next_invoice(path, fmt):
    # 03 §5.6: no cartão a competência é o mês da fatura. Fechamento no dia 24: a compra do dia
    # 24 ainda entra em outubro; a do dia 27 já é da fatura de novembro.
    with closing(get_conn(path)) as con, con:
        con.execute("UPDATE account SET closing_day=24, due_day=1 WHERE id=2")
        con.execute(
            "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,statement_status)"
            " VALUES(2,'2026-11','2026-11-24','2026-12-01','aberta')"
        )
    content = b"2026-10-24;-1000;NO FECHAMENTO\n2026-10-27;-2000;DEPOIS DO FECHAMENTO\n"
    commit(path, preview(path, content, fmt=fmt, account_id=2, name=f"cartao.{fmt}"))
    with closing(get_conn(path)) as con:
        found = [
            tuple(row)
            for row in con.execute(
                "SELECT posted_on, competence_month, invoice_id FROM [transaction] ORDER BY id"
            )
        ]
    assert found == [("2026-10-24", "2026-10", None), ("2026-10-27", "2026-11", 1)]


def test_current_account_import_keeps_civil_month_after_day_24(path):
    commit(path, preview(path, b"2026-10-27;-2000;PADARIA\n"))
    assert active(path)[0][3] == "2026-10"


def test_reimport_with_fitid_does_not_change_transaction_in_closed_month(path):
    commit(path, preview(path, PADARIA, fmt=CSV, name="a.csv"))
    with closing(get_conn(path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES('2026-10','fechado')")
        before = tuple(con.execute("SELECT * FROM [transaction]").fetchone())
    batch_id = preview(path, b"2026-10-21;-4599;PADARIA DO BAIRRO;F9\n")
    assert rows(path, batch_id)[0]["effect"] == "alterar"
    batch = commit(path, batch_id)
    # A linha fica só ligada ao lançamento, com o aviso de mês fechado; nada muda no lançamento.
    assert (batch.changed_count, batch.linked_count) == (0, 1)
    row = rows(path, batch_id)[0]
    assert (row["effect"], row["error_code"], row["before_json"]) == (
        "vincular",
        "month_closed",
        None,
    )
    with closing(get_conn(path)) as con:
        assert tuple(con.execute("SELECT * FROM [transaction]").fetchone()) == before
    assert undo(path, batch_id).state == "undone"
    with closing(get_conn(path)) as con:
        assert tuple(con.execute("SELECT * FROM [transaction]").fetchone()) == before


def test_unexpected_failure_while_writing_preview_marks_the_batch_failed(path, monkeypatch):
    def broken(*args):
        raise RuntimeError("falha sintética")

    monkeypatch.setattr(batches, "write_preview", broken)
    batch_id = preview(path, PADARIA)
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, batch_id)
        upload = con.execute("SELECT 1 FROM import_upload WHERE batch_id=?", (batch_id,))
        assert upload.fetchone() is None
    assert (batch.state, batch.error_code) == ("failed", "reader_failed")


def test_user_decision_must_name_a_candidate(path):
    commit(path, preview(path, OUTUBRO))
    batch_id = preview(path, b"2026-10-23;350000;SALARIO\n", fmt=CSV, name="a.csv")
    with closing(get_conn(path)) as con:
        status, code, _ = error(
            lambda: batches.decide_row(
                con, batch_id, 1, decision="duplicata", transaction_id=1, expected_revision=1
            )
        )
    assert (status, code) == (422, "candidate_unknown")


# Desfazer


def test_undo_of_exclusive_batch_restores_previous_state(path):
    commit(path, preview(path, b"2026-10-01;-5000;ALUGUEL\n", fmt=CSV, name="base.csv"))
    before = active(path)
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    assert len(active(path)) == 4
    batch = undo(path, batch_id)
    assert batch.state == "undone"
    assert batch.undo_at is not None
    assert active(path) == before
    # A trilha fica: as linhas continuam apontando para os lançamentos anulados.
    assert all(r["transaction_id"] for r in rows(path, batch_id))


def test_undo_twice_is_refused(path):
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    undo(path, batch_id)
    with closing(get_conn(path)) as con:
        status, code, _ = error(lambda: batches.undo_batch(con, batch_id, expected_revision=3))
    assert (status, code) == (409, "batch_state")


def test_undo_keeps_transaction_shared_with_another_batch(path):
    first = preview(path, OUTUBRO)
    commit(path, first)
    second = preview(path, PADARIA, fmt=CSV, name="a.csv")
    commit(path, second)
    assert rows(path, second)[0]["effect"] == "vincular"
    undo(path, first)
    remaining = active(path)
    assert [t[6] for t in remaining] == ["PADARIA DO BAIRRO"]
    # Depois, desfazer o segundo lote anula o lançamento que só ele ainda observava.
    undo(path, second)
    assert active(path) == []


def test_undo_does_not_void_a_manual_transaction_the_batch_only_linked(path):
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents,"
            " kind, description_original, description_normalized, review_state, source,"
            " content_key) VALUES (1, '2026-10-21', '2026-10', -4599, 'despesa',"
            " 'PADARIA DO BAIRRO', 'PADARIA DO BAIRRO', 'revisado', 'manual', ?)",
            (content_key(account_id=1, row=parse_lines(PADARIA, "x").rows[0]),),
        )
    batch_id = preview(path, PADARIA, fmt=CSV, name="a.csv")
    assert rows(path, batch_id)[0]["decision"] == "revisar"
    assert error(lambda: commit(path, batch_id))[:2] == (409, "rows_pending")
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(con, batch_id, 1, decision="duplicata", expected_revision=1)
    commit(path, batch_id)
    undo(path, batch_id)
    assert len(active(path)) == 1


def test_undo_restores_altered_fields_only_while_revision_matches(path):
    commit(path, preview(path, PADARIA, fmt=CSV, name="a.csv"))
    batch_id = preview(path, b"2026-10-21;-4599;PADARIA DO BAIRRO;F9\n")
    commit(path, batch_id)
    assert active(path)[0][9:11] == ("ofx:077", "F9")
    undo(path, batch_id)
    assert active(path)[0][9:11] == ("csv:077", None)


def test_undo_with_later_edit_is_refused_with_explanation(path):
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "UPDATE [transaction] SET review_state = 'revisado', revision = revision + 1"
            " WHERE id = 2"
        )
    with closing(get_conn(path)) as con:
        preview_result = batches.undo_preview(con, batch_id)
        assert preview_result.can_undo is False
        assert preview_result.edited_count == 1
        status, code, message = error(
            lambda: batches.undo_batch(con, batch_id, expected_revision=2)
        )
    assert (status, code) == (409, "undo_dependency")
    assert "1 lançamento editado" in message
    assert len(active(path)) == 3


def test_undo_with_closed_month_is_refused(path):
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    with closing(get_conn(path)) as con, con:
        con.execute("INSERT INTO month_close(month,state) VALUES ('2026-10', 'fechado')")
    with closing(get_conn(path)) as con:
        assert batches.undo_preview(con, batch_id).closed_months == ["2026-10"]
        status, code, message = error(
            lambda: batches.undo_batch(con, batch_id, expected_revision=2)
        )
    assert (status, code) == (409, "undo_dependency")
    assert "mês fechado" in message
    assert len(active(path)) == 3


def test_undo_with_dependent_transfer_is_refused(path):
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO transfer(from_account_id, to_account_id, amount_cents,"
            " out_transaction_id, kind, state) VALUES (1, 2, 10915, 1, 'propria', 'proposta')"
        )
    with closing(get_conn(path)) as con:
        assert batches.undo_preview(con, batch_id).dependent_count == 1
        status, code, _ = error(lambda: batches.undo_batch(con, batch_id, expected_revision=2))
    assert (status, code) == (409, "undo_dependency")


def test_undo_preview_changes_nothing(path):
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    before = active(path)
    with closing(get_conn(path)) as con:
        result = batches.undo_preview(con, batch_id)
        batch = batches.get_batch(con, batch_id)
    assert result.can_undo is True
    assert result.void_count == 3
    assert batch.state == "committed"
    assert active(path) == before


def test_reimport_after_undo_creates_the_transactions_again(path):
    first = preview(path, OUTUBRO)
    commit(path, first)
    undo(path, first)
    second = preview(path, OUTUBRO)
    assert second != first
    assert [r["decision"] for r in rows(path, second)] == ["nova"] * 3
    commit(path, second)
    assert len(active(path)) == 3


def test_discard_preview_removes_rows_and_upload(path):
    batch_id = preview(path, OUTUBRO)
    with closing(get_conn(path)) as con, write_tx(con):
        batches.discard_preview(con, batch_id)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT COUNT(*) FROM import_batch").fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM import_row").fetchone()[0] == 0
        assert con.execute("SELECT COUNT(*) FROM import_upload").fetchone()[0] == 0
    # Sem job e em outra conexão, o mesmo arquivo também precisa de identidade nova.
    assert preview(path, OUTUBRO) > batch_id


@pytest.mark.parametrize("late_error", [False, True])
def test_late_reader_preserves_decision_on_already_completed_retry(path, monkeypatch, late_error):
    reader = READERS[OFX]

    def delayed(content):
        # Uma segunda conexão retomou a leitura e o usuário já revisou uma linha.
        monkeypatch.setitem(READERS, OFX, reader)
        batch_id = preview(path, content)
        with closing(get_conn(path)) as con, write_tx(con):
            batches.decide_row(con, batch_id, 1, decision="distinta", expected_revision=1)
        if late_error:
            raise ReaderError("corrompido")
        return reader(content)

    monkeypatch.setitem(READERS, OFX, delayed)
    batch_id = preview(path, PADARIA)
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, batch_id)
    assert (batch.state, batch.revision) == ("preview", 2)
    assert rows(path, batch_id)[0]["decided_by"] == "usuario"


def test_discard_is_only_for_previews(path):
    batch_id = preview(path, OUTUBRO)
    commit(path, batch_id)
    with closing(get_conn(path)) as con:
        status, code, _ = error(lambda: batches.discard_preview(con, batch_id))
    assert (status, code) == (409, "batch_state")


# Lote de mês inteiro (ADR-11 item 10)


def test_whole_month_batch_replaces_previous_batch_of_the_same_month(path, monkeypatch):
    monkeypatch.setitem(
        READERS, CSV, lambda data: parse_lines(data, "b3:consolidado", period_key="2026-09")
    )
    first = preview(
        path,
        b"2026-09-30;-100000;CDB INTER\n2026-09-30;-50000;TESOURO SELIC\n",
        fmt=CSV,
        name="set.csv",
    )
    commit(path, first)
    second = preview(
        path,
        b"2026-09-30;-100000;CDB INTER\n2026-09-30;-50000;TESOURO SELIC\n2026-09-30;-20000;ITSA4\n",
        fmt=CSV,
        name="set-v2.csv",
    )
    assert [r["decision"] for r in rows(path, second)] == ["nova"] * 3
    commit(path, second)
    assert [t[6] for t in active(path)] == ["CDB INTER", "TESOURO SELIC", "ITSA4"]
    with closing(get_conn(path)) as con:
        assert batches.get_batch(con, first).state == "undone"


# Falhas e log


def test_reader_error_marks_batch_failed_with_code_and_logs_nothing_sensitive(path, caplog):
    def broken(data):
        raise ReaderError("corrompido", "detalhe-sintetico-confidencial STEAMGAMES 109,15")

    with caplog.at_level(logging.INFO), closing(get_conn(path)) as con, write_tx(con):
        created = batches.create_preview(
            con, account_id=1, fmt=OFX, display_name="quebrado.ofx", content=b"x"
        )
    READERS[OFX] = broken
    batches.parse_batch(path, created.batch_id)
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, created.batch_id)
    assert (batch.state, batch.error_code) == ("failed", "corrompido")
    assert "detalhe-sintetico-confidencial" not in caplog.text
    assert "STEAMGAMES" not in caplog.text and "109,15" not in caplog.text


def test_unexpected_reader_exception_is_a_failed_batch_without_payload_in_log(path, caplog):
    def explode(data):
        raise ValueError(data.decode("utf-8"))

    READERS[OFX] = explode
    with caplog.at_level(logging.INFO), closing(get_conn(path)) as con, write_tx(con):
        created = batches.create_preview(
            con, account_id=1, fmt=OFX, display_name="e.ofx", content=OUTUBRO
        )
    batches.parse_batch(path, created.batch_id)
    with closing(get_conn(path)) as con:
        batch = batches.get_batch(con, created.batch_id)
    assert (batch.state, batch.error_code) == ("failed", "reader_failed")
    assert "STEAMGAMES" not in caplog.text and "10915" not in caplog.text


def test_commit_and_undo_log_only_ids_and_counts(path, caplog):
    with caplog.at_level(logging.INFO):
        batch_id = preview(path, OUTUBRO)
        commit(path, batch_id)
        undo(path, batch_id)
    assert any(record.name.startswith("app.services.imports") for record in caplog.records)
    for secret in ("STEAMGAMES", "PADARIA", "SALARIO", "10915", "4599", "350000"):
        assert secret not in caplog.text


def test_format_without_reader_is_refused(path, monkeypatch):
    monkeypatch.delitem(READERS, Source.pdf)
    with closing(get_conn(path)) as con:
        status, code, _ = error(
            lambda: batches.create_preview(
                con, account_id=1, fmt=Source.pdf, display_name="f.pdf", content=b"%PDF"
            )
        )
    assert (status, code) == (400, "format_unsupported")


def test_unknown_account_is_refused(path):
    with closing(get_conn(path)) as con:
        status, code, _ = error(
            lambda: batches.create_preview(
                con, account_id=9, fmt=OFX, display_name="f.ofx", content=OUTUBRO
            )
        )
    assert (status, code) == (422, "account_unknown")


@pytest.mark.parametrize("reverse", [False, True])
@pytest.mark.parametrize("second_fitid", ["F2", None])
def test_fitid_and_content_matches_never_consume_one_transaction_twice(path, reverse, second_fitid):
    first = b"2026-10-10;-500;CAFE;F1\n"
    second = f"2026-10-10;-500;CAFE{';' + second_fitid if second_fitid else ''}\n".encode()
    commit(path, preview(path, first))
    batch_id = preview(path, first + second if reverse else second + first)
    decisions = {r["fitid"]: (r["decision"], r["transaction_id"]) for r in rows(path, batch_id)}
    assert decisions == {"F1": ("duplicata", 1), second_fitid: ("revisar", None)}
    assert error(lambda: commit(path, batch_id))[:2] == (409, "rows_pending")
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(
            con, batch_id, 2 if reverse else 1, decision="distinta", expected_revision=1
        )
    commit(path, batch_id)
    assert len(active(path)) == 2
    assert {r[10] for r in active(path)} == {"F1", second_fitid}


def test_commit_check_violation_is_validation_not_stale_preview(path):
    batch_id = preview(path, OUTUBRO)
    with closing(get_conn(path)) as con, con:
        con.execute(
            "UPDATE import_row SET amount_cents=0 WHERE batch_id=? AND row_number=2", (batch_id,)
        )
    assert error(lambda: commit(path, batch_id))[:2] == (422, "row_invalid")
    assert active(path) == []


@pytest.mark.parametrize("alter", [False, True])
def test_commit_fitid_collision_is_stale_preview_and_rolls_back(path, alter):
    if alter:
        commit(path, preview(path, PADARIA, fmt=CSV))
    batch_id = preview(path, b"2026-10-21;-4599;PADARIA DO BAIRRO;F9\n")
    commit(path, preview(path, b"2026-10-01;-500;CAFE;F9\n"))
    before = active(path)
    assert error(lambda: commit(path, batch_id))[:2] == (409, "preview_stale")
    assert active(path) == before


@pytest.mark.parametrize("second_amount, decision", [(-500, "revisar"), (-600, "conflito")])
def test_repeated_fitid_is_reviewable_and_distinct_keeps_both_rows(path, second_amount, decision):
    batch_id = preview(
        path, f"2026-10-10;-500;CAFE;F1\n2026-10-10;{second_amount};CAFE;F1\n".encode()
    )
    first, second = rows(path, batch_id)
    assert first["decision"] == "nova"
    assert second["decision"] == decision
    assert second["error_code"] == "fitid_repeated"
    assert error(lambda: commit(path, batch_id))[:2] == (409, "rows_pending")
    with closing(get_conn(path)) as con, write_tx(con):
        batches.decide_row(con, batch_id, 2, decision="distinta", expected_revision=1)
    commit(path, batch_id)
    assert [r[10] for r in active(path)] == ["F1", None]
    assert [r[4] for r in active(path)] == [-500, second_amount]


@pytest.mark.parametrize("edit_at", [None, "before", "after"])
def test_creator_undo_after_restoration_preserves_only_real_edits(path, edit_at):
    creator = preview(path, PADARIA, fmt=CSV)
    commit(path, creator)
    if edit_at == "before":
        with closing(get_conn(path)) as con, con:
            con.execute("UPDATE [transaction] SET review_state='revisado', revision=revision+1")
    # Duas alterações desfeitas também precisam formar uma sequência sem edições intermediárias.
    for fitid in ("F9", "F10"):
        dependent = preview(path, f"2026-10-21;-4599;PADARIA DO BAIRRO;{fitid}\n".encode())
        commit(path, dependent)
        undo(path, dependent)
    if edit_at == "after":
        with closing(get_conn(path)) as con, con:
            con.execute("UPDATE [transaction] SET review_state='revisado', revision=revision+1")
    with closing(get_conn(path)) as con:
        plan = batches.undo_preview(con, creator)
    assert plan.can_undo is (edit_at is None)
    if edit_at:
        assert plan.edited_count == 1
        assert error(lambda: undo(path, creator))[:2] == (409, "undo_dependency")
        assert len(active(path)) == 1
    else:
        undo(path, creator)
        assert active(path) == []


@pytest.mark.parametrize(
    "amount, kind, month, code",
    [
        (0, None, None, "amount_zero"),
        (-500, None, "2026-13", "competence_invalid"),
    ],
)
def test_invalid_row_is_flagged_in_preview_and_cannot_be_approved(
    path, monkeypatch, amount, kind, month, code
):
    valid = parse_lines(PADARIA, "x").rows[0]
    document = ParsedDocument(
        rows=[replace(valid, amount_cents=amount, kind=kind), valid],
        namespace="csv:077",
        parser_version="fake-1",
        competence_month=month,
    )
    monkeypatch.setitem(READERS, CSV, lambda data: document)
    batch_id = preview(path, b"invalid-row", fmt=CSV)
    invalid = rows(path, batch_id)[0]
    assert (invalid["decision"], invalid["effect"], invalid["error_code"]) == (
        "revisar",
        None,
        code,
    )
    if month is None:
        assert rows(path, batch_id)[1]["error_code"] is None
    with closing(get_conn(path)) as con:
        shown = batches.list_rows(con, batch_id, limit=10, offset=0)
        assert shown.rows[0].error_code == code
        assert error(
            lambda: batches.decide_row(con, batch_id, 1, decision="distinta", expected_revision=1)
        )[:2] == (422, "row_invalid")
    assert error(lambda: commit(path, batch_id))[:2] == (409, "rows_pending")
    assert active(path) == []
