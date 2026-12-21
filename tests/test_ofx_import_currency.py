"""Moeda e status do OFX entre o leitor bruto e a confirmação do hub."""

from contextlib import closing
from decimal import localcontext

import pytest

from app.db import get_conn, write_tx
from app.services.imports import batches
from app.services.imports.readers import ReaderError, read_ofx
from core.imports.ofx import OfxError, parse_ofx
from core.money.types import Source
from tests.test_money_api import CARTAO, CORRENTE, HEADERS, post
from tests.test_money_api import client as client
from tests.test_money_api import db_path as db_path

BRL = "<CURDEF>BRL</CURDEF>"
STATUS_ERROR = "<STATUS><CODE>15500<SEVERITY>ERROR</STATUS>"


def row(extra="", *, fitid="sintetico", memo="Compra em reais"):
    return f"<STMTTRN><DTPOSTED>20260902<TRNAMT>-12.34<FITID>{fitid}<MEMO>{memo}{extra}</STMTTRN>"


def statement(*, tag="STMTRS", currency=BRL, rows="", status="", before=""):
    wrapper = {"STMTRS": "STMTTRNRS", "CCSTMTRS": "CCSTMTTRNRS"}[tag]
    return (
        f"<OFX>{before}<{wrapper}>{status}<{tag}>{currency}"
        f"<BANKTRANLIST>{rows}</BANKTRANLIST></{tag}></{wrapper}></OFX>"
    ).encode()


@pytest.mark.parametrize(
    "override",
    [
        "<CURRENCY>USD",
        "<CURRENCY>BRL</CURRENCY>",
        "<CURRENCY><CURRATE>1<CURSYM>USD</CURRENCY>",
        "<CURRENCY><CURRATE>1</CURRENCY>",
        "<CURRENCY/>",
        "<currency />",
        "<CURRENCY><CURSYM>BRL<CURSYM>USD</CURRENCY>",
        "<CURRENCY><CURSYM>BRL</CURRENCY><CURRENCY><CURSYM>BRL</CURRENCY>",
        "<CURRENCY><CURSYM>BRL",
        "<OTHER><CURRENCY><CURSYM>USD</CURRENCY></OTHER>",
        "<CURRENCY><OTHER><CURSYM>BRL</OTHER></CURRENCY>",
    ],
)
def test_unproven_transaction_currency_is_rejected(override):
    data = statement(rows=row(override))
    with pytest.raises(OfxError, match="^ofx_currency_unsupported$"):
        parse_ofx(data)


@pytest.mark.parametrize("tag", ["STMTRS", "CCSTMTRS"])
def test_original_currency_is_documentary_and_brl_override_keeps_cents(tag):
    data = statement(
        tag=tag,
        rows=row("<ORIGCURRENCY><CURRATE>5.53<CURSYM>USD</ORIGCURRENCY>")
        + row("<CURRENCY><CURRATE>0.75<CURSYM>brl</CURSYM></CURRENCY>", fitid="segundo"),
    )
    assert [line.amount_cents for line in read_ofx(data).rows] == [-1234, -1234]


@pytest.mark.parametrize("before", ["", BRL, f"<OTHER>{BRL}</OTHER>"])
def test_parser_can_read_minimal_document_but_hub_requires_statement_curdef(before):
    data = statement(currency="", rows=row(), before=before)
    assert not parse_ofx(data).currency_confirmed
    with pytest.raises(ReaderError, match="^ofx_currency_unsupported$"):
        read_ofx(data)


@pytest.mark.parametrize(
    "currency",
    [
        f"<BANKACCTFROM><BANKID>077{BRL}</BANKACCTFROM>",
        BRL + "<CURDEF>USD",
        BRL + "<BANKACCTFROM><BANKID>077<CURDEF>USD</BANKACCTFROM>",
    ],
)
def test_nested_or_conflicting_curdef_cannot_validate_the_statement(currency):
    with pytest.raises(ReaderError, match="^ofx_currency_unsupported$"):
        read_ofx(statement(currency=currency, rows=row()))


def test_repeated_brl_curdef_agrees_on_currency():
    parsed = read_ofx(statement(currency=BRL + "<CURDEF>brl", rows=row()))
    assert parsed.rows[0].amount_cents == -1234


@pytest.mark.parametrize(
    ("currency", "override"),
    [
        ("<CURDEF/>", ""),
        (BRL + "<curdef />", ""),
        (BRL, "<CURRENCY><CURSYM/></CURRENCY>"),
        (BRL, "<CURRENCY><CURSYM>BRL</CURSYM><cursym /></CURRENCY>"),
        (BRL, "<CURRENCY><CURRATE/></CURRENCY>"),
    ],
)
def test_empty_xml_currency_fields_report_unproven_currency(currency, override):
    with pytest.raises(ReaderError, match="^ofx_currency_unsupported$"):
        read_ofx(statement(currency=currency, rows=row(override)))


@pytest.mark.parametrize(
    "status",
    [
        "<STATUS/>",
        "<STATUS><CODE/><SEVERITY>WARN</SEVERITY></STATUS>",
        "<STATUS><CODE>0</CODE><severity /></STATUS>",
        "<STATUS><CODE>2000</CODE><SEVERITY>ERROR</SEVERITY><MESSAGE/></STATUS>",
    ],
)
def test_empty_xml_status_fields_report_status_error(status):
    with pytest.raises(ReaderError, match="^ofx_status_error$"):
        read_ofx(statement(status=status, rows=row()))


@pytest.mark.parametrize(
    "data",
    [
        statement(before="<ACCTINFOTRNRS><STATUS/></ACCTINFOTRNRS>", rows=row()),
        statement(before="<CURDEF/>", rows=row()),
        statement(status="<STATUS><CODE>0</CODE><MESSAGE/></STATUS>", rows=row()),
        statement(rows=row("<ORIGCURRENCY><CURSYM/></ORIGCURRENCY>")),
        statement(rows=row("<CURRENCY><CURRATE/><CURSYM>BRL</CURSYM></CURRENCY>")),
        statement(rows=row()).replace(b"<TRNAMT>-12.34", b"<TRNAMT/>"),
        statement(currency='<CURDEF reason=""/>', rows=row()),
        statement(currency="<CURDEF/", rows=row()),
        statement(status="<STATUS><CODE>0</CODE><MESSAGE/></STATUS>", rows=row()).replace(
            b"-12.34", b"invalido"
        ),
    ],
)
def test_empty_xml_tag_classification_does_not_admit_new_files_or_other_codes(data):
    with pytest.raises(ReaderError, match="^ofx_truncated$"):
        read_ofx(data)


def test_empty_xml_tag_classification_keeps_truncated_if_amount_overflows():
    data = statement(status="<STATUS><CODE>0</CODE><MESSAGE/></STATUS>", rows=row())
    with localcontext() as context, pytest.raises(ReaderError, match="^ofx_truncated$"):
        context.Emax = 2
        read_ofx(data)


@pytest.mark.parametrize(
    ("tag", "before", "status", "currency"),
    [
        ("STMTRS", f"<SIGNONMSGSRSV1><SONRS>{STATUS_ERROR}</SONRS></SIGNONMSGSRSV1>", "", BRL),
        ("STMTRS", "", "<STATUS><CODE>2000</CODE></STATUS>", BRL),
        ("CCSTMTRS", "", "<STATUS><SEVERITY>ERROR</SEVERITY></STATUS>", BRL),
        ("CCSTMTRS", "", "<STATUS><CODE>0<SEVERITY>ERROR</STATUS>", BRL),
        ("STMTRS", "", "", BRL + STATUS_ERROR),
    ],
)
def test_explicit_status_error_rejects_signon_or_statement(tag, before, status, currency):
    with pytest.raises(ReaderError, match="^ofx_status_error$"):
        read_ofx(statement(tag=tag, before=before, status=status, currency=currency, rows=row()))


@pytest.mark.parametrize(
    "status",
    [
        "<STATUS><CODE>2000<SEVERITY>WARN</STATUS>",
        "<STATUS><SEVERITY>WARN</SEVERITY><CODE>2000</CODE></STATUS>",
    ],
)
def test_explicit_status_warning_allows_statement_with_confirmed_currency(status):
    assert read_ofx(statement(status=status, rows=row())).rows[0].amount_cents == -1234
    with pytest.raises(ReaderError, match="^ofx_currency_unsupported$"):
        read_ofx(statement(currency="", status=status, rows=row()))


def test_status_with_only_success_code_allows_statement():
    data = statement(status="<STATUS><CODE>0</STATUS>", rows=row())
    assert read_ofx(data).rows[0].amount_cents == -1234


@pytest.mark.parametrize(
    "fields",
    [
        "<CODE>0<SEVERITY>ERROR<SEVERITY>WARN",
        "<CODE>0<SEVERITY>WARN<SEVERITY>ERROR",
        "<CODE>0<SEVERITY>WARN<SEVERITY>WARN",
        "<CODE>0<CODE>2000<SEVERITY>WARN",
        "<CODE>inválido<SEVERITY>WARN",
        "<SEVERITY>WARN",
        "<CODE>0<SEVERITY>indefinida",
        "<CODE>0<SEVERITY>",
    ],
)
def test_malformed_status_cannot_allow_import(fields):
    with pytest.raises(ReaderError, match="^ofx_status_error$"):
        read_ofx(statement(status=f"<STATUS>{fields}</STATUS>", rows=row()))


def test_auxiliary_response_status_and_memo_do_not_override_successful_statement():
    before = f"<SIGNUPMSGSRSV1><ACCTINFOTRNRS>{STATUS_ERROR}</ACCTINFOTRNRS></SIGNUPMSGSRSV1>"
    memo = "&lt;STATUS&gt;&lt;CODE&gt;15500&lt;SEVERITY&gt;ERROR&lt;/STATUS&gt;"
    data = statement(
        before=before, status="<STATUS><CODE>0<SEVERITY>INFO</STATUS>", rows=row(memo=memo)
    )
    assert read_ofx(data).rows[0].description_original == STATUS_ERROR


def submit(client, content):
    response = client.post(
        "/api/imports/preview",
        params={"format": "ofx", "filename": "sintetico.ofx", "account_id": 1},
        content=content,
        headers=HEADERS,
    )
    client.app.state.jobs.join()
    return response


@pytest.mark.parametrize(
    ("account", "content", "code"),
    [
        (
            CORRENTE,
            statement(rows=row() + row("<CURRENCY><CURSYM>USD</CURRENCY>", fitid="segundo")),
            "ofx_currency_unsupported",
        ),
        (
            CARTAO,
            statement(tag="CCSTMTRS", currency="", before=BRL, rows=row()),
            "ofx_currency_unsupported",
        ),
        (CARTAO, statement(tag="CCSTMTRS", status=STATUS_ERROR, rows=row()), "ofx_status_error"),
    ],
)
def test_import_job_writes_no_rows_when_currency_or_status_is_invalid(
    client, db_path, account, content, code
):
    post(client, "/api/money/accounts", account)
    response = submit(client, content)
    assert response.status_code == 202
    batch_id = response.json()["batch_id"]
    preview = client.get(f"/api/imports/{batch_id}").json()
    assert (preview["batch"]["state"], preview["batch"]["error_code"]) == ("failed", code)
    assert preview["rows"] == []
    post(client, f"/api/imports/{batch_id}/commit", {"expected_revision": 1}, 409)
    with closing(get_conn(db_path)) as con:
        assert con.execute("SELECT 1 FROM import_upload").fetchone() is None
        assert con.execute("SELECT 1 FROM [transaction]").fetchone() is None


@pytest.mark.parametrize(
    ("currency", "status", "code"),
    [("BRL", 409, "preview_stale"), ("USD", 422, "currency_mismatch")],
)
def test_legacy_preview_requires_discard_before_reuse_or_commit(
    client, db_path, currency, status, code
):
    post(client, "/api/money/accounts", CORRENTE)
    content = statement(rows=row())
    batch_id = submit(client, content).json()["batch_id"]
    url = f"/api/imports/{batch_id}"
    # Simula a prévia que a versão antiga deixou em disco antes da atualização.
    with closing(get_conn(db_path)) as con, write_tx(con):
        con.execute("UPDATE import_batch SET parser_version='ofx-1' WHERE id=?", (batch_id,))
        con.execute("UPDATE account SET currency=? WHERE id=1", (currency,))
    before = client.get(url).json()
    replay = submit(client, content)
    assert (replay.status_code, replay.json()["code"]) == (status, code)
    commit = post(
        client, f"{url}/commit", {"expected_revision": before["batch"]["revision"]}, status
    )
    assert commit["code"] == code
    if currency == "BRL":
        assert "Descarte a prévia" in commit["message"]
    assert client.get(url).json() == before
    assert client.get("/api/money/transactions").json()["total"] == 0
    assert client.delete(f"{url}/preview", headers=HEADERS).status_code == 204
    if currency == "BRL":
        replayed = submit(client, content).json()["batch_id"]
        assert replayed != batch_id
        assert client.get(f"/api/imports/{replayed}").json()["batch"]["parser_version"] == "ofx-2"


def test_confirmed_legacy_import_can_still_be_retried_and_undone(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    content = statement(rows=row())
    batch_id = submit(client, content).json()["batch_id"]
    url = f"/api/imports/{batch_id}"
    preview = client.get(url).json()["batch"]
    committed = post(client, f"{url}/commit", {"expected_revision": preview["revision"]}, 200)
    with closing(get_conn(db_path)) as con, write_tx(con):
        con.execute("UPDATE import_batch SET parser_version='ofx-1' WHERE id=?", (batch_id,))
    assert submit(client, content).json()["reused"] is True
    retried = post(client, f"{url}/commit", {"expected_revision": preview["revision"]}, 200)
    assert retried == {**committed, "parser_version": "ofx-1"}
    undo = post(client, f"{url}/undo", {"expected_revision": committed["revision"]}, 200)
    assert undo["state"] == "undone"
    assert client.get("/api/money/transactions").json()["total"] == 0


def test_pending_ofx_can_be_reread_in_the_same_batch(client, db_path):
    post(client, "/api/money/accounts", CORRENTE)
    content = statement(rows=row())
    with closing(get_conn(db_path)) as con, write_tx(con):
        created = batches.create_preview(
            con, account_id=1, fmt=Source.ofx, display_name="sintetico.ofx", content=content
        )
    batch_id = created.batch_id
    url = f"/api/imports/{batch_id}"
    before = client.get(url).json()["batch"]
    attempt = post(client, f"{url}/commit", {"expected_revision": before["revision"]}, 409)
    assert attempt["code"] == "preview_not_ready"
    replay = submit(client, content).json()
    assert (replay["batch_id"], replay["reused"]) == (batch_id, True)
    after = client.get(url).json()["batch"]
    assert (after["parser_version"], after["row_count"]) == ("ofx-2", 1)
