"""Lotes de importação: prévia, decisão por linha, aplicação única e desfazer (F-11, F-19).

Fontes: 03-arquitetura §4.1 (`import_batch`, `import_row`, "Deduplicação", "Desfazer"), §9
(crash antes/depois do commit) e ADR-05. O leitor roda fora de qualquer transação SQL; a
aplicação e o undo são uma transação curta cada (03 §2). Logs só com IDs, códigos e contagens.
"""

import hashlib
import json
import logging
import re
import sqlite3
from collections.abc import Sequence
from contextlib import closing
from dataclasses import dataclass, field, replace
from datetime import date
from pathlib import Path
from typing import NoReturn

from app.db import get_conn, write_tx
from app.errors import api_error
from app.models.imports import (
    BatchOut,
    BatchPreview,
    BatchState,
    CandidateOut,
    CategoryHintOut,
    Effect,
    RowOut,
    UndoFirst,
    UndoPreviewOut,
    UserDecision,
)
from app.models.money import sign_matches
from app.models.money_links import TransferRef
from app.services.imports import account_statement, card_statement, profiles
from app.services.imports.readers import READERS, ParsedDocument, ReaderError, read_tabular
from app.services.money import (
    duplicates,
    fetch_one,
    installments,
    now_iso,
    statement_transfers,
    transfers,
)
from app.services.money import rules as category_rules
from app.services.money.invoices import open_months
from core.imports.account_statement import LAYOUTS, NAMESPACES, detect
from core.imports.dedup import DATE_TOLERANCE, Decision, Existing, MatchKind, Verdict, decide
from core.imports.normalized import NormalizedRow, content_key, effective_exchange_rate
from core.imports.statement_groups import Choice
from core.imports.tabular import PARSER_VERSION as TABULAR_PARSER_VERSION
from core.imports.tabular import fold
from core.money.cents import card_competence_month, competence_month
from core.money.types import ReviewState, Source, TransactionKind
from scripts.backup import create_backup

logger = logging.getLogger(__name__)
PENDING = (Decision.revisar, Decision.conflito)
# Até o leitor rodar, o lote ainda não sabe o namespace nem a versão do parser.
PARSER_PENDING = "pendente"
TABULAR_FORMATS = (Source.csv, Source.xlsx)


@dataclass(frozen=True)
class PreviewCreated:
    batch_id: int
    reused: bool


# Leitura


def get_batch(con: sqlite3.Connection, batch_id: int) -> BatchOut:
    row = fetch_one(con, BATCH_SQL + " WHERE b.id = ?", batch_id)
    if row is None:
        raise api_error(404, "not_found", "Lote de importação não encontrado.")
    return to_batch_out(row)


def list_batches(con: sqlite3.Connection) -> list[BatchOut]:
    return [to_batch_out(row) for row in con.execute(BATCH_SQL + " ORDER BY abs(b.id) DESC")]


def list_rows(con: sqlite3.Connection, batch_id: int, *, limit: int, offset: int) -> BatchPreview:
    batch = get_batch(con, batch_id)
    source = fetch_one(con, "SELECT * FROM import_batch WHERE id = ?", batch_id)
    assert source is not None
    rows = con.execute(
        ROW_SQL + " WHERE r.batch_id = ? ORDER BY r.row_number LIMIT ? OFFSET ?",
        (batch_id, limit, offset),
    )
    return BatchPreview(
        batch=batch,
        rows=[to_row_out(con, row) for row in rows],
        statement=account_statement.describe(con, source)
        if offset == 0 and account_statement.is_statement(source)
        else None,
        total=batch.row_count,
        limit=limit,
        offset=offset,
    )


BATCH_SQL = (
    "SELECT b.*,"
    " (SELECT COUNT(*) FROM import_row r WHERE r.batch_id = b.id"
    "   AND r.decision IN ('revisar', 'conflito')) AS pending_count,"
    " (SELECT COALESCE(SUM(amount_cents), 0) FROM import_row r WHERE r.batch_id = b.id)"
    "   AS sum_cents"
    ", (SELECT COUNT(*) FROM import_row r WHERE r.batch_id = b.id"
    "   AND r.category_id IS NULL) AS uncategorized_count"
    ", (SELECT COUNT(*) FROM import_row r JOIN account a ON a.id=b.account_id"
    "   WHERE r.batch_id=b.id AND r.posted_on<a.opening_date) AS before_opening_count"
    " FROM import_batch b"
)


def to_batch_out(row: sqlite3.Row) -> BatchOut:
    data = dict(row)
    data["card_statement"] = (
        json.loads(data["card_statement_json"]) if data["card_statement_json"] else None
    )
    data["overlap_by_month"] = json.loads(data.pop("overlap_by_month_json"))
    data["can_undo"] = data["state"] == BatchState.committed
    return BatchOut.model_validate(data)


CANDIDATE_SQL = (
    "SELECT posted_on, description_original, amount_cents, kind FROM [transaction] WHERE id = ?"
)
ROW_SQL = (
    "SELECT r.*, r.posted_on < a.opening_date AS before_opening FROM import_row r"
    " JOIN import_batch b ON b.id=r.batch_id JOIN account a ON a.id=b.account_id"
)


def to_row_out(con: sqlite3.Connection, row: sqlite3.Row) -> RowOut:
    data = dict(row)
    candidates = []
    # Lançamentos não são apagados (anular só marca voided_at), então o candidato sempre existe.
    for item in json.loads(data.pop("candidates_json")):
        found = con.execute(CANDIDATE_SQL, (item["transaction_id"],)).fetchone()
        candidates.append(CandidateOut(**item, **dict(found)))
    data["candidates"] = candidates
    return RowOut.model_validate(data)


# Prévia


def _destination_account(con: sqlite3.Connection, account_id: int) -> sqlite3.Row | None:
    return fetch_one(con, "SELECT kind, currency, archived_at FROM account WHERE id=?", account_id)


def _destination_currency(account: sqlite3.Row | None, fmt: Source, *, statement: bool) -> str:
    if account is None:
        raise ReaderError("account_unknown", "Conta não encontrada.")
    currency = str(account["currency"])
    if currency != "BRL" and (fmt not in TABULAR_FORMATS or statement):
        raise ReaderError("currency_mismatch", "Este formato requer uma conta em reais.")
    if statement and account["kind"] != "corrente":
        raise ReaderError(
            "statement_account", "Escolha uma conta corrente em reais para este extrato."
        )
    if fmt == Source.pdf and (account["kind"] != "cartao" or account["archived_at"] is not None):
        raise ReaderError("invoice_account", "Escolha uma conta de cartão ativa em reais.")
    return currency


def _destination_for_api(account: sqlite3.Row | None, fmt: Source, *, statement: bool) -> str:
    try:
        return _destination_currency(account, fmt, statement=statement)
    except ReaderError as exc:
        assert exc.detail is not None
        raise api_error(422, exc.code, exc.detail) from None


def _is_statement_file(
    account: sqlite3.Row | None, content: bytes, mapping: dict[str, object]
) -> bool:
    if mapping.get("layout") in LAYOUTS:
        return True
    # Um mapeamento genérico também pode ler os campos de um extrato conhecido.
    return (
        account is not None
        and (account["currency"] != "BRL" or account["kind"] != "corrente")
        and detect(content) is not None
    )


def _require_current_preview(batch: sqlite3.Row) -> None:
    if batch["format"] == Source.ofx and batch["parser_version"] == "ofx-1":
        # O leitor ofx-1 não verificava a unidade declarada para cada lançamento.
        raise api_error(409, "preview_stale", "Descarte a prévia e envie o OFX de novo.")
    if (
        batch["format"] in TABULAR_FORMATS
        and not account_statement.is_statement(batch)
        and batch["parser_version"] not in (PARSER_PENDING, TABULAR_PARSER_VERSION)
    ):
        # Os centavos de prévias antigas não conservam as marcas de moeda da planilha.
        raise api_error(409, "preview_stale", "Descarte a prévia e envie a planilha de novo.")


def create_preview(
    con: sqlite3.Connection,
    *,
    account_id: int,
    fmt: Source,
    display_name: str,
    content: bytes,
    profile_id: int | None = None,
    cutoff_on: date | None = None,
) -> PreviewCreated:
    tabular = fmt in TABULAR_FORMATS
    layout = None
    profile = None
    if tabular:
        layout = detect(content) if profile_id is None and fmt == Source.csv else None
        if profile_id is None and layout is None:
            raise api_error(400, "perfil_obrigatorio", "Escolha um perfil de importação.")
        if profile_id is not None:
            profile = profiles.get_profile(con, profile_id)
    elif profile_id is not None:
        raise api_error(400, "perfil_incompativel", "Este formato não usa perfil de planilha.")
    if cutoff_on is not None and not tabular:
        raise api_error(400, "cutoff_unsupported", "A data de corte só vale para planilhas.")
    if not tabular and fmt not in READERS:
        raise api_error(400, "format_unsupported", "Este formato ainda não tem leitor.")
    account = _destination_account(con, account_id)
    if account is None or account["archived_at"] is not None:
        raise api_error(422, "account_unknown", "Conta não encontrada.")
    statement = layout is not None or (
        profile is not None and _is_statement_file(account, content, profile.mapping)
    )
    _destination_for_api(account, fmt, statement=statement)
    if layout is not None:
        profile_id = account_statement.prepare(con, account_id, content, layout)
        profile = profiles.get_profile(con, profile_id)
    digest = hashlib.sha256(content).hexdigest()
    # Mesmo hash e conta em lote ativo: reapresentar, nunca reaplicar (ADR-05). Lote desfeito
    # ou descartado não conta, para a reimportação explícita.
    active = fetch_one(
        con,
        "SELECT id, state, format, namespace, parser_version FROM import_batch"
        " WHERE account_id = ? AND file_sha256 = ?"
        " AND (state = 'committed' OR (state = 'preview' AND profile_id IS ?"
        " AND profile_revision IS ? AND cutoff_on IS ?))"
        " ORDER BY (state='committed') DESC, abs(id) DESC LIMIT 1",
        account_id,
        digest,
        profile_id,
        profile.revision if profile else None,
        cutoff_on.isoformat() if cutoff_on else None,
    )
    if active is not None and active["state"] == BatchState.preview:
        _require_current_preview(active)
    if profile is not None:
        con.execute("UPDATE import_profile SET last_used_at=? WHERE id=?", (now_iso(), profile.id))
    if active is not None:
        return PreviewCreated(int(active["id"]), reused=True)
    cursor = con.execute(
        "INSERT INTO import_batch(id, account_id, profile_id, file_sha256, display_name, format,"
        " parser_version, namespace, state, profile_revision, cutoff_on)"
        " VALUES ((SELECT batch_sign * (last_batch_id + 1) FROM import_job_sequence),"
        " ?, ?, ?, ?, ?, ?, ?, 'preview', ?, ?)",
        (
            account_id,
            profile_id,
            digest,
            display_name,
            fmt,
            PARSER_PENDING,
            str(fmt),
            profile.revision if profile else None,
            cutoff_on.isoformat() if cutoff_on else None,
        ),
    )
    assert cursor.lastrowid is not None
    con.execute(
        "INSERT INTO import_upload(batch_id, content, size_bytes) VALUES (?, ?, ?)",
        (cursor.lastrowid, content, len(content)),
    )
    logger.info("Prévia criada.", extra={"batch_id": cursor.lastrowid, "size_bytes": len(content)})
    return PreviewCreated(cursor.lastrowid, reused=False)


def needs_parse(con: sqlite3.Connection, batch_id: int) -> bool:
    """Prévia ainda sem leitura e sem job vivo: o job falhou, foi cancelado ou o app reiniciou
    no meio dele (queue marca `interrupted`). O reenvio do arquivo precisa ler de novo."""
    row = fetch_one(
        con,
        "SELECT 1 FROM import_batch b LEFT JOIN job j ON j.id = b.job_id"
        " WHERE b.id = ? AND b.state = 'preview' AND b.parser_version = ?"
        " AND (j.id IS NULL OR j.status NOT IN ('queued', 'running'))",
        batch_id,
        PARSER_PENDING,
    )
    return row is not None


def set_job(con: sqlite3.Connection, batch_id: int, job_id: int) -> None:
    # O descarte pode vencer entre a criação da prévia e a reserva do job.
    changed = con.execute(
        "UPDATE import_batch SET job_id = ? WHERE id = ?", (job_id, batch_id)
    ).rowcount
    if not changed:
        raise api_error(404, "not_found", "Lote de importação não encontrado.")


def mark_failed(con: sqlite3.Connection, batch_id: int, code: str) -> None:
    with write_tx(con):
        changed = con.execute(
            "UPDATE import_batch SET state = 'failed', error_code = ?, updated_at = ?,"
            " revision = revision + 1 WHERE id = ? AND state = 'preview' AND parser_version = ?",
            (code, now_iso(), batch_id, PARSER_PENDING),
        ).rowcount
        if changed:
            con.execute("DELETE FROM import_upload WHERE batch_id = ?", (batch_id,))


def _pending_batch(con: sqlite3.Connection, batch_id: int) -> sqlite3.Row | None:
    return fetch_one(
        con,
        "SELECT * FROM import_batch WHERE id = ? AND state = 'preview' AND parser_version = ?",
        batch_id,
        PARSER_PENDING,
    )


def parse_batch(path: Path, batch_id: int) -> int:
    """Trabalho do job de parsing: lê o upload, decide cada linha e grava a prévia."""
    with closing(get_conn(path)) as con:
        batch = _pending_batch(con, batch_id)
        if batch is None:
            return batch_id
        upload = fetch_one(con, "SELECT content FROM import_upload WHERE batch_id = ?", batch_id)
        if upload is None:
            mark_failed(con, batch_id, "upload_missing")
            return batch_id
        try:
            fmt = Source(batch["format"])
            content = bytes(upload["content"])
            profile = (
                profiles.get_profile(con, batch["profile_id"]) if fmt in TABULAR_FORMATS else None
            )
            if profile is not None and profile.revision != batch["profile_revision"]:
                raise ReaderError("preview_stale")
            account = _destination_account(con, batch["account_id"])
            statement = profile is not None and _is_statement_file(
                account, content, profile.mapping
            )
            currency = _destination_currency(account, fmt, statement=statement)
            document = (
                READERS[fmt](content)
                if profile is None
                else read_tabular(content, profile.mapping, account_currency=currency)
            )
            if fmt == Source.pdf:
                if document.card_statement is None or document.namespace != "pdf:inter:card":
                    raise ReaderError("pdf_layout_unknown")
                card_statement.validate_total(
                    card_statement.from_metadata(document.card_statement), document.rows
                )
            # Dentro do try: falha ao gravar a prévia também precisa terminar o lote com código,
            # senão ele fica "pendente" para sempre.
            with write_tx(con):
                # O upload pode ter sido descartado ou outra leitura pode ter terminado.
                batch = _pending_batch(con, batch_id)
                if batch is None:
                    return batch_id
                current = _destination_account(con, batch["account_id"])
                if current != account and profile is not None:
                    statement = _is_statement_file(current, content, profile.mapping)
                current_currency = _destination_currency(
                    current, fmt, statement=statement or document.namespace in NAMESPACES
                )
                if current_currency != currency or (
                    profile is not None
                    and profiles.get_profile(con, profile.id).revision != profile.revision
                ):
                    raise ReaderError("preview_stale")
                write_preview(con, batch, document)
        except ReaderError as exc:
            logger.warning(
                "Leitura do arquivo falhou.", extra={"batch_id": batch_id, "error_code": exc.code}
            )
            mark_failed(con, batch_id, exc.code)
            return batch_id
        except Exception as exc:
            logger.error(
                "Leitor falhou de forma inesperada.",
                extra={"batch_id": batch_id, "exception_type": type(exc).__name__},
            )
            mark_failed(con, batch_id, "reader_failed")
            return batch_id
        logger.info("Prévia pronta.", extra={"batch_id": batch_id, "row_count": len(document.rows)})
    return batch_id


def write_preview(con: sqlite3.Connection, batch: sqlite3.Row, document: ParsedDocument) -> None:
    batch_id, account_id = int(batch["id"]), int(batch["account_id"])
    if document.card_statement is not None:
        statement = card_statement.from_metadata(document.card_statement)
        card_statement.save(con, batch_id, statement)
        document = replace(document, competence_month=statement.competence_month, period_key=None)
    if batch["format"] in TABULAR_FORMATS:
        document = historical_preview(con, batch, document)
    invalid_month = (
        document.competence_month is not None
        and re.fullmatch(r"[0-9]{4}-(0[1-9]|1[0-2])", document.competence_month) is None
    )
    con.execute("DELETE FROM import_row WHERE batch_id = ?", (batch_id,))
    con.execute(
        "UPDATE import_batch SET namespace = ?, parser_version = ?, period_key = ?,"
        " competence_month = ?, row_count = ?, updated_at = ? WHERE id = ?",
        (
            document.namespace,
            document.parser_version,
            document.period_key,
            None if invalid_month else document.competence_month,
            len(document.rows),
            now_iso(),
            batch_id,
        ),
    )
    # Lote de mês inteiro: o anterior será substituído, então seus lançamentos não são candidatos.
    replaced = replaced_transaction_ids(con, batch_id, account_id, document)
    candidates_by_row = [
        find_candidates(con, account_id, row, document.namespace, exclude=replaced)
        for row in document.rows
    ]
    # Reserve o FITID de todo o arquivo antes da etapa por conteúdo, inclusive quando a
    # linha sem FITID aparece primeiro. A ordem do arquivo não pode decidir qual compra fica.
    reserved = {
        item.id
        for row, candidates in zip(document.rows, candidates_by_row, strict=True)
        for item in candidates
        if row.fitid is not None
        and item.fitid == row.fitid
        and item.external_namespace == document.namespace
    }
    consumed: set[int] = set()
    used_lines: set[int] = set()
    # O extrato da conta traz o dia completo: reimportar conta a quantidade de linhas iguais, e o
    # parecido de outro dia é outro lançamento.
    counted = document.namespace in NAMESPACES
    seen_fitids: dict[str, str] = {}
    for number, row in enumerate(document.rows, start=1):
        key = content_key(account_id=account_id, row=row)
        existing = candidates_by_row[number - 1]
        if counted:
            existing = account_statement.countable(existing, document.namespace, key, used_lines)
        own_fitid = {
            item.id
            for item in existing
            if row.fitid is not None
            and item.fitid == row.fitid
            and item.external_namespace == document.namespace
        }
        verdict = decide(
            row,
            account_id=account_id,
            namespace=document.namespace,
            existing=existing,
            consumed=consumed | (reserved - own_fitid),
        )
        if counted:
            used_lines |= account_statement.line_used(existing, document.namespace, verdict)
        error_code = None
        if invalid_month:
            error_code = "competence_invalid"
        elif row.amount_cents == 0:
            error_code = "amount_zero"
        elif row.kind is not None and not sign_matches(row.kind, row.amount_cents):
            error_code = "kind_sign_invalid"
        if error_code is not None:
            verdict = Verdict(Decision.revisar, verdict.candidates)
        elif row.fitid is not None:
            if row.fitid in seen_fitids:
                error_code = "fitid_repeated"
                decision = Decision.revisar if seen_fitids[row.fitid] == key else Decision.conflito
                verdict = Verdict(decision, verdict.candidates)
            else:
                seen_fitids[row.fitid] = key
        effect: Effect | None = None
        if verdict.decision in (Decision.nova, Decision.distinta):
            effect = Effect.criar
        elif verdict.linked_id is not None:
            consumed.add(verdict.linked_id)
            target = next(item for item in existing if item.id == verdict.linked_id)
            effect = link_effect(row, target.fitid)
        candidate_data: list[dict] = []
        for candidate in verdict.candidates:
            if any(item["transaction_id"] == candidate.transaction_id for item in candidate_data):
                continue
            item = {"transaction_id": candidate.transaction_id, "match": candidate.match}
            item |= duplicates.path_to(
                candidate.transaction_id, existing, (document.namespace, row.fitid), key
            )
            if batch["format"] == Source.pdf:
                target_row = fetch_one(
                    con, "SELECT revision FROM [transaction] WHERE id=?", candidate.transaction_id
                )
                assert target_row is not None
                item["revision"] = target_row[0]
            candidate_data.append(item)
        con.execute(
            "INSERT INTO import_row(batch_id, row_number, posted_on, amount_cents, kind,"
            " description_original, description_normalized, fitid, original_currency,"
            " original_minor_units, original_scale, exchange_rate_decimal, installment_number,"
            " installment_total, content_key, candidates_json, decision, effect, transaction_id,"
            " error_code, category_hint)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                batch_id,
                number,
                row.posted_on.isoformat(),
                row.amount_cents,
                row.kind,
                row.description_original,
                row.description_normalized,
                row.fitid,
                row.original_currency,
                row.original_minor_units,
                row.original_scale,
                row.exchange_rate_decimal,
                row.installment_number,
                row.installment_total,
                content_key(account_id=account_id, row=row),
                json.dumps(candidate_data),
                verdict.decision,
                effect,
                verdict.linked_id,
                error_code,
                row.category_hint,
            ),
        )

    if counted:
        account_statement.resolve_invoices(con, batch_id)
    category_rules.categorize_preview(con, batch_id)
    categorize_hints(con, batch_id)


def historical_preview(
    con: sqlite3.Connection, batch: sqlite3.Row, document: ParsedDocument
) -> ParsedDocument:
    """O aviso cobre todo o arquivo; só as linhas até o corte seguem para deduplicação."""
    dates = [row.posted_on.isoformat() for row in document.rows]
    overlap = [
        {
            "month": month,
            "active_count": con.execute(
                "SELECT COUNT(*) FROM [transaction] WHERE account_id=? AND voided_at IS NULL"
                " AND substr(posted_on,1,7)=?",
                (batch["account_id"], month),
            ).fetchone()[0],
        }
        for month in sorted({day[:7] for day in dates})
    ]
    included = [
        row
        for row in document.rows
        if batch["cutoff_on"] is None or row.posted_on.isoformat() <= batch["cutoff_on"]
    ]
    con.execute(
        "UPDATE import_batch SET first_row_on=?, last_row_on=?,"
        " overlap_by_month_json=?, cutoff_excluded_count=? WHERE id=?",
        (
            min(dates) if dates else None,
            max(dates) if dates else None,
            json.dumps(overlap),
            len(document.rows) - len(included),
            batch["id"],
        ),
    )
    return replace(document, rows=included)


def category_hints(con: sqlite3.Connection, batch_id: int) -> list[CategoryHintOut]:
    batch = get_batch(con, batch_id)
    category_map = (
        profiles.get_profile(con, batch.profile_id).category_map if batch.profile_id else {}
    )
    grouped: dict[str, CategoryHintOut] = {}
    for row in con.execute(
        "SELECT category_hint, COUNT(*) AS count FROM import_row WHERE batch_id=?"
        " AND category_hint IS NOT NULL GROUP BY category_hint ORDER BY category_hint",
        (batch_id,),
    ):
        key = fold(row["category_hint"])
        if key in grouped:
            grouped[key].count += row["count"]
        else:
            grouped[key] = CategoryHintOut(
                text=row["category_hint"],
                normalized_text=key,
                count=row["count"],
                mapped=key in category_map,
                category_id=category_map.get(key),
            )
    return [grouped[key] for key in sorted(grouped)]


def hint_category(
    con: sqlite3.Connection,
    hint: str,
    amount: int,
    category_map: dict[str, int | None] | None = None,
) -> int | None:
    kind = "despesa" if amount < 0 else "receita"
    if category_map is not None and fold(hint) in category_map:
        category_id = category_map[fold(hint)]
        valid = con.execute(
            "SELECT id FROM category WHERE id=? AND archived_at IS NULL AND type=?",
            (category_id, kind),
        ).fetchone()
        return valid["id"] if valid else None
    matches = [
        row["id"]
        for row in con.execute(
            "SELECT id, name FROM category WHERE archived_at IS NULL AND type=?", (kind,)
        )
        if fold(row["name"]) == fold(hint)
    ]
    # Nomes ambíguos em pais/filhos não permitem escolher sem confirmação.
    return matches[0] if len(matches) == 1 else None


def categorize_hints(
    con: sqlite3.Connection, batch_id: int, *, row_number: int | None = None
) -> None:
    batch = con.execute("SELECT profile_id FROM import_batch WHERE id=?", (batch_id,)).fetchone()
    category_map = (
        profiles.get_profile(con, batch["profile_id"]).category_map if batch["profile_id"] else {}
    )
    rows = con.execute(
        "SELECT * FROM import_row WHERE batch_id=? AND category_hint IS NOT NULL"
        " AND effect='criar' AND (? IS NULL OR row_number=?)",
        (batch_id, row_number, row_number),
    ).fetchall()
    for row in rows:
        category_id = hint_category(con, row["category_hint"], row["amount_cents"], category_map)
        con.execute(
            "UPDATE import_row SET category_id=?, category_source=?, category_rule_id=NULL,"
            " category_rule_revision=NULL WHERE batch_id=? AND row_number=?",
            (category_id, "manual" if category_id else None, batch_id, row["row_number"]),
        )


def link_effect(row: NormalizedRow, target_fitid: str | None) -> Effect:
    """Ligar preenche o FITID do lançamento que não tinha; isso é uma alteração com snapshot."""
    if row.fitid is not None and target_fitid is None:
        return Effect.alterar
    return Effect.vincular


def replaced_transaction_ids(
    con: sqlite3.Connection, batch_id: int, account_id: int, document: ParsedDocument
) -> frozenset[int]:
    if document.period_key is None:
        return frozenset()
    rows = con.execute(
        "SELECT r.transaction_id FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
        " WHERE b.account_id = ? AND b.namespace = ? AND b.period_key = ? AND b.id <> ?"
        " AND b.state = 'committed' AND r.transaction_id IS NOT NULL",
        (account_id, document.namespace, document.period_key, batch_id),
    )
    return frozenset(int(row[0]) for row in rows)


def find_candidates(
    con: sqlite3.Connection,
    account_id: int,
    row: NormalizedRow,
    namespace: str,
    *,
    exclude: frozenset[int],
) -> list[Existing]:
    key = content_key(account_id=account_id, row=row)
    # O repetido que a pessoa anulou responde pelo que ficou: o próximo arquivo não o recria.
    rows = con.execute(
        "SELECT COALESCE(k.id, t.id) AS id, t.posted_on, t.amount_cents, t.description_normalized,"
        " t.content_key, COALESCE(t.fitid, k.fitid) AS fitid,"
        " CASE WHEN t.fitid IS NULL THEN COALESCE(k.external_namespace, t.external_namespace)"
        " ELSE t.external_namespace END AS external_namespace, t.source, t.id AS own_id,"
        " t.external_namespace AS origin"
        " FROM [transaction] t"
        " LEFT JOIN duplicate_decision d ON d.voided_id = t.id AND d.ended_at IS NULL"
        " LEFT JOIN [transaction] k ON k.id = d.kept_id AND k.voided_at IS NULL"
        " WHERE t.account_id = ? AND (t.voided_at IS NULL OR k.id IS NOT NULL) AND ("
        " (t.fitid IS NOT NULL AND t.fitid = ? AND t.external_namespace = ?) OR t.content_key = ?"
        " OR (t.amount_cents = ? AND t.description_normalized = ?"
        " AND t.posted_on BETWEEN ? AND ?)) ORDER BY"
        # O ativo com o FITID exato responde antes do anulado.
        " COALESCE(t.voided_at IS NULL AND t.fitid = ? AND t.external_namespace = ?, 0) DESC,"
        " t.voided_at IS NULL, t.id",
        (
            account_id,
            row.fitid,
            namespace,
            key,
            row.amount_cents,
            row.description_normalized,
            (row.posted_on - DATE_TOLERANCE).isoformat(),
            (row.posted_on + DATE_TOLERANCE).isoformat(),
            row.fitid,
            namespace,
        ),
    )
    return [
        Existing(
            id=int(item["id"]),
            posted_on=date.fromisoformat(item["posted_on"]),
            amount_cents=int(item["amount_cents"]),
            description_normalized=str(item["description_normalized"]),
            content_key=str(item["content_key"]),
            source=Source(item["source"]),
            fitid=item["fitid"],
            external_namespace=item["external_namespace"],
            via=None if item["own_id"] == item["id"] else int(item["own_id"]),
            origin=item["origin"],
        )
        for item in rows
        if exclude.isdisjoint((int(item["id"]), int(item["own_id"])))
    ]


# Decisão do usuário


def require_batch(con: sqlite3.Connection, batch_id: int, expected_revision: int) -> sqlite3.Row:
    batch = fetch_one(con, "SELECT * FROM import_batch WHERE id = ?", batch_id)
    if batch is None:
        raise api_error(404, "not_found", "Lote de importação não encontrado.")
    if batch["revision"] != expected_revision:
        raise api_error(409, "revision_conflict", "A prévia mudou desde a última leitura.")
    return batch


def confirm_card_statement(
    con: sqlite3.Connection,
    batch_id: int,
    *,
    expected_revision: int,
    competence_month: str,
    closes_on: date,
) -> BatchOut:
    batch = require_batch(con, batch_id, expected_revision)
    if batch["state"] != BatchState.preview:
        raise api_error(409, "batch_state", "Só uma prévia aceita confirmação.")
    statement = card_statement.load(batch)
    _destination_for_api(
        _destination_account(con, batch["account_id"]), Source.pdf, statement=False
    )
    statement.confirmed = False
    statement.competence_month, statement.closes_on = competence_month, closes_on
    card_statement.validate_dates(statement)
    open_months(con, {month for month in (batch["competence_month"], competence_month) if month})
    target = card_statement.target_invoice(con, batch["account_id"], competence_month)
    if target is not None:
        card_statement.validate_invoice(target, statement)
    statement.invoice_id = None if target is None else target["id"]
    statement.invoice_revision = None if target is None else target["revision"]
    document = ParsedDocument(
        rows=card_statement.normalized_rows(con, batch_id),
        namespace=batch["namespace"],
        parser_version=batch["parser_version"],
        competence_month=competence_month,
    )
    card_statement.validate_total(statement, document.rows)
    # Toda confirmação refaz a deduplicação contra o estado atual, inclusive após concorrência.
    write_preview(con, batch, document)
    card_statement.validate_links(con, batch, statement)
    statement.confirmed = True
    card_statement.save(con, batch_id, statement)
    con.execute(
        "UPDATE import_batch SET revision=revision+1, updated_at=? WHERE id=?",
        (now_iso(), batch_id),
    )
    return get_batch(con, batch_id)


def configure_statement(
    con: sqlite3.Connection,
    batch_id: int,
    *,
    expected_revision: int,
    holder_name: str | None,
    choices: dict[str, Choice | None],
) -> BatchOut:
    """O nome do titular e as escolhas por contraparte refazem a prévia do mesmo arquivo."""
    batch = require_batch(con, batch_id, expected_revision)
    upload = fetch_one(con, "SELECT content FROM import_upload WHERE batch_id = ?", batch_id)
    if (
        batch["state"] != BatchState.preview
        or upload is None
        or not account_statement.is_statement(batch)
    ):
        raise api_error(409, "batch_state", "Só a prévia do extrato da conta aceita esta mudança.")
    currency = _destination_for_api(
        _destination_account(con, batch["account_id"]), Source(batch["format"]), statement=True
    )
    account_statement.configure(
        con, batch, holder_name=(holder_name or "").strip() or None, choices=choices
    )
    profile = profiles.get_profile(con, batch["profile_id"])
    try:
        document = read_tabular(
            bytes(upload["content"]), profile.mapping, account_currency=currency
        )
    except ReaderError as exc:
        raise api_error(422, exc.code, "Não foi possível reler o extrato.") from None
    write_preview(con, batch, document)
    con.execute(
        "UPDATE import_batch SET revision=revision+1, updated_at=? WHERE id=?",
        (now_iso(), batch_id),
    )
    return get_batch(con, batch_id)


def decide_row(
    con: sqlite3.Connection,
    batch_id: int,
    row_number: int,
    *,
    decision: UserDecision | str,
    expected_revision: int,
    transaction_id: int | None = None,
) -> RowOut:
    batch = require_batch(con, batch_id, expected_revision)
    if batch["state"] != BatchState.preview:
        raise api_error(409, "batch_state", "Só uma prévia aceita decisões.")
    row = fetch_one(
        con, "SELECT * FROM import_row WHERE batch_id = ? AND row_number = ?", batch_id, row_number
    )
    if row is None:
        raise api_error(404, "not_found", "Linha não encontrada.")
    if row["error_code"] is not None and row["error_code"] != "fitid_repeated":
        raise api_error(422, "row_invalid", "A linha contém dados inválidos; corrija o arquivo.")
    choice = UserDecision(decision)
    candidates = [int(item["transaction_id"]) for item in json.loads(row["candidates_json"])]
    if choice is UserDecision.duplicata:
        if transaction_id is None:
            if len(candidates) != 1:
                raise api_error(422, "candidate_required", "Escolha qual lançamento é o mesmo.")
            transaction_id = candidates[0]
        if transaction_id not in candidates:
            raise api_error(422, "candidate_unknown", "O lançamento não é candidato desta linha.")
        taken = fetch_one(
            con,
            "SELECT 1 FROM import_row WHERE batch_id = ? AND row_number <> ?"
            " AND transaction_id = ?",
            batch_id,
            row_number,
            transaction_id,
        )
        # Duas linhas do arquivo para o mesmo lançamento só quando ele já ficou por um repetido.
        absorbed = taken is not None and duplicates.represents_another(con, transaction_id)
        if taken is not None and not absorbed:
            raise api_error(
                409, "candidate_taken", "Outra linha deste lote já usa esse lançamento."
            )
        target = fetch_one(
            con,
            "SELECT fitid FROM [transaction] WHERE id = ? AND voided_at IS NULL",
            transaction_id,
        )
        if target is None:
            raise api_error(409, "preview_stale", "O lançamento mudou; gere a prévia de novo.")
        if batch["card_statement_json"]:
            statement = card_statement.load(batch)
            if statement.confirmed:
                card_statement.validate_link(con, batch, transaction_id, statement, row["kind"])
        effect = Effect.vincular
        if (
            row["fitid"] is not None
            and target["fitid"] is None
            and row["error_code"] != "fitid_repeated"
        ):
            effect = Effect.alterar
        values: tuple[object, ...] = (Decision.duplicata, effect, transaction_id)
        if absorbed:
            values = (Decision.duplicata, Effect.ignorar, None)
    else:
        values = (Decision.distinta, Effect.criar, None)
    con.execute(
        "UPDATE import_row SET decision = ?, effect = ?, transaction_id = ?, decided_by = 'usuario'"
        " WHERE batch_id = ? AND row_number = ?",
        (*values, batch_id, row_number),
    )
    con.execute(
        "UPDATE import_batch SET revision = revision + 1, updated_at = ? WHERE id = ?",
        (now_iso(), batch_id),
    )
    # O PATCH devolve só esta linha; as demais mantêm a prévia já vista pelo usuário.
    category_rules.categorize_preview(con, batch_id, row_number=row_number)
    categorize_hints(con, batch_id, row_number=row_number)
    if batch["namespace"] == "pluggy":
        from app.services.imports.pluggy import remember_decision

        remember_decision(
            con,
            batch_id,
            row_number,
            transaction_id if choice is UserDecision.duplicata else None,
        )
    updated = fetch_one(
        con, ROW_SQL + " WHERE r.batch_id = ? AND r.row_number = ?", batch_id, row_number
    )
    assert updated is not None
    return to_row_out(con, updated)


# Aplicação


def commit_batch(
    con: sqlite3.Connection,
    batch_id: int,
    *,
    expected_revision: int,
    historical: bool = False,
    db_path: Path | None = None,
) -> BatchOut:
    batch = fetch_one(con, "SELECT * FROM import_batch WHERE id = ?", batch_id)
    if batch is None:
        raise api_error(404, "not_found", "Lote de importação não encontrado.")
    if batch["state"] == BatchState.committed:
        # Mesmo commit não se reaplica (ADR-05): devolver o lote como está.
        return get_batch(con, batch_id)
    if batch["state"] != BatchState.preview:
        raise api_error(409, "batch_state", "Este lote não é uma prévia.")
    if batch["revision"] != expected_revision:
        raise api_error(409, "revision_conflict", "A prévia mudou desde a última leitura.")
    if historical and batch["format"] not in TABULAR_FORMATS:
        raise api_error(
            422, "historical_unsupported", "A importação como histórico só vale para planilhas."
        )
    if batch["parser_version"] == PARSER_PENDING:
        raise api_error(409, "preview_not_ready", "A leitura do arquivo ainda não terminou.")
    statement = account_statement.is_statement(batch)
    if batch["profile_id"] is not None:
        profile = profiles.get_profile(con, batch["profile_id"])
        if profile.revision != batch["profile_revision"]:
            raise api_error(409, "preview_stale", "O perfil mudou; gere a prévia de novo.")
        statement = statement or profile.mapping.get("layout") in LAYOUTS
    _destination_for_api(
        _destination_account(con, batch["account_id"]), Source(batch["format"]), statement=statement
    )
    _require_current_preview(batch)
    if duplicates.stale_preview(con, batch):
        raise api_error(409, "preview_stale", "Um lançamento mudou; gere a prévia de novo.")
    # Outra prévia com corte diferente pode ter sido lida antes do primeiro commit.
    if (
        batch["format"] in TABULAR_FORMATS
        and con.execute(
            "SELECT 1 FROM import_batch WHERE account_id=? AND file_sha256=?"
            " AND state='committed' AND id<>?",
            (batch["account_id"], batch["file_sha256"], batch_id),
        ).fetchone()
    ):
        raise api_error(
            409, "preview_stale", "Este arquivo já foi importado; abra o lote confirmado."
        )
    pending = con.execute(
        "SELECT COUNT(*) FROM import_row WHERE batch_id = ?"
        " AND decision IN ('revisar', 'conflito')",
        (batch_id,),
    ).fetchone()[0]
    if pending:
        raise api_error(
            409, "rows_pending", f"{plural(pending, 'linha aguarda', 'linhas aguardam')} decisão."
        )
    # A carga incremental compara com o estado anterior ao lote, antes de inserir suas linhas.
    if (
        batch["format"] in TABULAR_FORMATS
        and batch["period_key"] is None
        and con.execute(
            "SELECT 1 FROM import_row r JOIN [transaction] t ON t.content_key = r.content_key"
            " WHERE r.batch_id = ? AND r.fitid IS NULL AND r.decision = 'nova'"
            " AND t.account_id = ? AND t.voided_at IS NULL"
            # Igual a outra linha deste lote que já se ligou ao lançamento: é mais uma ocorrência.
            " AND NOT EXISTS(SELECT 1 FROM import_row l WHERE l.batch_id = r.batch_id"
            " AND l.transaction_id = t.id) LIMIT 1",
            (batch_id, batch["account_id"]),
        ).fetchone()
    ):
        raise api_error(409, "preview_stale", "Um lançamento mudou; gere a prévia de novo.")
    if historical and db_path is None:
        raise api_error(
            503,
            "backup_before_import_failed",
            "Não foi possível fazer o backup antes da carga. Nada foi importado.",
        )
    if historical and db_path is not None:
        # A carga histórica grava muito e de uma vez: a cópia sai antes de qualquer escrita.
        try:
            create_backup(db_path)
        except (OSError, sqlite3.Error):
            raise api_error(
                503,
                "backup_before_import_failed",
                "Não foi possível fazer o backup antes da carga. Nada foi importado.",
            ) from None
    if batch["card_statement_json"]:
        card_statement.before_commit(con, batch)
    if batch["namespace"] == "pluggy":
        from app.services.imports.pluggy import before_commit

        before_commit(con, batch)
    if account_statement.is_statement(batch):
        for number in account_statement.resolve_again(con, batch):
            categorize_hints(con, batch_id, row_number=number)
        account_statement.before_commit(con, batch)
    if batch["period_key"] is not None:
        previous = fetch_one(
            con,
            "SELECT * FROM import_batch WHERE account_id = ? AND namespace = ? AND period_key = ?"
            " AND state = 'committed' AND id <> ?",
            batch["account_id"],
            batch["namespace"],
            batch["period_key"],
            batch_id,
        )
        if previous is not None:
            undo_committed(con, previous)
    now = now_iso()
    con.execute("UPDATE import_batch SET historical=? WHERE id=?", (historical, batch_id))
    batch = con.execute("SELECT * FROM import_batch WHERE id=?", (batch_id,)).fetchone()
    counts = dict.fromkeys(Effect, 0)
    for row in con.execute(
        "SELECT * FROM import_row WHERE batch_id = ? ORDER BY row_number", (batch_id,)
    ).fetchall():
        counts[apply_row(con, batch, row, now)] += 1
    if batch["card_statement_json"]:
        card_statement.after_commit(con, batch_id)
    if batch["namespace"] == "pluggy":
        from app.services.imports.pluggy import after_commit

        after_commit(con, batch_id)
    if account_statement.is_statement(batch):
        account_statement.after_commit(con, batch)
    con.execute("DELETE FROM import_upload WHERE batch_id = ?", (batch_id,))
    review_counts = con.execute(
        "SELECT COALESCE(SUM(t.review_state='revisado'),0),"
        " COALESCE(SUM(t.review_state<>'revisado'),0) FROM import_row r"
        " JOIN [transaction] t ON t.id=r.transaction_id WHERE r.batch_id=? AND r.effect='criar'",
        (batch_id,),
    ).fetchone()
    con.execute(
        "UPDATE import_batch SET state = 'committed', committed_at = ?, updated_at = ?,"
        " created_count = ?, linked_count = ?, changed_count = ?, ignored_count = ?,"
        " reviewed_count=?, unreviewed_count=?, skipped_duplicate_count=?,"
        " revision = revision + 1 WHERE id = ?",
        (
            now,
            now,
            counts[Effect.criar],
            counts[Effect.vincular],
            counts[Effect.alterar],
            counts[Effect.ignorar],
            review_counts[0],
            review_counts[1],
            counts[Effect.vincular] + counts[Effect.alterar] + counts[Effect.ignorar],
            batch_id,
        ),
    )
    logger.info(
        "Lote aplicado.",
        extra={"batch_id": batch_id, **{f"{k}_count": v for k, v in counts.items()}},
    )
    return get_batch(con, batch_id)


def apply_row(con: sqlite3.Connection, batch: sqlite3.Row, row: sqlite3.Row, now: str) -> Effect:
    effect = Effect(row["effect"]) if row["effect"] is not None else Effect.ignorar
    number = int(row["row_number"])
    if effect is Effect.criar:
        transaction_id = insert_transaction(con, batch, row, now)
        attach_money_links(con, batch, row, transaction_id)
        con.execute(
            "UPDATE import_row SET transaction_id = ?, after_revision = 1 WHERE batch_id = ?"
            " AND row_number = ?",
            (transaction_id, batch["id"], number),
        )
        return effect
    if effect is Effect.ignorar:
        return effect
    target = fetch_one(
        con, "SELECT * FROM [transaction] WHERE id = ? AND voided_at IS NULL", row["transaction_id"]
    )
    if target is None:
        raise api_error(409, "preview_stale", "Um lançamento mudou; gere a prévia de novo.")
    if effect is Effect.alterar:
        if target["fitid"] is not None:
            raise api_error(409, "preview_stale", "Um lançamento mudou; gere a prévia de novo.")
        if closed_months(con, {str(target["competence_month"])}):
            # Mês fechado não muda: a linha só se liga ao lançamento, sem gravar o FITID, e
            # leva o aviso. Recusar o lote todo travaria a reimportação de extratos que se cruzam.
            con.execute(
                "UPDATE import_row SET effect = ?, error_code = 'month_closed' WHERE batch_id = ?"
                " AND row_number = ?",
                (Effect.vincular, batch["id"], number),
            )
            return Effect.vincular
        before = {"fitid": target["fitid"], "external_namespace": target["external_namespace"]}
        try:
            con.execute(
                "UPDATE [transaction] SET fitid = ?, external_namespace = ?, updated_at = ?,"
                " revision = revision + 1 WHERE id = ?",
                (row["fitid"], batch["namespace"], now, target["id"]),
            )
        except sqlite3.IntegrityError as exc:
            raise_import_integrity_error(exc)
        con.execute(
            "UPDATE import_row SET before_json = ?, after_revision = ? WHERE batch_id = ?"
            " AND row_number = ?",
            (json.dumps(before), int(target["revision"]) + 1, batch["id"], number),
        )
    return effect


def insert_transaction(
    con: sqlite3.Connection, batch: sqlite3.Row, row: sqlite3.Row, now: str
) -> int:
    kind = row["kind"] or (
        TransactionKind.despesa if int(row["amount_cents"]) < 0 else TransactionKind.receita
    )
    normalized = NormalizedRow(
        posted_on=date.fromisoformat(row["posted_on"]),
        amount_cents=int(row["amount_cents"]),
        description_original=row["description_original"],
        description_normalized=row["description_normalized"],
        original_currency=row["original_currency"],
        original_minor_units=row["original_minor_units"],
        original_scale=row["original_scale"],
        exchange_rate_decimal=row["exchange_rate_decimal"],
    )
    rate = effective_exchange_rate(normalized)
    # "Distinta" sobre conflito de FITID: o lançamento nasce sem FITID, porque o FITID ativo já
    # pertence a outro conteúdo; a linha guarda o FITID como proveniência.
    fitid = row["fitid"]
    if fitid is not None and (
        row["error_code"] == "fitid_repeated"
        or any(item["match"] == MatchKind.fitid for item in json.loads(row["candidates_json"]))
    ):
        fitid = None
    # PDF e Pluggy trazem a competência da fatura no lote; OFX/CSV/XLSX de cartão usam o ciclo
    # cadastrado na conta (03 §5.6). Só vale para inserções novas: nada é recalculado para trás.
    competence = batch["competence_month"]
    if competence is None:
        account = fetch_one(
            con, "SELECT kind, closing_day FROM account WHERE id = ?", batch["account_id"]
        )
        assert account is not None
        competence = (
            card_competence_month(normalized.posted_on, account["closing_day"])
            if account["kind"] == "cartao"
            else competence_month(normalized.posted_on)
        )
    try:
        cursor = con.execute(
            "INSERT INTO [transaction](account_id, posted_on, competence_month, amount_cents,"
            " kind, description_original, description_normalized, review_state, source,"
            " external_namespace, fitid, content_key, original_currency, original_minor_units,"
            " original_scale, exchange_rate_decimal, exchange_rate_source, created_at, updated_at)"
            " VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            (
                batch["account_id"],
                row["posted_on"],
                competence,
                row["amount_cents"],
                kind,
                row["description_original"],
                row["description_normalized"],
                ReviewState.pendente,
                batch["format"],
                batch["namespace"],
                fitid,
                row["content_key"],
                row["original_currency"],
                row["original_minor_units"],
                row["original_scale"],
                rate[0] if rate else None,
                rate[1] if rate else None,
                now,
                now,
            ),
        )
    except sqlite3.IntegrityError as exc:
        raise_import_integrity_error(exc)
    assert cursor.lastrowid is not None
    if row["category_hint"] is not None:
        category_map = (
            profiles.get_profile(con, batch["profile_id"]).category_map
            if batch["profile_id"]
            else {}
        )
        category_id = hint_category(con, row["category_hint"], row["amount_cents"], category_map)
        if category_id != row["category_id"]:
            raise api_error(409, "preview_stale", "As categorias mudaram; gere a prévia de novo.")
        con.execute(
            "UPDATE [transaction] SET category_id=?, category_source=? WHERE id=?",
            (category_id, "manual" if category_id else None, cursor.lastrowid),
        )
    else:
        category_rules.apply_import_category(con, batch, row, cursor.lastrowid)
    if batch["historical"]:
        con.execute(
            "UPDATE [transaction] SET review_state='revisado'"
            " WHERE id=? AND category_id IS NOT NULL",
            (cursor.lastrowid,),
        )
    return cursor.lastrowid


def raise_import_integrity_error(exc: sqlite3.IntegrityError) -> NoReturn:
    if exc.sqlite_errorname == "SQLITE_CONSTRAINT_UNIQUE" and str(exc) == (
        "UNIQUE constraint failed: transaction.account_id, transaction.external_namespace,"
        " transaction.fitid"
    ):
        raise api_error(
            409, "preview_stale", "Um lançamento mudou; gere a prévia de novo."
        ) from None
    if exc.sqlite_errorname == "SQLITE_CONSTRAINT_CHECK":
        raise api_error(
            422, "row_invalid", "A linha contém dados inválidos; corrija o arquivo."
        ) from None
    raise exc


def attach_money_links(
    con: sqlite3.Connection, batch: sqlite3.Row, row: sqlite3.Row, transaction_id: int
) -> None:
    """WP 1.6: mantém o contrato do leitor e os efeitos iniciais na revisão de criação."""
    account = fetch_one(con, "SELECT kind FROM account WHERE id = ?", batch["account_id"])
    assert account is not None
    target = fetch_one(
        con, "SELECT competence_month FROM [transaction] WHERE id = ?", transaction_id
    )
    assert target is not None
    open_months(con, {target["competence_month"]})
    if account["kind"] == "cartao":
        con.execute(
            "UPDATE [transaction] SET invoice_id = (SELECT id FROM invoice WHERE account_id = ?"
            " AND competence_month = [transaction].competence_month) WHERE id = ?",
            (batch["account_id"], transaction_id),
        )
        installments.imported_purchase(
            con, row, transaction_id, statement=bool(batch["card_statement_json"])
        )
    if (
        not batch["card_statement_json"]
        # No extrato da conta, o tipo é o que a prévia mostrou.
        and not account_statement.is_statement(batch)
        and transfers.recognized_reason(row["description_normalized"]) is not None
    ):
        con.execute(
            "UPDATE [transaction] SET kind = 'transferencia', review_state ="
            " 'pendente' WHERE id = ?"
            " AND installment_id IS NULL AND iof_of_id IS NULL",
            (transaction_id,),
        )


# Desfazer


@dataclass
class UndoPlan:
    void_ids: list[int] = field(default_factory=list)
    keep_shared: int = 0
    restore_rows: list[tuple[int, int, int]] = field(default_factory=list)  # (row, tx, revision)
    edited: int = 0
    dependent: int = 0
    closed_months: list[str] = field(default_factory=list)
    released: list[sqlite3.Row] = field(default_factory=list)
    transfers: list[TransferRef] = field(default_factory=list)
    detached: dict[int, int] = field(default_factory=dict)  # lançamento -> transferência
    undo_first: sqlite3.Row | None = None

    @property
    def can_undo(self) -> bool:
        return not (self.edited or self.dependent or self.closed_months or self.undo_first)


def undo_plan(con: sqlite3.Connection, batch: sqlite3.Row) -> UndoPlan:
    plan = UndoPlan()
    batch_id = int(batch["id"])
    rows = con.execute(
        "SELECT * FROM import_row WHERE batch_id = ? AND transaction_id IS NOT NULL"
        " AND effect IN ('criar', 'vincular', 'alterar') ORDER BY row_number",
        (batch_id,),
    ).fetchall()
    months: set[str] = set()
    edits: dict[int, int] = {}
    for row in rows:
        target = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", row["transaction_id"])
        if target is None or target["voided_at"] is not None:
            continue
        effect = Effect(row["effect"])
        before = json.loads(row["before_json"] or "{}")
        creator = fetch_one(
            con,
            "SELECT after_revision FROM import_row WHERE transaction_id = ? AND effect = 'criar'",
            target["id"],
        )
        other_batch = fetch_one(
            con,
            "SELECT 1 FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
            " WHERE r.transaction_id = ? AND b.id <> ? AND b.state = 'committed'",
            target["id"],
            batch_id,
        )
        if effect is Effect.alterar or "invoice_id" in before or "kind" in before:
            if (
                "kind" in before
                and creator is not None
                and other_batch is None
                and target["revision"] == row["after_revision"]
            ):
                # O arquivo que trouxe o Pix já foi desfeito: ele sai junto com a devolução.
                plan.void_ids.append(int(target["id"]))
                months.add(str(target["competence_month"]))
            elif target["revision"] == row["after_revision"]:
                plan.restore_rows.append(
                    (int(row["row_number"]), int(target["id"]), int(row["after_revision"]))
                )
                months.add(str(target["competence_month"]))
            else:
                plan.edited += 1
            continue
        if creator is None or other_batch is not None:
            # Lançamento manual ou observado por outro lote ativo: permanece (ADR-05).
            plan.keep_shared += 1
            continue
        expected_revision = int(creator["after_revision"])
        restored = con.execute(
            "SELECT r.after_revision FROM import_row r JOIN import_batch b ON b.id = r.batch_id"
            " WHERE r.transaction_id = ? AND b.state = 'undone' AND (r.effect = 'alterar'"
            " OR (r.effect='vincular' AND (json_type(r.before_json,'$.invoice_id') IS NOT NULL"
            " OR json_type(r.before_json,'$.kind') IS NOT NULL)))"
            " ORDER BY r.after_revision",
            (target["id"],),
        )
        # Cada alteração e sua restauração avançam duas revisões. Uma lacuna indica edição
        # externa: não podemos atribuí-la ao undo nem apagar o trabalho do usuário.
        for restoration in restored:
            if restoration["after_revision"] != expected_revision + 1:
                break
            expected_revision += 2
        if target["revision"] != expected_revision:
            edits[int(target["id"])] = int(target["revision"]) - expected_revision
            continue
        plan.void_ids.append(int(target["id"]))
        months.add(str(target["competence_month"]))
    plan_payments(con, batch, plan, edits, months)
    plan.edited += len(edits)
    if plan.void_ids:
        marks = ",".join("?" * len(plan.void_ids))
        released = {row["id"] for row in plan.released} | set(plan.detached.values())
        dependents = sum(
            row["id"] not in released
            for row in con.execute(
                f"SELECT id FROM transfer WHERE out_transaction_id IN ({marks})"
                f" OR in_transaction_id IN ({marks})",
                (*plan.void_ids, *plan.void_ids),
            )
        )
        dependents += con.execute(
            f"SELECT COUNT(*) FROM [transaction] WHERE voided_at IS NULL"
            f" AND id NOT IN ({marks}) AND (reversal_of_id IN ({marks}) OR iof_of_id IN ({marks}))",
            (*plan.void_ids, *plan.void_ids, *plan.void_ids),
        ).fetchone()[0]
        installment_dependents, installment_months = installments.undo_dependencies(
            con, plan.void_ids
        )
        plan.dependent = int(dependents) + installment_dependents
        plan.dependent += duplicates.undo_dependencies(con, batch_id, plan.void_ids)
        months.update(installment_months)
    plan.closed_months = closed_months(con, months)
    changed_ids = set(plan.void_ids) | {
        transaction_id for _, transaction_id, _ in plan.restore_rows
    }
    if changed_ids:
        marks = ",".join("?" * len(changed_ids))
        closed_statements = con.execute(
            "SELECT COUNT(*) FROM [transaction] t JOIN invoice i ON i.id = t.invoice_id"
            f" WHERE t.id IN ({marks}) AND i.statement_status = 'fechada'",
            tuple(changed_ids),
        ).fetchone()[0]
        plan.dependent += int(closed_statements)
    if batch["namespace"] == "pluggy":
        from app.services.imports.pluggy import undo_dependencies

        plan.dependent += undo_dependencies(con, batch_id)
    if batch["card_statement_undo_json"]:
        card_statement.undo_dependencies(con, batch, plan)
    return plan


def plan_payments(
    con: sqlite3.Connection,
    batch: sqlite3.Row,
    plan: UndoPlan,
    edits: dict[int, int],
    months: set[str],
) -> None:
    """Sem as compras da fatura no app, o pagamento do extrato volta a ser o gasto único."""
    if account_statement.is_statement(batch):
        plan.undo_first = account_statement.undo_first(con, batch)
        for row in con.execute(
            "SELECT t.id, t.revision,"
            " r.transaction_id, json_extract(r.before_json, '$.transfer_id') AS completed,"
            " l.competence_month FROM transfer t"
            " JOIN import_row r ON r.batch_id = ? AND r.effect = 'criar'"
            " AND r.transaction_id IN (t.out_transaction_id, t.in_transaction_id)"
            " JOIN [transaction] l ON l.id = r.transaction_id ORDER BY t.id",
            (batch["id"],),
        ):
            leg = int(row["transaction_id"])
            # Lançamento que continua no app não prende a importação.
            if leg not in edits and leg not in plan.void_ids:
                continue
            if row["completed"] == row["id"] and edits.get(leg) == 1:
                # A importação só completou a transferência: ela volta a ter uma ponta.
                plan.detached[leg] = int(row["id"])
                plan.void_ids.append(leg)
                months.add(str(row["competence_month"]))
                del edits[leg]
            else:
                plan.transfers.append(TransferRef(id=row["id"], expected_revision=row["revision"]))
        return
    invoice_ids = {
        int(row["invoice_id"])
        for row in con.execute(
            "SELECT DISTINCT t.invoice_id FROM import_row r JOIN [transaction] t"
            " ON t.id = r.transaction_id WHERE r.batch_id = ? AND t.invoice_id IS NOT NULL",
            (batch["id"],),
        )
    }
    # Pagamento ligado antes desta importação não dependia do detalhe que ela trouxe.
    before = {
        item["id"]
        for item in json.loads(batch["card_statement_undo_json"] or "{}").get("payments", [])
    }
    plan.released = [
        row
        for row in statement_transfers.payments_left_without_detail(
            con, {*plan.void_ids, *edits}, invoice_ids
        )
        if row["id"] not in before
    ]
    for row in plan.released:
        months.add(str(row["competence_month"]))
        # O recebimento no cartão mudou uma vez, ao entrar neste par; desfazer o par o solta.
        if edits.get(row["in_transaction_id"]) == 1:
            del edits[row["in_transaction_id"]]
            plan.void_ids.append(int(row["in_transaction_id"]))


def closed_months(con: sqlite3.Connection, months: set[str]) -> list[str]:
    """`month_close` nasce no WP do fechamento (F-17); até lá nenhum mês está fechado."""
    if not months:
        return []
    table = fetch_one(
        con, "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'month_close'"
    )
    if table is None:
        return []
    marks = ",".join("?" * len(months))
    rows = con.execute(
        f"SELECT month FROM month_close WHERE state = 'fechado' AND month IN ({marks})"
        " ORDER BY month",
        tuple(sorted(months)),
    )
    return [str(row[0]) for row in rows]


def to_undo_preview(batch_id: int, plan: UndoPlan) -> UndoPreviewOut:
    return UndoPreviewOut(
        batch_id=batch_id,
        can_undo=plan.can_undo,
        void_count=len(plan.void_ids),
        keep_shared_count=plan.keep_shared,
        restore_count=len(plan.restore_rows),
        edited_count=plan.edited,
        dependent_count=plan.dependent,
        closed_months=plan.closed_months,
        released_payment_count=len(plan.released),
        transfers=plan.transfers,
        undo_first=UndoFirst.model_validate(dict(plan.undo_first)) if plan.undo_first else None,
    )


def undo_preview(con: sqlite3.Connection, batch_id: int) -> UndoPreviewOut:
    batch = fetch_one(con, "SELECT * FROM import_batch WHERE id = ?", batch_id)
    if batch is None:
        raise api_error(404, "not_found", "Lote de importação não encontrado.")
    if batch["state"] != BatchState.committed:
        raise api_error(409, "batch_state", "Só um lote aplicado pode ser desfeito.")
    return to_undo_preview(batch_id, undo_plan(con, batch))


def undo_batch(con: sqlite3.Connection, batch_id: int, *, expected_revision: int) -> BatchOut:
    batch = require_batch(con, batch_id, expected_revision)
    if batch["state"] != BatchState.committed:
        raise api_error(409, "batch_state", "Só um lote aplicado pode ser desfeito.")
    undo_committed(con, batch)
    return get_batch(con, batch_id)


def undo_committed(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    batch_id = int(batch["id"])
    plan = undo_plan(con, batch)
    if not plan.can_undo:
        raise api_error(409, "undo_dependency", undo_dependency_message(plan))
    now = now_iso()
    for released in plan.released:
        transfers.unlink(con, released["id"], released["revision"])
    for leg_id, transfer_id in plan.detached.items():
        leg = fetch_one(con, "SELECT * FROM [transaction] WHERE id = ?", leg_id)
        assert leg is not None
        transfers.detach_leg(con, transfer_id, leg)
    for transaction_id in plan.void_ids:
        con.execute(
            "UPDATE [transaction] SET voided_at = ?, updated_at = ?, revision = revision + 1"
            " WHERE id = ?",
            (now, now, transaction_id),
        )
    installments.release_voided(con, plan.void_ids)
    for row_number, transaction_id, revision in plan.restore_rows:
        row = fetch_one(
            con,
            "SELECT before_json FROM import_row WHERE batch_id = ? AND row_number = ?",
            batch_id,
            row_number,
        )
        assert row is not None
        before = json.loads(row["before_json"])
        changes = {
            key: before[key]
            for key in (
                "fitid",
                "external_namespace",
                "invoice_id",
                *account_statement.SETTLED_FIELDS,
            )
            if key in before
        }
        con.execute(
            "UPDATE [transaction] SET "
            + ", ".join(f"{key}=?" for key in changes)
            + ", updated_at=?, revision=revision+1 WHERE id=? AND revision=?",
            (*changes.values(), now, transaction_id, revision),
        )
    account_statement.release_pairs(con, [*plan.void_ids, *(row[1] for row in plan.restore_rows)])
    if batch["card_statement_undo_json"]:
        card_statement.after_undo(con, batch)
    con.execute(
        "UPDATE import_batch SET state = 'undone', undo_at = ?, updated_at = ?,"
        " revision = revision + 1 WHERE id = ?",
        (now, now, batch_id),
    )
    duplicates.after_import_undo(con)
    if batch["namespace"] == "pluggy":
        from app.services.imports.pluggy import after_undo

        after_undo(con, batch_id)
    statement_transfers.restore_undetailed(con)
    logger.info(
        "Lote desfeito.",
        extra={
            "batch_id": batch_id,
            "void_count": len(plan.void_ids),
            "restore_count": len(plan.restore_rows),
            "keep_shared_count": plan.keep_shared,
        },
    )


def plural(count: int, singular: str, many: str) -> str:
    return f"{count} {singular if count == 1 else many}"


def undo_dependency_message(plan: UndoPlan) -> str:
    reasons = []
    if plan.edited:
        reasons.append(
            plural(plan.edited, "lançamento editado depois", "lançamentos editados depois")
        )
    if plan.dependent:
        reasons.append(plural(plan.dependent, "vínculo dependente", "vínculos dependentes"))
    if plan.closed_months:
        reasons.append(
            plural(len(plan.closed_months), "mês fechado", "meses fechados")
            + " ("
            + ", ".join(plan.closed_months)
            + ")"
        )
    if plan.undo_first:
        reasons.append(
            f"o arquivo {plan.undo_first['display_name']} também traz um Pix devolvido daqui"
            " e precisa ser desfeito antes"
        )
    return (
        "Não dá para desfazer este lote: "
        + "; ".join(reasons)
        + ". Reabra o mês ou desfaça o que depende dele antes de repetir."
    )


# Descarte


def discard_preview(con: sqlite3.Connection, batch_id: int) -> None:
    batch = fetch_one(con, "SELECT state,namespace FROM import_batch WHERE id = ?", batch_id)
    if batch is None:
        raise api_error(404, "not_found", "Lote de importação não encontrado.")
    if batch["state"] not in (BatchState.preview, BatchState.failed):
        raise api_error(409, "batch_state", "Só uma prévia pode ser descartada.")
    con.execute(
        "UPDATE job SET status='cancelled' WHERE kind='import_parse' AND dedup_key=?"
        " AND status IN ('queued','running')",
        (str(batch_id),),
    )
    if batch["namespace"] == "pluggy":
        con.execute("DELETE FROM pluggy_row WHERE batch_id = ?", (batch_id,))
        con.execute("DELETE FROM pluggy_batch WHERE batch_id = ?", (batch_id,))
    con.execute("DELETE FROM import_row WHERE batch_id = ?", (batch_id,))
    con.execute("DELETE FROM import_upload WHERE batch_id = ?", (batch_id,))
    con.execute("DELETE FROM import_batch WHERE id = ?", (batch_id,))
    logger.info("Prévia descartada.", extra={"batch_id": batch_id})


__all__: Sequence[str] = (
    "PreviewCreated",
    "apply_row",
    "commit_batch",
    "create_preview",
    "decide_row",
    "discard_preview",
    "get_batch",
    "list_batches",
    "list_rows",
    "needs_parse",
    "parse_batch",
    "set_job",
    "undo_batch",
    "undo_preview",
)
