"""Retenção local do registro MCP (07 R5); nunca percorre subdiretórios."""

import re
from datetime import date
from pathlib import Path


def cleanup_logs(directory: Path, today: date) -> None:
    if directory.is_symlink() or not directory.is_dir():
        return
    cutoff = (today.year - 1, today.month)
    for path in directory.iterdir():
        match = re.fullmatch(r"mcp-([0-9]{4})-(0[1-9]|1[0-2])\.jsonl", path.name)
        if (
            match
            and (int(match[1]), int(match[2])) < cutoff
            and path.is_file()
            and not path.is_symlink()
        ):
            try:
                path.unlink()
            except OSError:
                # Retenção não deve impedir a abertura do app; a consulta ainda exige registro.
                continue
