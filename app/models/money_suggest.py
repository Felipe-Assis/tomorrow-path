from pydantic import BaseModel


class CategorySuggestion(BaseModel):
    category_id: int | None
    category_name: str | None


class SuggestionStatus(BaseModel):
    enabled: bool
