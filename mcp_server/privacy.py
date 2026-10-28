"""Mascaramento local antes de sair pelo MCP (R09 §3.3)."""

import re
import unicodedata


def mask_description(value: str) -> str:
    value = " ".join(unicodedata.normalize("NFKC", value).upper().split())
    value = re.sub(r"\bPARC(?:ELA)?\s*\d+\s*/\s*\d+", "", value)
    value = re.sub(r"\b(?:PAG\*|PIX\s+|TED\s+).*$", lambda m: m[0][:4] + "[PESSOA]", value)
    value = re.sub(r"[\w.+-]+@[\w.-]+", "[EMAIL]", value)
    value = re.sub(r"\b[0-9A-F]{8}-(?:[0-9A-F]{4}-){3}[0-9A-F]{12}\b", "[ID]", value)
    value = re.sub(r"\+?\d[\d\s()./-]{2,}\d", "[ID]", value)
    return " ".join(value.split())[:500]
