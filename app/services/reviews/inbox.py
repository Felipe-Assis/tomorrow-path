"""Rascunhos locais: validação, trava compartilhada e execução explícita (07 §3)."""

import hashlib
import json
import os
import re
import signal
import sqlite3
import subprocess
import sys
from collections.abc import Callable, Iterator
from contextlib import closing, contextmanager
from datetime import date, datetime, timedelta
from pathlib import Path
from threading import Event, Lock, Thread
from time import monotonic
from typing import Annotated, Any, Literal
from uuid import uuid4

from pydantic import BaseModel, ConfigDict, Field, PrivateAttr, ValidationError

from app.services.time.tasks import CivilDate, Estimate, TaskCreate, Title
from app.settings import ROOT
from core.goals.model import Identifier, Unit
from core.goals.model import Number as GoalNumber
from core.reviews.pending import Attempt, ReviewPeriod, pending_reviews
from core.reviews.sheets import month_sheet, week_sheet
from core.time.capacity import FUSO

MAX_BYTES = 1024 * 1024
PLACEHOLDER = re.compile(r"\{\{n([0-9]+)\}\}")
MESSAGES = {
    "login": "A revisão não foi preparada: o Claude pediu para entrar na conta de novo.",
    "limite": "O limite de uso do Claude acabou por agora; a revisão tenta de novo mais tarde.",
    "invalido": "O rascunho da revisão tinha um número que não confere. Ele foi descartado.",
    "schema": "O rascunho da revisão não pôde ser lido. Prepare a revisão de novo.",
    "timeout": "A revisão não terminou a tempo. Você pode preparar de novo.",
    "indisponivel": "Não foi possível preparar a revisão. Tente de novo.",
    "api_key": "Remova ANTHROPIC_API_KEY do ambiente do agendamento para usar a assinatura.",
}


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)


class ProposalModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class TaskProposal(ProposalModel):
    tipo: Literal["tarefa"] = "tarefa"
    titulo: Title
    data: CivilDate
    duracao_min: Estimate
    area_id: Identifier | None = None


class ProposedPart(ProposalModel):
    titulo: Title
    target: Annotated[
        GoalNumber | None,
        Field(description="Valor acumulado na unidade da meta; em metas BRL, centavos inteiros."),
    ] = None
    data: CivilDate | None = None


class PartsProposal(ProposalModel):
    tipo: Literal["partes_da_meta"] = "partes_da_meta"
    meta_id: Identifier
    partes: Annotated[list[ProposedPart], Field(min_length=1, max_length=6)]


class CategoryProposal(ProposalModel):
    tipo: Literal["categoria"] = "categoria"
    mes: Annotated[str, Field(pattern=r"^[0-9]{4}-(0[1-9]|1[0-2])$")]
    categoria_id: Identifier
    descricao: Annotated[str, Field(min_length=1, max_length=500)]
    data: CivilDate | None = None
    valor_cents: (
        Annotated[int, Field(strict=True, ge=-9007199254740991, le=9007199254740991)] | None
    ) = None


ProposalPayload = Annotated[
    TaskProposal | PartsProposal | CategoryProposal, Field(discriminator="tipo")
]
ProposalKind = Literal["tarefa", "partes_da_meta", "categoria"]
ProposalId = Annotated[str, Field(pattern=r"^[0-9a-f]{32}$")]
Digest = Annotated[str, Field(pattern=r"^[0-9a-f]{64}$")]


class StoredProposal(ProposalModel):
    id: ProposalId
    payload: ProposalPayload
    fingerprint: Digest
    criado_em: str


class ProposalView(ProposalModel):
    id: ProposalId
    digest: Digest
    tipo: ProposalKind
    titulo: str
    quantidade: int | None
    payload: ProposalPayload
    unidade: Unit | None
    area: str | None
    aplicavel: bool


class ProposalError(Exception):
    pass


def proposal_directory(root: Path) -> Path:
    folder = root / "caixa-de-entrada" / "propostas"
    # Verificar antes de resolver: junctions e symlinks não podem redirecionar a escrita.
    if not folder.is_absolute() or str(folder).startswith(("\\\\", "//")):
        raise ProposalError
    if any(p.is_symlink() or p.is_junction() for p in (folder, *folder.parents)):
        raise ProposalError
    return folder


def proposal_hash(data: Any) -> str:
    return hashlib.sha256(json.dumps(data, sort_keys=True, ensure_ascii=False).encode()).hexdigest()


def proposal_context(conn: sqlite3.Connection, payload: ProposalPayload) -> dict[str, Any]:
    if isinstance(payload, TaskProposal):
        area = None
        if payload.area_id is not None:
            row = conn.execute(
                "SELECT * FROM life_area WHERE id=? AND archived=0", (payload.area_id,)
            ).fetchone()
            if row is None:
                raise ProposalError
            area = dict(row)
        return {"area": area}
    if isinstance(payload, PartsProposal):
        row = conn.execute(
            "SELECT * FROM goal WHERE id=? AND state='ativa'", (payload.meta_id,)
        ).fetchone()
        if row is None:
            raise ProposalError
        if row["unit"] == "BRL" and any(
            p.target is not None
            and (p.target != p.target.to_integral_value() or p.target > 9007199254740991)
            for p in payload.partes
        ):
            raise ProposalError
        return {
            "goal": dict(row),
            "milestones": [
                dict(s)
                for s in conn.execute(
                    "SELECT * FROM milestone WHERE goal_id=? ORDER BY position,id",
                    (payload.meta_id,),
                )
            ],
        }
    if payload.mes.startswith("0000"):
        raise ProposalError
    category = conn.execute(
        "SELECT * FROM category WHERE id=? AND archived_at IS NULL", (payload.categoria_id,)
    ).fetchone()
    closed = conn.execute("SELECT state FROM month_close WHERE month=?", (payload.mes,)).fetchone()
    if category is None or (closed is not None and closed[0] == "fechado"):
        raise ProposalError
    from mcp_server.privacy import mask_description

    rows = [
        dict(row)
        for row in conn.execute(
            "SELECT * FROM [transaction] WHERE competence_month=? "
            "AND category_id IS NULL AND voided_at IS NULL AND reversal_of_id IS NULL "
            "AND kind IN ('receita','despesa','estorno') AND (? IS NULL OR posted_on=?) "
            "AND (? IS NULL OR amount_cents=?) ORDER BY id",
            (
                payload.mes,
                payload.data.isoformat() if payload.data else None,
                payload.data.isoformat() if payload.data else None,
                payload.valor_cents,
                payload.valor_cents,
            ),
        )
        if mask_description(row["description_original"]) == payload.descricao
    ]
    if not 1 <= len(rows) <= 50 or any(
        category["type"] != ("receita" if row["kind"] == "receita" else "despesa") for row in rows
    ):
        raise ProposalError
    return {"category": dict(category), "rows": rows}


def write_proposal(
    root: Path, conn: sqlite3.Connection, payload: ProposalPayload, now: datetime
) -> str:
    folder = proposal_directory(root)
    context = proposal_context(conn, payload)
    with review_lock(root, now):
        folder = proposal_directory(root)
        if (
            sum(1 for p in folder.glob("*.json") if re.fullmatch(r"[0-9a-f]{32}\.json", p.name))
            >= 100
        ):
            raise ProposalError
        item = StoredProposal(
            id=uuid4().hex,
            payload=payload,
            fingerprint=proposal_hash(context),
            criado_em=now.isoformat(),
        )
        atomic_json(folder / f"{item.id}.json", item.model_dump(mode="json"))
    return item.id


def load_proposal(root: Path, identifier: str) -> tuple[StoredProposal, str]:
    if re.fullmatch(r"[0-9a-f]{32}", identifier) is None:
        raise ProposalError
    raw = load_bytes(proposal_directory(root) / f"{identifier}.json")
    item = StoredProposal.model_validate_json(raw)
    if item.id != identifier:
        raise ProposalError
    return item, hashlib.sha256(raw).hexdigest()


def proposal_view(item: StoredProposal, digest: str, conn: sqlite3.Connection) -> ProposalView:
    payload = item.payload
    try:
        context = proposal_context(conn, payload)
        applicable = proposal_hash(context) == item.fingerprint
    except ProposalError:
        context = None
        applicable = False
    unit: Unit | None = None
    area_name = None
    count: int | None
    if isinstance(payload, TaskProposal):
        area = conn.execute("SELECT name FROM life_area WHERE id=?", (payload.area_id,)).fetchone()
        title = payload.titulo
        area_name = area[0] if area else None
        count = 1
    elif isinstance(payload, PartsProposal):
        goal = conn.execute("SELECT title,unit FROM goal WHERE id=?", (payload.meta_id,)).fetchone()
        title = goal[0] if goal else "Meta indisponível"
        unit = goal[1] if goal else None
        count = len(payload.partes)
    else:
        cat = conn.execute(
            "SELECT name FROM category WHERE id=?", (payload.categoria_id,)
        ).fetchone()
        title = cat[0] if cat else "Categoria indisponível"
        count = len(context["rows"]) if context is not None else None
    return ProposalView(
        id=item.id,
        digest=digest,
        tipo=payload.tipo,
        titulo=title,
        quantidade=count,
        payload=payload,
        unidade=unit,
        area=area_name,
        aplicavel=applicable,
    )


def list_proposals(
    root: Path,
    conn: sqlite3.Connection,
    kind: ProposalKind,
    *,
    goal_id: int | None = None,
    month: str | None = None,
) -> list[ProposalView]:
    folder = proposal_directory(root)
    items = []
    for file in sorted(folder.glob("*.json")):
        if re.fullmatch(r"[0-9a-f]{32}\.json", file.name) is None:
            continue
        if conn.execute("SELECT 1 FROM proposal_application WHERE id=?", (file.stem,)).fetchone():
            continue
        try:
            item, digest = load_proposal(root, file.stem)
        except FileNotFoundError:
            continue
        if item.payload.tipo != kind:
            continue
        if isinstance(item.payload, PartsProposal) and item.payload.meta_id != goal_id:
            continue
        if isinstance(item.payload, CategoryProposal) and item.payload.mes != month:
            continue
        items.append(proposal_view(item, digest, conn))
    return items


def apply_proposal(conn: sqlite3.Connection, item: StoredProposal, now: datetime) -> None:
    context = proposal_context(conn, item.payload)
    if proposal_hash(context) != item.fingerprint:
        raise ProposalError
    payload = item.payload
    if isinstance(payload, TaskProposal):
        body = TaskCreate.model_validate(
            {
                "client_id": item.id,
                "title": payload.titulo,
                "planned_on": payload.data.isoformat(),
                "estimate_min": payload.duracao_min,
                "area_id": payload.area_id,
            }
        )
        conn.execute(
            "INSERT INTO task(client_id,title,planned_on,estimate_min,area_id,"
            "created_at,updated_at) "
            "VALUES(?,?,?,?,?,?,?)",
            (
                str(body.client_id),
                body.title,
                payload.data.isoformat(),
                body.estimate_min,
                body.area_id,
                now.isoformat(),
                now.isoformat(),
            ),
        )
    elif isinstance(payload, PartsProposal):
        from app.services.goals import store
        from core.goals.model import MilestoneCreate

        position = max((m["position"] for m in context["milestones"]), default=-1) + 1
        for index, part in enumerate(payload.partes):
            body_part = MilestoneCreate(
                title=part.titulo, position=position + index, target=part.target, due_date=part.data
            )
            store.insert(
                conn,
                "milestone",
                {
                    "goal_id": payload.meta_id,
                    **store.measure_fields(
                        body_part.model_dump(mode="json"), context["goal"]["unit"]
                    ),
                },
            )
    else:
        from app.models.money import TransactionPatch
        from app.services.money.transactions import update_transaction

        for row in context["rows"]:
            update_transaction(
                conn,
                row["id"],
                TransactionPatch(
                    expected_revision=row["revision"], category_id=payload.categoria_id
                ),
            )


ShortText = Annotated[str, Field(min_length=1, max_length=600)]


class Number(Strict):
    ferramenta: Literal["ficha_da_semana", "agenda_da_semana", "ficha_do_mes"]
    caminho: Annotated[str, Field(min_length=1, max_length=200, pattern=r"^[a-zA-Z0-9_.]+$")]
    valor: Annotated[int, Field(strict=True)] | Annotated[str, Field(max_length=200)]


class Suggestion(Strict):
    texto: ShortText
    # A ação é só uma descrição; nunca é executada a partir do JSON.
    acao: Literal["mover_tarefa", "pausar_habito"] | None


class Draft(Strict):
    tipo: Literal["semana", "mes", "fatura"]
    periodo: Annotated[str, Field(pattern=r"^([0-9]{4}-[0-9]{2}(-[0-9]{2})?|[0-9]+)$")]
    frases: Annotated[list[ShortText], Field(min_length=3, max_length=5)]
    sugestoes: Annotated[list[Suggestion], Field(max_length=3)]
    numeros: Annotated[list[Number], Field(max_length=40)]
    gerado_em: Annotated[str, Field(max_length=40)]
    modelo: Annotated[str, Field(min_length=1, max_length=80, pattern=r"^[a-zA-Z0-9_.-]+$")]


class DraftView(Strict):
    status: Literal["ausente", "pronto", "usado", "descartado", "invalido", "erro"]
    frases: list[str] = Field(default_factory=list)
    sugestoes: list[Suggestion] = Field(default_factory=list)
    gerado_em: str | None = None
    message: str | None = None
    texto: str | None = None
    _digest: str | None = PrivateAttr(default=None)


class DraftError(Exception):
    def __init__(self, code: str):
        self.code = code if code in MESSAGES else "indisponivel"
        super().__init__(MESSAGES[self.code])


class LockBusy(Exception):
    pass


def load_json(path: Path) -> Any:
    return json.loads(load_bytes(path))


def load_bytes(path: Path) -> bytes:
    if path.is_symlink():
        raise DraftError("schema")
    with path.open("rb") as source:
        raw = source.read(MAX_BYTES + 1)
    if len(raw) > MAX_BYTES:
        raise DraftError("schema")
    return raw


def atomic_json(path: Path, data: Any) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_name(f"{path.name}.{uuid4().hex}.tmp")
    try:
        with temporary.open("x", encoding="utf-8") as stream:
            json.dump(data, stream, ensure_ascii=False)
            stream.flush()
            os.fsync(stream.fileno())
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)


def validate_draft(
    data: Any, period: ReviewPeriod, conn: sqlite3.Connection, *, today: date
) -> DraftView:
    try:
        draft = Draft.model_validate(data)
        generated = datetime.fromisoformat(draft.gerado_em)
        if generated.tzinfo is None or draft.tipo != period.kind or draft.periodo != period.period:
            raise ValueError
    except (ValidationError, ValueError, TypeError):
        raise DraftError("schema") from None
    facts: dict[str, Any]
    if period.kind == "semana":
        from mcp_server.queries import query

        start = date.fromisoformat(period.period)
        facts = {
            "ficha_da_semana": week_sheet(conn, start, today=today),
            "agenda_da_semana": query(
                conn,
                "agenda_da_semana",
                {"inicio": (start + timedelta(days=7)).isoformat()},
                datetime.combine(today, datetime.min.time(), FUSO),
            ),
        }
    elif period.kind == "fatura":
        row = conn.execute(
            "SELECT competence_month FROM invoice WHERE id=?", (int(period.period),)
        ).fetchone()
        if row is None:
            raise DraftError("schema")
        facts = {"ficha_do_mes": month_sheet(conn, row[0], today=today)}
    else:
        from app.services.rituals.month import get_month

        month = get_month(conn, period.period)
        sheet = month_sheet(conn, period.period, today=today)
        # Importações posteriores não podem validar números diferentes da tela fechada.
        if month.state == "fechado":
            sheet["fluxo"] = month.flow.model_dump(mode="json")
            limits = {item.category_id: item for item in month.limits}
            categories = []
            for row in conn.execute(
                "SELECT id,name FROM category WHERE type='despesa' ORDER BY id"
            ):
                ids = {row["id"]} | {
                    item[0]
                    for item in conn.execute(
                        "SELECT id FROM category WHERE parent_id=?", (row["id"],)
                    )
                }
                spent = sum(
                    item.flow.saidas_cents for item in month.categories if item.category_id in ids
                )
                pending_cents = sum(
                    item.flow.saidas_pendentes_cents
                    for item in month.categories
                    if item.category_id in ids
                )
                limit = limits.get(row["id"])
                if spent or pending_cents or limit:
                    categories.append(
                        {
                            "categoria": row["name"],
                            "total_cents": spent,
                            "pendente_cents": pending_cents,
                            "limite_cents": limit.limit_cents if limit else None,
                            "excedido_cents": limit.exceeded_cents if limit else None,
                        }
                    )
            sheet["categorias"] = categories
            sheet["faturas"] = [
                {
                    "total_cents": item.informed_total_cents,
                    "old_installments_cents": item.old_installments_cents,
                    "new_purchases_cents": item.new_purchases_cents,
                    "closes_on": item.closes_on.isoformat(),
                    "due_on": item.due_on.isoformat(),
                }
                for item in month.invoices
            ]
            sheet["parcelas"] = [
                {
                    "mes": item.expected_month,
                    "valor_cents": item.obligation_cents,
                    "fonte": item.source,
                }
                for item in month.installments
                if item.expected_month == period.period
            ]
        facts = {"ficha_do_mes": sheet}
    rendered = []
    for number in draft.numeros:
        try:
            value: Any = facts[number.ferramenta]
            for part in number.caminho.split("."):
                value = value[int(part)] if isinstance(value, list) else value[part]
            if (
                type(value) not in (int, str)
                or type(value) is not type(number.valor)
                or value != number.valor
            ):
                raise ValueError
        except (KeyError, IndexError, TypeError, ValueError):
            raise DraftError("invalido") from None
        if number.caminho.endswith("_cents"):
            if type(value) is not int:
                raise DraftError("invalido")
            integer, cents = divmod(abs(value), 100)
            value = (
                ("-" if value < 0 else "") + f"R$ {integer:,}".replace(",", ".") + f",{cents:02}"
            )
        rendered.append(str(value))

    def render(text: str) -> str:
        stripped = PLACEHOLDER.sub("", text)
        if any(char.isnumeric() for char in stripped) or "{{" in stripped or "}}" in stripped:
            raise DraftError("invalido")
        try:
            return PLACEHOLDER.sub(lambda match: rendered[int(match[1])], text)
        except IndexError:
            raise DraftError("invalido") from None

    return DraftView(
        status="pronto",
        frases=[render(text) for text in draft.frases],
        sugestoes=[
            Suggestion(texto=render(item.texto), acao=item.acao) for item in draft.sugestoes
        ],
        gerado_em=draft.gerado_em,
    )


def read_draft(
    root: Path, period: ReviewPeriod, conn: sqlite3.Connection, *, today: date
) -> DraftView:
    file = root / "caixa-de-entrada" / period.filename
    try:
        for decision in ("usado", "descartado"):
            if file.with_suffix(f".{decision}.json").exists():
                if decision == "usado" and period.kind == "mes":
                    text_file = file.with_suffix(".texto.json")
                    if text_file.exists():
                        raw = load_bytes(text_file)
                        text = json.loads(raw)["text"]
                    else:
                        # Recupera também os aceites feitos antes de existir edição persistente.
                        raw = load_bytes(file.with_suffix(".usado.json"))
                        text = "\n\n".join(
                            validate_draft(json.loads(raw), period, conn, today=today).frases
                        )
                    if not isinstance(text, str):
                        raise DraftError("schema")
                    view = DraftView(status="usado", texto=text)
                    view._digest = hashlib.sha256(raw).hexdigest()
                    return view
                return DraftView(status=decision)
        if file.exists():
            raw = load_bytes(file)
            view = validate_draft(json.loads(raw), period, conn, today=today)
            view._digest = hashlib.sha256(raw).hexdigest()
            return view
        error = file.with_suffix(".erro.json")
        if error.exists():
            code = load_json(error).get("code", "indisponivel")
            return DraftView(status="erro", message=MESSAGES.get(code, MESSAGES["indisponivel"]))
    except DraftError as exc:
        return DraftView(status="invalido", message=str(exc))
    except (OSError, ValueError, TypeError, AttributeError):
        return DraftView(status="invalido", message=MESSAGES["schema"])
    return DraftView(status="ausente")


def is_running(root: Path, now: datetime) -> bool:
    file = root / "revisoes.lock"
    try:
        try:
            stamp = datetime.fromisoformat(load_json(file)["at"])
        except (ValueError, KeyError, TypeError, DraftError):
            stamp = datetime.fromtimestamp(file.stat().st_mtime, FUSO)
        return stamp.tzinfo is None or now - stamp <= timedelta(minutes=20)
    except OSError:
        return False


@contextmanager
def _takeover_lock(path: Path) -> Iterator[None]:
    # A trava do SO é liberada também se o processo cair durante a recuperação.
    with path.open("a+b") as guard:
        if not guard.tell():
            guard.write(b"\0")
            guard.flush()
        guard.seek(0)
        try:
            if sys.platform == "win32":
                import msvcrt

                msvcrt.locking(guard.fileno(), msvcrt.LK_NBLCK, 1)
            else:
                import fcntl

                fcntl.flock(guard.fileno(), fcntl.LOCK_EX | fcntl.LOCK_NB)
        except OSError:
            raise LockBusy from None
        yield


@contextmanager
def review_lock(root: Path, now: datetime) -> Iterator[None]:
    root.mkdir(parents=True, exist_ok=True)
    file = root / "revisoes.lock"
    token = uuid4().hex
    try:
        stream = file.open("x", encoding="utf-8")
    except FileExistsError:
        # Só um concorrente pode reavaliar uma trava abandonada.
        with _takeover_lock(root / "revisoes.takeover"):
            try:
                try:
                    stamp = datetime.fromisoformat(load_json(file)["at"])
                except (ValueError, KeyError, TypeError, DraftError):
                    stamp = datetime.fromtimestamp(file.stat().st_mtime, FUSO)
                if stamp.tzinfo is None or now - stamp <= timedelta(minutes=20):
                    raise LockBusy
                file.unlink()
                stream = file.open("x", encoding="utf-8")
            except (OSError, ValueError, KeyError, TypeError, DraftError):
                raise LockBusy from None
    with stream:
        json.dump({"at": now.isoformat(), "token": token}, stream)
    try:
        yield
    finally:
        try:
            if load_json(file).get("token") == token:
                file.unlink()
        except (OSError, ValueError, DraftError):
            pass


def read_state(root: Path) -> dict[str, Any]:
    file = root / "estado.json"
    if not file.exists():
        return {"attempts": {}, "last_run": None}
    try:
        state = load_json(file)
        for value in state["attempts"].values():
            if type(value["failures"]) is not int or value["failures"] < 0:
                raise ValueError
            if datetime.fromisoformat(value["last_at"]).tzinfo is None:
                raise ValueError
        return dict(state)
    except (OSError, ValueError, KeyError, TypeError, AttributeError, DraftError):
        raise DraftError("schema") from None


def imported_invoices(conn: sqlite3.Connection) -> list[str]:
    # Fatura mais recente de cada cartão que chegou: ligada a lançamentos de um lote confirmado
    # (o OFX não preenche a competência do lote) ou sem nenhum lançamento importado (cadastro
    # manual). Quem só tem lançamentos de lote que não está confirmado não conta.
    return [
        str(row[0])
        for row in conn.execute(
            "WITH arrived AS (SELECT i.id, i.account_id, i.competence_month FROM invoice i"
            " JOIN account a ON a.id=i.account_id WHERE a.kind='cartao' AND ("
            " EXISTS (SELECT 1 FROM import_row r JOIN import_batch b ON b.id=r.batch_id"
            "  JOIN [transaction] t ON t.id=r.transaction_id WHERE t.invoice_id=i.id"
            "  AND t.voided_at IS NULL AND b.state='committed')"
            " OR NOT EXISTS (SELECT 1 FROM import_row r JOIN [transaction] t"
            "  ON t.id=r.transaction_id WHERE t.invoice_id=i.id)))"
            " SELECT id FROM arrived x WHERE id=(SELECT id FROM arrived WHERE"
            " account_id=x.account_id ORDER BY competence_month DESC, id DESC LIMIT 1)"
            " ORDER BY id"
        )
    ]


def pending(
    conn: sqlite3.Connection, root: Path, now: datetime, *, manual: bool = False
) -> list[ReviewPeriod]:
    state = read_state(root)
    invoices = imported_invoices(conn)
    existing = set()
    for period in pending_reviews(now, imported_invoices=invoices):
        file = root / "caixa-de-entrada" / period.filename
        if any(
            file.with_suffix(suffix).exists()
            for suffix in (".json", ".usado.json", ".descartado.json")
        ):
            existing.add(period.key)
    finished = {
        row[0]
        for row in conn.execute(
            "SELECT week_start FROM weekly_review WHERE finished_at IS NOT NULL"
        )
    }
    attempts = {
        key: Attempt(value["failures"], datetime.fromisoformat(value["last_at"]))
        for key, value in state["attempts"].items()
    }
    return pending_reviews(
        now,
        existing=existing,
        finished_weeks=finished,
        attempts=attempts,
        manual=manual,
        imported_invoices=invoices,
    )


def _stop_child(process: subprocess.Popen[bytes]) -> None:
    if sys.platform == "win32":
        subprocess.run(
            ["taskkill", "/PID", str(process.pid), "/T", "/F"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
    else:
        os.killpg(process.pid, signal.SIGKILL)


def _bounded_output(
    process: subprocess.Popen[bytes], *, timeout: float = 300
) -> tuple[bytes, bytes]:
    # Os dois pipes são drenados juntos para não bloquear o filho por stderr cheio.
    outputs = [bytearray(), bytearray()]
    guard = Lock()
    done = Event()
    count = 0
    finished = 0
    failure: str | None = None
    deadline = monotonic() + timeout

    def read(index: int) -> None:
        nonlocal count, finished, failure
        source = process.stdout if index == 0 else process.stderr
        assert source is not None
        try:
            while not done.is_set():
                chunk = source.read(65536)
                if not chunk:
                    break
                with guard:
                    count += len(chunk)
                    if count > MAX_BYTES:
                        failure = "schema"
                        done.set()
                        return
                    outputs[index].extend(chunk)
        except OSError:
            with guard:
                failure = "indisponivel"
                done.set()
        finally:
            with guard:
                finished += 1
                if finished == 2:
                    done.set()

    readers = [Thread(target=read, args=(index,), daemon=True) for index in range(2)]
    for reader in readers:
        reader.start()
    try:
        if not done.wait(timeout):
            raise DraftError("timeout")
        if failure:
            raise DraftError(failure)
        process.wait(timeout=max(0, deadline - monotonic()))
    except (DraftError, subprocess.TimeoutExpired) as exc:
        _stop_child(process)
        process.wait()
        raise DraftError(exc.code if isinstance(exc, DraftError) else "timeout") from None
    finally:
        for reader in readers:
            reader.join(timeout=1)
        for source in (process.stdout, process.stderr):
            if source is not None:
                source.close()
    return bytes(outputs[0]), bytes(outputs[1])


def review_prompt(period: ReviewPeriod, database: Path) -> str:
    prompt_file = {
        "semana": "revisao-semanal.md",
        "mes": "revisao-mensal.md",
        "fatura": "revisao-fatura.md",
    }[period.kind]
    prompt = (ROOT / "automacao" / prompt_file).read_text(encoding="utf-8")
    if period.kind == "fatura":
        # O Claude não vê o id; mês e vencimento bastam para achar a fatura na ficha do mês.
        with closing(sqlite3.connect(f"{database.as_uri()}?mode=ro", uri=True)) as conn:
            row = conn.execute(
                "SELECT competence_month,due_on FROM invoice WHERE id=?", (int(period.period),)
            ).fetchone()
        if row is None:
            raise DraftError("schema")
        return (
            prompt + f"\nPeríodo solicitado: {period.period}. Tipo: fatura."
            f" Fatura do mês {row[0]}, com vencimento {row[1]}."
        )
    return prompt + f"\nPeríodo solicitado: {period.period}. Tipo: {period.kind}."


def launch_claude(period: ReviewPeriod, *, root: Path, database: Path) -> dict[str, Any]:
    if "ANTHROPIC_API_KEY" in os.environ:
        raise DraftError("api_key")
    working = root / "revisao"
    config = root / "claude"
    working.mkdir(parents=True, exist_ok=True)
    config.mkdir(parents=True, exist_ok=True)
    atomic_json(
        config / "settings.json",
        {"disableRemoteControl": True, "enableArtifact": False, "cleanupPeriodDays": 1},
    )
    mcp = json.loads((ROOT / "automacao" / "mcp-revisao.json").read_text(encoding="utf-8"))
    server = mcp["mcpServers"]["tomorrowpath"]
    server["args"] = ["--directory", str(ROOT), "run", "tomorrowpath-mcp"]
    server["env"] = {"TOMORROW_PATH_APP_DB_PATH": str(database), "TOMORROWPATH_ORIGEM": "agendada"}
    atomic_json(root / "mcp-revisao.json", mcp)
    prompt = review_prompt(period, database)
    argv = [
        "claude",
        "-p",
        "--model",
        "sonnet",
        "--effort",
        "medium",
        "--tools",
        "",
        "--strict-mcp-config",
        "--mcp-config",
        str(root / "mcp-revisao.json"),
        "--allowedTools",
        "mcp__tomorrowpath__*",
        "--permission-mode",
        "dontAsk",
        "--permission-prompts",
        "none",
        "--max-turns",
        "8",
        "--no-session-persistence",
        "--output-format",
        "json",
        "--json-schema",
        (ROOT / "automacao" / "rascunho.schema.json").read_text(encoding="utf-8"),
        prompt,
    ]
    env = {
        key: os.environ[key]
        for key in (
            "PATH",
            "SystemRoot",
            "SYSTEMROOT",
            "COMSPEC",
            "USERPROFILE",
            "APPDATA",
            "LOCALAPPDATA",
            "TEMP",
            "TMP",
        )
        if key in os.environ
    }
    env.update(
        CLAUDE_CONFIG_DIR=str(config),
        CLAUDE_CODE_SKIP_PROMPT_HISTORY="1",
        CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC="1",
        TOMORROWPATH_ORIGEM="agendada",
    )
    try:
        process = subprocess.Popen(
            argv,
            cwd=working,
            env=env,
            stdin=subprocess.DEVNULL,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
            start_new_session=os.name != "nt",
        )
        stdout, stderr = _bounded_output(process)
        if process.returncode:
            message = (stdout + stderr).decode("utf-8", errors="replace").lower()
            code = (
                "login"
                if "login" in message or "auth" in message
                else "limite"
                if "limit" in message
                else "indisponivel"
            )
            raise DraftError(code)
        result = json.loads(stdout)
        if (
            not isinstance(result, dict)
            or result.get("is_error")
            or result.get("mcp_server_errors")
        ):
            raise DraftError("indisponivel")
        return result
    except (OSError, ValueError):
        raise DraftError("indisponivel") from None


def run_reviews(
    conn: sqlite3.Connection,
    root: Path,
    *,
    now: datetime,
    runner: Callable[..., dict[str, Any]] = launch_claude,
    manual: bool = False,
    database: Path | None = None,
) -> str:
    if not conn.execute("SELECT enabled FROM review_config WHERE id=1").fetchone()[0]:
        return "desligado"
    if "ANTHROPIC_API_KEY" in os.environ:
        return "api_key"
    if not conn.execute("SELECT mcp_enabled FROM settings WHERE id=1").fetchone()[0]:
        return "mcp_desligado"
    try:
        with review_lock(root, now):
            state = read_state(root)
            if manual:
                for period in pending_reviews(
                    now, manual=True, imported_invoices=imported_invoices(conn)
                ):
                    view = read_draft(root, period, conn, today=now.astimezone(FUSO).date())
                    file = root / "caixa-de-entrada" / period.filename
                    if view.status == "invalido" and file.exists():
                        file.replace(file.with_suffix(".invalido.json"))
            for period in pending(conn, root, now, manual=manual):
                if not conn.execute("SELECT enabled FROM review_config WHERE id=1").fetchone()[0]:
                    break
                file = root / "caixa-de-entrada" / period.filename
                try:
                    result = runner(period, root=root, database=database)
                    if (
                        "structured_output" not in result
                        or result.get("is_error")
                        or result.get("mcp_server_errors")
                    ):
                        raise DraftError("schema")
                    validate_draft(
                        result["structured_output"], period, conn, today=now.astimezone(FUSO).date()
                    )
                    # A revisão pode ter sido concluída à mão durante a chamada.
                    if period not in pending(conn, root, now, manual=True):
                        continue
                    atomic_json(file, result["structured_output"])
                    file.with_suffix(".erro.json").unlink(missing_ok=True)
                except (DraftError, OSError) as exc:
                    code = exc.code if isinstance(exc, DraftError) else "indisponivel"
                    previous = state["attempts"].get(period.key, {}).get("failures", 0)
                    state["attempts"][period.key] = {
                        "failures": previous + 1,
                        "last_at": now.isoformat(),
                    }
                    atomic_json(file.with_suffix(".erro.json"), {"code": code})
                state["last_manual_run" if manual else "last_run"] = now.isoformat()
                atomic_json(root / "estado.json", state)
            state["last_manual_run" if manual else "last_run"] = now.isoformat()
            atomic_json(root / "estado.json", state)
            return "ok"
    except LockBusy:
        return "ocupado"


def main() -> None:
    from app.db import get_conn
    from app.settings import Settings

    settings = Settings()
    root = settings.app_db_path.parent / "revisoes"
    try:
        with closing(get_conn(settings.app_db_path)) as conn:
            result = run_reviews(
                conn,
                root,
                now=datetime.now(FUSO),
                manual="--manual" in sys.argv,
                database=settings.app_db_path,
            )
        sys.exit(0 if result in {"ok", "desligado", "ocupado", "mcp_desligado"} else 1)
    except (OSError, sqlite3.Error, DraftError):
        sys.exit(1)


def launch_script(*, database: Path, manual: bool = True) -> None:
    if "ANTHROPIC_API_KEY" in os.environ:
        raise DraftError("api_key")
    env = dict(os.environ)
    env["TOMORROW_PATH_APP_DB_PATH"] = str(database)
    argv = [
        "powershell.exe",
        "-NoProfile",
        "-WindowStyle",
        "Hidden",
        "-ExecutionPolicy",
        "RemoteSigned",
        "-File",
        str(ROOT / "automacao" / "revisoes-pendentes.ps1"),
    ]
    if manual:
        argv.append("-Manual")
    subprocess.Popen(
        argv,
        env=env,
        stdin=subprocess.DEVNULL,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL,
        creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
    )


def test_scheduled_task() -> None:
    if "ANTHROPIC_API_KEY" in os.environ:
        raise DraftError("api_key")
    try:
        result = subprocess.run(
            [
                "powershell.exe",
                "-NoProfile",
                "-WindowStyle",
                "Hidden",
                "-Command",
                "Start-ScheduledTask -TaskPath '\\TomorrowPath\\' "
                "-TaskName 'Revisoes' -ErrorAction Stop",
            ],
            stdin=subprocess.DEVNULL,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            timeout=10,
            check=False,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        )
        if result.returncode:
            raise DraftError("indisponivel")
    except (OSError, subprocess.TimeoutExpired):
        raise DraftError("indisponivel") from None


if __name__ == "__main__":
    main()
