"""Projeções explícitas de consultas locais; nunca retorna uma linha inteira do banco."""

import sqlite3
from datetime import date, datetime, timedelta
from typing import Any

from app.services.goals import store
from app.services.goals.fit import pauses_for, progress_at
from app.services.money.installments import list_installments
from app.services.rituals.today import agenda_snapshot, cached_agenda
from app.services.rooms import cached_summary
from app.services.time.habits import list_habits
from core.goals.pace import goal_pace
from core.reviews.sheets import category_sheet, invoice_sheet, month_sheet, week_sheet
from core.time.capacity import FUSO
from mcp_server.privacy import mask_description


def day_agenda(conn: sqlite3.Connection, day: date) -> dict[str, Any]:
    agenda = cached_agenda(conn, day)
    snapshot = agenda_snapshot(conn, day, agenda)
    capacity = snapshot.capacity.model_dump(mode="json") if snapshot.capacity else None
    return {
        "data": day.isoformat(),
        "eventos": [
            {
                "inicio": event.start.isoformat(),
                "fim": event.end.isoformat() if event.end else None,
                "dia_inteiro": event.all_day,
                "ocupado": not event.transparent,
            }
            for event in agenda.events
        ],
        "cobertura_agenda": snapshot.calendar_coverage,
        "capacidade": capacity,
        "motivo": "agenda ainda não conectada"
        if not agenda.connected
        else {
            "ok": "",
            "atrasada": "agenda desatualizada",
            "precisa_entrar": "entre de novo na agenda",
        }[agenda.status],
    }


def tasks(
    conn: sqlite3.Connection, until: date | None, start: date | None = None
) -> list[dict[str, Any]]:
    return [
        dict(row)
        for row in conn.execute(
            "SELECT t.title,t.planned_on,t.due_on,t.state,t.estimate_min,a.name AS area,"
            " g.title AS meta FROM task t LEFT JOIN life_area a ON a.id=t.area_id"
            " LEFT JOIN goal_link l ON l.task_id=t.id LEFT JOIN goal g ON g.id=l.goal_id"
            " WHERE t.state='aberta'"
            " AND (? IS NULL OR coalesce(t.planned_on,t.due_on)<=?)"
            " AND (? IS NULL OR coalesce(t.planned_on,t.due_on)>=?)"
            " ORDER BY t.planned_on,t.id LIMIT 200",
            (
                until.isoformat() if until else None,
                until.isoformat() if until else None,
                start.isoformat() if start else None,
                start.isoformat() if start else None,
            ),
        )
    ]


def transactions(
    conn: sqlite3.Connection, month: str, category: str | None, search: str | None, limit: int
) -> dict[str, Any]:
    items = []
    # Filtrar por texto no banco; o texto de busca nunca entra no registro da consulta.
    for row in conn.execute(
        "SELECT t.posted_on,t.description_original,t.amount_cents,c.name AS category,i.number,"
        " a.currency FROM [transaction] t JOIN account a ON a.id=t.account_id"
        " LEFT JOIN category c ON c.id=t.category_id"
        " LEFT JOIN installment i ON i.id=t.installment_id WHERE t.competence_month=?"
        " AND t.voided_at IS NULL AND (? IS NULL OR c.name=?)"
        " AND (? IS NULL OR instr(upper(t.description_normalized),upper(?))>0)"
        " ORDER BY t.posted_on,t.id LIMIT ?",
        (month, category, category, search, search, limit),
    ):
        item = {
            "data": row["posted_on"],
            "descricao": mask_description(row["description_original"]),
            "valor_cents": row["amount_cents"],
            "categoria": row["category"],
            "parcela": row["number"],
        }
        if row["currency"] != "BRL":
            item["moeda"] = row["currency"]
        items.append(item)
    return {"mes": month, "lancamentos": items}


def goals(conn: sqlite3.Connection, today: date, area: str | None = None) -> dict[str, Any]:
    names = dict(conn.execute("SELECT id,name FROM life_area"))
    result = []
    for goal in store.list_goals(conn, None, "ativa"):
        if area is not None and names.get(goal.area_id) != area:
            continue
        progress = progress_at(conn, goal, today)
        pace = goal_pace(goal, today, progress, pauses_for(conn, goal.id))
        result.append(
            {
                "meta": goal.title,
                "area": names.get(goal.area_id),
                "progresso": str(progress),
                "unidade": goal.unit,
                "ritmo": pace.status,
                "diferenca": str(pace.difference) if pace.difference is not None else None,
                "custo_min": goal.remaining_minutes,
                "custo_cents": goal.remaining_cents,
            }
        )
    return {"metas": result}


def habits(conn: sqlite3.Connection, today: date) -> dict[str, Any]:
    return {
        "habitos": [
            {"habito": h["name"], "forca": h["strength"], "pausado": h["paused"]}
            for h in list_habits(conn, today)
        ]
    }


def future_installments(conn: sqlite3.Connection, start: str) -> dict[str, Any]:
    # Cada bloco cobre no máximo 13 meses, até o fim das parcelas já existentes.
    brl_purchases = dict(
        conn.execute(
            "SELECT p.id,max(i.expected_month) FROM installment i JOIN installment_purchase p"
            " ON p.id=i.purchase_id JOIN account a ON a.id=p.account_id"
            " WHERE i.state<>'cancelada' AND i.expected_month>=? AND a.currency='BRL'"
            " GROUP BY p.id",
            (start,),
        )
    )
    last = max(brl_purchases.values(), default=None)
    totals: dict[str, int] = {}
    current = start
    from app.services.money.invoices import month_date

    while last and current <= last:
        end = min(last, month_date(current, 1, 12).strftime("%Y-%m"))
        for item in list_installments(conn, current, end):
            if item.purchase_id in brl_purchases:
                totals[item.expected_month] = (
                    totals.get(item.expected_month, 0) + item.committed_cents
                )
        current = month_date(end, 1, 1).strftime("%Y-%m")
    return {
        "parcelas": [
            {"mes": month, "total_cents": amount} for month, amount in sorted(totals.items())
        ]
    }


def rooms(conn: sqlite3.Connection, now: datetime) -> dict[str, Any]:
    cached = [
        cached_summary(conn, "reading", now.year, now=now),
        cached_summary(conn, "gaming", now.year, now=now),
    ]
    return {
        "salas": [
            {
                "sala": item.room,
                "ultima_consulta": item.fetched_at.isoformat() if item.fetched_at else None,
                "estado": item.state,
                "desatualizada": item.stale,
                "agora": [
                    {"titulo": current.title, "estado": current.state}
                    for current in item.payload.now
                ]
                if item.payload
                else [],
            }
            for item in cached
        ]
    }


def query(
    conn: sqlite3.Connection, name: str, args: dict[str, Any], now: datetime
) -> dict[str, Any]:
    now = now.astimezone(FUSO)
    today = now.date()
    if name == "agenda_do_dia":
        return day_agenda(conn, date.fromisoformat(args["data"]) if args.get("data") else today)
    if name == "tarefas_abertas":
        return {
            "tarefas": tasks(conn, date.fromisoformat(args["ate"]) if args.get("ate") else None)
        }
    if name == "gastos_por_categoria":
        return category_sheet(conn, args["mes"])
    if name == "lancamentos":
        return transactions(
            conn, args["mes"], args.get("categoria"), args.get("busca"), args.get("limite", 50)
        )
    if name == "fatura_atual":
        month = today.strftime("%Y-%m")
        if args.get("cartao"):
            found = conn.execute(
                "SELECT max(i.competence_month) FROM invoice i"
                " JOIN account a ON a.id=i.account_id WHERE a.name=?",
                (args["cartao"],),
            ).fetchone()[0]
        else:
            found = conn.execute("SELECT max(competence_month) FROM invoice").fetchone()[0]
        return {"faturas": invoice_sheet(conn, found or month, args.get("cartao"))}
    if name == "parcelas_futuras":
        return future_installments(conn, today.strftime("%Y-%m"))
    if name == "fluxo_do_mes":
        return {"mes": args["mes"], "fluxo": month_sheet(conn, args["mes"], today=today)["fluxo"]}
    if name == "metas_ativas":
        return goals(conn, today, args.get("area"))
    if name == "habitos":
        return habits(conn, today)
    if name == "salas_agora":
        return rooms(conn, now)
    if name == "ficha_da_semana":
        return week_sheet(conn, date.fromisoformat(args["inicio"]), today=today)
    if name == "ficha_do_mes":
        return month_sheet(conn, args["mes"], today=today)
    if name == "agenda_da_semana":
        start = date.fromisoformat(args["inicio"])
        return {
            "inicio": start.isoformat(),
            "dias": [day_agenda(conn, start + timedelta(days=i)) for i in range(7)],
            "tarefas": tasks(conn, start + timedelta(days=6), start),
        }
    raise ValueError("Ferramenta não disponível.")
