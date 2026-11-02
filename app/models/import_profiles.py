from typing import Annotated, Literal

from pydantic import BaseModel, Field, StrictInt, StringConstraints, field_validator

from app.errors import api_error
from app.models.imports import Strict
from core.imports.tabular import TabularError, TabularInspection, validate_mapping

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Fingerprint = Annotated[str, Field(pattern="^[0-9a-f]{64}$")]


def checked_mapping(value: object) -> object:
    try:
        validate_mapping(value)
    except TabularError:
        raise api_error(422, "mapeamento_invalido", "Confira o mapeamento das colunas.") from None
    return value


class ProfileIn(Strict):
    name: Name
    header_fingerprint: Fingerprint
    mapping: dict[str, object]
    origin: Literal["manual", "ia"]

    _mapping = field_validator("mapping", mode="before")(checked_mapping)


class ProfilePatch(Strict):
    expected_revision: StrictInt
    name: Name | None = None
    header_fingerprint: Fingerprint | None = None
    mapping: dict[str, object] | None = None
    origin: Literal["manual", "ia"] | None = None

    _mapping = field_validator("mapping", mode="before")(checked_mapping)


class ProfileOut(ProfileIn):
    id: int
    revision: int
    created_at: str
    updated_at: str
    last_used_at: str | None


class InspectionOut(BaseModel):
    inspection: TabularInspection
    profiles: list[ProfileOut]
    guess_mapping: dict[str, object] | None
