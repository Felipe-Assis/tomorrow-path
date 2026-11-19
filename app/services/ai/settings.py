"""Só a chave OpenAI sai do arquivo de desenvolvimento e vai para o cofre."""

import re
from pathlib import Path

from keyring.errors import KeyringError

from app.errors import api_error
from core.integrations.secrets import Secrets

KEY_NAME = "openai.api_key"
_KEY = re.compile(r"sk-[A-Za-z0-9_-]{17,509}\Z")


def valid_key(value: str) -> bool:
    return _KEY.fullmatch(value) is not None


def vault_get() -> str | None:
    try:
        return Secrets().get(KEY_NAME)
    except (KeyringError, OSError):
        raise api_error(503, "ia_indisponivel", "Não consegui abrir o cofre deste PC.") from None


def vault_set(value: str) -> None:
    if not valid_key(value):
        raise api_error(422, "ia_chave_invalida", "Confira o formato da chave da OpenAI.")
    try:
        Secrets().set(KEY_NAME, value)
    except (KeyringError, OSError):
        raise api_error(
            503, "ia_indisponivel", "Não consegui guardar a chave no cofre deste PC."
        ) from None


def vault_delete() -> None:
    try:
        Secrets().delete(KEY_NAME)
    except (KeyringError, OSError):
        raise api_error(
            503, "ia_indisponivel", "Não consegui apagar a chave do cofre deste PC."
        ) from None


def read_env_key(path: Path | None) -> str | None:
    return read_env_value(path, b"OPENAI_API_KEY")


def read_env_value(path: Path | None, field: bytes) -> str | None:
    if path is None:
        return None
    try:
        # Não carregar dotenv nem decodificar/armazenar as demais entradas.
        with path.open("rb") as source:
            for line in source:
                name, separator, value = line.partition(b"=")
                if separator and name.strip() == field:
                    text = value.decode("utf-8").strip()
                    if text.startswith(('"', "'")):
                        quote = text[0]
                        end = text.find(quote, 1)
                        return text[1:end] or None if end >= 1 else None
                    return text.split("#", 1)[0].strip() or None
    except (OSError, UnicodeError):
        return None
    return None
