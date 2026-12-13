"""Política dos extratos de conta no lote: perfil, grupos da prévia e fatura sem detalhe."""

import sqlite3
from collections import defaultdict
from datetime import date

from app.errors import api_error
from app.models.imports import AccountStatementOut, StatementGroupOut, StatementPartyOut
from app.models.money import CategoryIn
from app.services.imports import profiles
from app.services.imports.readers import ReaderError, read_tabular
from app.services.money import fetch_one, now_iso, statement_transfers
from app.services.money.categories import create_category
from app.services.money.statement_transfers import as_payment, match_payments
from core.imports.account_statement import (
    LAYOUTS,
    NAMESPACES,
    Layout,
    classify_rows,
    statement_config,
)
from core.imports.normalized import NormalizedRow
from core.imports.statement_groups import (
    TRANSFERS,
    UNDETAILED_INVOICE,
    Choice,
    Group,
    StatementConfig,
    key_of,
    party_of,
    split_text,
)
from core.money.types import CategoryType

REFUSED = {
    "saldo_quebrado": "O saldo não fecha entre as linhas {0} e {1} do arquivo.",
    "linhas_invalidas": "Não foi possível ler a linha {0} do arquivo.",
    "arquivo_vazio": "O extrato não tem lançamentos no período.",
    "arquivo_grande_demais": "O extrato passa de 20 mil linhas. Baixe um período menor.",
}


def is_statement(batch: sqlite3.Row) -> bool:
    return bool(batch["namespace"] in NAMESPACES)


def check(content: bytes, layout: Layout) -> None:
    """Recusa dizendo a linha: o código de um lote que falhou não teria onde guardá-la."""
    try:
        read_tabular(content, StatementConfig(layout=layout.key).model_dump(mode="json"))
    except ReaderError as error:
        message = REFUSED.get(error.code, "Não foi possível ler este extrato.")
        text = message.format(*error.line_numbers, "?", "?")
        raise api_error(422, error.code, f"{text} Nada foi gravado.") from None


def prepare(con: sqlite3.Connection, account_id: int, content: bytes, layout: Layout) -> int:
    """Confere conta e arquivo antes do lote e devolve o perfil, criado no primeiro uso."""
    if not fetch_one(
        con,
        "SELECT 1 FROM account WHERE id=? AND kind='corrente' AND currency='BRL'"
        " AND archived_at IS NULL",
        account_id,
    ):
        raise api_error(
            422, "statement_account", "Escolha uma conta corrente em reais para este extrato."
        )
    check(content, layout)
    found = profiles.statement_profile(con, layout)
    if found is not None:
        return found[0].id
    # O titular é a mesma pessoa em todos os bancos: o nome já confirmado em outro extrato serve.
    others = [profiles.statement_profile(con, other) for other in LAYOUTS.values()]
    holder = next((item[1].holder_name for item in others if item and item[1].holder_name), None)
    config = StatementConfig(layout=layout.key, holder_name=holder)
    now = now_iso()
    cursor = con.execute(
        "INSERT INTO import_profile(name, header_fingerprint, mapping_json, origin, created_at,"
        " updated_at) VALUES (?, ?, ?, 'manual', ?, ?)",
        (layout.profile_name, layout.fingerprint, config.model_dump_json(), now, now),
    )
    assert cursor.lastrowid is not None
    return cursor.lastrowid


def configure(
    con: sqlite3.Connection,
    batch: sqlite3.Row,
    *,
    holder_name: str | None,
    choices: dict[str, Choice | None],
) -> None:
    """Grava no perfil o que a pessoa confirmou e leva este lote à revisão nova dele."""
    profile = profiles.get_profile(con, batch["profile_id"])
    config = _config(con, batch)
    merged = dict(config.choices)
    for party, choice in choices.items():
        if choice is None:
            merged.pop(key_of(party), None)
        else:
            merged[key_of(party)] = choice
    updated = config.model_copy(update={"holder_name": holder_name, "choices": merged})
    revision = profile.revision
    if updated != config:
        revision += 1
        con.execute(
            "UPDATE import_profile SET mapping_json=?, revision=?, updated_at=? WHERE id=?",
            (updated.model_dump_json(), revision, now_iso(), profile.id),
        )
    con.execute("UPDATE import_batch SET profile_revision=? WHERE id=?", (revision, batch["id"]))


def resolve_invoices(con: sqlite3.Connection, batch_id: int) -> None:
    """Pagamento cuja fatura detalhada já está no app é transferência; o resto é gasto único."""
    rows = con.execute(
        "SELECT * FROM import_row WHERE batch_id=? AND category_hint=? AND effect='criar'",
        (batch_id, UNDETAILED_INVOICE),
    ).fetchall()
    if not rows:
        return
    # Os que já estão no app disputam as mesmas faturas. Linha do arquivo usa chave negativa.
    existing = [as_payment(row, row["id"]) for row in statement_transfers.unlinked_payments(con)]
    new = [as_payment(row, -row["row_number"]) for row in rows]
    matches = match_payments(con, existing + new)
    con.executemany(
        "UPDATE import_row SET kind='transferencia', category_hint=NULL"
        " WHERE batch_id=? AND row_number=?",
        [(batch_id, -item.key) for item in new if matches[item.key][1]],
    )


def before_commit(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    """A categoria "Fatura sem detalhe" nasce na primeira confirmação que precisa dela."""
    waiting = con.execute(
        "SELECT row_number FROM import_row WHERE batch_id=? AND category_hint=?"
        " AND category_id IS NULL AND effect='criar'",
        (batch["id"], UNDETAILED_INVOICE),
    ).fetchall()
    key = key_of(UNDETAILED_INVOICE)
    if not waiting or key in profiles.get_profile(con, batch["profile_id"]).category_map:
        return
    # Arquivada ou repetida, a pessoa já decidiu sobre ela: nada de criar outra.
    if any(key_of(row["name"]) == key for row in con.execute("SELECT name FROM category")):
        return
    category = create_category(con, CategoryIn(name=UNDETAILED_INVOICE, type=CategoryType.despesa))
    con.executemany(
        "UPDATE import_row SET category_id=?, category_source='manual'"
        " WHERE batch_id=? AND row_number=?",
        [(category.id, batch["id"], row["row_number"]) for row in waiting],
    )


def after_commit(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    """Pix devolvido já está resolvido. O que a tabela não reconhece fica para revisar, mesmo com
    categoria no modo histórico."""
    states = {
        Group.devolvido: "revisado",
        Group.desconhecido: "pendente",
        Group.devolucao: "pendente",
    }
    con.executemany(
        "UPDATE [transaction] SET review_state=? WHERE id=?",
        [
            (states[group], row["transaction_id"])
            for row, _, group in _classified(con, batch)
            if group in states and row["effect"] == "criar"
        ],
    )


def describe(con: sqlite3.Connection, batch: sqlite3.Row) -> AccountStatementOut:
    """Os grupos da prévia, com quantidade e soma por contraparte."""
    config = _config(con, batch)
    parties: dict[tuple[str, str], list[NormalizedRow]] = defaultdict(list)
    for row, item, group in _classified(con, batch):
        name = group.value
        if group is Group.fatura:
            name = "fatura_detalhada" if row["kind"] == "transferencia" else "fatura_sem_detalhe"
        parties[name, key_of(party_of(item.description_original))].append(item)
    groups: dict[str, list[StatementPartyOut]] = defaultdict(list)
    for (name, key), items in parties.items():
        groups[name].append(
            StatementPartyOut(
                key=key,
                name=party_of(items[0].description_original),
                histories=sorted({split_text(item.description_original)[0] for item in items}),
                first_on=min(item.posted_on for item in items),
                last_on=max(item.posted_on for item in items),
                count=len(items),
                in_cents=sum(max(item.amount_cents, 0) for item in items),
                out_cents=sum(max(-item.amount_cents, 0) for item in items),
                choice=config.choices.get(key),
            )
        )
    transfers = {*(group.value for group in TRANSFERS), "fatura_detalhada"}
    order = ["fatura_detalhada", "fatura_sem_detalhe", *(group.value for group in Group)]
    return AccountStatementOut(
        holder_name=config.holder_name,
        groups=[
            StatementGroupOut.model_validate(
                dict(
                    key=name,
                    transfer=name in transfers,
                    count=sum(item.count for item in groups[name]),
                    in_cents=sum(item.in_cents for item in groups[name]),
                    out_cents=sum(item.out_cents for item in groups[name]),
                    parties=sorted(
                        groups[name], key=lambda item: -(item.in_cents + item.out_cents)
                    ),
                )
            )
            for name in order
            if name in groups
        ],
    )


def _config(con: sqlite3.Connection, batch: sqlite3.Row) -> StatementConfig:
    config = statement_config(profiles.get_profile(con, batch["profile_id"]).mapping)
    assert config is not None
    return config


def _classified(
    con: sqlite3.Connection, batch: sqlite3.Row
) -> list[tuple[sqlite3.Row, NormalizedRow, Group]]:
    rows = con.execute(
        "SELECT * FROM import_row WHERE batch_id=? ORDER BY row_number", (batch["id"],)
    ).fetchall()
    items = [
        NormalizedRow(
            posted_on=date.fromisoformat(row["posted_on"]),
            amount_cents=row["amount_cents"],
            description_original=row["description_original"],
            description_normalized=row["description_normalized"],
        )
        for row in rows
    ]
    return list(zip(rows, items, classify_rows(items, _config(con, batch)), strict=True))
