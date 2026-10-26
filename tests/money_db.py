"""Aplica a fundação e a migração pendente de dinheiro num banco descartável.

O número definitivo da migração é dado pelo orquestrador no merge (05 §7); aqui ela
entra como versão 2 só para os testes do WP 1.1.
"""

from pathlib import Path

from app import db

ROOT = Path(__file__).resolve().parents[1]
PENDING = ROOT / "app" / "migrations" / "pending"


def money_migrations() -> list[tuple[int, str]]:
    return [
        (1, (PENDING / "foundation.sql").read_text(encoding="utf-8")),
        (2, (PENDING / "money.sql").read_text(encoding="utf-8")),
    ]


def init_money_db(path: Path) -> None:
    db.init_db(path, migrations=money_migrations())
