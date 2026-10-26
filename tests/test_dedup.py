"""Deduplicação em duas etapas (ADR-05; 03 §4.1 "Deduplicação"), função pura em core."""

from datetime import date

import pytest

from core.imports.dedup import Candidate, Decision, Existing, MatchKind, decide
from core.imports.normalized import NormalizedRow, content_key, normalize_description
from core.money.types import Source

ACCOUNT = 1
NS = "ofx:077"


def row(desc="PADARIA DO BAIRRO", amount=-1000, day=20, fitid=None, parcela=None):
    number, total = parcela or (None, None)
    return NormalizedRow(
        posted_on=date(2026, 10, day),
        amount_cents=amount,
        description_original=desc,
        description_normalized=normalize_description(desc),
        fitid=fitid,
        installment_number=number,
        installment_total=total,
    )


def existing(identifier, source_row, fitid=None, namespace=None):
    return Existing(
        id=identifier,
        posted_on=source_row.posted_on,
        amount_cents=source_row.amount_cents,
        description_normalized=source_row.description_normalized,
        content_key=content_key(account_id=ACCOUNT, row=source_row),
        source=Source.ofx,
        fitid=fitid,
        external_namespace=namespace,
    )


def test_new_row_without_candidates_is_created():
    verdict = decide(row(), account_id=ACCOUNT, namespace=NS, existing=[], consumed=set())
    assert verdict.decision is Decision.nova
    assert verdict.candidates == ()
    assert verdict.linked_id is None


def test_same_fitid_and_same_content_is_a_duplicate_linked_to_the_transaction():
    base = row(fitid="F1")
    verdict = decide(
        base,
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(7, base, fitid="F1", namespace=NS)],
        consumed=set(),
    )
    assert verdict.decision is Decision.duplicata
    assert verdict.linked_id == 7
    assert verdict.candidates == (Candidate(7, MatchKind.fitid),)


def test_same_fitid_with_different_content_is_a_conflict_and_links_nothing():
    verdict = decide(
        row(amount=-1500, fitid="F1"),
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(7, row(fitid="F1"), fitid="F1", namespace=NS)],
        consumed=set(),
    )
    assert verdict.decision is Decision.conflito
    assert verdict.linked_id is None
    assert verdict.candidates == (Candidate(7, MatchKind.fitid),)


def test_fitid_from_another_namespace_is_not_a_fitid_match():
    base = row(fitid="F1")
    verdict = decide(
        base,
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(7, base, fitid="F1", namespace="csv:077")],
        consumed=set(),
    )
    # Mesmo conteúdo em documento distinto: sugestão forte, ligada por conteúdo, não por FITID.
    assert verdict.decision is Decision.duplicata
    assert verdict.candidates == (Candidate(7, MatchKind.conteudo),)


def test_same_content_key_from_another_document_is_linked_as_duplicate():
    base = row()
    verdict = decide(
        base, account_id=ACCOUNT, namespace="csv:077", existing=[existing(3, base)], consumed=set()
    )
    assert verdict.decision is Decision.duplicata
    assert verdict.linked_id == 3
    assert verdict.candidates == (Candidate(3, MatchKind.conteudo),)


def test_candidate_already_consumed_in_this_batch_sends_the_second_row_to_review():
    base = row()
    first = decide(
        base, account_id=ACCOUNT, namespace=NS, existing=[existing(3, base)], consumed=set()
    )
    assert first.linked_id == 3
    second = decide(
        base, account_id=ACCOUNT, namespace=NS, existing=[existing(3, base)], consumed={3}
    )
    assert second.decision is Decision.revisar
    assert second.linked_id is None
    assert second.candidates == (Candidate(3, MatchKind.conteudo),)


def test_two_identical_rows_in_the_same_file_without_existing_are_both_new():
    base = row()
    first = decide(base, account_id=ACCOUNT, namespace=NS, existing=[], consumed=set())
    second = decide(base, account_id=ACCOUNT, namespace=NS, existing=[], consumed=set())
    assert (first.decision, second.decision) == (Decision.nova, Decision.nova)


@pytest.mark.parametrize("day", [17, 23])
def test_same_amount_and_description_within_three_days_is_only_a_suggestion(day):
    verdict = decide(
        row(day=day),
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(5, row(day=20))],
        consumed=set(),
    )
    assert verdict.decision is Decision.revisar
    assert verdict.linked_id is None
    assert verdict.candidates == (Candidate(5, MatchKind.data),)


@pytest.mark.parametrize("day", [16, 24])
def test_more_than_three_days_apart_is_not_a_candidate(day):
    verdict = decide(
        row(day=day),
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(5, row(day=20))],
        consumed=set(),
    )
    assert verdict.decision is Decision.nova
    assert verdict.candidates == ()


def test_installment_identity_keeps_parcels_apart():
    first = row(desc="AMAZON PARC 01/03", parcela=(1, 3))
    verdict = decide(
        row(desc="AMAZON PARC 02/03", parcela=(2, 3)),
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(9, first)],
        consumed=set(),
    )
    assert verdict.decision is Decision.nova


def test_exact_match_wins_over_approximate_candidates():
    base = row()
    verdict = decide(
        base,
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(4, row(day=19)), existing(3, base)],
        consumed=set(),
    )
    assert verdict.decision is Decision.duplicata
    assert verdict.linked_id == 3
    assert verdict.candidates == (Candidate(3, MatchKind.conteudo), Candidate(4, MatchKind.data))


def test_fitid_match_already_consumed_requires_review():
    base = row(fitid="F1")
    verdict = decide(
        base,
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(7, base, fitid="F1", namespace=NS)],
        consumed={7},
    )
    assert verdict.decision is Decision.revisar
    assert verdict.linked_id is None


def test_different_fitid_in_same_namespace_requires_review():
    verdict = decide(
        row(fitid="F2"),
        account_id=ACCOUNT,
        namespace=NS,
        existing=[existing(7, row(), fitid="F1", namespace=NS)],
        consumed=set(),
    )
    assert verdict.decision is Decision.revisar
    assert verdict.linked_id is None
