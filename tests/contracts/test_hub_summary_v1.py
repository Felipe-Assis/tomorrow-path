"""Testes de contrato do resumo de sala v1 (WP 3.4).

Fontes: docs/plan/04-integracoes.md §3.1 a §3.8, docs/plan/02-integracao-com-as-salas.md
("O contrato de resumo (v1)") e docs/adr/07-resumo-das-salas.md.

O schema congelado fica em docs/contracts/hub-summary-v1.schema.json; os dois exemplos
em docs/contracts/examples/. Os vetores derivados ficam em tests/contracts/vectors/,
um JSON por caso, com a expectativa de quem produz (schema estrito) e do hub
(que ignora campos extras, 04 §3.2 e §3.5).

Roda com pytest ou com python puro: `python tests/contracts/test_hub_summary_v1.py`.
Depende só de `jsonschema` (Draft 2020-12), a mesma biblioteca usada para validar o
schema em 04 §7.
"""

from __future__ import annotations

import copy
import json
from pathlib import Path
from typing import Any

from jsonschema import Draft202012Validator, FormatChecker

RAIZ = Path(__file__).resolve().parents[2]
SCHEMA_PATH = RAIZ / "docs" / "contracts" / "hub-summary-v1.schema.json"
EXEMPLOS_DIR = RAIZ / "docs" / "contracts" / "examples"
VETORES_DIR = Path(__file__).resolve().parent / "vectors"

# 04 §3.5: o hub lê em streaming e aborta acima de 64 KiB.
MAX_RESPONSE_BYTES = 64 * 1024

# 04 §3.7: o hub aceita só este conjunto de versões.
SCHEMA_VERSIONS_ACEITAS = {1}

# 04 §3.2, "Chaves de medida da v1 (lista fechada)". O schema não fecha a lista (chave nova
# chega como medida ignorada pelo hub, 04 §3.8 `unknown_key.json`); os testes conferem que
# os exemplos só usam estas.
CHAVES_V1 = {
    "reading": {
        "item": {"progress"},
        "year": {
            "books_finished",
            "books_finished_undated",
            "pages_read",
            "reading_minutes",
        },
    },
    "gaming": {
        "item": {"playtime", "achievements"},
        "year": {
            "play_minutes",
            "sessions",
            "games_played",
            "games_finished",
            "achievements_unlocked",
        },
    },
}


def carregar_json(caminho: Path) -> Any:
    with caminho.open(encoding="utf-8") as f:
        return json.load(f)


def carregar_schema() -> dict[str, Any]:
    return carregar_schema_de(SCHEMA_PATH)


def carregar_schema_de(caminho: Path) -> dict[str, Any]:
    schema = carregar_json(caminho)
    Draft202012Validator.check_schema(schema)
    return schema


def validador_produtor(schema: dict[str, Any]) -> Draft202012Validator:
    """Schema estrito, como a sala deve testar a própria resposta (04 §3.2, §3.8)."""
    return Draft202012Validator(schema, format_checker=FormatChecker())


def schema_do_hub(schema: dict[str, Any]) -> dict[str, Any]:
    """Mesmo schema sem `additionalProperties: false`: é o que o hub aceita depois de ignorar
    campos que não conhece (04 §3.2, "o hub ignora extras"; §3.5, Pydantic `extra="ignore"`)."""
    copia = copy.deepcopy(schema)

    def afrouxar(no: Any) -> None:
        if isinstance(no, dict):
            if no.get("additionalProperties") is False:
                del no["additionalProperties"]
            for valor in no.values():
                afrouxar(valor)
        elif isinstance(no, list):
            for valor in no:
                afrouxar(valor)

    afrouxar(copia)
    return copia


def validador_hub(schema: dict[str, Any]) -> Draft202012Validator:
    return Draft202012Validator(schema_do_hub(schema), format_checker=FormatChecker())


def erros(validador: Draft202012Validator, payload: Any) -> list[str]:
    return [e.message for e in validador.iter_errors(payload)]


def tamanho_em_bytes(payload: Any) -> int:
    """Tamanho da resposta como a sala a serve: JSON compacto em UTF-8, sem escapar acentos."""
    return len(
        json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    )


def exemplos() -> dict[str, Any]:
    return {
        nome: carregar_json(EXEMPLOS_DIR / f"{nome}.json")
        for nome in ("reading", "gaming")
    }


def vetores() -> list[tuple[str, dict[str, Any]]]:
    arquivos = sorted(VETORES_DIR.glob("*.json"))
    assert arquivos, f"nenhum vetor em {VETORES_DIR}"
    return [(caminho.stem, carregar_json(caminho)) for caminho in arquivos]


# --- schema -----------------------------------------------------------------------------


def test_schema_existe_e_e_draft_2020_12() -> None:
    schema = carregar_schema()
    assert schema["$schema"] == "https://json-schema.org/draft/2020-12/schema"
    assert schema["$id"] == "urn:tomorrowpath:hub-summary:v1"
    assert schema["properties"]["schema_version"] == {"const": 1}
    assert schema["additionalProperties"] is False


def test_schema_fecha_todos_os_objetos_para_quem_produz() -> None:
    """04 §3.2: `additionalProperties: false` em todo objeto do contrato."""
    schema = carregar_schema()
    objetos = {
        "raiz": schema,
        "reader": schema["properties"]["reader"]["oneOf"][1],
        "year": schema["properties"]["year"],
        "now_item": schema["$defs"]["now_item"],
        "measure": schema["$defs"]["measure"],
    }
    for nome, objeto in objetos.items():
        assert objeto.get("additionalProperties") is False, nome


def test_schema_nao_tem_campo_de_capa() -> None:
    """04 §6 item 7: capas ficam fora da v1."""
    texto = SCHEMA_PATH.read_text(encoding="utf-8").lower()
    for termo in ("cover", "capa_url", "image", "thumbnail"):
        assert f'"{termo}"' not in texto, termo


# --- exemplos ---------------------------------------------------------------------------


def test_exemplos_validam_no_schema_estrito() -> None:
    """04 §3.3 e §3.4 validam no schema de §3.2 (aceite do WP 3.4)."""
    validador = validador_produtor(carregar_schema())
    for nome, payload in exemplos().items():
        assert erros(validador, payload) == [], nome


def test_exemplos_validam_no_schema_do_hub() -> None:
    validador = validador_hub(carregar_schema())
    for nome, payload in exemplos().items():
        assert erros(validador, payload) == [], nome


def test_exemplos_cabem_em_64_kib() -> None:
    """04 §3.5: resposta ≤ 64 KiB (o exemplo real tem ~1 KiB)."""
    for nome, payload in exemplos().items():
        tamanho = tamanho_em_bytes(payload)
        assert tamanho <= MAX_RESPONSE_BYTES, (nome, tamanho)
        assert tamanho < 4 * 1024, (nome, tamanho)


def test_exemplos_identificam_a_sala_pelo_nome_do_arquivo() -> None:
    for nome, payload in exemplos().items():
        assert payload["room"] == nome
        assert payload["schema_version"] in SCHEMA_VERSIONS_ACEITAS


def test_exemplos_usam_so_as_chaves_da_lista_fechada() -> None:
    """04 §3.2, tabela "Chaves de medida da v1"."""
    for nome, payload in exemplos().items():
        chaves_item = {m["key"] for item in payload["now"] for m in item["measures"]}
        chaves_ano = {m["key"] for m in payload["year"]["measures"]}
        assert chaves_item <= CHAVES_V1[nome]["item"], (nome, chaves_item)
        assert chaves_ano <= CHAVES_V1[nome]["year"], (nome, chaves_ano)


def test_exemplos_nunca_inventam_zero() -> None:
    """02 e ADR-07: dado desconhecido é `unknown` + `null`, nunca 0."""
    for payload in exemplos().values():
        medidas = [m for item in payload["now"] for m in item["measures"]]
        medidas += payload["year"]["measures"]
        for medida in medidas:
            if medida["quality"] == "unknown":
                assert medida["value"] is None
            else:
                assert medida["value"] is not None


def test_reader_segue_a_sala_nos_exemplos() -> None:
    """04 §3.2: `reader` obrigatório no Reading Room e `null` no Gaming Room."""
    ex = exemplos()
    assert ex["reading"]["reader"] == {"id": 1, "name": "Felipe"}
    assert ex["gaming"]["reader"] is None


def test_exemplos_batem_com_os_dados_do_dia() -> None:
    """04 §3.3 e §3.4 (os números que 3.6 mostra no Hoje: 62% e 18 h)."""
    ex = exemplos()
    livro = ex["reading"]["now"][0]
    assert livro["title"] == "Grande Sertão: Veredas"
    assert livro["path"] == "/book/812"
    assert livro["measures"][0] == {
        "key": "progress",
        "value": 0.62,
        "unit": "fraction",
        "quality": "measured",
        "source": "kindle",
    }
    jogo = ex["gaming"]["now"][0]
    assert jogo["title"] == "Hollow Knight: Silksong"
    assert jogo["path"] == "/jogo/42"
    assert jogo["platform"] == "PC"
    assert jogo["measures"][0]["key"] == "playtime"
    assert jogo["measures"][0]["value"] == 18 * 60
    assert jogo["measures"][0]["unit"] == "minutes"


# --- vetores ----------------------------------------------------------------------------


def test_vetores_tem_o_formato_esperado() -> None:
    for nome, vetor in vetores():
        assert set(vetor) == {"descricao", "fonte", "produtor", "hub", "payload"}, nome
        assert vetor["produtor"] in {"aceito", "rejeitado"}, nome
        assert vetor["hub"] in {"aceito", "rejeitado"}, nome
        assert vetor["descricao"], nome
        assert vetor["fonte"], nome


def test_vetores_cobrem_os_casos_do_aceite() -> None:
    """Aceite do WP 3.4: schema_version 2, medida sem quality, campo fora do contrato
    (notas, caminho de disco, preço pago), capa fora da v1; mais os 12 casos de 04 §3.2 e os
    de 04 §3.8 que são sobre o corpo (não sobre transporte)."""
    nomes = {nome for nome, _ in vetores()}
    exigidos = {
        "version_2",
        "measure_without_quality",
        "root_notes",
        "item_disk_path",
        "item_price_paid",
        "item_cover",
        "reading_without_reader",
        "gaming_with_reader",
        "unknown_with_zero",
        "measured_without_value",
        "path_absolute",
        "path_double_slash",
        "fraction_62",
        "minutes_fractional",
        "generated_at_offset",
        "extra_field",
        "now_9_items",
        "unknown_key",
        "reading_empty",
        "gaming_empty",
    }
    faltam = exigidos - nomes
    assert not faltam, sorted(faltam)


def test_vetores_no_schema_estrito() -> None:
    validador = validador_produtor(carregar_schema())
    falhas = []
    for nome, vetor in vetores():
        lista = erros(validador, vetor["payload"])
        esperado = vetor["produtor"] == "aceito"
        if (lista == []) != esperado:
            falhas.append((nome, vetor["produtor"], lista[:2]))
    assert falhas == [], falhas


def test_vetores_no_schema_do_hub() -> None:
    validador = validador_hub(carregar_schema())
    falhas = []
    for nome, vetor in vetores():
        lista = erros(validador, vetor["payload"])
        esperado = vetor["hub"] == "aceito"
        if (lista == []) != esperado:
            falhas.append((nome, vetor["hub"], lista[:2]))
    assert falhas == [], falhas


def test_hub_recusa_versao_fora_do_conjunto_antes_do_schema() -> None:
    """04 §3.5, ordem da validação: 1) JSON; 2) schema_version ∈ {1}; 3) modelo."""
    vetor = dict(vetores())["version_2"]
    assert vetor["payload"]["schema_version"] not in SCHEMA_VERSIONS_ACEITAS
    assert vetor["produtor"] == "rejeitado" and vetor["hub"] == "rejeitado"


def test_campo_extra_e_rejeitado_por_quem_produz_e_ignorado_pelo_hub() -> None:
    """04 §3.2: estrito para quem produz; o TomorrowPath ignora campos extras."""
    por_nome = dict(vetores())
    for nome in (
        "extra_field",
        "root_notes",
        "item_disk_path",
        "item_price_paid",
        "item_cover",
    ):
        assert por_nome[nome]["produtor"] == "rejeitado", nome
        assert por_nome[nome]["hub"] == "aceito", nome


# --- limite de tamanho ------------------------------------------------------------------


def payload_maximo_ascii() -> dict[str, Any]:
    """Um payload válido com toda string e toda lista no limite do schema, em ASCII."""
    medida = {
        "key": "k" + "a" * 39,
        "value": 123456789,
        "unit": "count",
        "quality": "measured",
        "source": "s" + "a" * 29,
        "note": "n" * 200,
    }
    item = {
        "id": "i" * 64,
        "kind": "game",
        "title": "t" * 300,
        "path": "/" + "p" * 199,
        "state": "session_open",
        "last_activity_at": "2026-10-24T11:58:04.123456Z",
        "platform": "p" * 60,
        "measures": [dict(medida) for _ in range(6)],
    }
    return {
        "schema_version": 1,
        "room": "gaming",
        "app_version": "v" * 40,
        "generated_at": "2026-10-24T11:58:04.123456Z",
        "timezone": "A" * 32 + "/" + "b" * 31,
        "reader": None,
        "now": [copy.deepcopy(item) for _ in range(8)],
        "now_total": 2**31,
        "year": {"year": 2100, "measures": [dict(medida) for _ in range(16)]},
    }


def test_payload_maximo_do_schema_cabe_em_64_kib() -> None:
    """Fixture de fronteira do limite de 04 §3.5: com todo campo no máximo do schema (em
    ASCII), a resposta ainda fica abaixo de 64 KiB. O limite protege contra sala com
    versão incompatível ou texto fora do padrão, não contra uma resposta válida."""
    payload = payload_maximo_ascii()
    assert erros(validador_produtor(carregar_schema()), payload) == []
    tamanho = tamanho_em_bytes(payload)
    assert tamanho <= MAX_RESPONSE_BYTES, tamanho


def test_resposta_acima_de_64_kib_e_recusada() -> None:
    """04 §3.5 e §3.8 (`big_65k`): acima de 64 KiB o hub aborta antes de validar.
    O vetor é gerado aqui para não guardar 65 KiB no repositório."""
    payload = carregar_json(EXEMPLOS_DIR / "gaming.json")
    payload["padding"] = "x" * (MAX_RESPONSE_BYTES + 1)
    assert tamanho_em_bytes(payload) > MAX_RESPONSE_BYTES
    assert erros(validador_produtor(carregar_schema()), payload) != []


# --- execução sem pytest ----------------------------------------------------------------


def _rodar_sem_pytest() -> int:
    import traceback

    testes = [
        (n, f)
        for n, f in sorted(globals().items())
        if n.startswith("test_") and callable(f)
    ]
    falhas = 0
    for nome, funcao in testes:
        try:
            funcao()
            print(f"ok    {nome}")
        except Exception:  # noqa: BLE001 - runner simples, mostra tudo
            falhas += 1
            print(f"FALHA {nome}")
            traceback.print_exc()
    print(f"\n{len(testes) - falhas} ok, {falhas} falha(s)")
    return 1 if falhas else 0


if __name__ == "__main__":
    raise SystemExit(_rodar_sem_pytest())
