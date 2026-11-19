"""Avaliação G16 manual: só fixtures sintéticas; nunca chamada pelo gate."""

import argparse
import json
import re
from collections.abc import Mapping, Sequence
from pathlib import Path
from typing import Any

from keyring.errors import KeyringError

from app.services.ai.openai_client import AIError, OpenAIClient
from app.services.ai.settings import read_env_key, read_env_value
from app.services.ai.storage import DEFAULT_MODEL
from core.ai.import_mapping import build_payload, restore_mapping_columns, validate_mapping
from core.imports.tabular import TabularError, inspect, read_tabular
from core.integrations.secrets import Secrets

ROOT = Path(__file__).resolve().parents[1]
FIXTURES = ROOT / "tests/fixtures/ai_eval"
FIELDS = {
    "data": ("columns.date", "date_format", "file.header_row"),
    "valor": ("columns.amount", "columns.debit", "columns.credit", "decimal"),
    "sinal": ("sign",),
    **{
        field: (field,)
        for field in (
            "file.kind",
            "file.encoding",
            "file.delimiter",
            "file.sheet",
            "columns.description",
            "columns.installment",
            "columns.category",
            "columns.original_amount",
            "columns.original_currency",
            "ignore_rows_containing",
        )
    },
}


def evaluate_mapping(actual: object, expected: dict[str, Any]) -> dict[str, bool]:
    """Compara colunas e formatos exatos; contrato inválido reprova todos os campos."""
    if not isinstance(actual, dict) or not validate_mapping(actual):
        return dict.fromkeys(FIELDS, False)

    def value(mapping: dict[str, Any], path: str) -> Any:
        result: Any = mapping
        for key in path.split("."):
            result = result[key]
        return result

    return {
        field: all(value(actual, path) == value(expected, path) for path in paths)
        for field, paths in FIELDS.items()
    }


def evaluation_passed(results: Sequence[Mapping[str, bool]]) -> bool:
    return bool(results) and all(
        result.get(field) is True
        for result in results
        for field in ("data", "valor", "sinal", "leitura")
    )


def evaluate_fixture(actual: object, case: dict[str, Any]) -> dict[str, bool]:
    scores = evaluate_mapping(actual, case["mapping"])
    scores["leitura"] = False
    if not isinstance(actual, dict) or not validate_mapping(actual):
        return scores
    try:
        parsed = read_tabular((FIXTURES / case["file"]).read_bytes(), actual)
        rows = []
        for row in parsed.rows:
            fields = {
                "date": row.posted_on.isoformat(),
                "amount_cents": row.amount_cents,
                "description": row.description_original,
                "category_hint": row.category_hint,
                "installment_number": row.installment_number,
                "installment_total": row.installment_total,
                "original_currency": row.original_currency,
                "original_minor_units": row.original_minor_units,
                "original_scale": row.original_scale,
            }
            rows.append({name: value for name, value in fields.items() if value is not None})
        scores["leitura"] = bool(rows) and rows == case["rows"]
    except (TabularError, ValueError, KeyError, TypeError):
        pass
    return scores


def load_sample(path: Path) -> dict[str, Any]:
    # A inspeção local escolhe o cabeçalho sem consultar a resposta esperada.
    sample = inspect(path.read_bytes())
    native_dates: set[int] = set()
    rows = []
    for cells, types in zip(sample.sample_rows, sample.sample_types, strict=True):
        row = []
        for index in range(len(sample.headers)):
            cell = cells[index] if index < len(cells) else ""
            if index < len(types) and types[index] == "date":
                native_dates.add(index)
                cell = cell[:10]
            row.append(cell[:2000])
        rows.append(row)
    return {
        "file_kind": sample.kind,
        "headers": [header[:2000] for header in sample.headers],
        "rows": rows,
        "delimiter": sample.delimiter,
        "encoding": sample.encoding,
        "header_row": sample.header_row,
        "native_date_columns": sorted(native_dates),
    }


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--model")
    parser.add_argument(
        "--env-file", type=Path, help="Arquivo local com OPENAI_API_KEY e OPENAI_MODEL."
    )
    args = parser.parse_args()
    model = args.model or read_env_value(args.env_file, b"OPENAI_MODEL") or DEFAULT_MODEL
    if not re.fullmatch(r"[a-z0-9][a-z0-9.:-]{1,63}", model):
        parser.error("modelo inválido")
    print(f"Avaliação manual G16 — modelo {model}; destino OpenAI, EUA.")
    print("Envia datas, valores, tipos e estatísticas locais das fixtures sintéticas.")
    print("Os cabeçalhos das amostras são substituídos por aliases e pistas fechadas.")
    try:
        key = read_env_key(args.env_file) if args.env_file else Secrets().get("openai.api_key")
        if not key:
            print(
                "ia_sem_chave: confira a origem da chave antes de avaliar; mantenha a IA desligada."
            )
            return 1
        cases = json.loads((FIXTURES / "expected.json").read_text(encoding="utf-8"))
        if not cases:
            raise ValueError("Avaliação sem casos.")
        results = []
        with OpenAIClient() as client:
            for case in cases:
                sample = load_sample(FIXTURES / case["file"])
                try:
                    remote = client.suggest(build_payload(**sample), key, model).mapping
                    actual = restore_mapping_columns(remote, sample["headers"])
                except (AIError, ValueError) as error:
                    code = error.code if isinstance(error, AIError) else "ia_resposta_invalida"
                    print(f"{case['id']}: {code}")
                    actual = None
                scores = evaluate_fixture(actual, case)
                results.append(scores)
                print(case["id"] + ": " + ", ".join(f"{k}={int(v)}" for k, v in scores.items()))
        for field in (*FIELDS, "leitura"):
            hits = sum(result[field] for result in results)
            print(f"{field}: {hits}/{len(results)} ({hits * 100 // len(results)}%)")
        passed = evaluation_passed(results)
        print("PASSOU" if passed else "REPROVOU — mantenha a IA desligada.")
        return 0 if passed else 1
    except (KeyringError, OSError, ValueError, KeyError, TypeError):
        print("Não foi possível concluir a avaliação; mantenha a IA desligada.")
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
