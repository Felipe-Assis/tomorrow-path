"""Leitura de rascunhos e disparo só por ação explícita do dono."""

import hashlib
import json
import sqlite3
from datetime import date, datetime
from pathlib import Path
from typing import Annotated, Literal

from fastapi import APIRouter, Depends, Request
from pydantic import Field

from app.db import write_tx
from app.errors import api_error
from app.routers.money_core import Db
from app.routers.rituals_day import no_store
from app.services.reviews import inbox
from app.settings import ROOT
from core import clock as wall_clock
from core.reviews.pending import ReviewPeriod, pending_reviews
from core.time.capacity import FUSO

router = APIRouter(prefix="/api/reviews", tags=["reviews"], dependencies=[Depends(no_store)])


def clock() -> datetime:
    return wall_clock.now(FUSO)


Clock = Annotated[datetime, Depends(clock)]


def root(request: Request) -> Path:
    return request.app.state.settings.app_db_path.parent / "revisoes"


Root = Annotated[Path, Depends(root)]


class ReviewSettings(inbox.Strict):
    enabled: bool
    revision: int
    last_run: str | None
    scheduler_command: str
    login_command: str


class ReviewSettingsPatch(inbox.Strict):
    enabled: bool
    expected_revision: Annotated[int, Field(ge=1)]


class ReviewStatus(inbox.Strict):
    draft: inbox.DraftView
    digest: str | None = None
    pending: bool = False
    enabled: bool
    busy: bool = False


class DraftDecision(inbox.Strict):
    digest: Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]


class DraftText(DraftDecision):
    text: Annotated[str, Field(max_length=100000)]


class Prepared(inbox.Strict):
    status: Literal["iniciado"] = "iniciado"


def _settings(conn: sqlite3.Connection, folder: Path) -> ReviewSettings:
    row = conn.execute("SELECT enabled,revision FROM review_config WHERE id=1").fetchone()
    script = str(ROOT / "automacao" / "revisoes-pendentes.ps1").replace("'", "''")
    config = str(folder / "claude").replace("'", "''")
    database = conn.execute("PRAGMA database_list").fetchone()[2].replace("'", "''")
    scheduler = (
        f"$script = '{script}'\n"
        f"$banco = '{database}'\n"
        "$acao = New-ScheduledTaskAction -Execute 'powershell.exe' "
        '-Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy RemoteSigned '
        '-File `"$script`" -DatabasePath `"$banco`""\n'
        "$diario = New-ScheduledTaskTrigger -Daily -At 08:00\n"
        "$logon = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME\n"
        "$logon.Delay = 'PT3M'\n"
        "$ajustes = New-ScheduledTaskSettingsSet -StartWhenAvailable -MultipleInstances IgnoreNew "
        "-ExecutionTimeLimit (New-TimeSpan -Minutes 15)\n"
        "$quem = New-ScheduledTaskPrincipal -UserId $env:USERNAME "
        "-LogonType Interactive -RunLevel Limited\n"
        "Register-ScheduledTask -TaskPath '\\TomorrowPath\\' -TaskName 'Revisoes' "
        "-Action $acao -Trigger $diario,$logon -Settings $ajustes -Principal $quem"
    )
    return ReviewSettings(
        enabled=bool(row["enabled"]),
        revision=row["revision"],
        last_run=inbox.read_state(folder).get("last_run"),
        scheduler_command=scheduler,
        login_command=(
            f"$env:CLAUDE_CONFIG_DIR = '{config}'\n"
            "New-Item -ItemType Directory -Force $env:CLAUDE_CONFIG_DIR | Out-Null\n"
            "claude auth login"
        ),
    )


@router.get("/settings")
def get_settings(conn: Db, folder: Root) -> ReviewSettings:
    try:
        return _settings(conn, folder)
    except inbox.DraftError:
        raise api_error(503, "review_state", "Não foi possível ler o estado da revisão.") from None


@router.patch("/settings")
def set_settings(body: ReviewSettingsPatch, conn: Db, folder: Root) -> ReviewSettings:
    with write_tx(conn):
        changed = conn.execute(
            "UPDATE review_config SET enabled=?,revision=revision+1 WHERE id=1 AND revision=?",
            (int(body.enabled), body.expected_revision),
        )
        if not changed.rowcount:
            raise api_error(
                409, "revision_conflict", "Os ajustes mudaram. Atualize e tente de novo."
            )
        return _settings(conn, folder)


@router.post("/prepare", status_code=202)
def prepare(request: Request, conn: Db, folder: Root) -> Prepared:
    if not conn.execute("SELECT enabled FROM review_config WHERE id=1").fetchone()[0]:
        raise api_error(
            409, "reviews_disabled", "Ligue a revisão agendada em Ajustes antes de preparar."
        )
    if not conn.execute("SELECT mcp_enabled FROM settings WHERE id=1").fetchone()[0]:
        raise api_error(409, "mcp_disabled", "Ligue Claude (MCP) em Ajustes antes de preparar.")
    try:
        inbox.launch_script(database=request.app.state.settings.app_db_path, manual=True)
    except (OSError, inbox.DraftError):
        raise api_error(
            503, "reviews_unavailable", "Não foi possível preparar a revisão. Tente de novo."
        ) from None
    return Prepared()


@router.post("/test", status_code=202)
def test_now(conn: Db) -> Prepared:
    if not conn.execute("SELECT enabled FROM review_config WHERE id=1").fetchone()[0]:
        raise api_error(
            409, "reviews_disabled", "Ligue a revisão agendada em Ajustes antes de testar."
        )
    try:
        inbox.test_scheduled_task()
    except inbox.DraftError:
        raise api_error(
            503, "review_task", "Não foi possível iniciar a tarefa. Confira o comando do Agendador."
        ) from None
    return Prepared()


def _period(kind: Literal["semana", "mes", "fatura"], period: str) -> ReviewPeriod:
    if kind == "fatura":
        if not (period.isascii() and period.isdigit() and 0 < int(period) < 2**31):
            raise api_error(422, "review_period", "Escolha uma fatura válida.")
        return ReviewPeriod(kind, str(int(period)))
    try:
        day = date.fromisoformat(period if kind == "semana" else period + "-01")
        if day.isoformat() != (period if kind == "semana" else period + "-01") or (
            kind == "semana" and day.weekday() != 0
        ):
            raise ValueError
    except ValueError:
        raise api_error(
            422, "review_period", "Escolha um mês ou uma segunda-feira válida."
        ) from None
    return ReviewPeriod(kind, period)


@router.get("/{kind}/{period}")
def get_draft(
    kind: Literal["semana", "mes", "fatura"], period: str, conn: Db, folder: Root, now: Clock
) -> ReviewStatus:
    item = _period(kind, period)
    view = inbox.read_draft(folder, item, conn, today=now.date())
    digest = view._digest
    enabled = bool(conn.execute("SELECT enabled FROM review_config WHERE id=1").fetchone()[0])
    finished = (
        kind == "semana"
        and conn.execute(
            "SELECT 1 FROM weekly_review WHERE week_start=? AND finished_at IS NOT NULL", (period,)
        ).fetchone()
        is not None
    )
    return ReviewStatus(
        draft=view,
        digest=digest,
        enabled=enabled,
        busy=inbox.is_running(folder, now),
        pending=item
        in pending_reviews(now, manual=True, imported_invoices=inbox.imported_invoices(conn))
        and not finished
        and view.status in {"ausente", "erro", "invalido"},
    )


@router.post("/{kind}/{period}/{action}")
def decide(
    kind: Literal["semana", "mes", "fatura"],
    period: str,
    action: Literal["use", "discard"],
    body: DraftDecision,
    conn: Db,
    folder: Root,
    now: Clock,
) -> ReviewStatus:
    item = _period(kind, period)
    if kind == "fatura" and action == "use":
        raise api_error(422, "review_action", "O rascunho da fatura só pode ser descartado.")
    file = folder / "caixa-de-entrada" / item.filename
    try:
        with inbox.review_lock(folder, now):
            view = inbox.read_draft(folder, item, conn, today=now.date())
            if (
                view.status != "pronto"
                or hashlib.sha256(file.read_bytes()).hexdigest() != body.digest
            ):
                raise api_error(
                    409, "draft_changed", "O rascunho mudou. Atualize antes de continuar."
                )
            if action == "use":
                if kind == "semana":
                    saved = conn.execute(
                        "SELECT answers FROM weekly_review WHERE week_start=?", (period,)
                    ).fetchone()
                    if not saved or not json.loads(saved[0]).get("rever"):
                        raise api_error(
                            409,
                            "review_unsaved",
                            "Salve o texto na revisão antes de usar o rascunho.",
                        )
                else:
                    inbox.atomic_json(
                        file.with_suffix(".texto.json"), {"text": "\n\n".join(view.frases)}
                    )
            file.replace(file.with_suffix(".usado.json" if action == "use" else ".descartado.json"))
    except inbox.LockBusy:
        raise api_error(
            409, "review_busy", "A revisão está sendo preparada. Aguarde e atualize."
        ) from None
    except OSError:
        raise api_error(
            503, "review_file", "Não foi possível salvar a escolha. Tente de novo."
        ) from None
    return get_draft(kind, period, conn, folder, now)


@router.put("/mes/{period}/text")
def save_month_text(
    period: str, body: DraftText, conn: Db, folder: Root, now: Clock
) -> ReviewStatus:
    item = _period("mes", period)
    try:
        with inbox.review_lock(folder, now):
            view = inbox.read_draft(folder, item, conn, today=now.date())
            if view.status != "usado" or view._digest != body.digest:
                raise api_error(409, "draft_changed", "O texto mudou. Atualize antes de salvar.")
            file = folder / "caixa-de-entrada" / item.filename
            inbox.atomic_json(file.with_suffix(".texto.json"), {"text": body.text})
    except inbox.LockBusy:
        raise api_error(
            409, "review_busy", "A revisão está sendo preparada. Aguarde e atualize."
        ) from None
    except (OSError, inbox.DraftError):
        raise api_error(
            503, "review_file", "Não foi possível salvar o texto. Tente de novo."
        ) from None
    return get_draft("mes", period, conn, folder, now)
