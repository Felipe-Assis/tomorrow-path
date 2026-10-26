"""Aplica fundação, dinheiro e a migração pendente de investimentos num banco descartável.

O número definitivo é dado pelo orquestrador no merge (05 §7); aqui ela entra como versão 3
só para os testes do WP 1.13.
"""

from pathlib import Path

from app import db
from tests.money_db import PENDING, money_migrations


def investments_migrations() -> list[tuple[int, str]]:
    return [
        *money_migrations(),
        (3, (PENDING / "investments.sql").read_text(encoding="utf-8")),
    ]


def init_investments_db(path: Path) -> None:
    db.init_db(path, migrations=investments_migrations())
