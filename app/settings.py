# Origem: gaming-room@07eab5c, app/settings.py, 2026-10-26; prefixo e caminhos próprios.
import os
import re
from pathlib import Path
from typing import Literal, Self
from urllib.parse import urlsplit

from pydantic import Field, field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]
LOOPBACK_HOSTS = ("127.0.0.1", "localhost", "::1")


def is_loopback_url(value: str) -> bool:
    try:
        parts = urlsplit(value)
        return (
            parts.scheme in ("http", "https")
            and parts.username is None
            and parts.hostname in LOOPBACK_HOSTS
        )
    except ValueError:
        return False


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="TOMORROW_PATH_")

    host: Literal["127.0.0.1"] = "127.0.0.1"
    port: int = Field(default=8792, ge=1, le=65535)
    mobile_port: int = Field(default=8794, ge=1, le=65535)
    allowed_hosts: tuple[str, ...] = ()
    tailscale_owner: str = Field(default="", max_length=254, pattern=r"^[\x21-\x7e]*$")
    app_db_path: Path = (
        Path(os.environ.get("LOCALAPPDATA", Path.home())) / "TomorrowPath" / "app.db"
    )
    frontend_dist_path: Path = ROOT / "frontend" / "dist"
    # WP 1.2: tamanho máximo do upload de importação (03 §8 "Arquivos").
    import_max_bytes: int = Field(default=20 * 1024 * 1024, ge=1)
    weather_contact: str = Field(default="", max_length=200, pattern=r"^[\x20-\x7e]*$")
    pluggy_client_id: str = Field(default="", max_length=200, pattern=r"^[\x20-\x7e]*$")

    # X-7: servidor local do modelo (Ollama). Vazio = desligado; só loopback liga.
    local_llm_url: str = ""
    local_llm_model: str = Field(default="", max_length=100)

    @model_validator(mode="after")
    def distinct_listener_ports(self) -> Self:
        if self.mobile_port == self.port:
            raise ValueError("As entradas do PC e do celular precisam de portas diferentes.")
        return self

    @field_validator("allowed_hosts")
    @classmethod
    def exact_serve_hosts(cls, values: tuple[str, ...]) -> tuple[str, ...]:
        # Não aceitar URLs, curingas ou destinos da LAN na configuração do Serve.
        label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
        for value in values:
            if len(value) > 253 or not re.fullmatch(rf"(?:{label}\.)+ts\.net(?::443)?", value):
                raise ValueError("Use somente nomes exatos .ts.net, sem URL ou curinga.")
        return values

    @field_validator("app_db_path", "frontend_dist_path", mode="before")
    @classmethod
    def local_path(cls, value: object) -> object:
        text = str(value)
        if text.startswith(("\\\\", "//")) or not Path(text).is_absolute():
            raise ValueError("O caminho precisa ser local e absoluto.")
        return value

    @field_validator("local_llm_url", mode="after")
    @classmethod
    def loopback_only(cls, value: str) -> str:
        # Endereço fora do PC fica desligado: nenhum lançamento sai da máquina (R09 G13).
        return value if is_loopback_url(value) else ""
