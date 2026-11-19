"""Experimento manual da OpenAI com descrições inventadas. Não abre o banco do aplicativo."""

import argparse
import json
import re
from collections.abc import Sequence
from pathlib import Path
from typing import NamedTuple

import httpx

from app.services.ai.openai_client import BASE_URL
from app.services.ai.settings import read_env_key, read_env_value, valid_key
from app.services.ai.storage import DEFAULT_MODEL
from core.imports.normalized import normalize_description
from core.money.suggest import NAO_SEI, build_prompt

CATEGORIES = {
    "despesa": sorted(
        [
            "Moradia",
            "Mercado",
            "Restaurantes",
            "Transporte",
            "Assinaturas",
            "Lazer",
            "Saúde",
            "Casa e manutenção",
            "Educação",
            "Presentes",
            "Taxas",
            "IOF",
        ]
    ),
    "receita": ["Outras receitas", "Salário"],
}


class Case(NamedTuple):
    kind: str
    description: str
    expected: str


CASES = (
    Case("despesa", "Supermercado Ilha de Papel caixa 03", "Mercado"),
    Case("despesa", "PIX bilhete ônibus circular de Nuvem", "Transporte"),
    Case("despesa", "Drogaria Pétala de Giz parc 02/04", "Saúde"),
    Case("despesa", "Cantina Prato de Lua almoço executivo", "Restaurantes"),
    Case("despesa", "Mensalidade escolar Colégio de Papel", "Educação"),
    Case("despesa", "IOF compra internacional simulada", "IOF"),
    Case("despesa", "Oficina de Giz reparo vazamento cozinha", "Casa e manutenção"),
    Case("despesa", "Boleto aluguel apartamento Vila Imaginária", "Moradia"),
    Case("despesa", "Tarifa manutenção conta fictícia", "Taxas"),
    Case("despesa", "Ingresso cinema Tela de Algodão", "Lazer"),
    Case("despesa", "Plano mensal streaming Tela de Algodão", "Assinaturas"),
    Case("receita", "Folha de pagamento salário mensal empresa de giz", "Salário"),
    Case("receita", "Venda da bicicleta usada feira de papel", "Outras receitas"),
    Case("despesa", "PIX enviado pessoa fictícia âmbar", NAO_SEI),
    Case("despesa", "PG*TERMINAL 0007", NAO_SEI),
    Case("despesa", "Marketplace pedido simulado parc 03/06", NAO_SEI),
    Case("despesa", "Drogaria e mercado das nuvens caixa conjunto", NAO_SEI),
    Case("receita", "Crédito em conta referência sintética 27", NAO_SEI),
)


def evaluate(client: httpx.Client, key: str, model: str, cases: Sequence[Case]) -> bool:
    categories_correct = abstentions_correct = abstentions = 0
    for number, case in enumerate(cases, 1):
        options = CATEGORIES[case.kind]
        allowed = [*options, NAO_SEI]
        prompt = build_prompt(normalize_description(case.description), case.kind, options)
        schema = {
            "type": "object",
            "properties": {"categoria": {"type": "string", "enum": allowed}},
            "required": ["categoria"],
            "additionalProperties": False,
        }
        try:
            response = client.post(
                f"{BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {key}"},
                json={
                    "model": model,
                    "store": False,
                    "max_completion_tokens": 1024,
                    "messages": [{"role": "user", "content": prompt}],
                    "response_format": {
                        "type": "json_schema",
                        "json_schema": {"name": "categoria", "strict": True, "schema": schema},
                    },
                },
            )
            response.raise_for_status()
            choice = response.json()["choices"][0]
            if choice["finish_reason"] != "stop" or choice["message"].get("refusal"):
                raise ValueError
            answer = json.loads(choice["message"]["content"])["categoria"]
            if answer not in allowed:
                raise ValueError
        except (httpx.HTTPError, KeyError, TypeError, IndexError, ValueError, AttributeError):
            print(f"Caso {number}: avaliação incompleta por falha na chamada ou na resposta.")
            return False

        print(f"Caso {number:02}: esperado={case.expected} | resposta={answer}")
        abstentions += answer == NAO_SEI
        abstentions_correct += answer == case.expected == NAO_SEI
        categories_correct += answer == case.expected and answer != NAO_SEI
    ambiguous = sum(case.expected == NAO_SEI for case in cases)
    correct = categories_correct + abstentions_correct
    print(f"Categorias corretas: {categories_correct}/{len(cases) - ambiguous}")
    print(f"Abstenções corretas nos ambíguos: {abstentions_correct}/{ambiguous}")
    print(f"Abstenções no total: {abstentions}/{len(cases)}")
    print(f"Decisões corretas: {correct}/{len(cases)}")
    return bool(cases) and correct == len(cases)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--env-file", type=Path, required=True)
    parser.add_argument("--model")
    args = parser.parse_args()
    model = args.model or read_env_value(args.env_file, b"OPENAI_MODEL") or DEFAULT_MODEL
    if not re.fullmatch(r"[a-z0-9][a-z0-9.:-]{1,63}", model):
        parser.error("modelo inválido")
    key = read_env_key(args.env_file)
    if not key or not valid_key(key):
        print("Confira a chave no arquivo indicado.")
        return 1
    print(f"OpenAI, {model}. Envio de {len(CASES)} exemplos sintéticos, uma chamada por exemplo.")
    with httpx.Client(trust_env=False, follow_redirects=False, timeout=30) as client:
        return 0 if evaluate(client, key, model, CASES) else 1


if __name__ == "__main__":
    raise SystemExit(main())
