"""Reserva e observações da carteira (R12 §4.2); nenhuma leitura grava estado."""

import hashlib
import json
import sqlite3
from dataclasses import dataclass
from datetime import date, datetime
from typing import Literal

from pydantic import BaseModel, Field

from app.db import write_tx
from app.errors import api_error
from core.goals.model import Identifier, Model
from core.investments.decimals import NumericRangeError, exact_cents
from core.investments.guardado import MovementEntry, guardado_basis, guardado_cents
from core.investments.types import MovementKind
from core.time.capacity import FUSO


class Pair(Model):
    account_id: Identifier
    asset_id: Identifier


class PortfolioSelection(Model):
    expected_revision: Identifier
    pairs: list[Pair] = Field(max_length=200)


class PortfolioOption(Pair):
    account_name: str
    asset_name: str
    primary_goal_id: int | None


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
    pairs: list[Pair]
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
    area_id = (
        area[0]
        if area
        else con.execute("INSERT INTO life_area(name) VALUES ('Dinheiro')").lastrowid
    )
    cursor = con.execute(
        "INSERT INTO goal(area_id,title,unit,target,initial_value,start_date,"
        "tolerance,remaining_minutes) "
        "VALUES (?, 'Reserva de emergência','BRL',?,0,?,0,0)",
        (area_id, target, datetime.now(FUSO).date().isoformat()),
    )
    con.execute("UPDATE settings SET reserve_goal_id=? WHERE id=1", (cursor.lastrowid,))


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
        total += saved
        if any(p["quality"] == "estimada" for p in parts) or any(
            m["brl_quality"] == "estimado" for m in movements
        ):
            quality = "estimated"
        evidence.append(
            [
                link["id"],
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
        exact_cents(sum(p.vale_hoje_cents for p in valued if p.vale_hoje_cents is not None))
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
            "l.goal_id AS primary_goal_id FROM position p JOIN account a ON a.id=p.account_id "
            "JOIN asset s ON s.id=p.asset_id LEFT JOIN goal_link l ON l.account_id=p.account_id "
            "AND l.asset_id=p.asset_id AND l.role='progresso' AND l.kind='investimento' "
            "WHERE a.archived_at IS NULL AND s.archived_at IS NULL ORDER BY a.name,s.name"
        )
    ]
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
        pairs=[Pair(account_id=a, asset_id=s) for a, s in sorted(pairs)],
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
                    con.execute("DELETE FROM goal_link WHERE id=?", (row["id"],))
            for account_id, asset_id in sorted(wanted - old):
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
