"""Per-test Windows profile for desktop services and their children."""

import os
from pathlib import Path


def synthetic_environment(root: Path) -> dict[str, str]:
    windows = {
        "SYSTEMROOT",
        "WINDIR",
        "SYSTEMDRIVE",
        "PATH",
        "PATHEXT",
        "COMSPEC",
        "PROCESSOR_ARCHITECTURE",
        "NUMBER_OF_PROCESSORS",
        "OS",
        "PROGRAMFILES",
        "PROGRAMFILES(X86)",
        "PROGRAMW6432",
    }
    env = {k: v for k, v in os.environ.items() if k.upper() in windows}
    env.update(
        LOCALAPPDATA=str(root),
        APPDATA=str(root),
        USERPROFILE=str(root),
        HOME=str(root),
        TMP=str(root),
        TEMP=str(root),
        TOMORROW_PATH_FRESH_PROFILE="1",
        TOMORROW_PATH_APP_DB_PATH=str(root / "hub.db"),
        APP_DB_PATH=str(root / "reading.db"),
        INCOMING_PATH=str(root / "incoming"),
        CALIBRE_LIBRARY_PATH=str(root / "calibre"),
        CALIBREDB_PATH=str(root / "absent.exe"),
        GAMING_ROOM_APP_DB_PATH=str(root / "gaming.db"),
        GAMING_ROOM_CACHE_DIR=str(root / "cache"),
        GAMING_ROOM_BACKUPS_DIR=str(root / "backups"),
        GAMING_ROOM_SCHEDULER_ENABLED="false",
        GAMING_ROOM_TRACKER_ENABLED="false",
        GAMING_ROOM_STEAM_ROOT=str(root / "steam"),
        GAMING_ROOM_GOG_DB_PATH=str(root / "gog.db"),
        GAMING_ROOM_EPIC_MANIFESTS_PATH=str(root / "epic"),
        PYTHON_KEYRING_BACKEND="keyring.backends.null.Keyring",
    )
    return env
