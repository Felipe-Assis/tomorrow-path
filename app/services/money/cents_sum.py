"""Soma em SQLite com recálculo exato quando o acumulador inteiro estoura."""

import sqlite3


class _ExactSum:
    def __init__(self) -> None:
        self.total = 0

    def step(self, amount_cents: int) -> None:
        self.total += amount_cents

    def finalize(self) -> str:
        # O resultado volta ao Python mesmo quando excede a faixa inteira do SQLite.
        return str(self.total)


def query_cents_sum(
    con: sqlite3.Connection, sql: str, params: tuple[object, ...] | dict[str, object] = ()
) -> list[sqlite3.Row]:
    try:
        return con.execute(sql.format(sum_cents="SUM"), params).fetchall()
    except sqlite3.OperationalError as exc:
        if (
            str(exc) != "integer overflow"
            or getattr(exc, "sqlite_errorcode", None) != sqlite3.SQLITE_ERROR
        ):
            raise

    # Registrar uma vez por conexão evita redefinir a função com outro cursor ativo.
    if (
        con.execute(
            "SELECT 1 FROM pragma_function_list WHERE name = 'tp_exact_cents_sum' AND narg = 1"
        ).fetchone()
        is None
    ):
        # O SQLite aceita retorno em TEXT. O stub de create_aggregate só declara int.
        con.create_aggregate("tp_exact_cents_sum", 1, _ExactSum)  # type: ignore[arg-type]
    return con.execute(sql.format(sum_cents="tp_exact_cents_sum"), params).fetchall()


def read_cents_sum(value: int | str) -> int:
    return int(value) if isinstance(value, str) else value
