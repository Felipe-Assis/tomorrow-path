"""Importação dos CSVs da OKX pelo contrato de investimentos da 1.13.

O registro da 1.2 recebe lançamentos bancários; este serviço não o altera.
IDs e movimentos são gravados juntos, sem guardar o arquivo ou sua linha de UID.
"""

import hashlib
import json
import sqlite3
from collections import defaultdict
from dataclasses import asdict, dataclass, replace
from datetime import date
from decimal import Decimal

from app.errors import api_error
from app.services.investments import apply_batch, checked_write
from app.services.investments.okx_sync import reconcile_csv
from app.services.investments.positions import investment_account_or_422
from app.services.settings import record_read
from core.imports.investment_rows import MovementRow
from core.imports.okx_csv import (
    OkxRecord,
    ParsedOkxDocument,
    build_document,
    parse_okx,
)


def _encode(record: OkxRecord) -> str:
    values = asdict(record)
    values["posted_on"] = record.posted_on.isoformat()
    return json.dumps(values, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def _decode(payload: str) -> OkxRecord:
    values = json.loads(payload)
    values["posted_on"] = date.fromisoformat(values["posted_on"])
    return OkxRecord(**values)


@dataclass(frozen=True, slots=True)
class _Projection:
    """`rows` regrava a fonte inteira; `shown` traz só os grupos que o arquivo toca."""

    rows: tuple[MovementRow, ...]
    shown: ParsedOkxDocument
    new_records: tuple[OkxRecord, ...]


def _namespace(source: str) -> str:
    return f"okx:csv:{source}"


def _keep_dates(
    con: sqlite3.Connection,
    account_id: int,
    rows: tuple[MovementRow, ...],
    new_records: tuple[OkxRecord, ...],
) -> tuple[MovementRow, ...]:
    """A data já gravada de uma ordem só avança, e só com um recebimento ainda desconhecido."""
    saved = {
        row["external_id"]: date.fromisoformat(row["posted_on"])
        for row in con.execute(
            "SELECT external_id, posted_on FROM investment_movement"
            " WHERE account_id = ? AND external_namespace = ?",
            (account_id, _namespace("trading")),
        )
    }
    receipts: dict[tuple[str | None, str | None], list[date]] = defaultdict(list)
    for record in new_records:
        if Decimal(record.quantity) > 0:
            receipts[record.order_id, record.symbol].append(record.posted_on)
    kept = []
    for row in rows:
        if row.external_id in saved:
            symbol = row.asset.symbol if row.asset else None
            dates = [saved[row.external_id], *receipts.get((row.external_id, symbol), ())]
            row = replace(row, posted_on=max(dates))
        kept.append(row)
    return tuple(kept)


def _project(con: sqlite3.Connection, account_id: int, incoming: ParsedOkxDocument) -> _Projection:
    """Só lê: calcula o que a confirmação gravaria com os registros salvos e os do arquivo."""
    records = {
        row["external_id"]: _decode(row["payload_json"])
        for row in con.execute(
            "SELECT external_id, payload_json FROM okx_import_record"
            " WHERE account_id = ? AND source = ? ORDER BY external_id",
            (account_id, incoming.source),
        )
    }
    new_records = tuple(r for r in incoming.records if r.external_id not in records)
    # O build_document também recusa um ID salvo com outro conteúdo.
    document = build_document(incoming.source, (*records.values(), *incoming.records))
    rows = document.rows
    if incoming.source == "trading":
        rows = _keep_dates(con, account_id, rows, new_records)
    # A ordem do arquivo mantém o hash igual depois que os mesmos registros já foram gravados.
    by_id = {row.external_id: row for row in rows}
    touched = tuple(by_id[row.external_id] for row in incoming.rows)
    orders = {order.order_id: order for order in document.orders}
    missing = any(row.amount_cents is None for row in touched)
    shown = replace(
        incoming,
        rows=touched,
        orders=tuple(orders[order.order_id] for order in incoming.orders),
        warnings=tuple(
            warning
            for warning in document.warnings
            if (missing if warning == "amount_brl_missing" else warning in incoming.warnings)
        ),
    )
    return _Projection(rows, shown, new_records)


def preview_import(
    con: sqlite3.Connection, *, account_id: int, content: bytes
) -> ParsedOkxDocument:
    return _project(con, account_id, parse_okx(content)).shown


def preview_hash(content: bytes, account_id: int, document: ParsedOkxDocument) -> str:
    # O histórico salvo pode mudar o resultado entre a prévia e a confirmação.
    state = repr((document.source, document.rows, document.warnings))
    context = f"okx-import-v2\0{account_id}\0{state}\0".encode()
    return hashlib.sha256(context + content).hexdigest()


def import_okx(
    con: sqlite3.Connection,
    *,
    account_id: int,
    content: bytes,
    expected_sha256: str | None = None,
) -> ParsedOkxDocument:
    """Une IDs conhecidos e novos e reaplica o histórico da fonte, sem somar duplicatas."""
    incoming = parse_okx(content)
    with checked_write(con):
        account = investment_account_or_422(con, account_id)
        if account["custodian"] != "OKX":
            raise api_error(
                422, "okx_account_required", "Escolha uma conta de investimento da OKX."
            )
        projection = _project(con, account_id, incoming)
        if expected_sha256 is not None and expected_sha256 != preview_hash(
            content, account_id, projection.shown
        ):
            raise api_error(
                409,
                "investment_preview_changed",
                "O arquivo ou os dados mudaram. Confira uma nova prévia.",
            )
        con.executemany(
            "INSERT INTO okx_import_record(account_id, source, external_id, payload_json)"
            " VALUES (?, ?, ?, ?)",
            [
                (account_id, incoming.source, record.external_id, _encode(record))
                for record in projection.new_records
            ],
        )
        namespace = _namespace(incoming.source)
        apply_batch(
            con,
            account_id=account_id,
            batch_key=namespace,
            rows=projection.rows,
            external_namespace=namespace,
            manage_transaction=False,
        )
        reconcile_csv(con, account_id)
        record_read(con, "okx", "arquivo")
    return projection.shown
