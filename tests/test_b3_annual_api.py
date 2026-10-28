"""Upload anual na rota B3 existente, com prévia e falhas por linha."""

import json
from contextlib import closing
from io import BytesIO
from zipfile import ZipFile

import pytest
from fastapi import HTTPException
from openpyxl import Workbook

from app.db import _MIGRATIONS, get_conn, init_db
from app.services.imports.b3 import commit_import, prepare_document
from app.services.money.exports import export_data
from tests import test_investment_imports_api
from tests.test_b3_annual import ROOT, income_only, parse
from tests.test_investment_imports_api import confirm, snapshot, upload

client = test_investment_imports_api.client


def annual_bytes(kind):
    return (ROOT / kind / f"b3-{kind}.sintetico.xlsx").read_bytes()


def test_annual_preview_exposes_years_and_skips_unresolved_fixed_income(client):
    content = annual_bytes("movimentacao")
    before = snapshot(client)
    response = upload(client, content=content)
    assert response.status_code == 200
    doc = response.json()
    assert doc["years"] == [2026]
    assert len(doc["movements"]) == 3
    assert doc["skipped_rows"] == [
        {"line": line, "code": "b3_asset_mapping_required"} for line in (6, 7, 8, 9)
    ]
    assert snapshot(client) == before
    assert confirm(client, "b3", doc, content=content).json()["movements"] == 3
    assert confirm(client, "b3", doc, content=content).json()["movements"] == 3


def test_unresolved_lines_can_be_reimported_after_unique_asset_is_available(client):
    content = annual_bytes("movimentacao")
    doc = upload(client, content=content).json()
    assert confirm(client, "b3", doc, content=content).status_code == 200
    asset = client.post(
        "/api/investments/assets",
        headers={"X-TomorrowPath": "1"},
        json={
            "name": "BANCO EXEMPLO S/A",
            "kind": "renda_fixa",
            "market": "b3",
            "quote_currency": "BRL",
            "price_source": "nenhuma",
            "indexer": "DI",
            "maturity_on": "2028-01-01",
        },
    )
    assert asset.status_code == 201
    doc = upload(client, content=content).json()
    assert len(doc["movements"]) == 5
    assert confirm(client, "b3", doc, content=content).json()["movements"] == 5
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert con.execute("SELECT count(*) FROM investment_movement").fetchone()[0] == 5
        assert con.execute("SELECT count(*) FROM asset WHERE kind='renda_fixa'").fetchone()[0] == 1


def test_ambiguous_asset_is_skipped_per_line_without_creating_a_duplicate(client):
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        for year in (2027, 2028):
            con.execute(
                "INSERT INTO asset(name,kind,market,quote_currency,price_source,maturity_on)"
                " VALUES ('BANCO EXEMPLO S/A','renda_fixa','b3','BRL','nenhuma',?)",
                (f"{year}-01-01",),
            )
        con.commit()
    doc = upload(client, content=annual_bytes("movimentacao")).json()
    assert doc["skipped_rows"][:2] == [
        {"line": 6, "code": "b3_asset_ambiguous"},
        {"line": 7, "code": "b3_asset_ambiguous"},
    ]
    assert len(doc["movements"]) == 3


def test_annual_negotiation_upload_warns_future_and_reimport_does_not_duplicate(client):
    content = annual_bytes("negociacao")
    doc = upload(client, content=content).json()
    assert doc["years"] == [2022, 2026]
    assert doc["skipped_rows"] == [{"line": 4, "code": "b3_future_ignored"}]
    for _ in range(2):
        assert confirm(client, "b3", doc, content=content).json()["movements"] == 2


@pytest.mark.parametrize("kind", ["movimentacao", "negociacao"], ids=["mov", "neg"])
def test_traded_right_and_receipt_warn_per_line_without_importing_assets_or_guardado(client, kind):
    from tests.test_b3_annual import tables

    workbook = Workbook()
    sheet = workbook.active
    name, rows = next(iter(tables(kind).items()))
    sheet.title = name
    sheet.append(rows[0])
    for symbol in ("ABCD1", "ABCD10"):
        row = list(rows[1])
        if kind == "movimentacao":
            row[2], row[3], row[7] = "Transferência - Liquidação", f"{symbol} - Sintética", 10
        else:
            row[5] = symbol
        sheet.append(row)
    content = BytesIO()
    workbook.save(content)
    workbook.close()
    doc = upload(client, content=content.getvalue()).json()
    assert doc["movements"] == []
    assert doc["warnings"] == ["b3_right_ignored"]
    assert doc["skipped_rows"] == [
        {"line": 2, "code": "b3_right_ignored"},
        {"line": 3, "code": "b3_right_ignored"},
    ]
    result = confirm(client, "b3", doc, content=content.getvalue())
    assert result.status_code == 200
    assert result.json()["assets_created"] == 0
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        assert (
            con.execute("SELECT count(*) FROM asset WHERE symbol IN ('ABCD1','ABCD10')").fetchone()[
                0
            ]
            == 0
        )
        assert con.execute("SELECT count(*) FROM investment_movement").fetchone()[0] == 0


def test_mapping_change_since_preview_requires_new_preview(client):
    content = annual_bytes("movimentacao")
    doc = upload(client, content=content).json()
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        con.execute(
            "INSERT INTO asset(name,kind,market,quote_currency,price_source)"
            " VALUES ('BANCO EXEMPLO S/A','renda_fixa','b3','BRL','nenhuma')"
        )
        con.commit()
    before = snapshot(client)
    response = confirm(client, "b3", doc, content=content)
    assert response.status_code == 409
    assert response.json()["code"] == "investment_preview_changed"
    assert snapshot(client) == before


def test_new_table_is_exported_and_migration_keeps_existing_data(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, file in _MIGRATIONS if file.name == "b3_annual.sql")
    previous = [(n, file.read_text(encoding="utf-8")) for n, file in _MIGRATIONS if n < version]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as con:
        con.execute(
            "INSERT INTO account(name,kind,currency,custodian,opening_date)"
            " VALUES ('Sintética','investimento','BRL','B3','2026-01-01')"
        )
        con.commit()
    init_db(path)
    init_db(path)
    with closing(get_conn(path)) as con:
        commit_import(con, account_id=1, document=parse("negociacao"))
        assert con.execute("PRAGMA foreign_key_check").fetchall() == []
        assert con.execute("SELECT name FROM account").fetchone()[0] == "Sintética"
        with ZipFile(BytesIO(export_data(con, "csv"))) as archive:
            manifest = json.loads(archive.read("manifest.json"))
            assert manifest["tables"]["b3_annual_import"]["row_count"] == 2
            assert "b3_annual_import.csv" in archive.namelist()


def test_unknown_event_fails_safely_without_logging_payload(client, caplog):
    workbook = Workbook()
    sheet = workbook.active
    sheet.title = "Movimentação"
    from core.imports.b3_movimentacao import HEADERS

    sheet.append(HEADERS)
    sheet.append(
        [
            "Credito",
            "01/10/2026",
            "private-marker",
            "ABCD3 - Sintética",
            "Corretora sintética",
            1,
            10,
            10,
        ]
    )
    content = BytesIO()
    workbook.save(content)
    workbook.close()
    response = upload(client, content=content.getvalue(), filename="private-name.xlsx")
    assert response.status_code == 400
    assert response.json()["code"] == "b3_movement_unsupported"
    assert "private" not in response.text + caplog.text


def test_state_change_after_hash_check_is_rejected_inside_write_transaction(client):
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        document = parse("movimentacao")
        expected = prepare_document(con, account_id=1, document=document)
        con.execute(
            "INSERT INTO asset(name,kind,market,quote_currency,price_source)"
            " VALUES ('BANCO EXEMPLO S/A','renda_fixa','b3','BRL','nenhuma')"
        )
        con.commit()
        before = "\n".join(con.iterdump())
        with pytest.raises(HTTPException) as error:
            commit_import(con, account_id=1, document=document, expected_document=expected)
        assert error.value.status_code == 409
        assert error.value.detail["code"] == "investment_preview_changed"
        assert "\n".join(con.iterdump()) == before


def test_new_annual_source_after_monthly_preview_requires_new_preview(client):
    doc = upload(client).json()
    with closing(get_conn(client.app.state.settings.app_db_path)) as con:
        commit_import(con, account_id=1, document=income_only())
    before = snapshot(client)
    response = confirm(client, "b3", doc)
    assert response.status_code == 409
    assert response.json()["code"] == "investment_preview_changed"
    assert snapshot(client) == before
