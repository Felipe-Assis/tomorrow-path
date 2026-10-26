# Origem: gaming-room@07eab5c, core/providers/secrets.py, 2026-10-26; serviço único tomorrowpath.
import keyring
from keyring.errors import PasswordDeleteError


class Secrets:
    def get(self, name: str) -> str | None:
        return keyring.get_password("tomorrowpath", name)

    def set(self, name: str, value: str) -> None:
        if not value:
            raise ValueError("Segredo vazio.")
        keyring.set_password("tomorrowpath", name, value)

    def delete(self, name: str) -> None:
        try:
            keyring.delete_password("tomorrowpath", name)
        except PasswordDeleteError:
            pass
