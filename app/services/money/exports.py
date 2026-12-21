"""F-19: entidades e relações, com snapshot consistente e fórmulas inertes."""

import csv
import io
import json
import re
import sqlite3
from zipfile import ZIP_DEFLATED, ZipFile

from openpyxl import Workbook

from app.errors import api_error

# Complemento dos caracteres permitidos em XML 1.0, incluindo surrogates e U+FFFE/U+FFFF.
XML_ILLEGAL_CHARACTERS_RE = re.compile(
    r"[^\x09\x0a\x0d\x20-\ud7ff\ue000-\ufffd\U00010000-\U0010ffff]"
)
SIGNED_DECIMAL_RE = re.compile(r"-[0-9]+(\.[0-9]+)?")

# Lista explícita: novas tabelas precisam ser avaliadas antes de sair do banco.
EXPORT_TABLES = (
    "ai_settings",
    "ai_request",
    "google_disconnect",
    "block_calendar",
    "time_block",
    "google_tasks_config",
    "calendar_connection",
    "calendar_sync",
    "external_event",
    "account",
    "asset",
    "b3_annual_import",
    "benchmark_config",
    "category",
    "band_import_state",
    "category_rule",
    "daily_metric",
    "day_close",
    "day_override",
    "day_visit",
    "duplicate_decision",
    "finite_list",
    "fixed_bill",
    "fixed_bill_link",
    "goal",
    "goal_link",
    "goal_progress",
    "goal_state_event",
    "habit",
    "habit_record",
    "import_batch",
    "import_job_sequence",
    "import_profile",
    "import_row",
    "installment",
    "installment_purchase",
    "integration_state",
    "investment_movement",
    "invoice",
    "job",
    "lastfm_config",
    "lastfm_year",
    "life_area",
    "list_item",
    "milestone",
    "mobile_receipt",
    "mobile_habit_deleted",
    "month_close",
    "month_event",
    "monthly_limit",
    "okx_import_record",
    "okx_connection",
    "okx_api_event",
    "pause",
    "position",
    "pluggy_account",
    "pluggy_batch",
    "pluggy_config",
    "pluggy_item",
    "pluggy_link",
    "pluggy_row",
    "price",
    "proposal_application",
    "quote_attempt",
    "quote_config",
    "room_summary_cache",
    "routine_import_batch",
    "routine_import_item",
    "review_config",
    "settings",
    "sgs_rate",
    "sgs_sync",
    "sleep_import_batch",
    "sleep_night",
    "task",
    "transaction",
    "transfer",
    "weather_cache",
    "weekly_review",
)


def spreadsheet_value(value: object) -> object:
    # Texto decimal negativo (quantidade, cotação) é número para a planilha, não fórmula; com
    # apóstrofo o valor voltaria corrompido. Qualquer outro `-` inicial segue neutralizado.
    if isinstance(value, str) and SIGNED_DECIMAL_RE.fullmatch(value):
        return value
    if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@", "'")):
        return "'" + value
    return value


def export_data(con: sqlite3.Connection, fmt: str) -> bytes:
    # BEGIN mantém todas as entidades e o manifesto na mesma versão, sem escrever domínio.
    con.execute("BEGIN")
    try:
        tables = {}
        rows_by_table = {}
        for table in EXPORT_TABLES:
            columns = list(con.execute(f'PRAGMA table_info("{table}")'))
            if table == "ai_request":
                columns = [column for column in columns if column["name"] != "payload_mascarado"]
            names = [column["name"] for column in columns]
            projection = ",".join(f'"{name}"' for name in names)
            rows = list(con.execute(f'SELECT {projection} FROM "{table}"'))
            rows_by_table[table] = (names, rows)
            tables[table] = {
                "columns": {column["name"]: column["type"] for column in columns},
                "primary_key": [
                    column["name"]
                    for column in sorted(columns, key=lambda c: c["pk"])
                    if column["pk"]
                ],
                "foreign_keys": [
                    dict(row) for row in con.execute(f'PRAGMA foreign_key_list("{table}")')
                ],
                "row_count": len(rows),
            }
        manifest = {
            "export_version": 1,
            "schema_version": con.execute("PRAGMA user_version").fetchone()[0],
            "units": {"money": "integer cents", "decimal": "decimal text", "date": "ISO 8601"},
            "strings": "Formula-like text and leading apostrophes are prefixed with an apostrophe.",
            "csv_null": "empty field",
            "xlsx_integers": "Integers with more than 15 digits are stored as decimal text.",
            "excluded": ["import_upload", "Windows credential vault"],
            "tables": tables,
        }
    finally:
        con.rollback()
    output = io.BytesIO()
    manifest_json = json.dumps(manifest, ensure_ascii=False, separators=(",", ":"))
    if fmt == "csv":
        with ZipFile(output, "w", compression=ZIP_DEFLATED) as archive:
            archive.writestr("manifest.json", manifest_json.encode("utf-8"))
            for table, (names, rows) in rows_by_table.items():
                text = io.StringIO(newline="")
                writer = csv.writer(text)
                writer.writerow(names)
                writer.writerows([spreadsheet_value(value) for value in row] for row in rows)
                archive.writestr(f"{table}.csv", text.getvalue().encode("utf-8-sig"))
    else:
        workbook = Workbook()
        del workbook["Sheet"]
        try:
            sheet = workbook.create_sheet("manifest")
            sheet.append(["key", "value"])
            # Uma linha por tabela: o manifesto inteiro não cabe numa célula (32.767 caracteres).
            general = {key: value for key, value in manifest.items() if key != "tables"}
            sheet.append(["manifest", json.dumps(general, ensure_ascii=False)])
            for table, described in tables.items():
                sheet.append([f"table:{table}", json.dumps(described, ensure_ascii=False)])
            for table, (names, rows) in rows_by_table.items():
                values = [[xlsx_value(value) for value in row] for row in rows]
                sheet = workbook.create_sheet(table)
                sheet.append(names)
                for values_row in values:
                    sheet.append(values_row)
            workbook.save(output)
        finally:
            workbook.close()
    return output.getvalue()


def xlsx_value(value: object) -> object:
    value = spreadsheet_value(value)
    if isinstance(value, str) and (len(value) > 32767 or XML_ILLEGAL_CHARACTERS_RE.search(value)):
        raise api_error(422, "xlsx_text_limit", "Há texto incompatível com XLSX. Exporte em CSV.")
    if isinstance(value, int) and abs(value) > 999999999999999:
        return str(value)
    return value
