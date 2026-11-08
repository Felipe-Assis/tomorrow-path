import json

import httpx
import pytest

from app.services.ai.openai_client import AIError, OpenAIClient
from tests.test_ai_mapping import mapping


def completion(value=None):
    return {
        "choices": [
            {
                "finish_reason": "stop",
                "message": {"content": json.dumps(mapping() if value is None else value)},
            }
        ],
        "usage": {"prompt_tokens": 100, "completion_tokens": 200},
    }


def test_request_shape_and_usage():
    seen = []

    def reply(request):
        seen.append(request)
        return httpx.Response(200, json=completion())

    with OpenAIClient(transport=httpx.MockTransport(reply)) as client:
        result = client.suggest("texto mascarado", "sk-teste-" + "x" * 32, "gpt-5-nano")
    assert str(seen[0].url) == "https://api.openai.com/v1/chat/completions"
    body = json.loads(seen[0].content)
    assert body["store"] is False
    assert body["response_format"]["json_schema"]["strict"] is True
    assert body["messages"] == [{"role": "user", "content": "texto mascarado"}]
    assert result.mapping == mapping()
    assert (result.input_tokens, result.output_tokens) == (100, 200)


@pytest.mark.parametrize(
    "status,code",
    [
        (302, "ia_recusou"),
        (400, "ia_recusou"),
        (401, "ia_recusou"),
        (429, "ia_recusou"),
        (500, "ia_indisponivel"),
    ],
    ids=["redirect", "bad", "auth", "rate", "server"],
)
def test_status_errors(status, code):
    seen = []

    def reply(request):
        seen.append(request)
        return httpx.Response(
            status, headers={"Location": "https://example.test"}, text="SEGREDO SINTETICO"
        )

    with OpenAIClient(transport=httpx.MockTransport(reply)) as client:
        with pytest.raises(AIError) as exc:
            client.suggest("amostra", "sk-teste-" + "x" * 32, "gpt-5-nano")
    assert exc.value.code == code
    assert "SEGREDO" not in str(exc.value)
    assert len(seen) == 1


@pytest.mark.parametrize(
    "kind", ["schema", "json", "refusal", "length", "usage", "large-usage", "network"], ids=str
)
def test_invalid_response(kind):
    def reply(request):
        if kind == "network":
            raise httpx.ReadTimeout("conteudo secreto", request=request)
        body = completion({"invalid": "conteudo secreto"}) if kind == "schema" else completion()
        if kind == "json":
            return httpx.Response(200, text="conteudo secreto")
        if kind == "refusal":
            body["choices"][0]["message"]["refusal"] = "conteudo secreto"
        if kind == "length":
            body["choices"][0]["finish_reason"] = "length"
        if kind == "usage":
            body["usage"]["prompt_tokens"] = -1
        if kind == "large-usage":
            body["usage"]["prompt_tokens"] = 10**30
        return httpx.Response(200, json=body)

    with OpenAIClient(transport=httpx.MockTransport(reply)) as client:
        with pytest.raises(AIError) as exc:
            client.suggest("amostra", "sk-teste-" + "x" * 32, "gpt-5-nano")
    expected = {"network": "ia_indisponivel", "refusal": "ia_recusou"}.get(
        kind, "ia_resposta_invalida"
    )
    assert exc.value.code == expected
    assert "conteudo secreto" not in str(exc.value)
    if kind == "large-usage":
        assert exc.value.input_tokens is None


def test_client_disables_environment_and_has_no_destination_argument(monkeypatch):
    real = httpx.Client
    options = {}

    def capture(**kwargs):
        options.update(kwargs)
        return real(**kwargs)

    monkeypatch.setattr(httpx, "Client", capture)
    with OpenAIClient(
        transport=httpx.MockTransport(lambda _: httpx.Response(200, json=completion()))
    ):
        pass
    assert options["trust_env"] is False
    assert options["follow_redirects"] is False
    with pytest.raises(TypeError):
        OpenAIClient(base_url="https://example.test")
