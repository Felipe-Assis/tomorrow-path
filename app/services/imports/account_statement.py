"""Política dos extratos de conta no lote: perfil, grupos da prévia e fatura sem detalhe."""

import json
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
    classify,
    classify_returns,
    kind_of,
    statement_config,
)
from core.imports.dedup import Existing, Verdict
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
        "UPDATE import_row SET kind='transferencia', category_hint=NULL, category_id=NULL,"
        " category_source=NULL"
        " WHERE batch_id=? AND row_number=?",
        [(batch_id, -item.key) for item in new if matches[item.key][1]],
    )


def countable(existing: list[Existing], namespace: str, key: str, used: set[int]) -> list[Existing]:
    """Cada linha do extrato responde por uma só linha igual do arquivo novo.

    O repetido anulado ainda vale pela linha dele, para o arquivo não o trazer de volta. Anulado que
    veio de outra origem não é uma segunda linha do banco.
    """
    direct = {item.id for item in existing if item.via is None and item.origin == namespace}
    return [
        item
        for item in existing
        if (
            item.content_key == key and (item.via or item.id) not in used
            if item.origin == namespace
            else item.via is None or item.id not in direct
        )
    ]


def line_used(existing: list[Existing], namespace: str, verdict: Verdict) -> set[int]:
    """A linha já gravada que a do arquivo ocupou: a que ficou antes da anulada."""
    lines = [
        item
        for item in existing
        if item.origin == namespace and verdict.linked_id in (None, item.id)
    ]
    lines.sort(key=lambda item: item.via is not None)
    return {item.via or item.id for item in lines[:1]}


def resolve_again(con: sqlite3.Connection, batch: sqlite3.Row) -> list[int]:
    """Entre a prévia e a confirmação, a fatura pode ter entrado, saído ou sido quitada.

    Devolve as linhas que voltaram a ser gasto único, ainda sem a categoria dele.
    """
    moved = [
        int(row["row_number"])
        for row, _, group in _classified(con, batch)
        if group is Group.fatura and row["effect"] == "criar" and row["kind"] == "transferencia"
    ]
    con.executemany(
        "UPDATE import_row SET kind='despesa', category_hint=? WHERE batch_id=? AND row_number=?",
        [(UNDETAILED_INVOICE, batch["id"], number) for number in moved],
    )
    resolve_invoices(con, batch["id"])
    return moved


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
    """Resolve as devoluções e completa transferências. O que a tabela não reconhece fica para
    revisar, mesmo com categoria no modo histórico."""
    con.executemany(
        "UPDATE [transaction] SET review_state='pendente' WHERE id=?",
        [
            (row["transaction_id"],)
            for row, _, group in _classified(con, batch)
            if group in (Group.desconhecido, Group.devolucao) and row["effect"] == "criar"
        ],
    )
    _settle_returns(con, batch)
    statement_transfers.complete_transfers(con, batch["id"])


def _settle_returns(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    """Os dois lados de um Pix devolvido saem do mês, mesmo que um deles já estivesse no app."""
    rows, items = _rows(con, batch)
    config = _config(con, batch)
    targets = [
        fetch_one(con, "SELECT * FROM [transaction] WHERE id=?", row["transaction_id"])
        for row in rows
    ]
    # O que outro arquivo já resolveu não anula mais nada.
    free = [
        index
        for index, (row, target) in enumerate(zip(rows, targets, strict=True))
        if row["effect"] == "criar" or target is None or not _settled(con, target)
    ]
    previewed = {index for pair in classify_returns(items, config)[1].items() for index in pair}
    settled = set()
    for pair in classify_returns([items[index] for index in free], config)[1].items():
        sides = [free[index] for index in pair]
        old = [targets[index] for index in sides if rows[index]["effect"] != "criar"]
        if any(target is None or not _can_settle(con, target) for target in old):
            # O lado antigo fica como está, e o novo espera a pessoa. Se o antigo já é
            # transferência confirmada, o novo também é.
            if any(target is not None and target["kind"] == "transferencia" for target in old):
                previewed -= set(sides)
            continue
        settled.update(sides)
        for index, other in (sides, reversed(sides)):
            target = targets[index]
            assert target is not None
            _settle(con, rows[index], target, rows[other]["transaction_id"])
    for index in previewed - settled:
        # A prévia contava com um par que não se fez: a devolução sozinha diminui o gasto.
        row, amount = rows[index], items[index].amount_cents
        if row["effect"] == "criar":
            kind = kind_of(classify(items[index].description_original, amount, config), amount)
            con.execute(
                "UPDATE [transaction] SET kind=?, review_state='pendente' WHERE id=?",
                (kind, row["transaction_id"]),
            )
            _set_row_kind(con, row, kind)


def _set_row_kind(con: sqlite3.Connection, row: sqlite3.Row, kind: str) -> None:
    con.execute(
        "UPDATE import_row SET kind=? WHERE batch_id=? AND row_number=?",
        (kind, row["batch_id"], row["row_number"]),
    )


def _settled(con: sqlite3.Connection, target: sqlite3.Row) -> bool:
    return (
        target["kind"] == "transferencia"
        and target["review_state"] == "revisado"
        and fetch_one(
            con,
            "SELECT 1 FROM transfer WHERE ? IN (out_transaction_id, in_transaction_id)",
            target["id"],
        )
        is None
    )


def _can_settle(con: sqlite3.Connection, target: sqlite3.Row) -> bool:
    """Sem outro vínculo e em mês aberto."""
    linked = fetch_one(
        con,
        "SELECT 1 FROM transfer WHERE ? IN (out_transaction_id, in_transaction_id) UNION ALL"
        " SELECT 1 FROM [transaction] WHERE voided_at IS NULL AND ? IN (reversal_of_id, iof_of_id)"
        " UNION ALL SELECT 1 FROM month_close WHERE state='fechado' AND month=?",
        target["id"],
        target["id"],
        target["competence_month"],
    )
    own = (target["reversal_of_id"], target["iof_of_id"], target["installment_id"])
    return linked is None and target["voided_at"] is None and not any(own)


SETTLED_FIELDS = ("kind", "category_id", "category_source", "category_automatic", "review_state")


def _settle(con: sqlite3.Connection, row: sqlite3.Row, target: sqlite3.Row, other_id: int) -> None:
    """Anula um lado e anota o par. O que já estava no app volta ao que era ao desfazer o lote."""
    before: dict[str, object] = {"pair": other_id}
    revision = target["revision"]
    if row["effect"] == "criar":
        _set_row_kind(con, row, "transferencia")
    else:
        before |= {key: target[key] for key in SETTLED_FIELDS}
        revision += 1
    con.execute(
        "UPDATE import_row SET before_json=?, after_revision=? WHERE batch_id=? AND row_number=?",
        (json.dumps(before), revision, row["batch_id"], row["row_number"]),
    )
    con.execute(
        "UPDATE [transaction] SET kind='transferencia', category_id=NULL, category_source=NULL,"
        " category_automatic=0, review_state='revisado', revision=?, updated_at=? WHERE id=?",
        (revision, now_iso(), target["id"]),
    )


def undo_first(con: sqlite3.Connection, batch: sqlite3.Row) -> sqlite3.Row | None:
    """A importação a desfazer antes, se esta deixaria só um lado de um par resolvido no app.

    Só aponta importação mais nova que esta: a mais nova de todas nunca espera por outra.
    """
    mine = {
        row["transaction_id"]: json.loads(row["before_json"] or "{}")
        for row in con.execute(
            "SELECT transaction_id, before_json FROM import_row WHERE batch_id=?"
            " AND transaction_id IS NOT NULL",
            (batch["id"],),
        )
    }
    pairs = {
        (min(row), max(row))
        for row in con.execute(
            "SELECT transaction_id, json_extract(before_json, '$.pair') FROM import_row"
            " WHERE json_extract(before_json, '$.pair') IS NOT NULL"
        )
        if row[0] in mine and row[1] in mine
    }
    found: dict[int, sqlite3.Row] = {}
    for pair in pairs:
        listed: dict[int, set[int]] = defaultdict(set)
        batches = {}
        for row in con.execute(
            "SELECT b.*, r.transaction_id FROM import_row r JOIN import_batch b ON b.id=r.batch_id"
            " WHERE b.state='committed' AND b.id<>? AND r.transaction_id IN (?, ?)"
            " ORDER BY b.committed_at, abs(b.id)",
            (batch["id"], *pair),
        ):
            listed[row["id"]].add(row["transaction_id"])
            batches[row["id"]] = row
        age = (batch["committed_at"], abs(batch["id"]))
        newer = [id for id, row in batches.items() if (row["committed_at"], abs(id)) > age]
        # O lado que já existia volta ao que era; só o que esta importação criou pode ficar.
        created = {side for side in pair if "kind" not in mine[side]}
        if len(created) == 2 and (
            any(listed[id] == created for id in batches if id not in newer)
            or (newer and listed[newer[0]] == created)
        ):
            # Outro arquivo com os dois lados segue segurando o par.
            continue
        found |= {id: batches[id] for id in newer if listed[id] & created}
    return max(found.values(), key=lambda row: (row["committed_at"], abs(row["id"])), default=None)


def release_pairs(con: sqlite3.Connection, transaction_ids: list[int]) -> None:
    """O par desfeito deixa de valer para as próximas importações."""
    con.executemany(
        "UPDATE import_row SET before_json=json_remove(before_json, '$.pair')"
        " WHERE transaction_id=? AND json_extract(before_json, '$.pair') IS NOT NULL",
        [(transaction_id,) for transaction_id in transaction_ids],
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


def _rows(
    con: sqlite3.Connection, batch: sqlite3.Row
) -> tuple[list[sqlite3.Row], list[NormalizedRow]]:
    rows = con.execute(
        "SELECT * FROM import_row WHERE batch_id=? ORDER BY row_number", (batch["id"],)
    ).fetchall()
    return rows, [
        NormalizedRow(
            posted_on=date.fromisoformat(row["posted_on"]),
            amount_cents=row["amount_cents"],
            description_original=row["description_original"],
            description_normalized=row["description_normalized"],
        )
        for row in rows
    ]


def _classified(
    con: sqlite3.Connection, batch: sqlite3.Row
) -> list[tuple[sqlite3.Row, NormalizedRow, Group]]:
    rows, items = _rows(con, batch)
    return list(zip(rows, items, classify_returns(items, _config(con, batch))[0], strict=True))
