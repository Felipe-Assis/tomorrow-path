"""Cliente do Ollama local (R09 §2.1). Só loopback: ver `Settings.local_llm_url`."""

import json

import httpx

from app.settings import is_loopback_url
from core.money.suggest import NAO_SEI, LocalLlmError


class OllamaClient:
    def __init__(
        self,
        url: str,
        model: str,
        *,
        transport: httpx.BaseTransport | None = None,
        timeout: float = 60.0,
    ) -> None:
        if not is_loopback_url(url):
            raise LocalLlmError("O modelo local só aceita endereço deste PC.")
        self.url, self.model = url.rstrip("/"), model
        # trust_env=False: HTTP_PROXY/ALL_PROXY do ambiente mandariam o POST (com a descrição
        # do lançamento) a um proxy, mesmo com URL de loopback. Sem redirect, pelo mesmo motivo.
        self.http = httpx.Client(
            transport=transport, timeout=timeout, follow_redirects=False, trust_env=False
        )

    def close(self) -> None:
        self.http.close()

    def choose(self, prompt: str, options: list[str]) -> str:
        # G13: modelo na nuvem do Ollama mandaria o texto para fora do PC.
        if "cloud" in self.model.lower():
            raise LocalLlmError("Modelo na nuvem recusado.")
        schema = {
            "type": "object",
            "properties": {"categoria": {"type": "string", "enum": [*options, NAO_SEI]}},
            "required": ["categoria"],
        }
        body = {
            "model": self.model,
            "stream": False,
            "format": schema,
            "options": {"temperature": 0},
            "messages": [{"role": "user", "content": prompt}],
        }
        try:
            response = self.http.post(f"{self.url}/api/chat", json=body)
            response.raise_for_status()
            answer = json.loads(response.json()["message"]["content"])["categoria"]
        except (httpx.HTTPError, ValueError, KeyError, TypeError):
            raise LocalLlmError("O modelo local não respondeu como esperado.") from None
        if not isinstance(answer, str):
            raise LocalLlmError("O modelo local não respondeu como esperado.")
        return answer
