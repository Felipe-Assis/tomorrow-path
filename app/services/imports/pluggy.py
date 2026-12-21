"""Meu Pluggy usa os mesmos lotes, decisões e desfazer dos arquivos (F-40)."""

import calendar
import hashlib
import json
import sqlite3
import time
from collections import defaultdict
from collections.abc import Callable
from contextlib import closing
from datetime import UTC, date, datetime, timedelta
from typing import Any

import httpx
from pydantic import BaseModel

from app.db import get_conn, write_tx
from app.errors import api_error
from app.jobs.queue import JobQueue, JobRun
from app.services.imports import batches
from app.services.imports.readers import ParsedDocument
from app.services.money import fetch_one, now_iso
from app.services.money.invoices import open_months
from app.settings import Settings
from core import clock as wall_clock
from core.imports.normalized import content_key
from core.integrations.pluggy import (
    ZONE,
    PluggyClient,
    PluggyError,
    PluggyRow,
    cents,
    identifier,
    normalize_transactions,
)
from core.integrations.secrets import Secrets


def utcnow() -> datetime:
    return wall_clock.now(UTC)


def enqueue_if_due(
    settings: Settings, jobs: JobQueue, *, clock: Callable[[], datetime] = utcnow
) -> None:
    with closing(get_conn(settings.app_db_path)) as con:
        if not con.execute("SELECT enabled FROM pluggy_config").fetchone()[0]:
            return
        items = con.execute(
            "SELECT last_success_at FROM pluggy_item WHERE archived_at IS NULL"
        ).fetchall()
        if not any(
            not row[0] or clock() - datetime.fromisoformat(row[0]) > timedelta(hours=12)
            for row in items
        ):
            return

    def work(run: JobRun) -> int | None:
        with (
            closing(get_conn(run.path)) as con,
            httpx.Client(
                trust_env=False,
                follow_redirects=False,
                timeout=10,
            ) as http,
        ):
            client_id, secret = client_credentials(con, settings.pluggy_client_id)
            client = PluggyClient(
                http, client_id=client_id, client_secret=secret, clock=clock, sleep=time.sleep
            )
            try:
                ids = synchronize(con, client, force=False)
            except PluggyError as error:
                record_failure(con, error)
                raise
            return ids[0] if ids else None

    jobs.submit("pluggy_sync", "pluggy", work)


def record_failure(con: sqlite3.Connection, error: PluggyError) -> None:
    status = (
        "precisa_entrar" if error.code in ("pluggy_credentials", "pluggy_item_removed") else "erro"
    )
    code = (
        "unauthorized"
        if status == "precisa_entrar"
        else ("unavailable" if error.code == "pluggy_unavailable" else "invalid_response")
    )
    with write_tx(con):
        con.execute(
            "UPDATE integration_state SET status=?,last_error_code=? WHERE name='pluggy'",
            (status, code),
        )
        con.execute("UPDATE pluggy_item SET status=?,error_code=?", (status, error.code))


class PluggyAccountOut(BaseModel):
    external_id: str
    name: str
    type: str
    account_id: int | None


class PluggyItemOut(BaseModel):
    item_id: str
    label: str
    status: str
    last_success_at: str | None
    bank_updated_at: str | None
    consent_expires_at: str | None
    error_code: str | None
    accounts: list[PluggyAccountOut]


class MissingOut(BaseModel):
    transaction_id: int
    revision: int
    posted_on: str
    description: str
    amount_cents: int


class PluggyOut(BaseModel):
    enabled: bool
    client_id: str
    revision: int
    items: list[PluggyItemOut]
    missing: list[MissingOut]
    batch_ids: list[int]
    pending_count: int


def view(con: sqlite3.Connection, default_client_id: str = "") -> PluggyOut:
    config = con.execute("SELECT * FROM pluggy_config").fetchone()
    items = []
    for row in con.execute("SELECT * FROM pluggy_item WHERE archived_at IS NULL ORDER BY rowid"):
        accounts = [
            PluggyAccountOut(**dict(account))
            for account in con.execute(
                "SELECT external_id,name,type,account_id FROM pluggy_account WHERE item_id=?",
                (row["item_id"],),
            )
        ]
        items.append(PluggyItemOut(**dict(row), accounts=accounts))
    return PluggyOut(
        enabled=bool(config["enabled"]),
        client_id=config["client_id"] or default_client_id,
        revision=config["revision"],
        pending_count=con.execute(
            "SELECT COALESCE(SUM(b.row_count),0) FROM import_batch b "
            "JOIN pluggy_batch p ON p.batch_id=b.id WHERE b.state='preview'"
        ).fetchone()[0],
        items=items,
        missing=[
            MissingOut(**dict(row))
            for row in con.execute(
                "SELECT l.transaction_id,l.revision,t.posted_on,"
                "t.description_original AS description,t.amount_cents "
                "FROM pluggy_link l JOIN [transaction] t"
                " ON t.id=l.transaction_id WHERE l.source_missing=1 AND t.voided_at IS NULL"
            )
        ],
        batch_ids=[
            r[0]
            for r in con.execute(
                "SELECT b.id FROM import_batch b JOIN pluggy_batch p ON p.batch_id=b.id"
                " WHERE b.state='preview' ORDER BY abs(b.id)"
            )
        ],
    )


def credentials(con: sqlite3.Connection, client_id: str, secret: str, revision: int) -> None:
    with write_tx(con):
        config = con.execute("SELECT * FROM pluggy_config").fetchone()
        if config["revision"] != revision:
            raise api_error(
                409, "revision_conflict", "Os ajustes mudaram. Atualize antes de salvar."
            )
        con.execute(
            "UPDATE pluggy_config SET enabled=1,client_id=?,revision=revision+1", (client_id,)
        )
        try:
            Secrets().set("pluggy.client_secret", secret)
        except Exception:
            raise api_error(
                503, "pluggy_vault", "Não consegui acessar o cofre do Windows. Tente de novo."
            ) from None


def disconnect(con: sqlite3.Connection) -> None:
    with write_tx(con):
        try:
            Secrets().delete("pluggy.client_secret")
        except Exception:
            raise api_error(
                503, "pluggy_vault", "Não consegui acessar o cofre do Windows. Tente de novo."
            ) from None
        con.execute("UPDATE pluggy_config SET enabled=0,revision=revision+1")
        con.execute(
            "UPDATE integration_state SET status='desligada',last_error_code=NULL WHERE "
            "name='pluggy'"
        )


def client_credentials(con: sqlite3.Connection, default_client_id: str) -> tuple[str, str]:
    config = con.execute("SELECT * FROM pluggy_config").fetchone()
    if not config["enabled"]:
        raise api_error(409, "pluggy_disabled", "Salve as credenciais para ligar o Meu Pluggy.")
    try:
        secret = Secrets().get("pluggy.client_secret")
    except Exception:
        raise api_error(
            503, "pluggy_vault", "Não consegui acessar o cofre do Windows. Tente de novo."
        ) from None
    client_id = config["client_id"] or default_client_id
    if not secret or not client_id:
        raise api_error(409, "pluggy_disabled", "Salve as credenciais para ligar o Meu Pluggy.")
    return client_id, secret


def item_health(payload: dict[str, Any], now: datetime) -> tuple[str, str | None, str | None]:
    try:
        updated = payload.get("lastUpdatedAt")
        consent = payload.get("consentExpiresAt")
        if updated is not None and datetime.fromisoformat(updated).tzinfo is None:
            raise ValueError
        if consent is not None and datetime.fromisoformat(consent).tzinfo is None:
            raise ValueError
        if payload.get("error") or payload.get("status") != "UPDATED":
            return "precisa_entrar", updated, consent
        if consent is not None and datetime.fromisoformat(consent) - now < timedelta(days=15):
            return "precisa_entrar", updated, consent
        if updated is None or now - datetime.fromisoformat(updated) > timedelta(hours=48):
            return "atrasada", updated, consent
        return "ok", updated, consent
    except (TypeError, ValueError):
        raise PluggyError("pluggy_response") from None


def add_item(con: sqlite3.Connection, client: PluggyClient, item_id: str, label: str) -> None:
    if fetch_one(con, "SELECT 1 FROM pluggy_item WHERE item_id=? AND archived_at IS NULL", item_id):
        raise api_error(409, "pluggy_item_exists", "Esse banco já está ligado ao TomorrowPath.")
    if con.execute("SELECT COUNT(*) FROM pluggy_item WHERE archived_at IS NULL").fetchone()[0] >= 5:
        raise api_error(422, "pluggy_limit", "O Meu Pluggy permite até 5 conexões.")
    payload = client.item(item_id)
    state, updated, consent = item_health(payload, client.clock())
    accounts = client.accounts(item_id)
    safe = []
    for account in accounts:
        if account.get("type") not in ("BANK", "CREDIT"):
            continue
        if account.get("currencyCode") != "BRL":
            raise PluggyError("pluggy_currency")
        name = account.get("name")
        if not isinstance(name, str) or not name.strip() or len(name) > 200:
            raise PluggyError("pluggy_response")
        safe.append((identifier(account.get("id")), name, account["type"]))
    with write_tx(con):
        if (
            con.execute("SELECT COUNT(*) FROM pluggy_item WHERE archived_at IS NULL").fetchone()[0]
            >= 5
        ):
            raise api_error(422, "pluggy_limit", "O Meu Pluggy permite até 5 conexões.")
        con.execute(
            "INSERT INTO pluggy_item(item_id,label,status,bank_updated_at,consent_expires_at)"
            " VALUES(?,?,?,?,?) ON CONFLICT(item_id) DO UPDATE SET label=excluded.label,"
            "status=excluded.status,bank_updated_at=excluded.bank_updated_at,"
            "consent_expires_at=excluded.consent_expires_at,archived_at=NULL",
            (item_id, label, state, updated, consent),
        )
        for external, name, kind in safe:
            previous = fetch_one(
                con,
                "SELECT a.* FROM pluggy_account a JOIN pluggy_item i "
                "ON i.item_id=a.item_id WHERE a.external_id=?",
                external,
            )
            if (
                previous
                and previous["item_id"] != item_id
                and fetch_one(
                    con,
                    "SELECT 1 FROM pluggy_item WHERE item_id=? AND archived_at IS NULL",
                    previous["item_id"],
                )
            ):
                raise api_error(
                    409, "pluggy_account_exists", "Esta conta já pertence a outra conexão."
                )
            con.execute(
                "INSERT INTO pluggy_account(external_id,item_id,name,type) VALUES(?,?,?,?) "
                "ON CONFLICT(external_id) DO UPDATE SET item_id=excluded.item_id,"
                "name=excluded.name,type=excluded.type",
                (external, item_id, name, kind),
            )


def remove_item(con: sqlite3.Connection, item_id: str) -> None:
    with write_tx(con):
        current = fetch_one(
            con, "SELECT 1 FROM pluggy_item WHERE item_id=? AND archived_at IS NULL", item_id
        )
        if current is None:
            raise api_error(404, "not_found", "Conexão não encontrada.")
        con.execute("UPDATE pluggy_item SET archived_at=? WHERE item_id=?", (now_iso(), item_id))
        con.execute("UPDATE pluggy_account SET account_id=NULL WHERE item_id=?", (item_id,))


def _active_mapping(con: sqlite3.Connection, external_id: str) -> sqlite3.Row | None:
    return fetch_one(
        con,
        "SELECT a.* FROM pluggy_account a JOIN pluggy_item i ON i.item_id=a.item_id"
        " WHERE a.external_id=? AND i.archived_at IS NULL",
        external_id,
    )


def _require_brl_account(con: sqlite3.Connection, account_id: int, account_type: str) -> None:
    local = fetch_one(
        con, "SELECT kind,currency FROM account WHERE id=? AND archived_at IS NULL", account_id
    )
    expected = "cartao" if account_type == "CREDIT" else "corrente"
    if local is None or local["kind"] != expected or local["currency"] != "BRL":
        raise api_error(
            422, "pluggy_account_type", "Escolha uma conta em reais do mesmo tipo no Meu Pluggy."
        )


def map_account(con: sqlite3.Connection, external_id: str, account_id: int) -> None:
    with write_tx(con):
        external = _active_mapping(con, external_id)
        if external is None:
            raise api_error(404, "not_found", "Conta do Meu Pluggy não encontrada.")
        _require_brl_account(con, account_id, external["type"])
        if external["account_id"] is not None and external["account_id"] != account_id:
            raise api_error(
                409,
                "pluggy_mapping",
                "Essa conta já está ligada. Preserve a origem dos lançamentos.",
            )
        taken = fetch_one(
            con,
            "SELECT 1 FROM pluggy_account WHERE account_id=? AND external_id<>?",
            account_id,
            external_id,
        )
        if taken:
            raise api_error(409, "pluggy_mapping", "Essa conta já está ligada ao Meu Pluggy.")
        con.execute(
            "UPDATE pluggy_account SET account_id=? WHERE external_id=?", (account_id, external_id)
        )


def safe_bills(data: list[dict[str, Any]]) -> list[dict[str, Any]]:
    result = []
    try:
        for bill in data:
            if bill["totalAmountCurrencyCode"] != "BRL":
                raise PluggyError("pluggy_currency")
            # Fechamento e vencimento são datas civis, mesmo quando a API acrescenta meia-noite UTC.
            closed = date.fromisoformat(bill["billClosingDate"][:10])
            due = date.fromisoformat(bill["dueDate"][:10])
            amount = cents(bill["totalAmount"])
            if due < closed or amount < 0:
                raise PluggyError("pluggy_response")
            result.append(
                {
                    "id": identifier(bill["id"]),
                    "closes_on": closed.isoformat(),
                    "due_on": due.isoformat(),
                    "total_cents": amount,
                    "month": closed.strftime("%Y-%m"),
                }
            )
    except (KeyError, TypeError, ValueError):
        raise PluggyError("pluggy_response") from None
    return result


def remember_decision(
    con: sqlite3.Connection, batch_id: int, number: int, transaction_id: int | None
) -> None:
    target = fetch_one(con, "SELECT revision FROM [transaction] WHERE id=?", transaction_id)
    link = fetch_one(con, "SELECT revision FROM pluggy_link WHERE transaction_id=?", transaction_id)
    con.execute(
        "UPDATE pluggy_row SET expected_transaction_revision=?,expected_link_revision=? "
        "WHERE batch_id=? AND row_number=?",
        (
            target["revision"] if target else None,
            link["revision"] if link else None,
            batch_id,
            number,
        ),
    )


def _batch_account_type(meta: sqlite3.Row, row_count: int) -> str | None:
    saved_type = json.loads(meta["before_json"]).get("account_type")
    if saved_type is not None:
        return str(saved_type)
    # Lotes antigos com linhas de cartão sempre guardam a fatura.
    if json.loads(meta["bills_json"]):
        return "CREDIT"
    return "BANK" if row_count else None


def synchronize(con: sqlite3.Connection, client: PluggyClient, *, force: bool) -> list[int]:
    config_revision = con.execute("SELECT revision FROM pluggy_config").fetchone()[0]
    now = client.clock()
    today = now.astimezone(ZONE).date()
    prepared = []
    health = []
    for item in con.execute(
        "SELECT * FROM pluggy_item WHERE archived_at IS NULL ORDER BY rowid"
    ).fetchall():
        if (
            not force
            and item["last_success_at"]
            and now - datetime.fromisoformat(item["last_success_at"]) < timedelta(hours=12)
        ):
            continue
        payload = client.item(item["item_id"])
        state, updated, consent = item_health(payload, now)
        health.append((state, updated, consent, item["item_id"]))
        if payload.get("status") != "UPDATED" or payload.get("error"):
            continue
        for account in con.execute(
            "SELECT * FROM pluggy_account WHERE item_id=? AND account_id IS NOT NULL",
            (item["item_id"],),
        ).fetchall():
            _require_brl_account(con, account["account_id"], account["type"])
            open_preview = fetch_one(
                con,
                "SELECT b.id FROM import_batch b JOIN pluggy_batch p ON p.batch_id=b.id"
                " WHERE b.account_id=? AND b.state='preview'",
                account["account_id"],
            )
            if open_preview:
                raise api_error(
                    409, "pluggy_preview_open", "Revise ou descarte a prévia antes de atualizar."
                )
            initial_applied = fetch_one(
                con,
                "SELECT 1 FROM pluggy_batch p WHERE p.external_account_id=?"
                " AND json_array_length(p.initial_batch_ids)>0 AND NOT EXISTS ("
                "SELECT 1 FROM json_each(p.initial_batch_ids) j LEFT JOIN import_batch b"
                " ON b.id=j.value LEFT JOIN pluggy_batch member ON member.batch_id=b.id"
                " WHERE b.state IS NULL OR b.state<>'committed' OR member.batch_id IS NULL"
                " OR member.external_account_id<>p.external_account_id"
                " OR member.initial_batch_ids<>p.initial_batch_ids)",
                account["external_id"],
            )
            if initial_applied:
                start = today - timedelta(days=90)
            else:
                year = today.year - 1
                start = today.replace(
                    year=year, day=min(today.day, calendar.monthrange(year, today.month)[1])
                )
            data = client.transactions(account["external_id"], start, today)
            rows = normalize_transactions(data, account["type"])
            bills = (
                safe_bills(client.bills(account["external_id"]))
                if account["type"] == "CREDIT"
                else []
            )
            prepared.append((account, rows, bills, start, initial_applied is None))
    # Nenhuma página incompleta vira lote ou marca de desaparecimento.
    ids = []
    with write_tx(con):
        config = con.execute("SELECT * FROM pluggy_config").fetchone()
        if not config["enabled"]:
            raise api_error(
                409, "pluggy_disabled", "O Meu Pluggy foi desligado. Nada foi importado."
            )
        if config["revision"] != config_revision:
            raise api_error(
                409, "revision_conflict", "Os ajustes mudaram. Atualize antes de sincronizar."
            )
        for account, rows, bills, start, initial in prepared:
            current = _active_mapping(con, account["external_id"])
            if current is None or any(
                current[field] != account[field] for field in ("account_id", "type", "item_id")
            ):
                raise api_error(409, "pluggy_mapping", "A conexão mudou. Nada foi importado.")
            account_batches = prepare_account(con, current, rows, bills, start, today)
            if initial:
                for batch_id in account_batches:
                    con.execute(
                        "UPDATE pluggy_batch SET initial_batch_ids=? WHERE batch_id=?",
                        (json.dumps(account_batches), batch_id),
                    )
            ids.extend(account_batches)
            con.execute(
                "UPDATE pluggy_account SET last_fetch_at=? WHERE external_id=?",
                (now.isoformat(), account["external_id"]),
            )
        for state, updated, consent, item_id in health:
            con.execute(
                "UPDATE pluggy_item SET status=?,bank_updated_at=?,consent_expires_at=?,"
                "last_success_at=?,error_code=NULL WHERE item_id=?",
                (state, updated, consent, now.isoformat(), item_id),
            )
        if health:
            overall = next((row[0] for row in health if row[0] != "ok"), "ok")
            con.execute(
                "UPDATE integration_state SET status=?,last_success_at=?,last_error_code=NULL,"
                "detail=NULL WHERE name='pluggy'",
                (overall, now.isoformat()),
            )
    return ids


def prepare_account(
    con: sqlite3.Connection,
    account: sqlite3.Row,
    rows: list[PluggyRow],
    bills: list[dict[str, Any]],
    start: date,
    end: date,
) -> list[int]:
    account_id = account["account_id"]
    # O tipo ou a moeda podem ter mudado durante a consulta ao provedor.
    _require_brl_account(con, account_id, account["type"])
    if fetch_one(
        con,
        "SELECT 1 FROM import_batch b JOIN pluggy_batch p ON p.batch_id=b.id "
        "WHERE b.account_id=? AND b.state='preview'",
        account_id,
    ):
        raise api_error(
            409, "pluggy_preview_open", "Revise ou descarte a prévia antes de atualizar."
        )
    all_ids = {row.external_id for row in rows}
    groups: dict[tuple[str | None, str | None], list[PluggyRow]] = defaultdict(list)
    for row in rows:
        month = row.row.posted_on.strftime("%Y-%m") if account["type"] == "BANK" else None
        groups[row.bill_id, month].append(row)
    if not groups:
        groups[None, None] = []
    missing = [
        r["transaction_id"]
        for r in con.execute(
            "SELECT l.*,t.posted_on FROM pluggy_link l JOIN [transaction] t ON "
            "t.id=l.transaction_id"
            " WHERE l.account_id=? AND t.voided_at IS NULL AND t.posted_on BETWEEN ? AND ?"
            " AND l.source_missing=0",
            (account_id, start.isoformat(), end.isoformat()),
        )
        if r["external_id"] not in all_ids
    ]
    ids = []
    claimed: set[int] = set()
    created = []
    for (bill_id, _month), entries in groups.items():
        bill = next((bill for bill in bills if bill["id"] == bill_id), None)
        if entries and account["type"] == "CREDIT" and bill is None:
            raise PluggyError("pluggy_bill_required")
        material = json.dumps(
            {
                "rows": [
                    (r.external_id, content_key(account_id=account_id, row=r.row)) for r in entries
                ],
                "bill": bill,
                "missing": missing,
                "from": start.isoformat(),
                "to": end.isoformat(),
            },
            sort_keys=True,
        )
        digest = hashlib.sha256(material.encode()).hexdigest()
        candidates = con.execute(
            "SELECT b.id,b.row_count,p.before_json,p.bills_json"
            " FROM import_batch b JOIN pluggy_batch p ON p.batch_id=b.id"
            " WHERE b.account_id=? AND b.file_sha256=? AND p.external_account_id=?"
            " AND b.state IN ('preview','committed') ORDER BY abs(b.id) DESC",
            (account_id, digest, account["external_id"]),
        )
        previous = next(
            (p for p in candidates if _batch_account_type(p, p["row_count"]) == account["type"]),
            None,
        )
        if previous:
            ids.append(previous["id"])
            continue
        cursor = con.execute(
            "INSERT INTO import_batch(id,account_id,file_sha256,display_name,format,"
            "parser_version,namespace,state) VALUES("
            "(SELECT batch_sign * (last_batch_id + 1) FROM import_job_sequence),"
            "?,?,'Meu Pluggy','api','pluggy-1','pluggy','preview')",
            (account_id, digest),
        )
        batch_id = cursor.lastrowid
        assert batch_id is not None
        batch = fetch_one(con, "SELECT * FROM import_batch WHERE id=?", batch_id)
        assert batch is not None
        document = ParsedDocument(
            rows=[r.row for r in entries],
            namespace="pluggy",
            parser_version="pluggy-1",
            competence_month=bill["month"] if bill else None,
        )
        batches.write_preview(con, batch, document)
        con.execute(
            "INSERT INTO pluggy_batch(batch_id,external_account_id,window_from,window_to,"
            " bills_json,missing_json,before_json) VALUES(?,?,?,?,?,?,?)",
            (
                batch_id,
                account["external_id"],
                start.isoformat(),
                end.isoformat(),
                json.dumps([bill] if bill else []),
                json.dumps(missing),
                json.dumps({"account_type": account["type"]}),
            ),
        )
        for number, incoming in enumerate(entries, 1):
            adjust_row(con, batch_id, number, account_id, incoming, all_ids, claimed)
        ids.append(batch_id)
        created.append(batch_id)
    # Um substituto em outra fatura pertence à mesma rodada e continua presente.
    for index, batch_id in enumerate(created):
        con.execute(
            "UPDATE pluggy_batch SET missing_json=? WHERE batch_id=?",
            (
                json.dumps([tx for tx in missing if tx not in claimed] if index == 0 else []),
                batch_id,
            ),
        )
    return ids


def adjust_row(
    con: sqlite3.Connection,
    batch_id: int,
    number: int,
    account_id: int,
    incoming: PluggyRow,
    seen: set[str],
    claimed: set[int],
) -> None:
    exact = fetch_one(
        con,
        "SELECT t.*,l.external_id,l.revision AS link_revision FROM pluggy_link l"
        " JOIN [transaction] t ON t.id=l.transaction_id WHERE l.account_id=?"
        " AND l.external_id=? AND t.voided_at IS NULL",
        account_id,
        incoming.external_id,
    )
    row = incoming.row
    candidates = []
    if exact:
        candidates = [exact]
    else:
        candidates = [
            r
            for r in con.execute(
                "SELECT t.*,l.external_id,l.revision AS link_revision FROM pluggy_link l "
                "JOIN [transaction] t"
                " ON t.id=l.transaction_id WHERE t.account_id=? AND t.amount_cents=?"
                " AND t.posted_on BETWEEN ? AND ? AND t.voided_at IS NULL",
                (
                    account_id,
                    row.amount_cents,
                    (row.posted_on - timedelta(days=7)).isoformat(),
                    (row.posted_on + timedelta(days=7)).isoformat(),
                ),
            )
            if r["external_id"] not in seen and r["id"] not in claimed
        ]
        candidates.sort(
            key=lambda r: (
                r["description_normalized"] != row.description_normalized,
                abs((date.fromisoformat(r["posted_on"]) - row.posted_on).days),
                r["id"],
            )
        )
    selected = None
    if candidates:
        winner = candidates[0]
        tie = len(candidates) > 1 and (
            winner["description_normalized"] == row.description_normalized,
            abs((date.fromisoformat(winner["posted_on"]) - row.posted_on).days),
        ) == (
            candidates[1]["description_normalized"] == row.description_normalized,
            abs((date.fromisoformat(candidates[1]["posted_on"]) - row.posted_on).days),
        )
        safe = (
            not tie and winner["id"] not in claimed and winner["amount_cents"] == row.amount_cents
        )
        con.execute(
            "UPDATE import_row SET decision=?,effect=?,transaction_id=?,candidates_json=?"
            " WHERE batch_id=? AND row_number=?",
            (
                "duplicata" if safe else "revisar",
                "vincular" if safe else None,
                winner["id"] if safe else None,
                json.dumps(
                    [
                        {"transaction_id": r["id"], "match": "fitid" if exact else "data"}
                        for r in candidates
                    ]
                ),
                batch_id,
                number,
            ),
        )
        if safe:
            selected = winner
            claimed.add(winner["id"])
    else:
        current = fetch_one(
            con, "SELECT * FROM import_row WHERE batch_id=? AND row_number=?", batch_id, number
        )
        assert current is not None
        # Um ID já visto nesta rodada não pode absorver outra compra idêntica.
        if current["transaction_id"] is not None:
            link = fetch_one(
                con, "SELECT * FROM pluggy_link WHERE transaction_id=?", current["transaction_id"]
            )
            if current["transaction_id"] in claimed or (link and link["external_id"] in seen):
                con.execute(
                    "UPDATE import_row SET "
                    "decision='nova',effect='criar',transaction_id=NULL,candidates_json='[]'"
                    " WHERE batch_id=? AND row_number=?",
                    (batch_id, number),
                )
            else:
                selected = fetch_one(
                    con,
                    "SELECT *,NULL AS link_revision FROM [transaction] WHERE id=?",
                    current["transaction_id"],
                )
        month = row.posted_on.strftime("%Y-%m")
        file_source = fetch_one(
            con,
            "SELECT 1 FROM [transaction] WHERE account_id=? AND competence_month=?"
            " AND source IN ('ofx','csv','xlsx','pdf') AND voided_at IS NULL",
            account_id,
            month,
        )
        if selected is None and file_source:
            con.execute(
                "UPDATE import_row SET decision='revisar',effect=NULL WHERE batch_id=? AND "
                "row_number=?",
                (batch_id, number),
            )
    if selected is not None:
        claimed.add(selected["id"])
    batch = fetch_one(con, "SELECT competence_month FROM import_batch WHERE id=?", batch_id)
    assert batch is not None
    month = (
        selected["competence_month"]
        if selected
        else (batch["competence_month"] or row.posted_on.strftime("%Y-%m"))
    )
    if batches.closed_months(con, {month}):
        con.execute(
            "UPDATE import_row SET decision='revisar',effect=NULL,error_code='month_closed'"
            " WHERE batch_id=? AND row_number=?",
            (batch_id, number),
        )
    con.execute(
        "INSERT INTO pluggy_row(batch_id,row_number,external_id,bill_id,expecte"
        "d_transaction_revision,expected_link_revision)"
        " VALUES(?,?,?,?,?,?)",
        (
            batch_id,
            number,
            incoming.external_id,
            incoming.bill_id,
            selected["revision"] if selected else None,
            selected["link_revision"] if selected else None,
        ),
    )


def before_commit(con: sqlite3.Connection, batch: sqlite3.Row) -> None:
    meta = fetch_one(con, "SELECT * FROM pluggy_batch WHERE batch_id=?", batch["id"])
    if meta is None:
        raise api_error(409, "preview_stale", "Descarte a prévia e sincronize pelo Meu Pluggy.")
    current = _active_mapping(con, meta["external_account_id"])
    account_type = _batch_account_type(meta, batch["row_count"])
    if (
        current is None
        or current["account_id"] != batch["account_id"]
        or (account_type is not None and current["type"] != account_type)
    ):
        raise api_error(
            409, "pluggy_mapping", "O vínculo do Meu Pluggy mudou. Descarte a prévia e sincronize."
        )
    _require_brl_account(con, batch["account_id"], current["type"])
    if account_type is None and json.loads(meta["missing_json"]):
        # Uma prévia antiga vazia ainda pode alterar o estado de lançamentos desaparecidos.
        raise api_error(409, "preview_stale", "Descarte a prévia e sincronize pelo Meu Pluggy.")
    for row in con.execute(
        "SELECT r.*,p.expected_transaction_revision,p.expected_link_revision"
        " FROM import_row r JOIN pluggy_row p USING(batch_id,row_number) WHERE r.batch_id=?",
        (batch["id"],),
    ):
        month = batch["competence_month"] or row["posted_on"][:7]
        open_months(con, {month})
        if row["transaction_id"] is not None:
            target = fetch_one(
                con,
                "SELECT * FROM [transaction] WHERE id=? AND voided_at IS NULL",
                row["transaction_id"],
            )
            if target is None or (
                row["expected_transaction_revision"] is not None
                and target["revision"] != row["expected_transaction_revision"]
            ):
                raise api_error(409, "preview_stale", "Um lançamento mudou. Gere a prévia de novo.")
            open_months(con, {target["competence_month"]})
            link = fetch_one(
                con, "SELECT * FROM pluggy_link WHERE transaction_id=?", row["transaction_id"]
            )
            if row["expected_link_revision"] is not None and (
                link is None or link["revision"] != row["expected_link_revision"]
            ):
                raise api_error(409, "preview_stale", "A origem mudou. Gere a prévia de novo.")
    created_invoices = []
    for bill in json.loads(meta["bills_json"]):
        open_months(con, {bill["month"]})
        existing = fetch_one(
            con,
            "SELECT * FROM invoice WHERE account_id=? AND competence_month=?",
            batch["account_id"],
            bill["month"],
        )
        if existing:
            if (existing["closes_on"], existing["due_on"], existing["informed_total_cents"]) != (
                bill["closes_on"],
                bill["due_on"],
                bill["total_cents"],
            ):
                raise api_error(
                    409,
                    "pluggy_bill_conflict",
                    "A fatura mudou. Confira a fatura antes de importar.",
                )
        else:
            cursor = con.execute(
                "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,infor"
                "med_total_cents,statement_status)"
                " VALUES(?,?,?,?,?,'aberta')",
                (
                    batch["account_id"],
                    bill["month"],
                    bill["closes_on"],
                    bill["due_on"],
                    bill["total_cents"],
                ),
            )
            created_invoices.append(cursor.lastrowid)
    before = json.loads(meta["before_json"])
    before.update(links={}, invoices=created_invoices)
    con.execute(
        "UPDATE pluggy_batch SET before_json=? WHERE batch_id=?",
        (json.dumps(before), batch["id"]),
    )


def after_commit(con: sqlite3.Connection, batch_id: int) -> None:
    meta = fetch_one(con, "SELECT * FROM pluggy_batch WHERE batch_id=?", batch_id)
    if meta is None:
        return
    before = json.loads(meta["before_json"])
    after = {}
    for row in con.execute(
        "SELECT r.transaction_id,p.external_id FROM import_row r JOIN pluggy_row p "
        "USING(batch_id,row_number)"
        " WHERE r.batch_id=? AND r.effect<>'ignorar' AND r.transaction_id IS NOT NULL",
        (batch_id,),
    ).fetchall():
        tx_id = row["transaction_id"]
        previous = fetch_one(con, "SELECT * FROM pluggy_link WHERE transaction_id=?", tx_id)
        before["links"][str(tx_id)] = dict(previous) if previous else None
        history = json.loads(previous["external_id_history"]) if previous else []
        if previous and previous["external_id"] != row["external_id"]:
            history.append(previous["external_id"])
        account_id = con.execute(
            "SELECT account_id FROM [transaction] WHERE id=?", (tx_id,)
        ).fetchone()[0]
        taken = fetch_one(
            con,
            "SELECT transaction_id FROM pluggy_link WHERE account_id=? AND "
            "external_id=? AND transaction_id<>?",
            account_id,
            row["external_id"],
            tx_id,
        )
        if taken:
            raise api_error(
                409, "pluggy_id_conflict", "Esse código já está ligado. Gere a prévia de novo."
            )
        con.execute(
            "INSERT INTO pluggy_link(transaction_id,account_id,external_id,external"
            "_id_history) VALUES(?,?,?,?)"
            " ON CONFLICT(transaction_id) DO UPDATE SET external_id=excluded.external_id,"
            "external_id_history=excluded.external_id_history,source_missing=0,revi"
            "sion=pluggy_link.revision+1",
            (tx_id, account_id, row["external_id"], json.dumps(history)),
        )
        after[str(tx_id)] = dict(
            con.execute("SELECT * FROM pluggy_link WHERE transaction_id=?", (tx_id,)).fetchone()
        )
    for tx_id in json.loads(meta["missing_json"]):
        if str(tx_id) in after:
            continue
        target = fetch_one(
            con, "SELECT * FROM [transaction] WHERE id=? AND voided_at IS NULL", tx_id
        )
        previous = fetch_one(con, "SELECT * FROM pluggy_link WHERE transaction_id=?", tx_id)
        if not target or not previous or batches.closed_months(con, {target["competence_month"]}):
            continue
        before["links"][str(tx_id)] = dict(previous)
        con.execute(
            "UPDATE pluggy_link SET source_missing=1,revision=revision+1 WHERE transaction_id=?",
            (tx_id,),
        )
        after[str(tx_id)] = dict(
            con.execute("SELECT * FROM pluggy_link WHERE transaction_id=?", (tx_id,)).fetchone()
        )
    con.execute(
        "UPDATE pluggy_batch SET before_json=?,after_json=? WHERE batch_id=?",
        (json.dumps(before), json.dumps(after), batch_id),
    )


def undo_dependencies(con: sqlite3.Connection, batch_id: int) -> int:
    meta = fetch_one(con, "SELECT * FROM pluggy_batch WHERE batch_id=?", batch_id)
    if meta is None:
        return 0
    dependent = 0
    for tx_id, expected in json.loads(meta["after_json"]).items():
        current = fetch_one(con, "SELECT * FROM pluggy_link WHERE transaction_id=?", int(tx_id))
        if current is None or dict(current) != expected:
            dependent += 1
        target = fetch_one(con, "SELECT competence_month FROM [transaction] WHERE id=?", int(tx_id))
        if target and batches.closed_months(con, {target["competence_month"]}):
            dependent += 1
    return dependent


def after_undo(con: sqlite3.Connection, batch_id: int) -> None:
    meta = fetch_one(con, "SELECT * FROM pluggy_batch WHERE batch_id=?", batch_id)
    if meta is None:
        return
    before = json.loads(meta["before_json"])
    for tx_id, previous in before["links"].items():
        if previous is None:
            con.execute("DELETE FROM pluggy_link WHERE transaction_id=?", (int(tx_id),))
        else:
            con.execute(
                "UPDATE pluggy_link SET "
                "external_id=?,external_id_history=?,source_missing=?,revision=?"
                " WHERE transaction_id=?",
                (
                    previous["external_id"],
                    previous["external_id_history"],
                    previous["source_missing"],
                    previous["revision"],
                    int(tx_id),
                ),
            )
    for invoice_id in before["invoices"]:
        if not fetch_one(
            con, "SELECT 1 FROM [transaction] WHERE invoice_id=? AND voided_at IS NULL", invoice_id
        ) and not fetch_one(con, "SELECT 1 FROM transfer WHERE invoice_id=?", invoice_id):
            con.execute(
                "UPDATE [transaction] SET invoice_id=NULL WHERE invoice_id=?", (invoice_id,)
            )
            con.execute("DELETE FROM invoice WHERE id=?", (invoice_id,))


def review_missing(con: sqlite3.Connection, tx_id: int, action: str, revision: int) -> None:
    with write_tx(con):
        link = fetch_one(con, "SELECT * FROM pluggy_link WHERE transaction_id=?", tx_id)
        if link is None or link["source_missing"] != 1 or link["revision"] != revision:
            raise api_error(
                409, "revision_conflict", "O lançamento mudou. Atualize antes de revisar."
            )
        target = fetch_one(con, "SELECT * FROM [transaction] WHERE id=?", tx_id)
        assert target is not None
        open_months(con, {target["competence_month"]})
        if action == "delete":
            if (
                target["installment_id"]
                or target["invoice_id"]
                or fetch_one(
                    con,
                    "SELECT 1 FROM transfer WHERE out_transaction_id=? OR in_transaction_id=?",
                    tx_id,
                    tx_id,
                )
                or fetch_one(
                    con,
                    "SELECT 1 FROM [transaction] WHERE reversal_of_id=? OR iof_of_id=?",
                    tx_id,
                    tx_id,
                )
            ):
                raise api_error(
                    409,
                    "undo_dependency",
                    "O lançamento tem vínculos. Revise os vínculos antes de apagar.",
                )
            con.execute(
                "UPDATE [transaction] SET voided_at=?,revision=revision+1 WHERE id=?",
                (now_iso(), tx_id),
            )
        con.execute(
            "UPDATE pluggy_link SET source_missing=2,revision=revision+1 WHERE transaction_id=?",
            (tx_id,),
        )
