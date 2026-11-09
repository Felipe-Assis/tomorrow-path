import logging
from types import SimpleNamespace

import pytest

from app.jobs.benchmarks import DailyBenchmarks
from app.jobs.google_calendar import GoogleRuntime
from app.jobs.lastfm import DailyLastFm
from app.jobs.okx_sync import DailyOkx
from app.jobs.prices import DailyPrices


class Closing:
    """Simula `Event`: duas voltas do laço e depois o encerramento."""

    def __init__(self, turns=2):
        self.turns = turns

    def wait(self, _seconds):
        self.turns -= 1
        return self.turns < 0

    def is_set(self):
        return self.turns < 0


def build(kind):
    queue = SimpleNamespace(path="x")
    app = SimpleNamespace(state=SimpleNamespace())
    if kind == "prices":
        return DailyPrices(queue), "tick", "closed"
    if kind == "lastfm":
        return DailyLastFm(queue, lambda run: None), "tick", "closed"
    if kind == "benchmarks":
        return DailyBenchmarks(queue), "tick", "closed"
    if kind == "google":
        return GoogleRuntime(app), "enqueue_if_due", "closed"
    return DailyOkx(app), None, "stop_event"


@pytest.mark.parametrize("kind", ["prices", "lastfm", "benchmarks", "google", "okx"])
def test_background_loop_survives_one_failure(kind, monkeypatch, caplog):
    import sqlite3

    obj, method, event = build(kind)
    calls = []

    def flaky(*args, **kwargs):
        calls.append(1)
        if len(calls) == 1:
            raise sqlite3.OperationalError("database is locked")

    if kind == "okx":
        monkeypatch.setattr("app.jobs.okx_sync.enqueue_daily", flaky)
    else:
        monkeypatch.setattr(obj, method, flaky)
    setattr(obj, event, Closing())
    with caplog.at_level(logging.ERROR):
        (obj._run if kind != "okx" else obj.run)()
    assert len(calls) >= 2
    record = next(r for r in caplog.records if r.levelno == logging.ERROR)
    assert record.exception_type == "OperationalError"
    assert "locked" not in caplog.text


def test_background_loop_does_not_swallow_system_exit(monkeypatch):
    obj = DailyPrices(SimpleNamespace(path="x"))

    def stop(*args):
        raise KeyboardInterrupt

    monkeypatch.setattr(obj, "tick", stop)
    obj.closed = Closing()
    with pytest.raises(KeyboardInterrupt):
        obj._run()
