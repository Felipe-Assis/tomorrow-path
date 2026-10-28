from pydantic import BaseModel


class CategorySuggestion(BaseModel):
    category_id: int | None
    category_name: str | None


class SuggestionStatus(BaseModel):
    enabled: bool
    # Só preenchidos com o modelo ligado; o endereço é sempre de loopback.
    url: str | None
    model: str | None
