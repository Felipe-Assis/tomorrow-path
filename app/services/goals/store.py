"""Persistência transacional de metas e listas; GETs só leem."""

import sqlite3
from datetime import UTC
from decimal import Decimal
from typing import Any

from pydantic import BaseModel, ValidationError

from app.db import write_tx
from app.errors import api_error
from app.services.goals import portfolio_progress, room_progress
from app.services.routine_ids import ROUTINE_TABLES, RoutineIdAllocator, routine_id_allocator
from core import clock as wall_clock
from core.goals import model as m
from core.investments.decimals import format_decimal


def now() -> str:
    return wall_clock.now(UTC).isoformat()


def measure_fields(fields: dict[str, Any], unit: str) -> dict[str, Any]:
    for key in ("target", "initial_value", "pace", "tolerance", "value"):
        if key in fields and fields[key] is not None:
            value = Decimal(fields[key])
            fields[key] = int(value) if unit == "BRL" else format_decimal(value)
    return fields


def row(con: sqlite3.Connection, table: str, identifier: int) -> dict[str, Any]:
    value = con.execute(f"SELECT * FROM {table} WHERE id=?", (identifier,)).fetchone()
    if value is None:
        messages = {
            "life_area": "Área não encontrada.",
            "goal": "Meta não encontrada.",
            "milestone": "Etapa não encontrada.",
            "finite_list": "Lista não encontrada.",
            "list_item": "Item não encontrado.",
            "task": "Tarefa não encontrada.",
            "habit": "Hábito não encontrado.",
        }
        raise api_error(404, "not_found", messages.get(table, "Registro não encontrado."))
    return dict(value)


def insert(
    con: sqlite3.Connection,
    table: str,
    fields: dict[str, Any],
    *,
    allocate_id: RoutineIdAllocator | None = None,
) -> int:
    if table in ROUTINE_TABLES.values():
        fields = {**fields, "id": (allocate_id or routine_id_allocator(con))(table)}
    cursor = con.execute(
        f"INSERT INTO {table} ({','.join(fields)}) VALUES ({','.join('?' for _ in fields)})",
        tuple(fields.values()),
    )
    assert cursor.lastrowid is not None
    return cursor.lastrowid


def update(con: sqlite3.Connection, table: str, identifier: int, fields: dict[str, Any]) -> None:
    if fields:
        con.execute(
            f"UPDATE {table} SET {','.join(f'{key}=?' for key in fields)},"
            " revision=revision+1 WHERE id=?",
            (*fields.values(), identifier),
        )


def revision(current: dict[str, Any], expected: int) -> None:
    if current["revision"] != expected:
        raise api_error(409, "revision_conflict", "O registro mudou. Atualize antes de salvar.")


def validated[T: BaseModel](schema: type[T], fields: dict[str, Any]) -> T:
    try:
        return schema.model_validate(fields)
    except ValidationError:
        raise api_error(422, "validation_error", "Dados inválidos na requisição.") from None


def merged[T: BaseModel](schema: type[T], current: dict[str, Any], changes: dict[str, Any]) -> T:
    return validated(schema, {**{key: current[key] for key in schema.model_fields}, **changes})


def create_area(con: sqlite3.Connection, body: m.AreaCreate) -> m.Area:
    with write_tx(con):
        identifier = insert(con, "life_area", body.model_dump(mode="json"))
        return m.Area.model_validate(row(con, "life_area", identifier))


def patch_area(con: sqlite3.Connection, identifier: int, body: m.AreaPatch) -> m.Area:
    with write_tx(con):
        current = row(con, "life_area", identifier)
        revision(current, body.expected_revision)
        changes = body.model_dump(mode="json", exclude_unset=True, exclude={"expected_revision"})
        merged(m.AreaCreate, current, changes)
        update(con, "life_area", identifier, changes)
        return m.Area.model_validate(row(con, "life_area", identifier))


def list_areas(con: sqlite3.Connection) -> list[m.Area]:
    return [
        m.Area.model_validate(dict(value))
        for value in con.execute("SELECT * FROM life_area ORDER BY position,id")
    ]


def create_goal(con: sqlite3.Connection, body: m.GoalCreate) -> m.Goal:
    with write_tx(con):
        row(con, "life_area", body.area_id)
        identifier = insert(con, "goal", measure_fields(body.model_dump(mode="json"), body.unit))
        return m.Goal.model_validate(row(con, "goal", identifier))


def patch_goal(con: sqlite3.Connection, identifier: int, body: m.GoalPatch) -> m.Goal:
    with write_tx(con):
        current = row(con, "goal", identifier)
        if body.operation_id is not None:
            event = con.execute(
                "SELECT * FROM goal_state_event WHERE operation_id=?", (str(body.operation_id),)
            ).fetchone()
            if event is not None:
                if event["goal_id"] != identifier or event["to_state"] != body.state:
                    raise api_error(409, "operation_conflict", "Operação já usada.")
                return m.Goal.model_validate(current)
        revision(current, body.expected_revision)
        changes = body.model_dump(
            mode="json",
            exclude_unset=True,
            exclude={"expected_revision", "operation_id", "state_reason"},
        )
        plan = merged(m.GoalCreate, current, changes)
        for link in con.execute(
            "SELECT room,measure,room_year FROM goal_link WHERE goal_id=? AND kind='resumo_sala'",
            (identifier,),
        ):
            room_progress.validate_plan(
                plan.model_dump(mode="json"), link["room"], link["measure"], link["room_year"]
            )
        reserve = con.execute(
            "SELECT 1 FROM settings WHERE reserve_goal_id=?", (identifier,)
        ).fetchone()
        if plan.unit != "BRL" and (
            reserve
            or con.execute(
                "SELECT 1 FROM goal_link WHERE goal_id=? AND kind='investimento'", (identifier,)
            ).fetchone()
        ):
            raise api_error(409, "portfolio_unit", "A meta ligada à carteira usa valores em reais.")
        row(con, "life_area", plan.area_id)
        if (
            plan.unit != current["unit"]
            and con.execute(
                "SELECT 1 FROM goal_progress WHERE goal_id=? UNION ALL "
                "SELECT 1 FROM milestone WHERE goal_id=? AND target IS NOT NULL LIMIT 1",
                (identifier, identifier),
            ).fetchone()
        ):
            raise api_error(
                409, "unit_has_history", "A unidade já é usada por etapas ou observações."
            )
        if plan.state != current["state"]:
            if body.operation_id is None:
                raise api_error(422, "operation_required", "Informe a identificação da operação.")
            insert(
                con,
                "goal_state_event",
                {
                    "goal_id": identifier,
                    "from_state": current["state"],
                    "to_state": plan.state,
                    "happened_at": now(),
                    "reason": body.state_reason,
                    "operation_id": str(body.operation_id),
                },
            )
        if "unit" in changes:
            for key in ("target", "initial_value", "pace", "tolerance"):
                changes[key] = plan.model_dump(mode="json")[key]
        update(con, "goal", identifier, measure_fields(changes, plan.unit))
        if reserve and "target" in changes:
            con.execute("UPDATE settings SET revision=revision+1 WHERE id=1")
        return m.Goal.model_validate(row(con, "goal", identifier))


def list_goals(
    con: sqlite3.Connection, area_id: int | None, state: m.GoalState | None
) -> list[m.Goal]:
    return [
        m.Goal.model_validate(dict(value))
        for value in con.execute(
            "SELECT * FROM goal WHERE (? IS NULL OR area_id=?) "
            "AND (? IS NULL OR state=?) ORDER BY id",
            (area_id, area_id, state, state),
        )
    ]


def goal_detail(con: sqlite3.Connection, identifier: int) -> m.GoalDetail:
    current = row(con, "goal", identifier)
    observation = con.execute(
        "SELECT * FROM goal_progress AS observation WHERE goal_id=? AND source=? "
        "AND (? != 'sala' OR source_key GLOB ?) "
        "AND NOT EXISTS (SELECT 1 FROM goal_progress AS correction "
        "WHERE correction.supersedes_id=observation.id) "
        "ORDER BY observed_at DESC,id DESC LIMIT 1",
        (
            identifier,
            current["progress_source"],
            current["progress_source"],
            room_progress.source_pattern(con, identifier),
        ),
    ).fetchone()
    return m.GoalDetail(
        **current,
        milestones=[
            m.Milestone.model_validate(dict(value))
            for value in con.execute(
                "SELECT * FROM milestone WHERE goal_id=? ORDER BY position,id", (identifier,)
            )
        ],
        links=[
            m.Link.model_validate(dict(value))
            for value in con.execute(
                "SELECT * FROM goal_link WHERE goal_id=? ORDER BY id", (identifier,)
            )
        ],
        current_progress=m.Progress.model_validate(dict(observation)) if observation else None,
    )


def history(con: sqlite3.Connection, identifier: int) -> m.GoalHistory:
    row(con, "goal", identifier)
    return m.GoalHistory(
        events=[
            m.StateEvent.model_validate(dict(value))
            for value in con.execute(
                "SELECT * FROM goal_state_event WHERE goal_id=? ORDER BY id", (identifier,)
            )
        ],
        observations=[
            m.Progress.model_validate(dict(value))
            for value in con.execute(
                "SELECT * FROM goal_progress WHERE goal_id=? ORDER BY id", (identifier,)
            )
        ],
    )


def create_milestone(
    con: sqlite3.Connection, identifier: int, body: m.MilestoneCreate
) -> m.Milestone:
    with write_tx(con):
        plan = row(con, "goal", identifier)
        if (
            body.target is not None
            and plan["unit"] == "BRL"
            and (body.target != body.target.to_integral_value() or body.target > m.MAX_INTEGER)
        ):
            raise api_error(422, "invalid_cents", "Use centavos inteiros.")
        key = insert(
            con,
            "milestone",
            {"goal_id": identifier, **measure_fields(body.model_dump(mode="json"), plan["unit"])},
        )
        return m.Milestone.model_validate(row(con, "milestone", key))


def child(
    con: sqlite3.Connection, table: str, identifier: int, parent: str, parent_id: int
) -> dict[str, Any]:
    current = row(con, table, identifier)
    if current[parent] != parent_id:
        raise api_error(404, "not_found", "Registro não encontrado.")
    return current


def patch_milestone(
    con: sqlite3.Connection, goal_id: int, identifier: int, body: m.MilestonePatch
) -> m.Milestone:
    with write_tx(con):
        current = child(con, "milestone", identifier, "goal_id", goal_id)
        revision(current, body.expected_revision)
        changes = body.model_dump(mode="json", exclude_unset=True, exclude={"expected_revision"})
        merged(m.MilestoneCreate, current, changes)
        plan = row(con, "goal", goal_id)
        if (
            body.target is not None
            and plan["unit"] == "BRL"
            and (body.target != body.target.to_integral_value() or body.target > m.MAX_INTEGER)
        ):
            raise api_error(422, "invalid_cents", "Use centavos inteiros.")
        update(con, "milestone", identifier, measure_fields(changes, plan["unit"]))
        return m.Milestone.model_validate(row(con, "milestone", identifier))


def create_link(con: sqlite3.Connection, goal_id: int, body: m.LinkCreate) -> m.Link:
    try:
        with write_tx(con):
            plan = row(con, "goal", goal_id)
            if body.milestone_id is not None:
                step = row(con, "milestone", body.milestone_id)
                if step["goal_id"] != goal_id:
                    raise api_error(422, "wrong_goal", "A etapa pertence a outra meta.")
            for field, table in (
                ("task_id", "task"),
                ("habit_id", "habit"),
                ("list_id", "finite_list"),
                ("list_item_id", "list_item"),
            ):
                value = getattr(body, field)
                if value is not None:
                    row(con, table, value)
            extra: dict[str, Any] = {}
            if body.kind == "resumo_sala":
                extra = room_progress.link_fields(con, plan, body)
            elif body.kind == "investimento":
                assert body.account_id is not None and body.asset_id is not None
                portfolio_progress.validate_pair(
                    con,
                    goal_id,
                    portfolio_progress.Pair(account_id=body.account_id, asset_id=body.asset_id),
                )
                if body.role == "progresso":
                    portfolio_progress.validate_full_link(
                        con,
                        portfolio_progress.Pair(account_id=body.account_id, asset_id=body.asset_id),
                        body.fraction,
                    )
            elif body.role == "progresso":
                if body.kind not in ("lista", "item_lista") or plan["unit"] not in (
                    "item",
                    "filme",
                ):
                    raise api_error(
                        422, "incompatible_source", "A fonte não mede a unidade da meta."
                    )
                if body.list_id is not None:
                    listing = row(con, "finite_list", body.list_id)
                else:
                    assert body.list_item_id is not None
                    listing = row(
                        con, "finite_list", row(con, "list_item", body.list_item_id)["list_id"]
                    )
                if plan["unit"] == "filme" and listing["domain"] != "filme":
                    raise api_error(
                        422, "incompatible_source", "A fonte não mede a unidade da meta."
                    )
            key = insert(
                con, "goal_link", {"goal_id": goal_id, **body.model_dump(mode="json"), **extra}
            )
            result = m.Link.model_validate(row(con, "goal_link", key))
            if result.role == "progresso":
                if result.kind == "investimento":
                    portfolio_progress.select_source(con, goal_id)
                elif result.kind == "resumo_sala":
                    room_progress.select_source(con, goal_id, result.id)
                else:
                    snapshot_link(con, result)
            return result
    except sqlite3.IntegrityError:
        raise api_error(
            409, "link_conflict", "Este vínculo ou fonte de progresso já existe."
        ) from None


def delete_link(con: sqlite3.Connection, goal_id: int, identifier: int) -> None:
    with write_tx(con):
        link = child(con, "goal_link", identifier, "goal_id", goal_id)
        if link["kind"] == "investimento" and link["role"] == "progresso":
            portfolio_progress.validate_unlink(
                con,
                portfolio_progress.Pair(account_id=link["account_id"], asset_id=link["asset_id"]),
            )
        con.execute("DELETE FROM goal_link WHERE id=?", (identifier,))
        if link["kind"] == "investimento" and link["role"] == "progresso":
            portfolio_progress.select_source(con, goal_id)
        elif link["kind"] == "resumo_sala":
            room_progress.unlink(con, goal_id, identifier)


def create_progress(
    con: sqlite3.Connection, goal_id: int, body: m.ProgressCreate
) -> tuple[m.Progress, bool]:
    with write_tx(con):
        plan = row(con, "goal", goal_id)
        if body.source != "manual":
            raise api_error(422, "manual_only", "Registre observações manuais nesta rota.")
        if body.source_key.startswith(("list:", "item:", "portfolio:", "unlinked:", "room:")):
            raise api_error(422, "reserved_source_key", "Identificação reservada para listas.")
        if body.unit != plan["unit"]:
            raise api_error(422, "unit_mismatch", "A unidade deve ser a mesma da meta.")
        fields = measure_fields(body.model_dump(mode="json"), body.unit)
        fields["observed_at"] = body.observed_at.astimezone(UTC).isoformat()
        existing = con.execute(
            "SELECT * FROM goal_progress WHERE goal_id=? AND source_key=?",
            (goal_id, body.source_key),
        ).fetchone()
        if existing is not None:
            previous = m.Progress.model_validate(dict(existing))
            if (
                previous.model_dump(exclude={"id", "goal_id"})
                != m.ProgressCreate.model_validate(fields).model_dump()
            ):
                raise api_error(
                    409, "source_conflict", "A fonte já foi registrada com outros dados."
                )
            return previous, False
        if body.supersedes_id is not None:
            previous_row = con.execute(
                "SELECT * FROM goal_progress WHERE id=? AND goal_id=?",
                (body.supersedes_id, goal_id),
            ).fetchone()
            if previous_row is None or previous_row["source"] != body.source:
                raise api_error(422, "invalid_correction", "Observação anterior inválida.")
        key = insert(con, "goal_progress", {"goal_id": goal_id, **fields})
        return m.Progress.model_validate(row(con, "goal_progress", key)), True


def create_list(con: sqlite3.Connection, body: m.ListCreate) -> m.FiniteList:
    with write_tx(con):
        key = insert(con, "finite_list", body.model_dump(mode="json"))
        return m.FiniteList.model_validate(row(con, "finite_list", key))


def list_lists(con: sqlite3.Connection) -> list[m.FiniteList]:
    return [
        m.FiniteList.model_validate(dict(value))
        for value in con.execute("SELECT * FROM finite_list ORDER BY id")
    ]


def patch_list(con: sqlite3.Connection, identifier: int, body: m.ListPatch) -> m.FiniteList:
    with write_tx(con):
        current = row(con, "finite_list", identifier)
        revision(current, body.expected_revision)
        changes = body.model_dump(mode="json", exclude_unset=True, exclude={"expected_revision"})
        merged(m.ListCreate, current, changes)
        if (
            changes.get("domain", current["domain"]) != current["domain"]
            and con.execute(
                "SELECT 1 FROM goal_link WHERE role='progresso' AND (list_id=? OR list_item_id IN "
                "(SELECT id FROM list_item WHERE list_id=?))",
                (identifier, identifier),
            ).fetchone()
        ):
            raise api_error(409, "linked_domain", "A lista já é fonte de progresso de uma meta.")
        update(con, "finite_list", identifier, changes)
        return m.FiniteList.model_validate(row(con, "finite_list", identifier))


def list_detail(con: sqlite3.Connection, identifier: int) -> m.ListDetail:
    listing = row(con, "finite_list", identifier)
    items = [
        m.ListItem.model_validate(dict(value))
        for value in con.execute(
            "SELECT * FROM list_item WHERE list_id=? ORDER BY position,id", (identifier,)
        )
    ]
    return m.ListDetail(
        **listing, items=items, progress=m.list_progress([item.state for item in items])
    )


def snapshot_link(con: sqlite3.Connection, link: m.Link) -> None:
    plan = row(con, "goal", link.goal_id)
    if link.list_id is not None:
        listing = list_detail(con, link.list_id)
        value = listing.progress.completed
        source_key = f"list:{link.list_id}:revision:{listing.revision}:link:{link.id}"
    else:
        assert link.list_item_id is not None
        item = row(con, "list_item", link.list_item_id)
        value = int(item["state"] == "concluido")
        source_key = f"item:{link.list_item_id}:revision:{item['revision']}:link:{link.id}"
    existing = con.execute(
        "SELECT * FROM goal_progress WHERE goal_id=? AND source_key=?",
        (link.goal_id, source_key),
    ).fetchone()
    if existing is not None:
        # Repetir um snapshot mantém sua data; a identidade não pode ocultar outros dados.
        if (
            existing["source"] != "lista"
            or existing["value"] != str(value)
            or existing["unit"] != plan["unit"]
            or existing["quality"] != "measured"
            or existing["supersedes_id"] is not None
        ):
            raise api_error(409, "source_conflict", "A fonte já foi registrada com outros dados.")
        return
    con.execute(
        "INSERT INTO goal_progress(goal_id,observed_at,value,unit,source,quality,source_key) "
        "VALUES (?,?,?,?, 'lista','measured',?)",
        (link.goal_id, now(), str(value), plan["unit"], source_key),
    )


def snapshot_list(con: sqlite3.Connection, list_id: int) -> None:
    con.execute("UPDATE finite_list SET revision=revision+1 WHERE id=?", (list_id,))
    for value in con.execute(
        "SELECT * FROM goal_link WHERE role='progresso' AND (list_id=? OR list_item_id IN "
        "(SELECT id FROM list_item WHERE list_id=?))",
        (list_id, list_id),
    ).fetchall():
        snapshot_link(con, m.Link.model_validate(dict(value)))


def create_item(con: sqlite3.Connection, list_id: int, body: m.ListItemCreate) -> m.ListItem:
    with write_tx(con):
        row(con, "finite_list", list_id)
        key = insert(
            con,
            "list_item",
            {
                "list_id": list_id,
                **body.model_dump(mode="json"),
                "completed_at": now() if body.state == "concluido" else None,
            },
        )
        snapshot_list(con, list_id)
        return m.ListItem.model_validate(row(con, "list_item", key))


def patch_item(
    con: sqlite3.Connection, list_id: int, identifier: int, body: m.ListItemPatch
) -> m.ListItem:
    with write_tx(con):
        current = child(con, "list_item", identifier, "list_id", list_id)
        revision(current, body.expected_revision)
        changes = body.model_dump(mode="json", exclude_unset=True, exclude={"expected_revision"})
        result = merged(m.ListItemCreate, current, changes)
        if result.state != current["state"]:
            changes["completed_at"] = now() if result.state == "concluido" else None
        update(con, "list_item", identifier, changes)
        if changes:
            snapshot_list(con, list_id)
        return m.ListItem.model_validate(row(con, "list_item", identifier))


def delete_item(con: sqlite3.Connection, list_id: int, identifier: int, confirmed: bool) -> None:
    with write_tx(con):
        child(con, "list_item", identifier, "list_id", list_id)
        if not confirmed:
            raise api_error(
                409,
                "denominator_changes",
                "Remover este item muda o denominador e o percentual da lista. "
                "Confirme para remover.",
            )
        if con.execute("SELECT 1 FROM goal_link WHERE list_item_id=?", (identifier,)).fetchone():
            raise api_error(409, "item_linked", "Remova o vínculo da meta antes de remover o item.")
        con.execute("DELETE FROM list_item WHERE id=?", (identifier,))
        snapshot_list(con, list_id)
