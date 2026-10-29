"""Alvos sintéticos para exercitar propostas nos testes de sigilo das integrações."""

from contextlib import closing
from pathlib import Path
from typing import Any

from app.db import get_conn


def proposal_arguments(path: Path) -> dict[str, dict[str, Any]]:
    with closing(get_conn(path)) as con, con:
        area = con.execute("INSERT INTO life_area(name) VALUES('Área de teste MCP')").lastrowid
        goal = con.execute(
            "INSERT INTO goal(area_id,title,unit,target,initial_value,start_date,tolerance,"
            "remaining_minutes) VALUES(?,'Meta de teste MCP','item','1','0','2026-10-01','0',30)",
            (area,),
        ).lastrowid
        category = con.execute(
            "INSERT INTO category(name,type) VALUES('Propostas sintéticas','despesa')"
        ).lastrowid
        account = con.execute(
            "INSERT INTO account(name,kind,opening_date) "
            "VALUES('Conta de teste MCP','corrente','2026-01-01')"
        ).lastrowid
        con.execute(
            "INSERT INTO [transaction](account_id,posted_on,competence_month,amount_cents,kind,"
            "description_original,description_normalized,review_state,source,content_key) "
            "VALUES(?,'2026-10-28','2026-10',-100,'despesa','LOJA DE TESTE MCP',"
            "'LOJA DE TESTE MCP','pendente','manual','proposta-sintetica-privacidade')",
            (account,),
        )
    return {
        "propor_tarefa": {
            "titulo": "Tarefa de teste MCP",
            "data": "2026-10-28",
            "duracao_min": 30,
            "area_id": area,
        },
        "propor_partes_da_meta": {
            "meta_id": goal,
            "partes": [{"titulo": "Etapa de teste MCP", "target": "1"}],
        },
        "propor_categoria": {
            "mes": "2026-10",
            "categoria_id": category,
            "descricao": "LOJA DE TESTE MCP",
            "data": "2026-10-28",
            "valor_cents": -100,
        },
    }
