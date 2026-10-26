"""Leitura da tela: mesma avaliação da carteira, respeitando o fechamento de cada mês."""

import calendar
import json
import sqlite3
from datetime import date

from pydantic import ValidationError

from app.errors import api_error
from app.models.investments import (
    HistoryPoint,
    ManualBalanceRevision,
    OverviewOut,
    StakingIncome,
    SummaryOut,
)
from app.services.investments import assets, balance, valuation
from core.investments.decimals import exact_cents
from core.investments.guardado import guardado_basis
from core.investments.types import GuardadoBasis


def _summary(con: sqlite3.Connection, on: date) -> SummaryOut:
    result = valuation.summary(con, on=on)
    missing = not result.accounts
    for account in result.accounts:
        kinds = (
            ("compra", "venda", "vencimento")
            if guardado_basis(account.custodian) is GuardadoBasis.negociacao
            else ("entrada_de_dinheiro", "retirada")
        )
        eligible = con.execute(
            "SELECT 1 FROM investment_movement WHERE account_id = ?"
            f" AND posted_on <= ? AND kind IN ({','.join('?' for _ in kinds)}) LIMIT 1",
            (account.account_id, on.isoformat(), *kinds),
        ).fetchone()
        if not eligible:
            account.guardado_cents = account.rendeu_cents = None
            account.guardado_reason = "sem_movimentacao"
            missing = True
    if missing:
        result.total.guardado_cents = result.total.rendeu_cents = None
        result.total.guardado_reason = "sem_movimentacao"
    return result


def _closed(con: sqlite3.Connection) -> dict[str, SummaryOut]:
    if not con.execute(
        "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'month_close'"
    ).fetchone():
        return {}
    result = {}
    for row in con.execute("SELECT month, snapshot_json FROM month_close WHERE state = 'fechado'"):
        try:
            snapshot = json.loads(row["snapshot_json"])
            if isinstance(snapshot, dict) and "investments" in snapshot:
                result[row["month"]] = SummaryOut.model_validate(snapshot["investments"])
        except (TypeError, ValueError, ValidationError):
            raise api_error(
                503,
                "investment_snapshot_invalid",
                "Não foi possível ler os investimentos do mês fechado.",
            ) from None
    return result


def _staking(con: sqlite3.Connection, on: date) -> StakingIncome:
    rows = con.execute(
        "SELECT m.posted_on, m.amount_cents FROM investment_movement m"
        " JOIN account a ON a.id = m.account_id"
        " WHERE a.kind = 'investimento' AND a.custodian = 'OKX' AND a.archived_at IS NULL"
        " AND m.kind = 'rendimento' AND m.external_namespace = 'okx:csv:funding'"
        " AND m.external_id LIKE 'yield:%'"
        " AND m.posted_on BETWEEN ? AND ? ORDER BY m.posted_on",
        (date(on.year, 1, 1).isoformat(), on.isoformat()),
    ).fetchall()

    def total(items: list[sqlite3.Row]) -> int | None:
        if not items or any(row["amount_cents"] is None for row in items):
            return None
        return exact_cents(sum(row["amount_cents"] for row in items))

    return StakingIncome(
        month_cents=total([row for row in rows if row["posted_on"][:7] == on.isoformat()[:7]]),
        year_cents=total(rows),
        last_on=date.fromisoformat(rows[-1]["posted_on"]) if rows else None,
    )


def overview(con: sqlite3.Connection, *, on: date) -> OverviewOut:
    closed = _closed(con)
    history = []
    for offset in range(12, -1, -1):
        year, zero_month = divmod(on.year * 12 + on.month - 1 - offset, 12)
        month = zero_month + 1
        day = on if offset == 0 else date(year, month, calendar.monthrange(year, month)[1])
        frozen = closed.get(day.isoformat()[:7]) if offset else None
        history.append(
            HistoryPoint(
                as_of=day,
                source="month_close" if frozen else "positions",
                summary=frozen if frozen else _summary(con, day),
            )
        )
    current = history[-1].summary
    account_ids = {account.account_id for account in current.accounts}
    all_assets = assets.list_assets(con)
    usd = next(
        (
            asset
            for asset in all_assets
            if asset.kind == "moeda"
            and asset.symbol == "USD"
            and asset.market == "nenhum"
            and asset.quote_currency == "BRL"
            and not asset.archived_at
        ),
        None,
    )
    return OverviewOut(
        summary=current,
        positions=[
            p for p in valuation.valued_positions(con, on=on) if p.account_id in account_ids
        ],
        assets=all_assets,
        history=history,
        staking=_staking(con, on),
        manual_balances=[
            ManualBalanceRevision(
                account_id=account.account_id,
                asset_id=asset.id,
                revision=balance.revision(con, account.account_id, asset.id, usd.id),
            )
            for account in current.accounts
            if account.custodian == "DriveWealth" and account.currency == "USD" and usd is not None
            for asset in all_assets
            if asset.quote_currency == "USD" and not asset.archived_at
        ],
    )
