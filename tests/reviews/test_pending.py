from datetime import datetime
from zoneinfo import ZoneInfo

from core.reviews.pending import Attempt, pending_reviews

TZ = ZoneInfo("America/Sao_Paulo")


def at(day, hour=8):
    return datetime.fromisoformat(f"{day}T{hour:02}:00:00").replace(tzinfo=TZ)


def test_sunday_boundary_and_only_latest_period():
    before = pending_reviews(at("2026-10-25", 7))
    after = pending_reviews(at("2026-10-25"))
    assert [(p.kind, p.period) for p in before] == [("semana", "2026-10-12"), ("mes", "2026-09")]
    assert [(p.kind, p.period) for p in after] == [("semana", "2026-10-19"), ("mes", "2026-09")]
    assert pending_reviews(at("2026-10-28"))[0].period == "2026-10-19"


def test_week_then_month_on_same_day_and_month_before_eight():
    assert [p.period for p in pending_reviews(at("2026-11-01"))] == ["2026-10-26", "2026-10"]
    assert pending_reviews(at("2026-11-01", 7))[-1].period == "2026-09"


def test_existing_file_and_manual_week_completion_skip():
    assert (
        pending_reviews(at("2026-11-01"), existing={"mes:2026-10"}, finished_weeks={"2026-10-26"})
        == []
    )


def test_three_failures_and_hour_cooldown_allow_manual_retry():
    now = at("2026-11-01", 10)
    attempts = {
        "semana:2026-10-26": Attempt(3, at("2026-11-01", 8)),
        "mes:2026-10": Attempt(1, now),
    }
    assert pending_reviews(now, attempts=attempts) == []
    assert len(pending_reviews(now, attempts=attempts, manual=True)) == 2


def test_timezone_is_sao_paulo_even_with_utc_clock():
    from datetime import UTC

    now = datetime(2026, 10, 25, 10, tzinfo=UTC)
    assert pending_reviews(now)[0].period == "2026-10-12"


def test_imported_invoice_is_pending_until_a_file_exists():
    now = at("2026-11-03", 10)
    base = pending_reviews(now, imported_invoices=["7"])
    assert [(p.kind, p.period) for p in base][-1] == ("fatura", "7")
    assert base[-1].filename == "revisao-fatura-7.json"
    assert pending_reviews(now, imported_invoices=["7"], existing={"fatura:7"})[-1].kind != "fatura"


def test_invoice_shares_attempt_limits_and_manual_retry():
    now = at("2026-11-03", 10)
    exhausted = {"fatura:7": Attempt(3, at("2026-11-03", 8))}
    recent = {"fatura:7": Attempt(1, now)}
    for attempts in (exhausted, recent):
        auto = pending_reviews(now, imported_invoices=["7"], attempts=attempts)
        assert "fatura:7" not in [p.key for p in auto]
        manual = pending_reviews(now, imported_invoices=["7"], attempts=attempts, manual=True)
        assert "fatura:7" in [p.key for p in manual]


def test_no_invoice_means_week_and_month_only():
    assert [p.kind for p in pending_reviews(at("2026-11-03"))] == ["semana", "mes"]
