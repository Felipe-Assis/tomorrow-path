"""Configuração sem segredo, custo decimal e registro dos pedidos remotos."""

import sqlite3
from datetime import datetime, timedelta
from decimal import Decimal

from app.db import write_tx
from app.models.ai import AIRequestOut, AIRequestPage

DESTINATION = "OpenAI, EUA"
RETENTION = (
    "A API não usa estes dados para treino por padrão. A OpenAI pode guardar registros de abuso "
    "por até 30 dias, ou mais por obrigação legal ou segurança. "
    "O texto mascarado fica neste PC por 90 dias."
)
DEFAULT_MODEL = "gpt-6-luna"
# USD por milhão de tokens, Standard, conferido em 02/11/2026 na página oficial do modelo.
PRICES = {"gpt-6-luna": (Decimal("0.10"), Decimal("0.50"))}


def cost(model: str, input_tokens: int | None, output_tokens: int | None) -> str | None:
    if model not in PRICES or input_tokens is None or output_tokens is None:
        return None
    incoming, outgoing = PRICES[model]
    value = (input_tokens * incoming + output_tokens * outgoing) / Decimal(1_000_000)
    return format(value.quantize(Decimal("0.000001")), "f")


def estimate(model: str, payload: str) -> str | None:
    # Aproximação por tamanho UTF-8 e teto de saída; não é uma cotação do uso real.
    return cost(model, (len(payload.encode("utf-8")) + 3) // 4, 4096)


def settings(con: sqlite3.Connection) -> sqlite3.Row:
    return con.execute("SELECT * FROM ai_settings WHERE id=1").fetchone()


def purge_payloads(con: sqlite3.Connection, now: datetime) -> int:
    with write_tx(con):
        return con.execute(
            "UPDATE ai_request SET payload_mascarado=NULL "
            "WHERE payload_mascarado IS NOT NULL AND created_at <= ?",
            ((now - timedelta(days=90)).isoformat(),),
        ).rowcount


def begin_request(
    con: sqlite3.Connection, *, now: datetime, model: str, rows: int, sha: str, payload: str
) -> int:
    # Falha ao registrar impede o envio. Se o processo parar durante a rede, fica um erro auditável.
    with write_tx(con):
        cursor = con.execute(
            "INSERT INTO ai_request(created_at,destino,modelo,finalidade,linhas,payload_sha256,"
            "payload_mascarado,resultado,codigo_erro) "
            "VALUES (?,?,?,'mapeamento_planilha',?,?,?,'erro','ia_indisponivel')",
            (now.isoformat(), DESTINATION, model, rows, sha, payload),
        )
        assert cursor.lastrowid is not None
        return cursor.lastrowid


def finish_request(
    con: sqlite3.Connection,
    request_id: int,
    *,
    model: str,
    input_tokens: int | None,
    output_tokens: int | None,
    code: str | None,
) -> None:
    outcome = "ok" if code is None else "erro" if code == "ia_indisponivel" else "recusada"
    with write_tx(con):
        con.execute(
            "UPDATE ai_request SET tokens_entrada=?,tokens_saida=?,custo_usd=?,"
            "resultado=?,codigo_erro=? WHERE id=?",
            (
                input_tokens,
                output_tokens,
                cost(model, input_tokens, output_tokens),
                outcome,
                code,
                request_id,
            ),
        )


def requests(con: sqlite3.Connection, *, limit: int, offset: int) -> AIRequestPage:
    rows = con.execute(
        "SELECT * FROM ai_request ORDER BY created_at DESC,id DESC LIMIT ? OFFSET ?",
        (limit, offset),
    )
    items = []
    for row in rows:
        data = dict(row)
        del data["payload_mascarado"]
        items.append(AIRequestOut(**data))
    return AIRequestPage(
        items=items,
        total=con.execute("SELECT count(*) FROM ai_request").fetchone()[0],
        limit=limit,
        offset=offset,
    )
