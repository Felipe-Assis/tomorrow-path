"""Carga de rotina por planilha (R-1): prévia sem estado, confirmação atômica e lote que se desfaz.

Os logs levam só ids e contagens; títulos e nomes da planilha só saem na resposta da prévia.
"""

import hashlib
import json
import logging
import sqlite3
from dataclasses import dataclass, field
from datetime import UTC, date
from typing import Any

from pydantic import BaseModel, ValidationError

from app.db import write_tx
from app.errors import api_error
from app.models.routine_import import (
    PreviewRow,
    RoutineBatch,
    RoutineImportResult,
    RoutinePreview,
    RoutineUndoResult,
    RowError,
    RowStatus,
    SheetPreview,
)
from app.routers.time_habits import HabitCreate
from app.services.goals import store
from app.services.routine_ids import ROUTINE_TABLES, routine_id_allocator
from app.services.time.habits import insert_habit
from app.services.time.tasks import TaskCreate, insert_task
from core import clock as wall_clock
from core.goals.model import AreaCreate, GoalCreate
from core.imports.routine_sheet import (
    SHEETS,
    Kind,
    RoutineSheetError,
    SheetRow,
    fold,
    parse_routine_sheet,
)

log = logging.getLogger("app.routine_import")

SHEET_ERRORS = {
    "arquivo_invalido": "Não foi possível ler a planilha.",
    "planilha_desconhecida": "A planilha não segue o modelo. Baixe o modelo e use as abas dele.",
    "cabecalho_invalido": "Os cabeçalhos da planilha não seguem o modelo.",
    "linhas_demais": "A planilha passa do limite de linhas por aba.",
    "campo_grande": "Um campo da planilha é grande demais.",
}
SHEET_STATUS = {"campo_grande": 422}
KINDS: tuple[Kind, ...] = ("tarefa", "habito", "meta")
LABELS = {sheet.kind: {column.key: column.label for column in sheet.columns} for sheet in SHEETS}
# Campo do modelo de criação -> chave da coluna da planilha.
FIELD_KEYS = {"area_id": "area"}
# Erros do modelo que não trazem o campo: a mensagem diz qual coluna é.
MODEL_MESSAGES = {
    "Alvo inválido.": "target",
    "Prazo anterior ao início.": "due_date",
    "frequência": "frequency_n",
}


@dataclass(slots=True)
class Planned:
    kind: Kind
    values: dict[str, Any]
    area_key: str | None


@dataclass(slots=True)
class Plan:
    previews: dict[Kind, SheetPreview]
    actions: list[Planned]
    new_areas: dict[str, str]
    existing_areas: dict[str, int]
    errors: int
    sha256: str


@dataclass(slots=True)
class _Context:
    today: date
    areas: dict[str, tuple[int, bool]]
    known: dict[Kind, set[tuple[str, str | None]]]
    new_areas: dict[str, str] = field(default_factory=dict)


def make_model(kind: Kind, values: dict[str, Any], area_id: int | None, today: date) -> BaseModel:
    """Monta o modelo que a rota de criação valida; a tarefa recebe datas como texto civil."""

    def day(key: str) -> str | None:
        return values[key].isoformat() if values.get(key) else None

    if kind == "tarefa":
        return TaskCreate(
            title=values["title"],
            area_id=area_id,
            planned_on=day("planned_on"),  # type: ignore[arg-type]
            due_on=day("due_on"),  # type: ignore[arg-type]
            estimate_min=values["estimate_min"],
        )
    if kind == "habito":
        return HabitCreate(
            name=values["name"],
            trigger=values["trigger"],
            minimum=values["minimum"],
            frequency_n=values["frequency_n"],
            frequency_days=values["frequency_days"],
            start_date=values["start_date"],
        )
    assert area_id is not None
    return GoalCreate(
        area_id=area_id,
        title=values["title"],
        unit=values["unit"],
        target=values["target"],
        start_date=values["start_date"] or today,
        due_date=values["due_date"],
        remaining_minutes=values["remaining_minutes"],
    )


def model_error(kind: Kind, error: ValidationError) -> RowError:
    first = error.errors()[0]
    message = str(first["msg"]).removeprefix("Value error, ")
    key = MODEL_MESSAGES.get(message)
    if key is None and first["loc"]:
        key = FIELD_KEYS.get(str(first["loc"][0]), str(first["loc"][0]))
    label = LABELS[kind].get(key or "", "Linha")
    if message == "frequência":
        return RowError(field=label, message="Vezes não pode passar de A cada (dias).")
    if first["type"] != "value_error":
        message = "Valor inválido."
    return RowError(field=label, message=message)


def _evaluate(
    kind: Kind, values: dict[str, Any], core_error: Any, ctx: _Context
) -> tuple[RowError | None, bool, str | None]:
    """Devolve (erro, já existe, chave da área da linha)."""
    if core_error is not None:
        return RowError(field=core_error.field, message=core_error.message), False, None
    title = values.get("title") or values.get("name")
    when = values.get("planned_on")
    key = (fold(str(title)), when.isoformat() if when else None)
    area_name = values.get("area")
    area_id: int | None = None
    area_key: str | None = None
    if area_name:
        area_key = fold(area_name)
        found = ctx.areas.get(area_key)
        if found is not None and found[1]:
            return RowError(field="Área da vida", message="Essa área está arquivada."), False, None
        area_id = found[0] if found else 1  # id provisório: a prévia só confere a forma
    start = values.get("start_date")
    if kind == "habito" and start is not None and start < ctx.today:
        return RowError(field="Começa em", message="Use hoje ou uma data futura."), False, None
    try:
        make_model(kind, values, area_id, ctx.today)
    except ValidationError as error:
        return model_error(kind, error), False, None
    # Só depois de a linha inteira valer é que ela pode contar como já existente.
    if key in ctx.known[kind]:
        return None, True, None
    ctx.known[kind].add(key)
    return None, False, area_key


def build_plan(con: sqlite3.Connection, content: bytes, today: date) -> Plan:
    try:
        parsed = parse_routine_sheet(content)
    except RoutineSheetError as error:
        raise api_error(
            SHEET_STATUS.get(error.code, 400), error.code, SHEET_ERRORS[error.code]
        ) from None
    areas: dict[str, tuple[int, bool]] = {}
    for row in con.execute("SELECT id, name, archived FROM life_area ORDER BY id"):
        key = fold(row["name"])
        if key not in areas or (areas[key][1] and not row["archived"]):
            areas[key] = (row["id"], bool(row["archived"]))
    known: dict[Kind, set[tuple[str, str | None]]] = {
        "tarefa": {
            (fold(r["title"]), r["planned_on"])
            for r in con.execute("SELECT title, planned_on FROM task")
        },
        "habito": {(fold(r["name"]), None) for r in con.execute("SELECT name FROM habit")},
        "meta": {(fold(r["title"]), None) for r in con.execute("SELECT title FROM goal")},
    }
    ctx = _Context(today=today, areas=areas, known=known)
    previews: dict[Kind, SheetPreview] = {}
    actions: list[Planned] = []
    summary: list[list[Any]] = []
    errors = 0
    for kind in KINDS:
        rows: list[PreviewRow] = []
        item: SheetRow
        for item in parsed.get(kind, []):
            problem, exists, area_key = _evaluate(kind, item.values, item.error, ctx)
            status: RowStatus = "erro" if problem else "ja_existe" if exists else "ok"
            title = item.values.get("title") or item.values.get("name") or ""
            rows.append(PreviewRow(line=item.line, title=str(title), status=status, error=problem))
            summary.append([kind, item.line, status])
            if status == "ok":
                actions.append(Planned(kind, item.values, area_key))
                if area_key is not None and area_key not in areas:
                    ctx.new_areas.setdefault(area_key, str(item.values["area"]))
        counts = {s: sum(1 for r in rows if r.status == s) for s in ("ok", "ja_existe", "erro")}
        errors += counts["erro"]
        previews[kind] = SheetPreview(rows=rows, **counts)
    digest = hashlib.sha256(b"routine-import-v1\0" + content + b"\0")
    # O resultado da prévia entra no hash: se o banco mudou, a confirmação pede nova prévia.
    digest.update(json.dumps([summary, list(ctx.new_areas)]).encode())
    return Plan(
        previews=previews,
        actions=actions,
        new_areas=ctx.new_areas,
        existing_areas={key: value[0] for key, value in areas.items()},
        errors=errors,
        sha256=digest.hexdigest(),
    )


def preview_import(con: sqlite3.Connection, content: bytes, today: date) -> RoutinePreview:
    con.execute("BEGIN")  # leitura consistente; nada é gravado
    try:
        plan = build_plan(con, content, today)
    finally:
        con.rollback()
    log.info(
        "routine_import preview tarefas=%d habitos=%d metas=%d erros=%d",
        len(plan.previews["tarefa"].rows),
        len(plan.previews["habito"].rows),
        len(plan.previews["meta"].rows),
        plan.errors,
    )
    return RoutinePreview(
        tarefas=plan.previews["tarefa"],
        habitos=plan.previews["habito"],
        metas=plan.previews["meta"],
        areas_novas=list(plan.new_areas.values()),
        erros=plan.errors,
        preview_sha256=plan.sha256,
    )


def commit_import(
    con: sqlite3.Connection, content: bytes, preview_sha256: str, today: date
) -> RoutineImportResult:
    file_sha = hashlib.sha256(content).hexdigest()
    with write_tx(con):
        if con.execute(
            "SELECT 1 FROM routine_import_batch WHERE file_sha256=? AND undone_at IS NULL",
            (file_sha,),
        ).fetchone():
            raise api_error(409, "lote_ja_importado", "Essa planilha já foi importada.")
        plan = build_plan(con, content, today)
        if plan.sha256 != preview_sha256:
            raise api_error(
                409, "previa_mudou", "A planilha ou os dados mudaram. Confira uma nova prévia."
            )
        if plan.errors:
            raise api_error(422, "planilha_com_erros", "Corrija as linhas com erro na planilha.")
        skipped = sum(p.ja_existe for p in plan.previews.values())
        if not plan.actions:
            return RoutineImportResult(
                batch_id=None, areas=0, tarefas=0, habitos=0, metas=0, ja_existiam=skipped
            )
        created: list[tuple[str, int]] = []
        allocate_id = routine_id_allocator(con)
        area_ids = dict(plan.existing_areas)
        position = con.execute("SELECT COALESCE(MAX(position)+1, 0) FROM life_area").fetchone()[0]
        for key, name in plan.new_areas.items():
            body = AreaCreate(name=name, position=position)
            area_ids[key] = store.insert(
                con, "life_area", body.model_dump(mode="json"), allocate_id=allocate_id
            )
            created.append(("area", area_ids[key]))
            position += 1
        for action in plan.actions:
            area_id = area_ids[action.area_key] if action.area_key else None
            model = make_model(action.kind, action.values, area_id, today)
            if isinstance(model, TaskCreate):
                created.append(("tarefa", insert_task(con, model, allocate_id=allocate_id)[0].id))
            elif isinstance(model, HabitCreate):
                habit_id = insert_habit(con, model.model_dump(), today, allocate_id=allocate_id)
                created.append(("habito", habit_id))
            else:
                assert isinstance(model, GoalCreate)
                fields = store.measure_fields(model.model_dump(mode="json"), model.unit)
                created.append(("meta", store.insert(con, "goal", fields, allocate_id=allocate_id)))
        counts = {kind: sum(1 for k, _ in created if k == kind) for kind in ROUTINE_TABLES}
        batch_id = con.execute(
            "INSERT INTO routine_import_batch(created_at,file_sha256,areas,tasks,habits,goals)"
            " VALUES (?,?,?,?,?,?)",
            (
                wall_clock.now(UTC).isoformat(),
                file_sha,
                counts["area"],
                counts["tarefa"],
                counts["habito"],
                counts["meta"],
            ),
        ).lastrowid
        con.executemany(
            "INSERT INTO routine_import_item(batch_id,kind,entity_id) VALUES (?,?,?)",
            [(batch_id, kind, entity_id) for kind, entity_id in created],
        )
    log.info(
        "routine_import commit batch=%s areas=%d tarefas=%d habitos=%d metas=%d ja_existiam=%d",
        batch_id,
        counts["area"],
        counts["tarefa"],
        counts["habito"],
        counts["meta"],
        skipped,
    )
    return RoutineImportResult(
        batch_id=batch_id,
        areas=counts["area"],
        tarefas=counts["tarefa"],
        habitos=counts["habito"],
        metas=counts["meta"],
        ja_existiam=skipped,
    )


def list_batches(con: sqlite3.Connection) -> list[RoutineBatch]:
    rows = con.execute(
        "SELECT id, created_at, areas, tasks AS tarefas, habits AS habitos, goals AS metas,"
        " undone_at FROM routine_import_batch ORDER BY id DESC"
    )
    return [RoutineBatch.model_validate(dict(row)) for row in rows]


def _used_outside_batch(con: sqlite3.Connection, batch_id: int, area_id: int) -> bool:
    """Tarefa ou meta que não é do lote aponta para a área (só elas referenciam life_area)."""
    for kind, table in (("tarefa", "task"), ("meta", "goal")):
        if con.execute(
            f"SELECT 1 FROM {table} WHERE area_id=? AND id NOT IN"
            " (SELECT entity_id FROM routine_import_item WHERE batch_id=? AND kind=?) LIMIT 1",
            (area_id, batch_id, kind),
        ).fetchone():
            return True
    return False


def undo_batch(con: sqlite3.Connection, batch_id: int) -> RoutineUndoResult:
    """Apaga o lote inteiro ou nada: um item alterado desde a carga cancela tudo."""
    with write_tx(con):
        batch = con.execute(
            "SELECT undone_at FROM routine_import_batch WHERE id=?", (batch_id,)
        ).fetchone()
        if batch is None:
            raise api_error(404, "lote_nao_encontrado", "Importação não encontrada.")
        if batch["undone_at"] is not None:
            raise api_error(409, "lote_ja_desfeito", "Essa importação já foi desfeita.")
        changed = removed = 0
        # Áreas por último: só saem quando nada mais aponta para elas.
        for kind in ("tarefa", "habito", "meta", "area"):
            table = ROUTINE_TABLES[kind]
            ids = [
                row["entity_id"]
                for row in con.execute(
                    "SELECT entity_id FROM routine_import_item WHERE batch_id=? AND kind=?",
                    (batch_id, kind),
                )
            ]
            for entity_id in ids:
                current = con.execute(
                    f"SELECT revision FROM {table} WHERE id=?", (entity_id,)
                ).fetchone()
                if current is None:
                    continue
                if current["revision"] != 1:
                    changed += 1
                    continue
                try:
                    con.execute(f"DELETE FROM {table} WHERE id=?", (entity_id,))
                except sqlite3.IntegrityError:
                    # Algo criado depois (registro, progresso, ligação) aponta para ele. Área
                    # presa só por item do lote, que já foi contado, não conta de novo.
                    if kind != "area" or _used_outside_batch(con, batch_id, entity_id):
                        changed += 1
                    continue
                removed += 1
        if changed:
            raise api_error(
                409,
                "lote_alterado",
                f"{changed} item(ns) da importação mudaram depois da carga. Nada foi apagado.",
            )
        con.execute(
            "UPDATE routine_import_batch SET undone_at=? WHERE id=?",
            (wall_clock.now(UTC).isoformat(), batch_id),
        )
    log.info("routine_import undo batch=%d removed=%d", batch_id, removed)
    return RoutineUndoResult(removed=removed)
