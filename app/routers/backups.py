import sqlite3

from fastapi import APIRouter, Request
from pydantic import BaseModel

from app.errors import api_error
from scripts.backup import create_backup

router = APIRouter(prefix="/api", tags=["backups"])


class BackupOut(BaseModel):
    backup_id: str
    schema_version: int


@router.post("/backups", status_code=201)
def backup(request: Request) -> BackupOut:
    try:
        backup_id, version = create_backup(request.app.state.settings.app_db_path)
    except (OSError, sqlite3.Error):
        raise api_error(503, "backup_failed", "Não foi possível criar o backup.") from None
    return BackupOut(backup_id=backup_id, schema_version=version)
