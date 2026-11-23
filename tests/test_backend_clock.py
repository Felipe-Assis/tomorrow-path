import ast
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def clock_calls(source: str) -> list[int]:
    """Linhas com now/today/utcnow sobre datetime ou date, inclusive por apelido."""
    tree = ast.parse(source)
    classes = {"datetime", "date"}
    modules = {"datetime"}
    for node in ast.walk(tree):
        if isinstance(node, ast.ImportFrom) and node.module == "datetime":
            classes |= {a.asname or a.name for a in node.names if a.name in ("datetime", "date")}
        elif isinstance(node, ast.Import):
            modules |= {a.asname or a.name for a in node.names if a.name == "datetime"}
    calls = []
    for node in ast.walk(tree):
        if not (
            isinstance(node, ast.Call)
            and isinstance(node.func, ast.Attribute)
            and node.func.attr in ("now", "today", "utcnow")
        ):
            continue
        owner = node.func.value
        if (isinstance(owner, ast.Name) and owner.id in classes) or (
            isinstance(owner, ast.Attribute)
            and owner.attr in ("datetime", "date")
            and isinstance(owner.value, ast.Name)
            and owner.value.id in modules
        ):
            calls.append(node.lineno)
    return sorted(calls)


def test_clock_guard_catches_today_utcnow_and_aliases():
    source = "\n".join(
        [
            "import datetime as dt",
            "from datetime import date as Dia, datetime as Instante",
            "from datetime import date, datetime",
            "datetime.today()",
            "datetime.utcnow()",
            "date.today()",
            "Dia.today()",
            "Instante.now()",
            "dt.datetime.utcnow()",
            "dt.date.today()",
            "calendar.today()",
            "store.now()",
        ]
    )
    assert clock_calls(source) == [4, 5, 6, 7, 8, 9, 10]


def test_backend_uses_one_clock():
    allowed = {"core/clock.py"}
    found = []
    for folder in ("app", "core", "mcp_server"):
        for path in (ROOT / folder).rglob("*.py"):
            name = path.relative_to(ROOT).as_posix()
            if name not in allowed and clock_calls(path.read_text(encoding="utf-8")):
                found.append(name)
    assert found == []
