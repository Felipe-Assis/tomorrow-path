"""Importação dos CSVs da OKX pelo contrato de investimentos da 1.13.

O registro da 1.2 recebe lançamentos bancários; este serviço não o altera.
IDs e movimentos são gravados juntos, sem guardar o arquivo ou sua linha de UID.
"""

import json
import sqlite3
from dataclasses import asdict
from datetime import date

from app.errors import api_error
from app.services.investments import apply_batch, checked_write
from app.services.investments.okx_sync import reconcile_csv
from app.services.investments.positions import investment_account_or_422
from app.services.settings import record_read
from core.imports.okx_csv import (
    OkxReadError,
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


def import_okx(con: sqlite3.Connection, *, account_id: int, content: bytes) -> ParsedOkxDocument:
    """Une IDs conhecidos e novos e reaplica o histórico da fonte, sem somar duplicatas."""
    incoming = parse_okx(content)
    with checked_write(con):
        account = investment_account_or_422(con, account_id)
        if account["custodian"] != "OKX":
            raise api_error(
                422, "okx_account_required", "Escolha uma conta de investimento da OKX."
            )
        previous = {
            row["external_id"]: _decode(row["payload_json"])
            for row in con.execute(
                "SELECT external_id, payload_json FROM okx_import_record"
                " WHERE account_id = ? AND source = ? ORDER BY external_id",
                (account_id, incoming.source),
            )
        }
        for record in incoming.records:
            existing = previous.get(record.external_id)
            if existing is not None:
                if existing != record:
                    raise OkxReadError("okx_id_conflict")
                continue
            con.execute(
                "INSERT INTO okx_import_record(account_id, source, external_id, payload_json)"
                " VALUES (?, ?, ?, ?)",
                (account_id, incoming.source, record.external_id, _encode(record)),
            )
            previous[record.external_id] = record
        document = build_document(incoming.source, previous.values())
        namespace = f"okx:csv:{document.source}"
        apply_batch(
            con,
            account_id=account_id,
            batch_key=namespace,
            rows=document.rows,
            external_namespace=namespace,
            manage_transaction=False,
        )
        reconcile_csv(con, account_id)
        record_read(con, "okx", "arquivo")
    return document
