from typing import Annotated, Literal

from pydantic import BaseModel, Field, StrictInt, StringConstraints, field_validator

from app.errors import api_error
from app.models.imports import Strict
from core.imports.account_statement import statement_config
from core.imports.statement_groups import LayoutKey
from core.imports.tabular import TabularError, TabularInspection, fold, validate_mapping

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Fingerprint = Annotated[str, Field(pattern="^[0-9a-f]{64}$")]
CategoryMap = dict[
    Annotated[str, Field(min_length=1, max_length=500)], Annotated[StrictInt, Field(ge=1)] | None
]


def normalized_category_map(value: CategoryMap) -> CategoryMap:
    result: CategoryMap = {}
    for text, category_id in value.items():
        key = fold(text)
        if not key or (key in result and result[key] != category_id):
            raise api_error(
                422, "category_map_invalid", "Confira a correspondência das categorias."
            )
        result[key] = category_id
    return result


def checked_mapping(value: object) -> object:
    try:
        # O perfil de um extrato conhecido não mapeia colunas; guarda o que a pessoa confirmou.
        if statement_config(value) is None:
            validate_mapping(value)
    except TabularError:
        raise api_error(422, "mapeamento_invalido", "Confira o mapeamento das colunas.") from None
    return value


class ProfileIn(Strict):
    name: Name
    header_fingerprint: Fingerprint
    mapping: dict[str, object]
    origin: Literal["manual", "ia"]
    category_map: CategoryMap = Field(default_factory=dict)

    _mapping = field_validator("mapping", mode="before")(checked_mapping)
    _category_map = field_validator("category_map")(normalized_category_map)


class ProfilePatch(Strict):
    expected_revision: StrictInt
    name: Name | None = None
    header_fingerprint: Fingerprint | None = None
    mapping: dict[str, object] | None = None
    origin: Literal["manual", "ia"] | None = None
    category_map: CategoryMap | None = None

    _mapping = field_validator("mapping", mode="before")(checked_mapping)

    @field_validator("category_map")
    @classmethod
    def check_category_map(cls, value: CategoryMap | None) -> CategoryMap:
        if value is None:
            raise api_error(
                422, "category_map_invalid", "Confira a correspondência das categorias."
            )
        return normalized_category_map(value)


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
    # Extrato de layout conhecido: a prévia dispensa o mapeamento.
    statement: LayoutKey | None = None
