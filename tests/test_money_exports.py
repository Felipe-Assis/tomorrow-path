"""Exportações só usam banco temporário e sentinelas sintéticas."""

import csv
import io
import json
from contextlib import closing
from zipfile import ZipFile

import openpyxl
import pytest

from app.db import get_conn
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


def seed_export(path):
    with closing(get_conn(path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date,opening_balance_cents)"
            " VALUES('=1+1','corrente','2026-01-01',9007199254740991)"
        )
        for name in ["+Soma", "-Texto", "@Nome", "  =Formula", 'Vírgula, aspas" e\nlinha']:
            con.execute("INSERT INTO category(name,type) VALUES(?,'despesa')", (name,))
        con.execute(
            "INSERT INTO import_batch(account_id,file_sha256,display_name,format,parser_version,"
            " namespace,state)"
            " VALUES(1,?,'Sintético','csv','1','teste','preview')",
            ("a" * 64,),
        )
        con.execute(
            "INSERT INTO import_upload(batch_id,content,size_bytes) VALUES(1,?,19)",
            (b"upload-nao-exportar",),
        )
        con.execute(
            "INSERT INTO task(client_id,title,created_at,updated_at)"
            " VALUES('sintetico','Tarefa sintética','2026-10-26','2026-10-26')"
        )
        tables = {
            r[0]
            for r in con.execute(
                "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'"
            )
        }
        dump = list(con.iterdump())
    return tables - {"import_upload"}, dump


@pytest.mark.parametrize("fmt", ["csv", "xlsx"])
def test_export_complete_manifest_formulas_relations_and_no_secrets(
    client, db_path, memory_keyring, fmt, caplog
):
    tables, before = seed_export(db_path)
    memory_keyring.set_password("tomorrowpath", "teste", "segredo-sintetico-nao-exportar")
    response = client.get(f"/api/exports?format={fmt}")
    assert response.status_code == 200
    assert response.headers["cache-control"] == "no-store"
    if fmt == "csv":
        with ZipFile(io.BytesIO(response.content)) as archive:
            manifest = json.loads(archive.read("manifest.json"))
            assert set(archive.namelist()) == {f"{t}.csv" for t in tables} | {"manifest.json"}
            contents = {name: archive.read(name).decode("utf-8-sig") for name in archive.namelist()}
        account = list(csv.DictReader(io.StringIO(contents["account.csv"])))[0]
        assert account["name"] == "'=1+1"
        assert account["opening_balance_cents"] == "9007199254740991"
        names = [r["name"] for r in csv.DictReader(io.StringIO(contents["category.csv"]))]
        serialized = "\n".join(contents.values())
    else:
        workbook = openpyxl.load_workbook(io.BytesIO(response.content), data_only=False)
        assert set(workbook.sheetnames) == tables | {"manifest"}
        manifest = json.loads(workbook["manifest"].cell(2, 2).value)
        rows = list(workbook["account"].values)
        account = dict(zip(rows[0], rows[1], strict=True))
        assert account["name"] == "'=1+1"
        assert account["opening_balance_cents"] == "9007199254740991"
        names = [row[1] for row in list(workbook["category"].values)[1:]]
        assert all(cell.data_type != "f" for sheet in workbook for row in sheet for cell in row)
        serialized = repr([[row for row in sheet.values] for sheet in workbook])
        workbook.close()
    assert names[-5:-1] == ["'+Soma", "'-Texto", "'@Nome", "'  =Formula"]
    assert names[-1] == 'Vírgula, aspas" e\nlinha'
    assert set(manifest["tables"]) == tables
    assert manifest["schema_version"] >= 13
    assert manifest["units"]["money"] == "integer cents"
    assert manifest["tables"]["import_batch"]["foreign_keys"]
    assert "segredo-sintetico-nao-exportar" not in serialized + caplog.text
    assert "upload-nao-exportar" not in serialized + caplog.text
    with closing(get_conn(db_path)) as con:
        assert list(con.iterdump()) == before


def test_export_rejects_unknown_format_without_leaking(client):
    response = client.get("/api/exports?format=sentinela-privada")
    assert response.status_code == 422
    assert set(response.json()) == {"code", "message"}
    assert "sentinela-privada" not in response.text


@pytest.mark.parametrize(
    "value", ["x" * 32768, "texto\x01incompatível"], ids=["long-text", "control"]
)
def test_xlsx_refuses_lossy_text_csv_preserves_it(client, db_path, value):
    with closing(get_conn(db_path)) as con, con:
        con.execute(
            "INSERT INTO account(name,kind,opening_date) VALUES(?,'corrente','2026-01-01')",
            (value,),
        )
    result = client.get("/api/exports?format=xlsx")
    assert result.status_code == 422
    assert result.json()["code"] == "xlsx_text_limit"
    response = client.get("/api/exports?format=csv")
    assert response.status_code == 200
    with ZipFile(io.BytesIO(response.content)) as archive:
        rows = list(csv.DictReader(io.StringIO(archive.read("account.csv").decode("utf-8-sig"))))
        assert rows[0]["name"] == value


def test_export_uses_one_snapshot_during_concurrent_write(db_path):
    from app.services.money.exports import export_data

    seed_export(db_path)
    with closing(get_conn(db_path)) as con, closing(get_conn(db_path)) as writer:

        def concurrent_write(statement):
            if statement == 'SELECT * FROM "category"':
                writer.execute("UPDATE account SET name='Depois'")
                writer.execute("INSERT INTO category(name,type) VALUES('Depois','despesa')")
                writer.commit()

        con.set_trace_callback(concurrent_write)
        data = export_data(con, "csv")
    with ZipFile(io.BytesIO(data)) as archive:
        assert "Depois" not in archive.read("category.csv").decode("utf-8-sig")
        assert "Depois" not in archive.read("account.csv").decode("utf-8-sig")
