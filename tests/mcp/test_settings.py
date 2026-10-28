"""Opt-in e retenção do MCP, apenas arquivos e banco descartáveis."""

from datetime import date

from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


def test_opt_in_revision_and_configuration(client):
    current = client.get("/api/settings").json()
    assert current["mcp_enabled"] is False
    assert "tomorrowpath-mcp" in current["mcp_command"]
    assert "<repo>" not in current["mcp_command"]
    body = {"expected_revision": current["revision"], "mcp_enabled": True}
    assert client.patch("/api/settings", headers=HEADERS, json=body).json()["mcp_enabled"]
    assert client.patch("/api/settings", headers=HEADERS, json=body).status_code == 409


def test_cleanup_only_old_mcp_logs_in_directory(tmp_path):
    from mcp_server.audit import cleanup_logs

    logs = tmp_path / "logs"
    logs.mkdir()
    old = logs / "mcp-2025-09.jsonl"
    current = logs / "mcp-2025-10.jsonl"
    unrelated = logs / "other-2025-01.jsonl"
    invalid = logs / "mcp-2025-99.jsonl"
    outside = tmp_path / "mcp-2025-01.jsonl"
    nested = logs / "nested"
    nested.mkdir()
    nested_old = nested / "mcp-2025-01.jsonl"
    for path in (old, current, unrelated, invalid, outside, nested_old):
        path.write_text("synthetic", encoding="utf-8")
    cleanup_logs(logs, date(2026, 10, 28))
    assert not old.exists()
    assert all(path.exists() for path in (current, unrelated, invalid, outside, nested_old))
