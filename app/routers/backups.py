import sqlite3
from datetime import UTC, datetime

from fastapi import APIRouter, Request
from pydantic import BaseModel

from app.errors import api_error
from scripts.backup import create_backup

router = APIRouter(prefix="/api", tags=["backups"])


class BackupOut(BaseModel):
    backup_id: str
    schema_version: int


class LatestBackup(BaseModel):
    backup_id: str
    created_at: str
    size_bytes: int


class LatestBackupOut(BaseModel):
    latest: LatestBackup | None
    folder: str


@router.post("/backups", status_code=201)
def backup(request: Request) -> BackupOut:
    try:
        backup_id, version = create_backup(request.app.state.settings.app_db_path)
    except (OSError, sqlite3.Error):
        raise api_error(503, "backup_failed", "Não foi possível criar o backup.") from None
    return BackupOut(backup_id=backup_id, schema_version=version)


@router.get("/backups/latest")
def latest_backup(request: Request) -> LatestBackupOut:
    folder = request.app.state.settings.app_db_path.parent / "backups"
    try:
        files = [(file.stat(), file) for file in folder.glob("*.sqlite3")]
    except OSError:
        raise api_error(
            503, "backup_unreadable", "Não foi possível ler a pasta dos backups."
        ) from None
    if not files:
        return LatestBackupOut(latest=None, folder=str(folder))
    info, file = max(files, key=lambda item: item[0].st_mtime)
    created = datetime.fromtimestamp(info.st_mtime, UTC).isoformat(timespec="seconds")
    return LatestBackupOut(
        latest=LatestBackup(backup_id=file.stem, created_at=created, size_bytes=info.st_size),
        folder=str(folder),
    )
