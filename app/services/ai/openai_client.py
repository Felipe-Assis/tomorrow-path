"""Destino fixo e erros sem conteúdo da API. Documentação conferida em 02/11/2026."""

import json
from dataclasses import dataclass
from types import TracebackType
from typing import Any, Self

import httpx

from core.ai.import_mapping import strict_schema, validate_mapping

BASE_URL = "https://api.openai.com/v1"


class AIError(Exception):
    def __init__(
        self, code: str, *, input_tokens: int | None = None, output_tokens: int | None = None
    ) -> None:
        self.code = code
        self.input_tokens = input_tokens
        self.output_tokens = output_tokens
        super().__init__(code)


@dataclass(frozen=True)
class MappingResult:
    mapping: dict[str, Any]
    input_tokens: int
    output_tokens: int


class OpenAIClient:
    def __init__(self, *, transport: httpx.BaseTransport | None = None) -> None:
        self._http = httpx.Client(
            transport=transport, timeout=20, follow_redirects=False, trust_env=False
        )

    def __enter__(self) -> Self:
        return self

    def __exit__(
        self,
        exc_type: type[BaseException] | None,
        exc: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        self._http.close()

    def suggest(self, payload: str, key: str, model: str) -> MappingResult:
        try:
            response = self._http.post(
                f"{BASE_URL}/chat/completions",
                headers={"Authorization": f"Bearer {key}"},
                json={
                    "model": model,
                    "store": False,
                    "max_completion_tokens": 4096,
                    "messages": [{"role": "user", "content": payload}],
                    "response_format": {
                        "type": "json_schema",
                        "json_schema": {
                            "name": "import_mapping_v1",
                            "strict": True,
                            "schema": strict_schema(),
                        },
                    },
                },
            )
        except httpx.HTTPError:
            raise AIError("ia_indisponivel") from None
        if response.status_code >= 500:
            raise AIError("ia_indisponivel")
        if not 200 <= response.status_code < 300:
            raise AIError("ia_recusou")
        input_tokens = output_tokens = None
        try:
            body = response.json()
            input_tokens, output_tokens = (
                body["usage"]["prompt_tokens"],
                body["usage"]["completion_tokens"],
            )
            if any(
                type(n) is not int or not 0 <= n <= 10_000_000
                for n in (input_tokens, output_tokens)
            ):
                raise ValueError
            choice = body["choices"][0]
            if choice["message"].get("refusal"):
                raise AIError("ia_recusou", input_tokens=input_tokens, output_tokens=output_tokens)
            if choice["finish_reason"] != "stop":
                raise ValueError
            value = json.loads(choice["message"]["content"])
            if not validate_mapping(value):
                raise ValueError
            return MappingResult(value, input_tokens, output_tokens)
        except (ValueError, KeyError, IndexError, TypeError, AttributeError, RecursionError):
            raise AIError(
                "ia_resposta_invalida",
                input_tokens=input_tokens
                if type(input_tokens) is int and 0 <= input_tokens <= 10_000_000
                else None,
                output_tokens=output_tokens
                if type(output_tokens) is int and 0 <= output_tokens <= 10_000_000
                else None,
            ) from None
