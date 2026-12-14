from typing import Literal

from fastapi import APIRouter, Response
from pydantic import BaseModel

router = APIRouter(prefix="/api")


class Health(BaseModel):
    status: Literal["ok"] = "ok"


@router.get("/health")
def health(response: Response) -> Health:
    response.headers["X-Room-Identity"] = "hub"
    return Health()
