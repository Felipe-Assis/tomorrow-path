"""Reserva e observações da carteira (R12 §4.2); nenhuma leitura grava estado."""

import hashlib
import json
import sqlite3
from dataclasses import dataclass
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field

from app.db import write_tx
from app.errors import api_error
from app.services.routine_ids import routine_id_allocator
from core import clock as wall_clock
from core.goals.allocation import Fraction, allocate_cents
from core.goals.model import Identifier, Model
from core.investments.decimals import NumericRangeError, exact_cents
from core.investments.guardado import MovementEntry, guardado_basis, guardado_cents
from core.investments.types import MovementKind
from core.time.capacity import FUSO


class Pair(Model):
    account_id: Identifier
    asset_id: Identifier


class SelectedPair(Pair):
    fraction: Fraction = Decimal(1)


class AllocationRevision(Model):
    goal_id: Identifier
    expected_revision: Identifier


class Allocation(AllocationRevision):
    fraction: Fraction


class PairAllocation(Pair):
    allocations: list[Allocation] = Field(max_length=200)
    removed: list[AllocationRevision] = Field(default_factory=list, max_length=200)


class PortfolioSelection(Model):
    expected_revision: Identifier
    pairs: list[SelectedPair] = Field(max_length=200)


class PortfolioOption(Pair):
    account_name: str
    asset_name: str
    primary_goal_id: int | None
    allocations: list[Allocation] = Field(default_factory=list)
    archived: bool = False


class PortfolioOut(BaseModel):
    goal_id: int
    revision: int
    title: str
    target_cents: int
    contribution_cents: int | None
    guardado_cents: int | None
    vale_hoje_cents: int | None
    month_saved_cents: int | None
    month_status: Literal["no_ritmo", "abaixo", "sem_dado"]
    observed_at: datetime | None
    quality: str | None
    stale: bool
    has_crypto: bool
    pairs: list[SelectedPair]
    options: list[PortfolioOption]


def set_reserve_target(con: sqlite3.Connection, target: int | None) -> None:
    current = con.execute("SELECT reserve_goal_id FROM settings WHERE id=1").fetchone()[0]
    if target is None or target == 0:
        if current is not None:
            raise api_error(422, "goal_target_required", "Altere o valor alvo na meta da reserva.")
        return
    if current is not None:
        initial = con.execute("SELECT initial_value FROM goal WHERE id=?", (current,)).fetchone()[0]
        if target < initial:
            raise api_error(422, "invalid_target", "O alvo precisa ser maior que o valor inicial.")
        con.execute("UPDATE goal SET target=?,revision=revision+1 WHERE id=?", (target, current))
        return
    area = con.execute(
        "SELECT id FROM life_area WHERE name='Dinheiro' AND archived=0 ORDER BY id LIMIT 1"
    ).fetchone()
    allocate_id = routine_id_allocator(con)
    if area:
        area_id = area[0]
    else:
        area_id = allocate_id("life_area")
        con.execute("INSERT INTO life_area(id,name) VALUES (?,'Dinheiro')", (area_id,))
    goal_id = allocate_id("goal")
    con.execute(
        "INSERT INTO goal(id,area_id,title,unit,target,initial_value,start_date,"
        "tolerance,remaining_minutes) "
        "VALUES (?, ?, 'Reserva de emergência','BRL',?,0,?,0,0)",
        (goal_id, area_id, target, wall_clock.now(FUSO).date().isoformat()),
    )
    con.execute("UPDATE settings SET reserve_goal_id=? WHERE id=1", (goal_id,))


def validate_pair(con: sqlite3.Connection, goal_id: int, pair: Pair) -> None:
    goal = con.execute("SELECT unit FROM goal WHERE id=?", (goal_id,)).fetchone()
    if goal is None:
        raise api_error(404, "not_found", "Meta não encontrada.")
    if goal[0] != "BRL":
        raise api_error(422, "incompatible_source", "A carteira mede valores em reais.")
    account = con.execute(
        "SELECT 1 FROM account WHERE id=? AND kind='investimento' AND archived_at IS NULL",
        (pair.account_id,),
    ).fetchone()
    asset = con.execute(
        "SELECT 1 FROM asset WHERE id=? AND archived_at IS NULL "
        "AND kind NOT IN ('futuro','direito')",
        (pair.asset_id,),
    ).fetchone()
    if not account or not asset:
        raise api_error(422, "investment_unknown", "Escolha uma conta e um ativo disponíveis.")


def _links(con: sqlite3.Connection, goal_id: int) -> list[sqlite3.Row]:
    return con.execute(
        "SELECT l.*,a.custodian FROM goal_link l JOIN account a ON a.id=l.account_id "
        "WHERE goal_id=? AND l.kind='investimento' AND role='progresso' ORDER BY l.id",
        (goal_id,),
    ).fetchall()


def pair_allocations(con: sqlite3.Connection, pair: Pair) -> list[Allocation]:
    return [
        Allocation(goal_id=r["goal_id"], expected_revision=r["revision"], fraction=r["fraction"])
        for r in con.execute(
            "SELECT l.goal_id,l.fraction,g.revision FROM goal_link l JOIN goal g ON g.id=l.goal_id "
            "WHERE l.account_id=? AND l.asset_id=? AND l.kind='investimento' "
            "AND l.role='progresso' ORDER BY l.goal_id",
            (pair.account_id, pair.asset_id),
        )
    ]


def allocated_value(con: sqlite3.Connection, pair: Pair, goal_id: int, value: int) -> int:
    shares = [(a.goal_id, a.fraction) for a in pair_allocations(con, pair)]
    return allocate_cents(value, shares)[goal_id]


def validate_full_link(con: sqlite3.Connection, pair: Pair, fraction: Decimal) -> None:
    if fraction != 1:
        raise api_error(422, "allocation_sum", "A soma precisa dar 100%.")
    if pair_allocations(con, pair):
        raise api_error(409, "link_conflict", "Um investimento já está ligado a outra meta.")


def validate_unlink(con: sqlite3.Connection, pair: Pair) -> None:
    if len(pair_allocations(con, pair)) > 1:
        raise api_error(409, "allocation_shared", "Altere os percentuais das metas ligadas.")


@dataclass
class Observation:
    value: int
    observed_on: str
    oldest_on: str
    quality: str
    fingerprint: str


def _observation(con: sqlite3.Connection, goal_id: int, on: date) -> Observation | None:
    links = _links(con, goal_id)
    if not links:
        return None
    total = 0
    quality = "measured"
    dates = []
    evidence = []
    for link in links:
        parts = con.execute(
            "SELECT * FROM position WHERE account_id=? AND asset_id=? AND as_of=("
            "SELECT max(as_of) FROM position WHERE account_id=? AND asset_id=? AND as_of<=?) "
            "ORDER BY venue,situation",
            (
                link["account_id"],
                link["asset_id"],
                link["account_id"],
                link["asset_id"],
                on.isoformat(),
            ),
        ).fetchall()
        parts = [p for p in parts if p["origin"] != "calculada"] or parts
        if not parts or any(p["quality"] == "desconhecida" for p in parts):
            return None
        dates.append(parts[0]["as_of"])
        applied = [p["applied_cents"] for p in parts]
        movements = []
        if any(v is not None for v in applied):
            if any(v is None for v in applied):
                return None
            saved = sum(applied)
        else:
            kinds = (
                ("compra", "venda", "vencimento")
                if link["custodian"] == "B3"
                else ("entrada_de_dinheiro", "retirada")
            )
            movements = con.execute(
                "SELECT kind,amount_cents,posted_on,brl_quality FROM investment_movement "
                "WHERE account_id=? AND asset_id=? AND posted_on<=? ORDER BY posted_on,id",
                (link["account_id"], link["asset_id"], parts[0]["as_of"]),
            ).fetchall()
            movements = [m for m in movements if m["kind"] in kinds]
            if not movements:
                return None
            saved = guardado_cents(
                [
                    MovementEntry(
                        MovementKind(m["kind"]),
                        m["amount_cents"],
                        date.fromisoformat(m["posted_on"]),
                    )
                    for m in movements
                ],
                guardado_basis(link["custodian"]),
            ).cents
            if saved is None:
                return None
        if saved < 0:
            # Retiradas acima do histórico disponível não medem progresso acumulado.
            return None
        pair = Pair(account_id=link["account_id"], asset_id=link["asset_id"])
        total += allocated_value(con, pair, goal_id, saved)
        if any(p["quality"] == "estimada" for p in parts) or any(
            m["brl_quality"] == "estimado" for m in movements
        ):
            quality = "estimated"
        evidence.append(
            [
                link["id"],
                [(a.goal_id, str(a.fraction.normalize())) for a in pair_allocations(con, pair)],
                [
                    {k: p[k] for k in p.keys() if k not in ("created_at", "batch_key")}
                    for p in parts
                ],
                [dict(m) for m in movements],
            ]
        )
    fingerprint = hashlib.sha256(json.dumps(evidence, sort_keys=True).encode()).hexdigest()
    try:
        value = exact_cents(total)
    except NumericRangeError:
        raise api_error(
            422, "investment_value_out_of_range", "Valor fora da faixa permitida."
        ) from None
    return Observation(value, max(dates), min(dates), quality, fingerprint)


def snapshot_goal(con: sqlite3.Connection, goal_id: int) -> None:
    # Uma seleção nova pode ter fotos mais antigas. Recalcula também as datas
    # anteriores para substituí-las sem mudar o histórico nem a data da evidência.
    dates = con.execute(
        "SELECT p.as_of FROM position p JOIN goal_link l "
        "ON l.account_id=p.account_id AND l.asset_id=p.asset_id "
        "WHERE l.goal_id=? AND l.kind='investimento' AND l.role='progresso' "
        "UNION SELECT substr(observed_at,1,10) FROM goal_progress WHERE goal_id=? "
        "AND source='carteira' AND id NOT IN ("
        "SELECT supersedes_id FROM goal_progress WHERE supersedes_id IS NOT NULL) ORDER BY 1",
        (goal_id, goal_id),
    ).fetchall()
    for row in dates:
        observation = _observation(con, goal_id, date.fromisoformat(row[0]))
        if observation is None:
            continue
        observed_at = observation.observed_on + "T12:00:00+00:00"
        previous_rows = con.execute(
            "SELECT id,source_key FROM goal_progress WHERE goal_id=? AND source='carteira' "
            "AND substr(observed_at,1,10)=? AND id NOT IN ("
            "SELECT supersedes_id FROM goal_progress WHERE supersedes_id IS NOT NULL) ORDER BY id",
            (goal_id, row[0]),
        ).fetchall()
        prefix = f"portfolio:{observation.fingerprint}:"
        for previous in previous_rows or [None]:
            if previous and previous["source_key"].startswith(prefix):
                continue
            previous_id = previous["id"] if previous else None
            con.execute(
                "INSERT INTO goal_progress(goal_id,observed_at,value,unit,source,quality,"
                "source_key,supersedes_id) "
                "VALUES (?,?,?,'BRL','carteira',?,?,?)",
                (
                    goal_id,
                    observed_at,
                    observation.value,
                    observation.quality,
                    prefix + str(previous_id or 0),
                    previous_id,
                ),
            )


def snapshot_all(con: sqlite3.Connection) -> None:
    for row in con.execute(
        "SELECT DISTINCT goal_id FROM goal_link WHERE kind='investimento' AND role='progresso'"
    ).fetchall():
        snapshot_goal(con, row[0])


def select_source(con: sqlite3.Connection, goal_id: int) -> None:
    if _links(con, goal_id):
        con.execute(
            "UPDATE goal SET progress_source='carteira',revision=revision+1 WHERE id=?", (goal_id,)
        )
        snapshot_goal(con, goal_id)
    else:
        # Sem vínculo, volta ao registro manual preservando a última medida conhecida.
        last = con.execute(
            "SELECT * FROM goal_progress WHERE goal_id=? AND source='carteira' "
            "AND id NOT IN (SELECT supersedes_id FROM goal_progress "
            "WHERE supersedes_id IS NOT NULL) "
            "ORDER BY observed_at DESC,id DESC LIMIT 1",
            (goal_id,),
        ).fetchone()
        if last:
            con.execute(
                "INSERT OR IGNORE INTO goal_progress(goal_id,observed_at,value,unit,"
                "source,quality,source_key) "
                "VALUES (?,?,?,'BRL','manual',?,?)",
                (
                    goal_id,
                    last["observed_at"],
                    last["value"],
                    last["quality"],
                    f"unlinked:{last['id']}",
                ),
            )
        con.execute(
            "UPDATE goal SET progress_source='manual',revision=revision+1 WHERE id=?", (goal_id,)
        )


def portfolio(con: sqlite3.Connection, goal_id: int, on: date) -> PortfolioOut:
    from app.services.investments.valuation import valued_positions

    goal = con.execute("SELECT * FROM goal WHERE id=?", (goal_id,)).fetchone()
    if goal is None:
        raise api_error(404, "not_found", "Meta não encontrada.")
    if goal["unit"] != "BRL":
        raise api_error(422, "incompatible_source", "A carteira mede valores em reais.")
    links = _links(con, goal_id)
    pairs = {(r["account_id"], r["asset_id"]) for r in links}
    observation = _observation(con, goal_id, on)
    previous = con.execute(
        "SELECT * FROM goal_progress WHERE goal_id=? AND source=? AND substr(observed_at,1,10)<=? "
        "AND id NOT IN (SELECT supersedes_id FROM goal_progress WHERE supersedes_id IS NOT NULL) "
        "ORDER BY observed_at DESC,id DESC LIMIT 1",
        (goal_id, goal["progress_source"], on.isoformat()),
    ).fetchone()
    valued = [p for p in valued_positions(con, on=on) if (p.account_id, p.asset_id) in pairs]
    value = (
        exact_cents(
            sum(
                allocated_value(
                    con,
                    Pair(account_id=p.account_id, asset_id=p.asset_id),
                    goal_id,
                    p.vale_hoje_cents,
                )
                for p in valued
                if p.vale_hoje_cents is not None
            )
        )
        if len(valued) == len(pairs)
        and pairs
        and all(p.vale_hoje_cents is not None for p in valued)
        else None
    )
    month_start = on.replace(day=1)
    prior_month_end = date.fromordinal(month_start.toordinal() - 1)
    baseline = _observation(con, goal_id, prior_month_end)
    # Cada par precisa ter uma posição nos dois meses, sem inventar cobertura.
    monthly = (
        observation.value - baseline.value
        if observation
        and baseline
        and observation.oldest_on >= month_start.isoformat()
        and baseline.oldest_on >= prior_month_end.replace(day=1).isoformat()
        else None
    )
    expected = goal["contribution_cents"]
    options = [
        PortfolioOption(**dict(row))
        for row in con.execute(
            "SELECT DISTINCT p.account_id,p.asset_id,a.name AS account_name,s.name AS asset_name,"
            "(SELECT min(l.goal_id) FROM goal_link l WHERE l.account_id=p.account_id "
            "AND l.asset_id=p.asset_id AND l.role='progresso' AND l.kind='investimento') "
            "AS primary_goal_id,(a.archived_at IS NOT NULL OR s.archived_at IS NOT NULL) "
            "AS archived FROM (SELECT account_id,asset_id FROM position UNION "
            "SELECT account_id,asset_id FROM goal_link WHERE goal_id=? "
            "AND kind='investimento' AND role='progresso') p "
            "JOIN account a ON a.id=p.account_id "
            "JOIN asset s ON s.id=p.asset_id "
            "WHERE (a.archived_at IS NULL AND s.archived_at IS NULL) OR EXISTS ("
            "SELECT 1 FROM goal_link l WHERE l.goal_id=? AND l.account_id=p.account_id "
            "AND l.asset_id=p.asset_id AND l.kind='investimento' AND l.role='progresso') "
            "ORDER BY a.name,s.name",
            (goal_id, goal_id),
        )
    ]
    for option in options:
        option.allocations = pair_allocations(con, option)
    return PortfolioOut(
        goal_id=goal_id,
        revision=goal["revision"],
        title=goal["title"],
        target_cents=goal["target"],
        contribution_cents=expected,
        guardado_cents=previous["value"] if previous else None,
        vale_hoje_cents=value,
        month_saved_cents=monthly,
        month_status="sem_dado"
        if monthly is None or expected is None
        else "no_ritmo"
        if monthly >= expected
        else "abaixo",
        observed_at=previous["observed_at"] if previous else None,
        quality=previous["quality"] if previous else None,
        stale=bool(links) and observation is None,
        has_crypto=bool(
            con.execute(
                "SELECT 1 FROM goal_link l JOIN asset a ON a.id=l.asset_id "
                "WHERE l.goal_id=? AND l.role='progresso' AND a.kind='cripto' LIMIT 1",
                (goal_id,),
            ).fetchone()
        ),
        pairs=[
            SelectedPair(account_id=r["account_id"], asset_id=r["asset_id"], fraction=r["fraction"])
            for r in links
        ],
        options=options,
    )


def replace_selection(
    con: sqlite3.Connection, goal_id: int, body: PortfolioSelection, on: date
) -> PortfolioOut:
    try:
        with write_tx(con):
            goal = con.execute("SELECT * FROM goal WHERE id=?", (goal_id,)).fetchone()
            if goal is None:
                raise api_error(404, "not_found", "Meta não encontrada.")
            if goal["revision"] != body.expected_revision:
                raise api_error(409, "revision_conflict", "A meta mudou. Atualize antes de salvar.")
            wanted = {(p.account_id, p.asset_id) for p in body.pairs}
            if len(wanted) != len(body.pairs):
                raise api_error(422, "duplicate_pair", "Escolha cada investimento uma vez.")
            for pair in body.pairs:
                validate_pair(con, goal_id, pair)
            existing = _links(con, goal_id)
            old = {(r["account_id"], r["asset_id"]) for r in existing}
            for row in existing:
                if (row["account_id"], row["asset_id"]) not in wanted:
                    validate_unlink(
                        con, Pair(account_id=row["account_id"], asset_id=row["asset_id"])
                    )
                    con.execute("DELETE FROM goal_link WHERE id=?", (row["id"],))
            fractions = {(p.account_id, p.asset_id): p.fraction for p in body.pairs}
            for row in existing:
                pair_key = (row["account_id"], row["asset_id"])
                if pair_key in wanted and fractions[pair_key] != Decimal(row["fraction"]):
                    raise api_error(
                        409, "allocation_shared", "Altere os percentuais das metas ligadas."
                    )
            for account_id, asset_id in sorted(wanted - old):
                validate_full_link(
                    con,
                    Pair(account_id=account_id, asset_id=asset_id),
                    fractions[(account_id, asset_id)],
                )
                con.execute(
                    "INSERT INTO goal_link(goal_id,kind,role,account_id,asset_id) "
                    "VALUES (?,'investimento','progresso',?,?)",
                    (goal_id, account_id, asset_id),
                )
            if wanted != old:
                select_source(con, goal_id)
            return portfolio(con, goal_id, on)
    except sqlite3.IntegrityError:
        raise api_error(
            409, "link_conflict", "Um investimento já está ligado a outra meta."
        ) from None


def replace_allocation(
    con: sqlite3.Connection, body: PairAllocation, on: date
) -> list[PortfolioOut]:
    ids = [a.goal_id for a in [*body.allocations, *body.removed]]
    if len(set(ids)) != len(ids):
        raise api_error(422, "duplicate_goal", "Escolha cada meta uma vez.")
    if body.allocations and sum(a.fraction for a in body.allocations) != 1:
        raise api_error(422, "allocation_sum", "A soma precisa dar 100%.")
    try:
        with write_tx(con):
            current = pair_allocations(con, body)
            if not {a.goal_id for a in current}.issubset(ids):
                raise api_error(
                    409,
                    "allocation_conflict",
                    "Os investimentos mudaram. Atualize antes de salvar.",
                )
            if not {a.goal_id for a in body.removed}.issubset({a.goal_id for a in current}):
                raise api_error(
                    409,
                    "allocation_conflict",
                    "Os investimentos mudaram. Atualize antes de salvar.",
                )
            for item in [*body.allocations, *body.removed]:
                if item in body.allocations:
                    validate_pair(con, item.goal_id, body)
                # Os removidos já pertencem ao par; arquivar não pode impedir o desligamento.
                revision = con.execute(
                    "SELECT revision FROM goal WHERE id=?", (item.goal_id,)
                ).fetchone()[0]
                if revision != item.expected_revision:
                    raise api_error(
                        409, "revision_conflict", "A meta mudou. Atualize antes de salvar."
                    )
            old = {a.goal_id: a.fraction for a in current}
            wanted = {a.goal_id: a.fraction for a in body.allocations}
            if old != wanted:
                for goal_id in old.keys() - wanted.keys():
                    con.execute(
                        "DELETE FROM goal_link WHERE goal_id=? AND account_id=? AND asset_id=? "
                        "AND kind='investimento' AND role='progresso'",
                        (goal_id, body.account_id, body.asset_id),
                    )
                for goal_id, fraction in wanted.items():
                    if goal_id in old:
                        con.execute(
                            "UPDATE goal_link SET fraction=? WHERE goal_id=? AND account_id=? "
                            "AND asset_id=? AND kind='investimento' AND role='progresso'",
                            (str(fraction.normalize()), goal_id, body.account_id, body.asset_id),
                        )
                    else:
                        con.execute(
                            "INSERT INTO goal_link(goal_id,kind,role,account_id,asset_id,fraction) "
                            "VALUES (?,'investimento','progresso',?,?,?)",
                            (goal_id, body.account_id, body.asset_id, str(fraction.normalize())),
                        )
                for goal_id in sorted(set(old) | set(wanted)):
                    select_source(con, goal_id)
            return [portfolio(con, goal_id, on) for goal_id in sorted(ids)]
    except sqlite3.IntegrityError:
        raise api_error(
            409, "link_conflict", "Este vínculo ou fonte de progresso já existe."
        ) from None
