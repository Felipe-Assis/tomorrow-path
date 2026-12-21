import json
from contextlib import closing
from datetime import timedelta

import pytest

from app.db import get_conn, write_tx
from app.models.money_links import InvoiceIn
from app.services.imports import batches
from app.services.money.invoices import create_invoice
from app.services.reviews import inbox
from core.reviews.pending import ReviewPeriod
from tests.reviews.test_pending import at
from tests.test_money_api import db_path

__all__ = ["db_path"]
WEEK = ReviewPeriod("semana", "2026-10-26")
MONTH = ReviewPeriod("mes", "2026-10")


def draft(period=WEEK):
    return {
        "tipo": period.kind,
        "periodo": period.period,
        "frases": [
            "Foram {{n0}} tarefas feitas.",
            "A semana está reunida aqui.",
            "Você pode rever o que vem depois.",
        ],
        "sugestoes": [{"texto": "Rever a próxima semana.", "acao": None}],
        "numeros": [{"ferramenta": "ficha_da_semana", "caminho": "done_count", "valor": 0}],
        "gerado_em": "2026-11-01T08:04:00-03:00",
        "modelo": "sonnet",
    }


def test_valid_numbers_are_rendered_and_domain_is_untouched(db_path):
    with closing(get_conn(db_path)) as conn:
        before = list(conn.iterdump())
        result = inbox.validate_draft(draft(), WEEK, conn, today=at("2026-11-01").date())
        assert result.frases[0] == "Foram 0 tarefas feitas."
        assert list(conn.iterdump()) == before


@pytest.mark.parametrize(
    "change", ["value", "source", "path", "free", "suggestion", "extra", "bool", "period"], ids=str
)
def test_invalid_draft_rejected_without_echoing_content(db_path, change):
    data = draft()
    if change == "value":
        data["numeros"][0]["valor"] = 999
    if change == "source":
        data["numeros"][0]["ferramenta"] = "lancamentos"
    if change == "path":
        data["numeros"][0]["caminho"] = "private.secret"
    if change == "free":
        data["frases"][1] = "Você fez 999 tarefas."
    if change == "suggestion":
        data["sugestoes"][0]["texto"] = "Separar R$ 999."
    if change == "extra":
        data["payload"] = "conteudo-privado-sintetico"
    if change == "bool":
        data["numeros"][0]["valor"] = True
    if change == "period":
        data["periodo"] = "2026-10-19"
    with closing(get_conn(db_path)) as conn, pytest.raises(inbox.DraftError) as caught:
        inbox.validate_draft(data, WEEK, conn, today=at("2026-11-01").date())
    assert "999" not in str(caught.value)
    assert "privado" not in str(caught.value)


def test_partial_schema_and_error_files_are_safe(db_path):
    root = db_path.parent / "reviews"
    folder = root / "caixa-de-entrada"
    folder.mkdir(parents=True)
    file = folder / WEEK.filename
    with closing(get_conn(db_path)) as conn:
        file.with_suffix(".tmp").write_text('{"frases":', encoding="utf-8")
        assert inbox.read_draft(root, WEEK, conn, today=at("2026-11-01").date()).status == "ausente"
        file.write_text('{"frases":', encoding="utf-8")
        assert (
            inbox.read_draft(root, WEEK, conn, today=at("2026-11-01").date()).status == "invalido"
        )
        file.unlink()
        file.with_suffix(".erro.json").write_text(
            json.dumps({"code": "login", "raw": "nunca-mostrar"}), encoding="utf-8"
        )
        result = inbox.read_draft(root, WEEK, conn, today=at("2026-11-01").date())
        assert result.status == "erro"
        assert "nunca-mostrar" not in result.model_dump_json()


def enable(conn):
    conn.execute("UPDATE review_config SET enabled=1")
    conn.execute("UPDATE settings SET mcp_enabled=1")
    conn.commit()


def test_runner_week_then_month_atomic_files_and_no_duplicate(db_path):
    root = db_path.parent / "reviews"
    calls = []

    def runner(period, **kwargs):
        calls.append(period.key)
        data = draft(period)
        if period.kind == "mes":
            data["numeros"] = []
            data["frases"][0] = "O mês está reunido aqui."
        return {"structured_output": data}

    with closing(get_conn(db_path)) as conn:
        enable(conn)
        assert inbox.run_reviews(conn, root, now=at("2026-11-01"), runner=runner) == "ok"
        assert calls == [WEEK.key, MONTH.key]
        assert (root / "caixa-de-entrada" / WEEK.filename).exists()
        assert not list(root.rglob("*.tmp"))
        inbox.run_reviews(conn, root, now=at("2026-11-01", 9), runner=runner)
        assert len(calls) == 2
        assert inbox.read_state(root)["last_run"] == at("2026-11-01", 9).isoformat()
        assert not (root / "revisoes.lock").exists()


@pytest.mark.parametrize("stream", ["stdout", "stderr"])
def test_child_output_is_bounded_while_reading(db_path, monkeypatch, stream):
    import io

    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    killed = []

    class Output(io.BytesIO):
        received = 0

        def read(self, size=-1):
            assert 0 < size <= 65536
            result = super().read(size)
            self.received += len(result)
            return result

    class Child:
        pid = 12345
        returncode = 0
        stdout = Output(
            b"private-synthetic-output" * inbox.MAX_BYTES if stream == "stdout" else b"{}"
        )
        stderr = Output(
            b"private-synthetic-output" * inbox.MAX_BYTES if stream == "stderr" else b""
        )

        def communicate(self, timeout=None):
            return self.stdout.getvalue(), self.stderr.getvalue()

        def wait(self, timeout=None):
            return self.returncode

        def kill(self):
            killed.append(self.pid)

    child = Child()
    monkeypatch.setattr(inbox.subprocess, "Popen", lambda *a, **kw: child)
    monkeypatch.setattr(inbox.subprocess, "run", lambda argv, **kw: killed.append(argv))
    monkeypatch.setattr(inbox.os, "killpg", lambda *args: killed.append(args), raising=False)
    with pytest.raises(inbox.DraftError) as caught:
        inbox.launch_claude(WEEK, root=db_path.parent / "bounded", database=db_path)
    assert caught.value.code == "schema"
    assert "private" not in str(caught.value)
    assert killed
    assert child.stdout.received + child.stderr.received <= inbox.MAX_BYTES + 2 * 65536


def test_lock_busy_then_abandoned(db_path):
    root = db_path.parent / "reviews"
    now = at("2026-11-01")
    with inbox.review_lock(root, now):
        with pytest.raises(inbox.LockBusy):
            with inbox.review_lock(root, now):
                pass
    root.joinpath("revisoes.lock").write_text(
        json.dumps({"at": (now - timedelta(minutes=21)).isoformat(), "token": "old"}),
        encoding="utf-8",
    )
    with inbox.review_lock(root, now):
        assert json.loads(root.joinpath("revisoes.lock").read_text())["token"] != "old"


def test_third_failure_stops_and_manual_retry_uses_same_lock(db_path):
    root = db_path.parent / "reviews"
    calls = []

    def fail(period, **kwargs):
        calls.append(period)
        raise inbox.DraftError("login")

    with closing(get_conn(db_path)) as conn:
        enable(conn)
        for hour in [8, 8, 9, 10, 11]:
            inbox.run_reviews(conn, root, now=at("2026-11-01", hour), runner=fail)
        assert len(calls) == 6
        state = json.loads(root.joinpath("estado.json").read_text())
        assert state["attempts"][WEEK.key]["failures"] == 3
        inbox.run_reviews(conn, root, now=at("2026-11-01", 11), runner=fail, manual=True)
        assert len(calls) == 8


def test_api_key_or_disabled_never_starts_process(db_path, monkeypatch):
    root = db_path.parent / "reviews"

    def forbidden(*args, **kwargs):
        pytest.fail("processo não deveria iniciar")

    with closing(get_conn(db_path)) as conn:
        assert inbox.run_reviews(conn, root, now=at("2026-11-01"), runner=forbidden) == "desligado"
        enable(conn)
        monkeypatch.setenv("ANTHROPIC_API_KEY", "synthetic-blocked-key")
        assert inbox.run_reviews(conn, root, now=at("2026-11-01"), runner=forbidden) == "api_key"
        assert not root.exists()


def test_subprocess_isolated_flags_stdin_and_timeout(db_path, monkeypatch):
    import io

    root = db_path.parent / "reviews"
    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    # Somar 300 a esse instante e subtraí-lo de volta excede o limite por arredondamento.
    monkeypatch.setattr(inbox, "monotonic", lambda: 212.2)
    captured = {}

    def process(argv, **kwargs):
        captured.update(argv=argv, **kwargs)

        class Child:
            returncode = 0
            stdout = io.BytesIO(json.dumps({"structured_output": draft()}).encode())
            stderr = io.BytesIO()

            def wait(self, timeout=None):
                assert timeout is not None and 0 < timeout <= 300
                return self.returncode

        return Child()

    monkeypatch.setattr(inbox.subprocess, "Popen", process)
    inbox.launch_claude(WEEK, root=root, database=db_path)
    args = captured["argv"]
    for flag in ["--strict-mcp-config", "--no-session-persistence", "--json-schema"]:
        assert flag in args
    assert args[args.index("--tools") + 1] == ""
    assert args[args.index("--allowedTools") + 1] == "mcp__tomorrowpath__*"
    assert captured["stdin"] == inbox.subprocess.DEVNULL
    assert captured["cwd"] != inbox.ROOT
    assert captured["env"]["CLAUDE_CODE_SKIP_PROMPT_HISTORY"] == "1"
    assert captured["env"]["CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC"] == "1"
    assert captured["env"]["TOMORROWPATH_ORIGEM"] == "agendada"
    config = json.loads((root / "claude" / "settings.json").read_text())
    assert config == {"disableRemoteControl": True, "enableArtifact": False, "cleanupPeriodDays": 1}


def test_schema_matches_runtime_contract():
    assert (
        json.loads((inbox.ROOT / "automacao" / "rascunho.schema.json").read_text(encoding="utf-8"))
        == inbox.Draft.model_json_schema()
    )


def test_suggestion_keeps_only_validated_text_and_closed_action(db_path):
    data = draft()
    data["sugestoes"] = [{"texto": "Rever tarefas com {{n0}} feitas.", "acao": "mover_tarefa"}]
    with closing(get_conn(db_path)) as conn:
        view = inbox.validate_draft(data, WEEK, conn, today=at("2026-11-01").date())
        assert view.sugestoes[0].texto == "Rever tarefas com 0 feitas."
        assert view.sugestoes[0].acao == "mover_tarefa"


def test_manual_prepare_replaces_invalid_file_under_same_lock(db_path):
    root = db_path.parent / "reviews"
    file = root / "caixa-de-entrada" / WEEK.filename
    inbox.atomic_json(file, {"invalid": True})
    calls = []

    def runner(period, **kwargs):
        calls.append(period.key)
        data = draft(period)
        if period.kind == "mes":
            data["numeros"] = []
            data["frases"][0] = "O mês está reunido aqui."
        return {"structured_output": data}

    with closing(get_conn(db_path)) as conn:
        enable(conn)
        inbox.run_reviews(conn, root, now=at("2026-11-01"), runner=runner, manual=True)
        assert WEEK.key in calls
        assert inbox.read_draft(root, WEEK, conn, today=at("2026-11-01").date()).status == "pronto"


def test_opt_out_while_running_stops_before_next_period(db_path):
    calls = []
    with closing(get_conn(db_path)) as conn:
        enable(conn)

        def runner(period, **kwargs):
            calls.append(period.key)
            conn.execute("UPDATE review_config SET enabled=0")
            conn.commit()
            return {"structured_output": draft(period)}

        inbox.run_reviews(conn, db_path.parent / "reviews", now=at("2026-11-01"), runner=runner)
        assert calls == [WEEK.key]


def test_abandoned_empty_lock_and_takeover_recover(tmp_path):
    import os

    now = at("2026-11-01")
    for name in ["revisoes.lock", "revisoes.takeover"]:
        file = tmp_path / name
        file.touch()
        stamp = (now - timedelta(minutes=21)).timestamp()
        os.utime(file, (stamp, stamp))
    with inbox.review_lock(tmp_path, now):
        assert json.loads((tmp_path / "revisoes.lock").read_text())["token"]


def test_month_draft_validates_closed_snapshot_without_live_recalculation(db_path):
    from app.services.rituals.month import MonthReviewIn, close_month, review_month

    data = draft(MONTH)
    data["frases"][0] = "Entraram {{n0}} no mês."
    data["numeros"] = [
        {"ferramenta": "ficha_do_mes", "caminho": "fluxo.entradas_cents", "valor": 0}
    ]
    with closing(get_conn(db_path)) as conn:
        review_month(
            conn, MONTH.period, MonthReviewIn(expected_revision=0, account_ids=[], invoice_ids=[])
        )
        close_month(conn, MONTH.period, 1)
        result = inbox.validate_draft(data, MONTH, conn, today=at("2026-11-01").date())
        assert result.frases[0] == "Entraram R$ 0,00 no mês."
        snapshot = conn.execute("SELECT snapshot_json FROM month_close").fetchone()[0]
        conn.execute(
            "INSERT INTO account(name,kind,opening_date) "
            "VALUES('Sintetica','corrente','2026-01-01')"
        )
        from tests.rituals.test_month import entry

        entry(conn, 100, kind="receita", state="pendente")
        conn.commit()
        data["numeros"][0]["caminho"] = "fluxo.entradas_pendentes_cents"
        assert (
            inbox.validate_draft(data, MONTH, conn, today=at("2026-11-01").date()).frases[0]
            == "Entraram R$ 0,00 no mês."
        )
        data["numeros"][0]["valor"] = 100
        with pytest.raises(inbox.DraftError):
            inbox.validate_draft(data, MONTH, conn, today=at("2026-11-01").date())
        assert conn.execute("SELECT snapshot_json FROM month_close").fetchone()[0] == snapshot


def test_timeout_kills_only_started_process_tree(db_path, monkeypatch):
    import io

    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    ticks = iter((100.0, 100.0, 112.0))
    monkeypatch.setattr(inbox, "monotonic", lambda: next(ticks))
    killed = []

    class Child:
        pid = 123456
        calls = 0
        stdout = io.BytesIO()
        stderr = io.BytesIO()

        def wait(self, timeout=None):
            self.calls += 1
            if self.calls == 1:
                assert timeout == 288
                raise inbox.subprocess.TimeoutExpired("claude", timeout)
            return 0

        def kill(self):
            killed.append(self.pid)

    monkeypatch.setattr(inbox.subprocess, "Popen", lambda *args, **kwargs: Child())
    monkeypatch.setattr(inbox.subprocess, "run", lambda args, **kwargs: killed.append(args))
    monkeypatch.setattr(inbox.os, "killpg", lambda *args: killed.append(args), raising=False)
    with pytest.raises(inbox.DraftError) as caught:
        inbox.launch_claude(WEEK, root=db_path.parent / "reviews", database=db_path)
    assert caught.value.code == "timeout"
    if inbox.os.name == "nt":
        assert killed == [["taskkill", "/PID", "123456", "/T", "/F"]]
    else:
        assert killed[0][0] == 123456


def test_shared_prompts_are_exactly_automation_text(db_path, tmp_path):
    import asyncio

    from mcp import Client

    from mcp_server.server import create_server

    async def check():
        async with Client(create_server(db_path, tmp_path / "logs")) as client:
            for name, file in [
                ("revisao_da_semana", "revisao-semanal.md"),
                ("revisao_do_mes", "revisao-mensal.md"),
            ]:
                result = await client.get_prompt(name)
                assert result.messages[0].content.text == (
                    inbox.ROOT / "automacao" / file
                ).read_text(encoding="utf-8")
                assert "{{n0}}" in result.messages[0].content.text

    asyncio.run(check())


def seed_invoice(conn, *, month="2026-10", account=None):
    """Fatura de cartão cadastrada pelo serviço público (sem lote de importação)."""
    if account is None:
        account = conn.execute(
            "INSERT INTO account(name,kind,opening_date) VALUES('Cartão sintético','cartao',"
            "'2026-01-01')"
        ).lastrowid
        conn.commit()
    year, number = int(month[:4]), int(month[5:])
    due = f"{year + number // 12}-{number % 12 + 1:02d}-01"
    with write_tx(conn):
        created = create_invoice(
            conn,
            InvoiceIn(
                account_id=account,
                competence_month=month,
                closes_on=f"{month}-24",
                due_on=due,
                informed_total_cents=12345,
                statement_status="fechada",
            ),
        )
    return account, created.id


def import_ofx(db_path, account):
    """Importa o OFX de cartão pelo leitor e pelo commit reais (o lote fica sem competência)."""
    content = (inbox.ROOT / "tests" / "fixtures" / "ofx" / "cartao-sgml.ofx").read_bytes()
    with closing(get_conn(db_path)) as conn:
        with write_tx(conn):
            created = batches.create_preview(
                conn, account_id=account, fmt="ofx", display_name="cartao.ofx", content=content
            )
        batches.parse_batch(db_path, created.batch_id)
        with write_tx(conn):
            batch = batches.get_batch(conn, created.batch_id)
            batches.commit_batch(conn, created.batch_id, expected_revision=batch.revision)
        assert (
            conn.execute(
                "SELECT competence_month FROM import_batch WHERE id=?", (created.batch_id,)
            ).fetchone()[0]
            is None
        )


def invoice_draft(invoice, numbers=True):
    data = draft(ReviewPeriod("fatura", str(invoice)))
    data["frases"][0] = "O total da fatura é {{n0}}."
    data["numeros"] = (
        [{"ferramenta": "ficha_do_mes", "caminho": "faturas.0.total_cents", "valor": 12345}]
        if numbers
        else []
    )
    if not numbers:
        data["frases"][0] = "A fatura chegou."
    return data


def fatura_periods(conn, root):
    return [p.period for p in inbox.pending(conn, root, at("2026-11-03", 10)) if p.kind == "fatura"]


def test_manual_invoice_without_batch_is_pending_but_not_other_accounts(db_path):
    root = db_path.parent / "reviews"
    with closing(get_conn(db_path)) as conn:
        _, invoice = seed_invoice(conn)
        checking = conn.execute(
            "INSERT INTO account(name,kind,opening_date) VALUES('Conta sintética','corrente',"
            "'2026-01-01')"
        ).lastrowid
        conn.execute(
            "INSERT INTO invoice(account_id,competence_month,closes_on,due_on,statement_status)"
            " VALUES(?,'2026-10','2026-10-24','2026-11-01','fechada')",
            (checking,),
        )
        conn.commit()
        assert fatura_periods(conn, root) == [str(invoice)]


def test_ofx_invoice_with_null_batch_month_is_pending(db_path):
    root = db_path.parent / "reviews"
    with closing(get_conn(db_path)) as conn:
        account, invoice = seed_invoice(conn, month="2026-08")
    import_ofx(db_path, account)
    with closing(get_conn(db_path)) as conn:
        linked = conn.execute("SELECT COUNT(*) FROM [transaction] WHERE invoice_id=?", (invoice,))
        assert linked.fetchone()[0] == 4
        assert fatura_periods(conn, root) == [str(invoice)]


def test_only_latest_imported_invoice_per_card_is_pending(db_path):
    root = db_path.parent / "reviews"
    with closing(get_conn(db_path)) as conn:
        account, _ = seed_invoice(conn, month="2026-09")
        _, latest = seed_invoice(conn, month="2026-10", account=account)
        found = [p for p in inbox.pending(conn, root, at("2026-11-03", 10)) if p.kind == "fatura"]
        assert [p.period for p in found] == [str(latest)]


def test_invoice_draft_written_once_with_validated_number(db_path):
    root = db_path.parent / "reviews"
    calls = []

    def runner(period, **kwargs):
        calls.append(period.key)
        if period.kind == "fatura":
            return {"structured_output": invoice_draft(period.period)}
        data = draft(period)
        data["numeros"] = []
        data["frases"][0] = "Este período está reunido aqui."
        return {"structured_output": data}

    with closing(get_conn(db_path)) as conn:
        enable(conn)
        _, invoice = seed_invoice(conn)
        now = at("2026-11-03", 10)
        assert inbox.run_reviews(conn, root, now=now, runner=runner) == "ok"
        key = f"fatura:{invoice}"
        assert key in calls
        file = root / "caixa-de-entrada" / f"revisao-fatura-{invoice}.json"
        assert file.exists()
        view = inbox.read_draft(root, ReviewPeriod("fatura", str(invoice)), conn, today=now.date())
        assert view.frases[0] == "O total da fatura é R$ 123,45."
        total = len(calls)
        inbox.run_reviews(conn, root, now=at("2026-11-03", 12), runner=runner)
        assert len(calls) == total


def test_invoice_wrong_number_or_unknown_invoice_is_rejected(db_path):
    with closing(get_conn(db_path)) as conn:
        _, invoice = seed_invoice(conn)
        period = ReviewPeriod("fatura", str(invoice))
        wrong = invoice_draft(invoice)
        wrong["numeros"][0]["valor"] = 999
        with pytest.raises(inbox.DraftError) as error:
            inbox.validate_draft(wrong, period, conn, today=at("2026-11-03").date())
        assert error.value.code == "invalido"
        ghost = ReviewPeriod("fatura", "999")
        with pytest.raises(inbox.DraftError) as error:
            inbox.validate_draft(
                invoice_draft(999, numbers=False), ghost, conn, today=at("2026-11-03").date()
            )
        assert error.value.code == "schema"


def test_invoice_with_same_due_date_and_total_must_use_its_own_index(db_path):
    with closing(get_conn(db_path)) as conn:
        _, first = seed_invoice(conn)
        other = conn.execute(
            "INSERT INTO account(name,kind,currency,opening_date)"
            " VALUES('Segundo cartão sintético','cartao','USD','2026-01-01') RETURNING id"
        ).fetchone()[0]
        conn.commit()
        _, invoice = seed_invoice(conn, account=other)
        assert first != invoice
        period = ReviewPeriod("fatura", str(invoice))
        data = invoice_draft(invoice)
        with pytest.raises(inbox.DraftError, match="não confere"):
            inbox.validate_draft(data, period, conn, today=at("2026-11-03").date())
        data["numeros"][0]["caminho"] = "faturas.1.total_cents"
        valid = inbox.validate_draft(data, period, conn, today=at("2026-11-03").date())
        assert valid.frases[0] == "O total da fatura é US$ 123,45."
        assert "faturas.1" in inbox.review_prompt(period, db_path)


def test_invoice_failures_use_the_same_attempts_and_lock(db_path):
    root = db_path.parent / "reviews"
    calls = []

    def fail(period, **kwargs):
        calls.append(period.key)
        raise inbox.DraftError("login")

    with closing(get_conn(db_path)) as conn:
        enable(conn)
        _, invoice = seed_invoice(conn)
        key = f"fatura:{invoice}"
        for hour in [10, 10, 12, 14, 16]:
            inbox.run_reviews(conn, root, now=at("2026-11-03", hour), runner=fail)
        assert calls.count(key) == 3
        assert inbox.read_state(root)["attempts"][key]["failures"] == 3
        inbox.run_reviews(conn, root, now=at("2026-11-03", 17), runner=fail, manual=True)
        assert calls.count(key) == 4
        with inbox.review_lock(root, at("2026-11-03", 18)):
            result = inbox.run_reviews(conn, root, now=at("2026-11-03", 18), runner=fail)
        assert result == "ocupado"
        assert calls.count(key) == 4


def test_invoice_prompt_names_month_and_due_date_without_values(db_path):
    with closing(get_conn(db_path)) as conn:
        _, invoice = seed_invoice(conn)
    text = inbox.review_prompt(ReviewPeriod("fatura", str(invoice)), db_path)
    assert "ficha_do_mes" in text
    assert "mês 2026-10" in text and "vencimento 2026-11-01" in text
    assert "12345" not in text


def test_launch_claude_sends_the_invoice_prompt_with_month_and_due_date(db_path, monkeypatch):
    import io

    monkeypatch.delenv("ANTHROPIC_API_KEY", raising=False)
    with closing(get_conn(db_path)) as conn:
        _, invoice = seed_invoice(conn)
    captured = {}

    def process(argv, **kwargs):
        captured["argv"] = argv

        class Child:
            returncode = 0
            stdout = io.BytesIO(json.dumps({"structured_output": {}}).encode())
            stderr = io.BytesIO()

            def wait(self, timeout=None):
                return 0

        return Child()

    monkeypatch.setattr(inbox.subprocess, "Popen", process)
    inbox.launch_claude(
        ReviewPeriod("fatura", str(invoice)), root=db_path.parent / "reviews", database=db_path
    )
    prompt = captured["argv"][-1]
    assert "mês 2026-10" in prompt and "vencimento 2026-11-01" in prompt
    assert f"Período solicitado: {invoice}." in prompt
    assert "AAAA-MM" not in prompt
