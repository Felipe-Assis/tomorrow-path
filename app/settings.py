# Origem: gaming-room@07eab5c, app/settings.py, 2026-10-26; prefixo e caminhos próprios.
import os
from pathlib import Path
from typing import Literal

from pydantic import Field, field_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="TOMORROW_PATH_")

    host: Literal["127.0.0.1"] = "127.0.0.1"
    port: int = Field(default=8792, ge=1, le=65535)
    app_db_path: Path = (
        Path(os.environ.get("LOCALAPPDATA", Path.home())) / "TomorrowPath" / "app.db"
    )
    frontend_dist_path: Path = ROOT / "frontend" / "dist"
    # WP 1.2: tamanho máximo do upload de importação (03 §8 "Arquivos").
    import_max_bytes: int = Field(default=20 * 1024 * 1024, ge=1)
    weather_contact: str = Field(default="", max_length=200, pattern=r"^[\x20-\x7e]*$")
    pluggy_client_id: str = Field(default="", max_length=200, pattern=r"^[\x20-\x7e]*$")

    @field_validator("app_db_path", "frontend_dist_path", mode="before")
    @classmethod
    def local_path(cls, value: object) -> object:
        text = str(value)
        if text.startswith(("\\\\", "//")) or not Path(text).is_absolute():
            raise ValueError("O caminho precisa ser local e absoluto.")
        return value
