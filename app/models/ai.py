from typing import Annotated, Any, Literal

from pydantic import BaseModel, ConfigDict, Field, SecretStr, StrictBool, StrictInt, StrictStr

ModelName = Annotated[str, Field(pattern=r"^[a-z0-9][a-z0-9.:-]{1,63}$")]
Cell = Annotated[StrictStr, Field(max_length=2000)]


class Strict(BaseModel):
    model_config = ConfigDict(extra="forbid")


class AISettingsPatch(Strict):
    enabled: StrictBool | None = None
    model: ModelName | None = None
    expected_revision: Annotated[StrictInt, Field(ge=1)]


class AIKeyIn(Strict):
    key: SecretStr = Field(min_length=20, max_length=512)


class AISettingsOut(BaseModel):
    enabled: bool
    model: str
    key_present: bool
    env_key_available: bool
    destino: str
    retencao: str
    revision: int


class KeySaved(BaseModel):
    key_present: bool


class KeyImported(BaseModel):
    imported: bool
    aviso: str


class ImportSample(Strict):
    file_kind: Literal["csv", "xlsx"]
    headers: Annotated[list[Cell], Field(min_length=1, max_length=64)]
    rows: Annotated[list[Annotated[list[Cell], Field(max_length=64)]], Field(max_length=30)]
    delimiter: Literal[";", ",", "\t", "|", None] = None
    encoding: Literal["utf-8", "utf-8-sig", "cp1252", None] = None
    header_row: Annotated[StrictInt, Field(ge=0, le=200)] = 0
    native_date_columns: Annotated[
        list[Annotated[StrictInt, Field(ge=0, le=63)]], Field(max_length=64)
    ] = []


class MappingSend(ImportSample):
    payload_sha256: Annotated[str, Field(max_length=64)] | None = None


class MappingPreview(BaseModel):
    payload_text: str
    payload_sha256: str
    destino: str
    retencao: str
    modelo: str
    custo_estimado_usd: str | None
    linhas: int
    observacao: str


class MappingSuggestion(BaseModel):
    mapping: dict[str, Any]
    observacao: str


class AIRequestOut(BaseModel):
    id: int
    created_at: str
    destino: str
    modelo: str
    finalidade: str
    linhas: int
    payload_sha256: str
    tokens_entrada: int | None
    tokens_saida: int | None
    custo_usd: str | None
    resultado: Literal["ok", "recusada", "erro"]
    codigo_erro: str | None


class AIRequestPage(BaseModel):
    items: list[AIRequestOut]
    total: int
    limit: int
    offset: int
