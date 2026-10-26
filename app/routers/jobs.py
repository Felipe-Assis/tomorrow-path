"""Rota `/api/jobs/{id}` (03 §6): progresso e resultado seguro do job; só leitura."""

from fastapi import APIRouter

from app.errors import api_error
from app.models.imports import JobOut
from app.routers.money_core import Db
from app.services.money import fetch_one

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("/{job_id}")
def get_job(job_id: int, con: Db) -> JobOut:
    row = fetch_one(con, "SELECT * FROM job WHERE id = ?", job_id)
    if row is None:
        raise api_error(404, "not_found", "Job não encontrado.")
    return JobOut.model_validate(dict(row))
