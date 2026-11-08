"""API isolada: banco temporário, cofre em memória, OpenAI simulada."""

import io
import json
import logging
from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from datetime import UTC, datetime, timedelta
from threading import Event
from zipfile import ZipFile

import httpx
import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.routers.ai_import import get_client
from app.routers.ai_settings import get_clock, get_env_path
from app.services.ai.openai_client import OpenAIClient
from core.integrations.secrets import Secrets
from tests.ai_adversarial_cases import (
    ADJACENT,
    CASES,
    CONTROLS,
    R3_EXPECTED,
    R4_CELLS,
    R4_HEADERS,
    R4_URLS,
)
from tests.test_ai_client import completion
from tests.test_ai_mapping import SAMPLE, mapping
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path
SETTINGS = "/api/settings/ai"
IMPORT = "/api/ai/import-mapping"
FAKE_KEY = "sk-teste-" + "x" * 32


@pytest.fixture(autouse=True)
def synthetic_env(client, tmp_path):
    path = tmp_path / ".env"
    client.app.dependency_overrides[get_env_path] = lambda: path
    return path


@pytest.fixture
def transport(client):
    requests = []

    def reply(request):
        requests.append(request)
        payload = json.loads(request.content)["messages"][0]["content"]
        aliases = json.loads(payload.split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])["headers"]
        proposed = mapping()
        proposed["columns"].update(
            date=aliases[0], description=[aliases[min(1, len(aliases) - 1)]], amount=aliases[-1]
        )
        return httpx.Response(200, json=completion(proposed))

    def factory():
        with OpenAIClient(transport=httpx.MockTransport(reply)) as api:
            yield api

    client.app.dependency_overrides[get_client] = factory
    return requests


def req(client, method, path, body=None):
    return client.request(method, path, json=body, headers=HEADERS)


def enable(client):
    assert req(client, "PUT", SETTINGS + "/key", {"key": FAKE_KEY}).status_code == 200
    revision = client.get(SETTINGS).json()["revision"]
    assert (
        req(client, "PATCH", SETTINGS, {"enabled": True, "expected_revision": revision}).status_code
        == 200
    )


@pytest.mark.parametrize("action", ["delete", "disable", "rotate", "model"])
def test_ai_mutation_waits_for_admitted_send(client, transport, monkeypatch, action):
    from app.routers import ai_import

    enable(client)
    prior = req(client, "POST", IMPORT + "/preview", SAMPLE).json()
    reached, resume, mutation_started = Event(), Event(), Event()
    original_get = ai_import.vault_get
    revision = client.get(SETTINGS).json()["revision"]
    new_key = "sk-teste-nova-" + "y" * 32

    def paused_key():
        key = original_get()
        reached.set()
        assert resume.wait(10)
        return key

    def delete_key():
        mutation_started.set()
        if action == "delete":
            return req(client, "DELETE", SETTINGS + "/key")
        if action == "rotate":
            return req(client, "PUT", SETTINGS + "/key", {"key": new_key})
        fields = {"enabled": False} if action == "disable" else {"model": "outro-modelo"}
        return req(client, "PATCH", SETTINGS, {**fields, "expected_revision": revision})

    monkeypatch.setattr(ai_import, "vault_get", paused_key)
    with ThreadPoolExecutor(max_workers=2) as pool:
        sending = pool.submit(
            req,
            client,
            "POST",
            IMPORT + "/send",
            {**SAMPLE, "payload_sha256": prior["payload_sha256"]},
        )
        try:
            assert reached.wait(10)
            deleting = pool.submit(delete_key)
            assert mutation_started.wait(10)
            # A mutação não pode concluir enquanto o envio usa a chave anterior.
            from concurrent.futures import TimeoutError

            with pytest.raises(TimeoutError):
                deleting.result(timeout=0.2)
        finally:
            resume.set()
        assert sending.result(timeout=10).status_code == 200
        assert deleting.result(timeout=10).status_code == 200
    assert len(transport) == 1
    state = client.get(SETTINGS).json()
    assert state["enabled"] is (action in {"rotate", "model"})
    assert state["key_present"] is (action != "delete")
    next_preview = req(client, "POST", IMPORT + "/preview", SAMPLE).json()
    response = req(
        client,
        "POST",
        IMPORT + "/send",
        {**SAMPLE, "payload_sha256": next_preview["payload_sha256"]},
    )
    if action in {"delete", "disable"}:
        assert response.json()["code"] == "ia_desligada"
        assert len(transport) == 1
    else:
        assert response.status_code == 200
        assert len(transport) == 2
        if action == "rotate":
            assert transport[-1].headers["Authorization"] == f"Bearer {new_key}"
        else:
            assert json.loads(transport[-1].content)["model"] == "outro-modelo"


def test_private_header_never_leaves_pc_and_public_mapping_reads_original_file(
    client, transport, db_path, caplog
):
    from core.imports.tabular import inspect, read_tabular

    raw = b"Data;Titular AMELIA CORREA;Valor\n02/11/2026;PIX OUTRA PESSOA;-12,34\n"
    inspected = inspect(raw)
    sample = {**SAMPLE, "headers": inspected.headers, "rows": inspected.sample_rows}
    caplog.set_level(logging.DEBUG)
    enable(client)
    prior = req(client, "POST", IMPORT + "/preview", sample).json()
    assert not transport
    result = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": prior["payload_sha256"]}
    )
    assert result.status_code == 200
    public_mapping = result.json()["mapping"]
    assert public_mapping["columns"]["description"] == ["Titular AMELIA CORREA"]
    local = read_tabular(raw, public_mapping)
    assert local.rows[0].description_original == "PIX OUTRA PESSOA"
    assert local.rows[0].amount_cents == -1234
    sent = json.loads(transport[0].content)["messages"][0]["content"]
    with closing(get_conn(db_path)) as con:
        stored = con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
    assert prior["payload_text"] == sent == stored
    assert "AMELIA" not in sent + caplog.text
    assert "CORREA" not in sent + caplog.text
    assert "OUTRA PESSOA" not in sent + caplog.text
    assert "Titular" not in json.dumps(json.loads(transport[0].content)["response_format"])


@pytest.mark.parametrize("case", ["unknown", "raw-name", "duplicate", "optional"])
def test_invalid_remote_column_reference_is_refused_and_recorded(client, db_path, case):
    enable(client)
    proposed = mapping()
    proposed["columns"].update(date="coluna_1", description=["coluna_2"], amount="coluna_3")
    sample = SAMPLE
    if case == "unknown":
        proposed["columns"]["description"] = ["coluna_999"]
    elif case == "raw-name":
        proposed["columns"]["date"] = "Data"
    elif case == "optional":
        proposed["columns"]["category"] = "coluna_999"
    else:
        sample = {**SAMPLE, "headers": ["Data", "Data", "Valor"]}

    def factory():
        with OpenAIClient(
            transport=httpx.MockTransport(lambda _: httpx.Response(200, json=completion(proposed)))
        ) as api:
            yield api

    client.app.dependency_overrides[get_client] = factory
    prior = req(client, "POST", IMPORT + "/preview", sample).json()
    result = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": prior["payload_sha256"]}
    )
    assert result.status_code == 503
    assert result.json()["code"] == "ia_resposta_invalida"
    assert "mapping" not in result.json()
    with closing(get_conn(db_path)) as con:
        row = con.execute("SELECT * FROM ai_request").fetchone()
        assert row["resultado"] == "recusada"
        assert row["tokens_entrada"] == 100 and row["tokens_saida"] == 200


@pytest.mark.parametrize("case,text,identifiers", CASES, ids=[case[0] for case in CASES])
@pytest.mark.parametrize("location", ["header", "cell"])
def test_review_masking_from_preview_through_transport_and_record(
    client, transport, db_path, case, text, identifiers, location
):
    enable(client)
    text += " 03/10/2026 -14,56"
    sample = {**SAMPLE, "rows": [["02/11/2026", text, "-12,34"]]}
    if location == "header":
        sample = {**SAMPLE, "headers": ["Data", text, "Valor"]}
    prior = req(client, "POST", IMPORT + "/preview", sample)
    assert prior.status_code == 200
    assert transport == []
    payload = prior.json()
    result = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": payload["payload_sha256"]}
    )
    assert result.status_code == 200
    assert len(transport) == 1
    sent = json.loads(transport[0].content)["messages"][0]["content"]
    with closing(get_conn(db_path)) as con:
        stored = con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
    assert payload["payload_text"] == sent == stored
    for content in (payload["payload_text"], sent, stored):
        data = json.loads(content.split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])
        cell = data["headers"][1] if location == "header" else data["rows"][0][1]
        assert data["rows"][0][0] == "02/11/2026"
        assert data["rows"][0][2] == "-12,34"
        if location == "header":
            assert cell == "coluna_2"
        else:
            assert cell == "[NUMERO]"
        masked_identifier = cell.removesuffix(" 03/10/2026 -14,56")
        for identifier in identifiers:
            assert identifier not in masked_identifier


@pytest.mark.parametrize(
    "text,expected",
    [(t, t) for t in CONTROLS]
    + ADJACENT
    + [(t, e) for _, t, e in R3_EXPECTED + R4_URLS + R4_HEADERS],
    ids=[f"control-{i}" for i in range(len(CONTROLS) + len(ADJACENT))]
    + [case[0] for case in R3_EXPECTED + R4_URLS + R4_HEADERS],
)
def test_review_headers_expose_only_aliases_at_all_boundaries(
    client, transport, db_path, text, expected
):
    enable(client)
    sample = {**SAMPLE, "headers": [text]}
    prior = req(client, "POST", IMPORT + "/preview", sample).json()
    result = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": prior["payload_sha256"]}
    )
    assert result.status_code == 200
    sent = json.loads(transport[0].content)["messages"][0]["content"]
    with closing(get_conn(db_path)) as con:
        stored = con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
    for content in (prior["payload_text"], sent, stored):
        data = json.loads(content.split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])
        assert data["headers"] == ["coluna_1"]
        assert text not in json.dumps(data["header_hints"], ensure_ascii=False)


@pytest.mark.parametrize(
    "text,expected",
    [(t, e) for _, t, e in R4_CELLS]
    + [(t, "[NUMERO]" if i == 3 else "[TEXTO]") for i, (_, t, _) in enumerate(R4_URLS)]
    + [
        ("-38", "-38"),
        ("1.234,56", "1.234,56"),
        ("R$ 12,34", "R$ 12,34"),
        ("-1234567,89", "-1234567,89"),
        ("", "[VAZIO]"),
    ],
    ids=[f"cell-{i}" for i in range(len(R4_CELLS + R4_URLS) + 5)],
)
def test_fourth_review_cells_preview_transport_and_record(
    client, transport, db_path, text, expected
):
    enable(client)
    sample = {**SAMPLE, "rows": [["02/11/2026", text, "-12,34"]]}
    prior = req(client, "POST", IMPORT + "/preview", sample).json()
    assert not transport
    response = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": prior["payload_sha256"]}
    )
    assert response.status_code == 200
    sent = json.loads(transport[0].content)["messages"][0]["content"]
    with closing(get_conn(db_path)) as con:
        stored = con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
    assert prior["payload_text"] == sent == stored
    for content in (prior["payload_text"], sent, stored):
        data = json.loads(content.split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])
        assert data["rows"] == [["02/11/2026", expected, "-12,34"]]
        assert len(data["column_stats"]) == 3


@pytest.mark.parametrize("case,text,expected", R3_EXPECTED, ids=[case[0] for case in R3_EXPECTED])
def test_third_review_cells_keep_no_fragments(client, transport, db_path, case, text, expected):
    enable(client)
    sample = {**SAMPLE, "rows": [["02/11/2026", text, "-12,34"]]}
    prior = req(client, "POST", IMPORT + "/preview", sample).json()
    assert not transport
    response = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": prior["payload_sha256"]}
    )
    assert response.status_code == 200
    sent = json.loads(transport[0].content)["messages"][0]["content"]
    with closing(get_conn(db_path)) as con:
        stored = con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
    assert prior["payload_text"] == sent == stored
    for content in (prior["payload_text"], sent, stored):
        data = json.loads(content.split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])
        cell = data["rows"][0][1]
        if case == "r3-minus":
            assert cell == "R$ -12,34"
        else:
            assert cell in {"[TEXTO]", "[NUMERO]"}
        assert data["rows"][0][0] == "02/11/2026"
        assert data["rows"][0][2] == "-12,34"


@pytest.mark.parametrize(
    "headers,row,expected",
    [
        (
            ["Data", "Chave Pix", "Valor"],
            ["02/11/2026", "+5521988887777", "-12,34"],
            ["02/11/2026", "[NUMERO]", "-12,34"],
        ),
        (
            ["Data", "Campo", "Conteudo", "Valor"],
            ["02/11/2026", "Chave Pix", "+5521988887777", "-12,34"],
            ["02/11/2026", "[TEXTO]", "[NUMERO]", "-12,34"],
        ),
        (
            ["Data", "Tipo", "Favorecido", "Valor"],
            ["02/11/2026", "PIX", "AMELIA CORREA", "-12,34"],
            ["02/11/2026", "[TEXTO]", "[TEXTO]", "-12,34"],
        ),
    ],
    ids=["pix-header", "pix-other-cell", "payee-other-cell"],
)
def test_fourth_review_csv_layouts_never_send_identifiers(
    client, transport, db_path, headers, row, expected
):
    from core.imports.tabular import inspect

    inspected = inspect((";".join(headers) + "\n" + ";".join(row) + "\n").encode())
    assert inspected.headers == headers
    enable(client)
    sample = {**SAMPLE, "headers": inspected.headers, "rows": inspected.sample_rows}
    prior = req(client, "POST", IMPORT + "/preview", sample).json()
    assert not transport
    response = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": prior["payload_sha256"]}
    )
    assert response.status_code == 200
    sent = json.loads(transport[0].content)["messages"][0]["content"]
    with closing(get_conn(db_path)) as con:
        stored = con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
    assert prior["payload_text"] == sent == stored
    for content in (prior["payload_text"], sent, stored):
        data = json.loads(content.split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])
        assert data["rows"] == [expected]
        assert "+5521988887777" not in content
        assert "AMELIA CORREA" not in content


@pytest.mark.parametrize(
    "filename", ["metadados.csv", "planilha.xlsx"], ids=["metadata", "native-date"]
)
def test_inspection_metadata_reaches_preview_transport_and_record(
    client, transport, db_path, filename
):
    from scripts.ai_eval_mapping import FIXTURES, load_sample

    enable(client)
    sample = load_sample(FIXTURES / filename)
    prior = req(client, "POST", IMPORT + "/preview", sample).json()
    response = req(
        client, "POST", IMPORT + "/send", {**sample, "payload_sha256": prior["payload_sha256"]}
    )
    assert response.status_code == 200
    sent = json.loads(transport[0].content)["messages"][0]["content"]
    with closing(get_conn(db_path)) as con:
        stored = con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
    assert prior["payload_text"] == sent == stored
    data = json.loads(sent.split("<<<DADOS\n")[1].split("\nDADOS>>>")[0])
    assert data["header_row"] == sample["header_row"]
    assert data["native_date_columns"] == sample["native_date_columns"]
    assert "CLIENTE SINTETICO" not in sent
    assert "11122233344" not in sent
    assert data["rows"][0][0] == sample["rows"][0][0]


def preview(client):
    response = req(client, "POST", IMPORT + "/preview", SAMPLE)
    assert response.status_code == 200
    return response.json()


def send(client, sha):
    return req(client, "POST", IMPORT + "/send", {**SAMPLE, "payload_sha256": sha})


def test_defaults_revision_and_key_required(client, transport):
    state = client.get(SETTINGS).json()
    assert state["enabled"] is False
    assert state["key_present"] is False
    assert state["env_key_available"] is False
    assert state["model"] == "gpt-6-luna"
    response = req(
        client, "PATCH", SETTINGS, {"enabled": True, "expected_revision": state["revision"]}
    )
    assert response.status_code == 409
    assert response.json()["code"] == "ia_sem_chave"
    assert not transport
    assert "desligada" in preview(client)["observacao"].lower()


def test_key_never_returned_and_revision_conflict(client, transport, db_path, caplog):
    caplog.set_level(logging.DEBUG)
    state = client.get(SETTINGS).json()
    enable(client)
    response = req(
        client, "PATCH", SETTINGS, {"model": "outro-modelo", "expected_revision": state["revision"]}
    )
    assert response.status_code == 409
    for invalid in ["https://example.test", "MAIUSCULAS", "gpt model", "x"]:
        revision = client.get(SETTINGS).json()["revision"]
        assert (
            req(
                client, "PATCH", SETTINGS, {"model": invalid, "expected_revision": revision}
            ).status_code
            == 422
        )
    prior = preview(client)
    assert send(client, prior["payload_sha256"]).status_code == 200
    responses = str(client.get(SETTINGS).json()) + str(client.get("/api/ai/requests").json())
    with closing(get_conn(db_path)) as con:
        dump = "\n".join(con.iterdump())
    assert FAKE_KEY not in dump + caplog.text + responses
    for fmt in ("csv", "xlsx"):
        response = client.get("/api/exports", params={"format": fmt})
        assert response.status_code == 200
        assert FAKE_KEY.encode() not in response.content
    assert req(client, "DELETE", SETTINGS + "/key").status_code == 200
    assert client.get(SETTINGS).json()["enabled"] is False
    assert client.get(SETTINGS).json()["key_present"] is False


def test_env_only_target_line_and_import_once(client, synthetic_env, memory_keyring, caplog):
    other = "outro-teste-" + "y" * 32
    synthetic_env.write_text(
        f'OTHER_KEY="{other}"\nOPENAI_API_KEY="{FAKE_KEY}"\nBROKEN="\n', encoding="utf-8"
    )
    caplog.set_level(logging.DEBUG)
    state = client.get(SETTINGS).json()
    assert state["env_key_available"] is True
    assert memory_keyring._data == {}
    response = req(client, "POST", SETTINGS + "/key/import-env")
    assert response.status_code == 200
    assert response.json()["imported"] is True
    assert "apague" in response.json()["aviso"]
    assert memory_keyring._data == {("tomorrowpath", "openai.api_key"): FAKE_KEY}
    assert req(client, "POST", SETTINGS + "/key/import-env").json()["code"] == "ia_chave_existe"
    assert other not in repr(memory_keyring._data)
    assert FAKE_KEY not in response.text + caplog.text


def test_env_missing_and_invalid_key(client, synthetic_env):
    assert req(client, "POST", SETTINGS + "/key/import-env").json()["code"] == "env_sem_chave"
    synthetic_env.write_text('OTHER_KEY="teste"\nOPENAI_API_KEY=""\n', encoding="utf-8")
    assert client.get(SETTINGS).json()["env_key_available"] is False
    assert req(client, "POST", SETTINGS + "/key/import-env").status_code == 404
    assert req(client, "PUT", SETTINGS + "/key", {"key": "invalida"}).status_code == 422


@pytest.mark.parametrize("case", ["absent", "different", "off", "no-key", "not-previewed"], ids=str)
def test_refused_before_network(client, transport, case):
    enable(client)
    prior = preview(client)
    sha = prior["payload_sha256"]
    expected = "previa_mudou"
    if case == "absent":
        sha = None
    elif case == "different":
        sha = "a" * 64
    elif case == "off":
        revision = client.get(SETTINGS).json()["revision"]
        req(client, "PATCH", SETTINGS, {"enabled": False, "expected_revision": revision})
        sha = preview(client)["payload_sha256"]
        expected = "ia_desligada"
    elif case == "no-key":
        Secrets().delete("openai.api_key")
        expected = "ia_sem_chave"
    else:
        client.app.state.ai_previews.clear()
    response = send(client, sha)
    assert response.status_code == 409
    assert response.json()["code"] == expected
    assert transport == []


def test_preview_exact_send_record_usage_and_one_confirmation(client, transport, db_path):
    enable(client)
    prior = preview(client)
    assert transport == []
    response = send(client, prior["payload_sha256"])
    assert response.status_code == 200
    assert response.json()["mapping"] == mapping()
    body = json.loads(transport[0].content)
    assert body["messages"][0]["content"] == prior["payload_text"]
    assert send(client, prior["payload_sha256"]).json()["code"] == "previa_mudou"
    page = client.get("/api/ai/requests").json()
    entry = page["items"][0]
    assert entry["payload_sha256"] == prior["payload_sha256"]
    assert entry["tokens_entrada"] == 100
    assert entry["tokens_saida"] == 200
    assert entry["linhas"] == 1
    assert entry["custo_usd"] == "0.000110"
    assert "payload_mascarado" not in entry
    with closing(get_conn(db_path)) as con:
        assert (
            con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0]
            == prior["payload_text"]
        )
        assert con.execute("SELECT count(*) FROM import_batch").fetchone()[0] == 0


def test_bad_contract_is_discarded_recorded_and_no_echo(client, db_path, caplog):
    enable(client)
    caplog.set_level(logging.DEBUG)

    def factory():
        with OpenAIClient(
            transport=httpx.MockTransport(
                lambda _: httpx.Response(
                    200, json=completion({"unexpected": "RESPOSTA SINTETICA PRIVADA"})
                )
            )
        ) as api:
            yield api

    client.app.dependency_overrides[get_client] = factory
    prior = preview(client)
    response = send(client, prior["payload_sha256"])
    assert response.status_code == 503
    assert response.json()["code"] == "ia_resposta_invalida"
    assert "mapping" not in response.json()
    assert "RESPOSTA SINTETICA PRIVADA" not in response.text + caplog.text
    with closing(get_conn(db_path)) as con:
        row = con.execute("SELECT * FROM ai_request").fetchone()
        assert row["resultado"] == "recusada"
        assert row["codigo_erro"] == "ia_resposta_invalida"


def test_retention_pagination_export_and_unknown_price(client, transport, db_path):
    from app.services.ai.storage import purge_payloads
    from app.services.money.exports import export_data

    enable(client)
    stamp = datetime(2026, 11, 2, tzinfo=UTC)
    client.app.dependency_overrides[get_clock] = lambda: lambda: stamp
    prior = preview(client)
    send(client, prior["payload_sha256"])
    page = client.get("/api/ai/requests?limit=1&offset=0").json()
    assert page["total"] == 1
    assert client.get("/api/ai/requests?limit=1&offset=1").json()["items"] == []
    with closing(get_conn(db_path)) as con:
        data = export_data(con, "csv")
        with ZipFile(io.BytesIO(data)) as archive:
            exported = archive.read("ai_request.csv").decode("utf-8-sig")
            assert "payload_mascarado" not in exported
            assert prior["payload_text"] not in exported
        assert purge_payloads(con, stamp + timedelta(days=89)) == 0
        assert purge_payloads(con, stamp + timedelta(days=90, seconds=1)) == 1
        assert con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0] is None
    revision = client.get(SETTINGS).json()["revision"]
    req(client, "PATCH", SETTINGS, {"model": "desconhecido", "expected_revision": revision})
    prior = preview(client)
    assert prior["custo_estimado_usd"] is None
    assert "custo estimado indisponível" in prior["observacao"].lower()


def test_mobile_refused(client, transport):
    for suffix in ("preview", "send"):
        response = client.post(
            IMPORT + "/" + suffix, json=SAMPLE, headers={**HEADERS, "Host": "teste.ts.net"}
        )
        assert response.status_code == 403
    assert not transport


def test_upgrade(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, path in _MIGRATIONS if path.name == "ai_requests.sql")
    prior = [(n, f.read_text(encoding="utf-8")) for n, f in _MIGRATIONS if n < version]
    init_db(path, migrations=prior)
    init_db(path)
    with closing(get_conn(path)) as con:
        assert con.execute("SELECT enabled, model, revision FROM ai_settings").fetchone()[:] == (
            0,
            "gpt-6-luna",
            1,
        )
        assert con.execute("PRAGMA integrity_check").fetchone()[0] == "ok"


@pytest.mark.parametrize("change", ["row", "model", "unicode-hash"], ids=str)
def test_preview_binds_sample_and_settings(client, transport, change):
    enable(client)
    prior = preview(client)
    body = {**SAMPLE, "payload_sha256": prior["payload_sha256"]}
    if change == "row":
        body["rows"] = [["02/11/2026", "LOJA TESTE", "99,00"]]
    elif change == "model":
        revision = client.get(SETTINGS).json()["revision"]
        req(client, "PATCH", SETTINGS, {"model": "outro-modelo", "expected_revision": revision})
    else:
        body["payload_sha256"] = "ç" * 64
    response = req(client, "POST", IMPORT + "/send", body)
    assert response.status_code == 409
    assert response.json()["code"] == "previa_mudou"
    assert transport == []


@pytest.mark.parametrize(
    "status,code,result",
    [(401, "ia_recusou", "recusada"), (503, "ia_indisponivel", "erro")],
    ids=["refused", "unavailable"],
)
def test_api_errors_are_recorded(client, status, code, result):
    enable(client)

    def factory():
        with OpenAIClient(
            transport=httpx.MockTransport(
                lambda _: httpx.Response(status, text="CORPO SINTETICO PRIVADO")
            )
        ) as api:
            yield api

    client.app.dependency_overrides[get_client] = factory
    response = send(client, preview(client)["payload_sha256"])
    assert response.json()["code"] == code
    assert "CORPO SINTETICO PRIVADO" not in response.text
    entry = client.get("/api/ai/requests").json()["items"][0]
    assert entry["resultado"] == result
    assert entry["codigo_erro"] == code


def test_retention_on_listing(client, transport, db_path):
    enable(client)
    stamp = datetime(2026, 1, 1, tzinfo=UTC)
    client.app.dependency_overrides[get_clock] = lambda: lambda: stamp
    send(client, preview(client)["payload_sha256"])
    client.app.dependency_overrides[get_clock] = lambda: lambda: stamp + timedelta(days=91)
    client.get("/api/ai/requests")
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0] is None


def test_retention_on_startup(tmp_path):
    from fastapi.testclient import TestClient

    from app.main import create_app
    from app.services.ai import storage
    from app.settings import Settings

    path = tmp_path / "startup.db"
    init_db(path)
    stamp = datetime(2099, 1, 1, tzinfo=UTC)
    with closing(get_conn(path)) as con:
        storage.begin_request(
            con, now=stamp, model="gpt-6-luna", rows=1, sha="a" * 64, payload="texto sintético"
        )
    app = create_app(Settings(app_db_path=path, frontend_dist_path=tmp_path / "dist"))
    app.state.ai_now = lambda: stamp + timedelta(days=91)
    with TestClient(app):
        with closing(get_conn(path)) as con:
            assert con.execute("SELECT payload_mascarado FROM ai_request").fetchone()[0] is None


def test_mobile_check_is_in_router(client, transport):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.errors import install_error_handlers
    from app.routers.ai_import import router

    app = FastAPI()
    install_error_handlers(app)
    app.include_router(router)
    with TestClient(app, base_url="http://teste.ts.net") as mobile:
        for action in ("preview", "send"):
            response = mobile.post(IMPORT + "/" + action, json=SAMPLE, headers=HEADERS)
            assert (response.status_code, response.json()["code"]) == (403, "not_on_mobile")
    assert transport == []


def test_env_ignores_invalid_bytes_in_other_entries(client, synthetic_env):
    synthetic_env.write_bytes(b"OTHER_KEY=\xff\xfe\n" + f'OPENAI_API_KEY="{FAKE_KEY}"\n'.encode())
    assert client.get(SETTINGS).json()["env_key_available"] is True
    assert req(client, "POST", SETTINGS + "/key/import-env").status_code == 200


def test_packaged_app_has_no_env_source(monkeypatch, tmp_path):
    from app.routers import ai_settings

    monkeypatch.setattr(ai_settings, "ROOT", tmp_path)
    assert ai_settings.get_env_path() is None


@pytest.mark.parametrize("action", ["get", "set", "delete"], ids=str)
def test_vault_failures_do_not_escape(client, monkeypatch, caplog, action):
    from keyring.errors import KeyringError

    def fail(*args):
        raise KeyringError(FAKE_KEY)

    caplog.set_level(logging.DEBUG)
    monkeypatch.setattr(Secrets, action, fail)
    if action == "get":
        response = client.get(SETTINGS)
    elif action == "set":
        response = req(client, "PUT", SETTINGS + "/key", {"key": FAKE_KEY})
    else:
        response = req(client, "DELETE", SETTINGS + "/key")
    assert response.status_code == 503
    assert FAKE_KEY not in response.text + caplog.text
