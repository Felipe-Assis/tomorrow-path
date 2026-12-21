"""Repetidos e importações em sequência: nenhuma compra some sem aviso. Dados fictícios."""

import json
import random
import shutil
from contextlib import closing

import pytest
from fastapi import HTTPException

from app.db import _MIGRATIONS, get_conn, init_db, write_tx
from app.models.money import TransactionIn
from app.models.money_duplicates import DuplicateDecisionIn
from app.services.imports import batches
from app.services.imports.readers import READERS
from app.services.money import duplicates
from app.services.money.transactions import create_transaction
from tests.test_imports_migration import SQL_ACCOUNT
from tests.test_imports_service import CSV, OFX, commit, error, parse_lines, preview, undo
from tests.test_imports_service import path as imports_path

path = imports_path
STATEMENT = b"#outra fonte\n"
OFX_LINE = b"2026-10-21;-4590;PAG*PADARIA EXEMPLO;F1\n"
CSV_LINE = b"2026-10-21;-4590;PADARIA EXEMPLO\n"


def other(number):
    """Uma linha qualquer, para que arquivos com a mesma compra sejam arquivos diferentes."""
    return f"2026-10-{10 + number};-{number};OUTRA LOJA {number}\n".encode()


def read_two_sources(monkeypatch, period_key=None):
    """Arquivo que começa com STATEMENT vem de outra fonte, como a fatura do mês inteiro."""

    def read(data):
        if data.startswith(STATEMENT):
            return parse_lines(data[len(STATEMENT) :], "ofx:fatura", period_key=period_key)
        return parse_lines(data, "ofx:077")

    monkeypatch.setitem(READERS, OFX, read)


def manual(path, day=20):
    body = TransactionIn.model_validate(
        {
            "account_id": 1,
            "posted_on": f"2026-10-{day}",
            "amount_cents": -4590,
            "kind": "despesa",
            "description": "Padaria Exemplo",
        }
    )
    with closing(get_conn(path)) as con, write_tx(con):
        create_transaction(con, body)


def query(path, sql, *params):
    with closing(get_conn(path)) as con:
        return [dict(row) for row in con.execute(sql, params)]


def purchases(path):
    """Cópias ativas da compra."""
    return [
        row["id"]
        for row in query(
            path,
            "SELECT id FROM [transaction] WHERE amount_cents = -4590 AND voided_at IS NULL"
            " ORDER BY id",
        )
    ]


def listed(path):
    with closing(get_conn(path)) as con:
        return duplicates.list_duplicates(con, 50, 0)


def same(path, keep, void):
    with closing(get_conn(path)) as con, write_tx(con):
        items = [
            {
                "transaction_id": key,
                "expected_revision": con.execute(
                    "SELECT revision FROM [transaction] WHERE id = ?", (key,)
                ).fetchone()[0],
            }
            for key in (keep, void)
        ]
        body = DuplicateDecisionIn.model_validate({"items": items, "keep_id": keep})
        return duplicates.decide(con, body).id


def undo_decision(path, decision_id):
    with closing(get_conn(path)) as con, write_tx(con):
        duplicates.undo(con, decision_id)


def linked(path, batch, number=1):
    (row,) = query(
        path,
        "SELECT transaction_id FROM import_row WHERE batch_id = ? AND row_number = ?",
        batch,
        number,
    )
    return row["transaction_id"]


def test_undone_decision_gives_back_the_rows_that_came_through_the_voided_one(path):
    manual(path)
    first = preview(path, OFX_LINE)
    commit(path, first)
    decision = same(path, 1, 2)
    second = preview(path, OFX_LINE + other(1))
    commit(path, second)
    assert linked(path, second) == 1
    undo_decision(path, decision)
    assert linked(path, second) == 2
    # O lote 2 segue aplicado e lista a compra: desfazer o 1 não a leva.
    undo(path, first)
    assert purchases(path) == [1, 2]
    undo(path, second)
    assert purchases(path) == [1]


def test_oldest_active_import_becomes_primary_origin_after_undo(tmp_path, monkeypatch):
    path = tmp_path / "origins.db"
    init_db(path, migrations=[(n, p.read_text("utf-8")) for n, p in _MIGRATIONS if n <= 52])
    with closing(get_conn(path)) as con, con:
        con.execute(SQL_ACCOUNT)
    init_db(path)
    read_two_sources(monkeypatch)

    # Reserve a prévia mais antiga antes de outro arquivo criar o lançamento.
    with closing(get_conn(path)) as con, write_tx(con):
        oldest = batches.create_preview(
            con, account_id=1, fmt=OFX, display_name="primeiro.ofx", content=OFX_LINE + other(1)
        ).batch_id
    creator = preview(path, OFX_LINE)
    commit(path, creator)
    batches.parse_batch(path, oldest)
    commit(path, oldest)
    newest = preview(path, OFX_LINE + other(2))
    commit(path, newest)
    assert newest < creator < oldest < 0

    with closing(get_conn(path)) as con:
        entry = next(item for item in duplicates._entries(con) if item.amount_cents == -4590)
        assert entry.origins[0] == f"lote:{creator}"
    undo(path, creator)
    with closing(get_conn(path)) as con:
        entry = next(item for item in duplicates._entries(con) if item.amount_cents == -4590)
        assert entry.origins == (f"lote:{oldest}", f"lote:{newest}")


def test_rows_of_the_kept_one_stay_with_it(path):
    commit(path, preview(path, OFX_LINE))
    commit(path, preview(path, CSV_LINE, fmt=CSV))
    decision = same(path, 1, 2)
    ofx = preview(path, OFX_LINE + other(1))
    commit(path, ofx)
    csv = preview(path, CSV_LINE + other(2), fmt=CSV)
    commit(path, csv)
    assert (linked(path, ofx), linked(path, csv)) == (1, 1)
    undo_decision(path, decision)
    assert (linked(path, ofx), linked(path, csv)) == (1, 2)


def test_bank_id_written_through_the_voided_one_goes_back_with_it(path):
    manual(path)
    line = OFX_LINE.replace(b"PAG*", b"")
    first = preview(path, CSV_LINE, fmt=CSV)
    commit_with_answer(path, first, "distinta")
    decision = same(path, 1, 2)
    second = preview(path, line)
    commit(path, second)
    third = preview(path, line + other(1))
    commit_with_answer(path, third, "duplicata")
    fitids = "SELECT fitid FROM [transaction] ORDER BY id LIMIT 2"
    assert [row["fitid"] for row in query(path, fitids)] == ["F1", None]
    undo_decision(path, decision)
    assert [row["fitid"] for row in query(path, fitids)] == [None, "F1"]
    assert (linked(path, second), linked(path, third)) == (2, 2)
    for batch in (third, second, first):
        assert undo(path, batch).state == "undone"
    assert purchases(path) == [1]
    assert query(path, "SELECT revision FROM [transaction] WHERE id = 1")[0]["revision"] == 1


def test_second_equal_line_goes_back_to_the_restored_one(path):
    first = preview(path, CSV_LINE * 2, fmt=CSV)
    commit(path, first)
    decision = same(path, 1, 2)
    second = preview(path, CSV_LINE * 2 + other(1), fmt=CSV)
    commit_with_answer(path, second, "duplicata")
    undo_decision(path, decision)
    assert sorted(linked(path, second, number) for number in (1, 2)) == [1, 2]
    undo(path, first)
    assert purchases(path) == [1, 2]


@pytest.mark.parametrize("keep", [1, 2])
def test_file_that_repeats_both_still_holds_both_after_the_undo(path, keep):
    lines = CSV_LINE + CSV_LINE.replace(b"-21;", b"-22;")
    first = preview(path, lines, fmt=CSV)
    commit(path, first)
    decision = same(path, keep, 3 - keep)
    second = preview(path, lines + other(1), fmt=CSV)
    commit_with_answer(path, second, "duplicata")
    undo(path, first)
    undo_decision(path, decision)
    assert [linked(path, second, number) for number in (1, 2)] == [1, 2]
    third = preview(path, lines + other(2), fmt=CSV)
    commit(path, third)
    undo(path, third)
    assert purchases(path) == [1, 2]
    undo(path, second)
    assert purchases(path) == []


def test_decision_stays_while_a_file_still_brings_the_voided_one(path):
    manual(path)
    first = preview(path, OFX_LINE)
    commit(path, first)
    decision = same(path, 1, 2)
    commit(path, preview(path, OFX_LINE + other(1)))
    undo(path, first)
    assert listed(path).decided[0].ended is False
    undo_decision(path, decision)
    assert purchases(path) == [1, 2]


def test_preview_read_before_the_decision_was_undone_is_refused(path):
    manual(path)
    commit(path, preview(path, OFX_LINE))
    decision = same(path, 1, 2)
    batch = preview(path, OFX_LINE + other(1))
    undo_decision(path, decision)
    assert error(lambda: commit(path, batch))[:2] == (409, "preview_stale")


@pytest.mark.parametrize("pdf_day,ofx_day", [(10, 11), (24, 26)])
def test_other_source_with_another_date_is_suggested(path, monkeypatch, pdf_day, ofx_day):
    read_two_sources(monkeypatch)
    commit(path, preview(path, STATEMENT + CSV_LINE.replace(b"-21;", b"-%d;" % pdf_day)))
    commit(path, preview(path, OFX_LINE.replace(b"-21;", b"-%d;" % ofx_day)))
    assert [pair.level for pair in listed(path).items] == ["provavel"]


def commit_with_answer(path, batch, answer):
    """Responde às linhas em aberto; se o lançamento já foi usado, a linha é outra compra."""
    open_rows = query(
        path,
        "SELECT row_number, candidates_json FROM import_row WHERE batch_id = ?"
        " AND decision IN ('revisar', 'conflito')",
        batch,
    )
    for row in open_rows:
        with closing(get_conn(path)) as con, write_tx(con):
            batches.decide_row(
                con,
                batch,
                row["row_number"],
                decision=answer,
                transaction_id=json.loads(row["candidates_json"])[0]["transaction_id"],
                expected_revision=batches.get_batch(con, batch).revision,
            )
    commit(path, batch)


# Sequências com semente fixa

SEQUENCES = 12
# O começo segue a ordem em que uma compra já sumiu; o resto é sorteado.
OPENING = ["importar", "anular", "importar", "desfazer decisão", "desfazer lote"]

FILES = [
    (OFX, OFX_LINE),
    (OFX, OFX_LINE + other(1)),
    (CSV, CSV_LINE),
    (CSV, CSV_LINE + other(2)),
    (OFX, STATEMENT + CSV_LINE.replace(b"-21;", b"-22;")),
    (OFX, STATEMENT + CSV_LINE.replace(b"-21;", b"-22;") + other(3)),
]


def check(path, steps):
    copies = purchases(path)
    assert copies, steps
    # Cada linha aplicada tem o lançamento com o conteúdo dela, ativo ou anulado por quem ficou.
    # A resposta da pessoa na prévia pode ligar a um conteúdo diferente.
    orphans = query(
        path,
        "SELECT r.batch_id FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
        " WHERE b.state = 'committed' AND r.decided_by = 'auto' AND NOT EXISTS ("
        " SELECT 1 FROM [transaction] t WHERE t.content_key = r.content_key"
        " AND (t.voided_at IS NULL OR EXISTS (SELECT 1 FROM duplicate_decision d"
        " JOIN [transaction] k ON k.id = d.kept_id WHERE d.voided_id = t.id"
        " AND d.ended_at IS NULL AND k.voided_at IS NULL)))",
    )
    assert orphans == [], steps
    if len(copies) > 1:
        with closing(get_conn(path)) as con:
            known = duplicates.decided_pairs(con)
        known |= {(p.first.transaction.id, p.second.transaction.id) for p in listed(path).items}
        unseen = [key for key in copies if not any(key in pair for pair in known)]
        assert unseen == [], steps


def step(path, rng, steps, wanted):
    batch_ids = [
        row["id"] for row in query(path, "SELECT id FROM import_batch WHERE state = 'committed'")
    ]
    view = listed(path)
    options = ["importar"] * 2
    options += ["desfazer lote"] * bool(batch_ids) + ["desfazer decisão"] * bool(view.decided)
    options += ["anular"] * 2 * bool(view.items)
    action = wanted if wanted in options else rng.choice(options)
    if action == "importar":
        number = rng.randrange(len(FILES))
        answer = rng.choice(["duplicata", "duplicata", "distinta"])
        steps.append((action, number, answer))
        fmt, content = FILES[number]
        batch = preview(path, content, fmt=fmt)
        commit_with_answer(path, batch, answer)
    elif action == "desfazer lote":
        steps.append((action, batch := rng.choice(batch_ids)))
        undo(path, batch)
    elif action == "desfazer decisão":
        steps.append((action, decision := rng.choice(view.decided).id))
        undo_decision(path, decision)
    else:
        pair = rng.choice(view.items)
        ids = [pair.first.transaction.id, pair.second.transaction.id]
        rng.shuffle(ids)
        steps.append((action, *ids))
        same(path, *ids)


def test_sequences_never_lose_a_purchase(path, monkeypatch, tmp_path):
    # A fatura troca o arquivo anterior do mesmo mês.
    read_two_sources(monkeypatch, period_key="2026-10")
    manual(path)
    with closing(get_conn(path)) as con:
        con.execute("PRAGMA wal_checkpoint(TRUNCATE)")
    rng = random.Random(1)
    for number in range(SEQUENCES):
        copy = tmp_path / f"sequencia-{number}.db"
        shutil.copy(path, copy)
        steps: list[tuple] = []
        for wanted in [*OPENING, *[None] * 5]:
            try:
                step(copy, rng, steps, wanted)
            except HTTPException as refused:
                # Recusa com explicação não muda nada e não some com compra.
                assert refused.status_code == 409, steps
            check(copy, steps)
