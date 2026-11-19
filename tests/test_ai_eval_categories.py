"""O avaliador manual usa só os casos fixos e não confunde recusa com abstenção."""

import json

import httpx
import pytest

from core.money.suggest import NAO_SEI, build_prompt
from scripts import ai_eval_categories as runner


def test_evaluation_sends_one_synthetic_case_per_call_and_scores_wrong_answers(capsys):
    cases = [
        runner.Case("despesa", "LOJA INVENTADA", "Mercado"),
        runner.Case("receita", "EMPRESA INVENTADA", "Salário"),
        runner.Case("despesa", "PIX INVENTADO", NAO_SEI),
        runner.Case("despesa", "VENDA INVENTADA", NAO_SEI),
    ]
    answers = iter([NAO_SEI, "Salário", "Mercado", NAO_SEI])
    pending = iter(cases)

    def reply(request):
        case = next(pending)
        assert str(request.url) == "https://api.openai.com/v1/chat/completions"
        body = json.loads(request.content)
        assert body["store"] is False and body["model"] == "modelo-teste"
        options = runner.CATEGORIES[case.kind]
        prompt = build_prompt(case.description, case.kind, options)
        assert body["messages"] == [{"role": "user", "content": prompt}]
        schema = body["response_format"]["json_schema"]["schema"]
        assert schema["properties"]["categoria"]["enum"] == [*options, NAO_SEI]
        return httpx.Response(200, json=completion(next(answers)))

    with httpx.Client(transport=httpx.MockTransport(reply)) as client:
        assert not runner.evaluate(client, "teste", "modelo-teste", cases)
    output = capsys.readouterr().out
    assert "Categorias corretas: 1/2" in output
    assert "Abstenções corretas nos ambíguos: 1/2" in output
    assert "Abstenções no total: 2/4" in output
    assert "Decisões corretas: 2/4" in output


def completion(answer):
    return {
        "choices": [
            {"finish_reason": "stop", "message": {"content": json.dumps({"categoria": answer})}}
        ]
    }


@pytest.mark.parametrize(
    "response",
    [
        httpx.Response(200, json=completion("inventada")),
        httpx.Response(200, json={"choices": []}),
        httpx.Response(
            200, json={"choices": [{"finish_reason": "stop", "message": {"refusal": "x"}}]}
        ),
        httpx.Response(429, text="falha do provedor"),
    ],
)
def test_incomplete_run_never_counts_as_correct_abstention(response, capsys):
    with httpx.Client(transport=httpx.MockTransport(lambda _: response)) as client:
        cases = [runner.Case("despesa", "PIX INVENTADO", NAO_SEI)]
        assert not runner.evaluate(client, "teste", "modelo-teste", cases)
    output = capsys.readouterr().out
    assert "incompleta" in output
    assert "Abstenções corretas" not in output and "PIX INVENTADO" not in output
