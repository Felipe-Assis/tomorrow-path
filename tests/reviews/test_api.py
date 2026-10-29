from contextlib import closing

import pytest

from app.db import _MIGRATIONS, get_conn, init_db
from app.services.reviews import inbox
from tests.reviews.test_inbox import WEEK, draft
from tests.test_money_api import HEADERS
from tests.test_money_api import client as money_client
from tests.test_money_api import db_path as money_db_path

client = money_client
db_path = money_db_path


def test_month_used_text_can_be_edited_and_reopened(client, db_path, caplog):
    from tests.reviews.test_inbox import MONTH

    data = draft(MONTH)
    data["numeros"] = []
    data["frases"][0] = "O mês está reunido aqui."
    inbox.atomic_json(db_path.parent / "revisoes" / "caixa-de-entrada" / MONTH.filename, data)
    url = "/api/reviews/mes/2026-10"
    initial = client.get(url).json()
    used = client.post(url + "/use", headers=HEADERS, json={"digest": initial["digest"]})
    assert used.status_code == 200
    assert used.json()["draft"]["texto"] == "\n\n".join(data["frases"])
    digest = used.json()["digest"]
    edited = "Minha reflexão sintética editada."
    body = {"digest": digest, "text": edited}
    assert client.put(url + "/text", json=body).status_code == 403
    saved = client.put(url + "/text", headers=HEADERS, json=body)
    assert saved.status_code == 200
    assert client.get(url).json()["draft"]["texto"] == edited
    assert client.put(url + "/text", headers=HEADERS, json=body).status_code == 409
    assert edited not in caplog.text


@pytest.mark.parametrize("action", ["use", "discard"])
def test_week_is_not_consumed_before_text_is_saved(client, db_path, action):
    file = db_path.parent / "revisoes" / "caixa-de-entrada" / WEEK.filename
    inbox.atomic_json(file, draft())
    url = "/api/reviews/semana/2026-10-26"
    initial = client.get(url).json()
    if action == "use":
        # O aceite semanal só pode consumir depois que a resposta foi gravada.
        response = client.post(url + "/use", headers=HEADERS, json={"digest": initial["digest"]})
        assert response.status_code == 409
        assert client.get(url).json()["draft"]["status"] == "pronto"
    else:
        assert (
            client.post(
                url + "/discard", headers=HEADERS, json={"digest": initial["digest"]}
            ).status_code
            == 200
        )


def test_defaults_revision_and_mutation_security(client, db_path):
    initial = client.get("/api/reviews/settings")
    assert initial.status_code == 200
    assert initial.headers["cache-control"] == "no-store"
    data = initial.json()
    assert data["enabled"] is False
    assert "IgnoreNew" in data["scheduler_command"]
    assert "PT3M" in data["scheduler_command"]
    assert "WakeToRun" not in data["scheduler_command"]
    assert "15" in data["scheduler_command"]
    assert "CLAUDE_CONFIG_DIR" in data["login_command"]
    body = {"enabled": True, "expected_revision": data["revision"]}
    assert client.patch("/api/reviews/settings", json=body).status_code == 403
    assert client.patch("/api/reviews/settings", json=body, headers=HEADERS).status_code == 200
    assert client.patch("/api/reviews/settings", json=body, headers=HEADERS).status_code == 409
    assert not (db_path.parent / "revisoes").exists()


def test_draft_accept_discard_revalidate_and_no_domain_change(client, db_path):
    root = db_path.parent / "revisoes"
    file = root / "caixa-de-entrada" / WEEK.filename
    inbox.atomic_json(file, draft())
    url = "/api/reviews/semana/2026-10-26"
    assert (
        client.put(
            "/api/rituals/weeks/2026-10-26",
            headers=HEADERS,
            json={
                "expected_revision": 0,
                "mode": "completa",
                "step": "rever",
                "answers": {"rever": "Meu texto salvo."},
            },
        ).status_code
        == 200
    )
    with closing(get_conn(db_path)) as conn:
        before = list(conn.iterdump())
    response = client.get(url)
    assert response.status_code == 200, response.text
    assert response.json()["draft"]["frases"][0] == "Foram 0 tarefas feitas."
    digest = response.json()["digest"]
    assert client.post(url + "/use", headers=HEADERS, json={"digest": "0" * 64}).status_code == 409
    assert client.post(url + "/use", headers=HEADERS, json={"digest": digest}).status_code == 200
    assert client.get(url).json()["draft"]["status"] == "usado"
    with closing(get_conn(db_path)) as conn:
        assert list(conn.iterdump()) == before
    assert file.with_suffix(".usado.json").exists()


def test_invalid_draft_and_invalid_period_never_touch_domain(client, db_path, caplog):
    data = draft()
    data["frases"][1] = "conteudo-privado-sintetico 99999"
    inbox.atomic_json(db_path.parent / "revisoes" / "caixa-de-entrada" / WEEK.filename, data)
    response = client.get("/api/reviews/semana/2026-10-26")
    assert response.json()["draft"]["status"] == "invalido"
    assert "99999" not in response.text
    assert "privado" not in caplog.text
    for url in [
        "/api/reviews/mes/2026-99",
        "/api/reviews/semana/2026-10-25",
        "/api/reviews/other/2026-10",
    ]:
        assert client.get(url).status_code == 422


def test_prepare_requires_opt_in_and_is_explicitly_injected(client, monkeypatch):
    calls = []
    monkeypatch.setattr(inbox, "launch_script", lambda **kwargs: calls.append(kwargs))
    assert client.post("/api/reviews/prepare", headers=HEADERS).status_code == 409
    settings = client.get("/api/reviews/settings").json()
    client.patch(
        "/api/reviews/settings",
        headers=HEADERS,
        json={"enabled": True, "expected_revision": settings["revision"]},
    )
    assert client.post("/api/reviews/prepare", headers=HEADERS).status_code == 409
    client.patch(
        "/api/settings",
        headers=HEADERS,
        json={
            "expected_revision": client.get("/api/settings").json()["revision"],
            "mcp_enabled": True,
        },
    )
    assert client.post("/api/reviews/prepare", headers=HEADERS).status_code == 202
    assert len(calls) == 1
    assert calls[0]["manual"] is True


def test_migration_upgrade_preserves_settings(tmp_path):
    path = tmp_path / "upgrade.db"
    version = next(n for n, p in _MIGRATIONS if p.name == "reviews.sql")
    previous = [(n, p.read_text(encoding="utf-8")) for n, p in _MIGRATIONS if n < version]
    init_db(path, migrations=previous)
    with closing(get_conn(path)) as conn, conn:
        conn.execute("UPDATE settings SET revision=8")
    init_db(path)
    with closing(get_conn(path)) as conn:
        assert conn.execute("SELECT revision FROM settings").fetchone()[0] == 8
        assert conn.execute("SELECT enabled FROM review_config").fetchone()[0] == 0
        assert not conn.execute("PRAGMA foreign_key_check").fetchall()


def test_test_now_runs_registered_task_only_after_opt_in(client, monkeypatch):
    calls = []
    monkeypatch.setattr(inbox, "test_scheduled_task", lambda: calls.append("test"))
    assert client.post("/api/reviews/test", headers=HEADERS).status_code == 409
    current = client.get("/api/reviews/settings").json()
    client.patch(
        "/api/reviews/settings",
        headers=HEADERS,
        json={"enabled": True, "expected_revision": current["revision"]},
    )
    assert client.post("/api/reviews/test", headers=HEADERS).status_code == 202
    assert calls == ["test"]


def test_finished_week_is_not_pending_in_screen(client, db_path):
    with closing(get_conn(db_path)) as conn, conn:
        conn.execute(
            "INSERT INTO weekly_review(week_start,mode,step,answers,snapshot_json,"
            "finished_at,updated_at) VALUES('2026-10-26','completa','planejar','{}',"
            "'{}','2026-11-01T09:00:00Z','2026-11-01T09:00:00Z')"
        )
    from app.routers.reviews import clock
    from tests.reviews.test_pending import at

    client.app.dependency_overrides[clock] = lambda: at("2026-11-01", 10)
    response = client.get("/api/reviews/semana/2026-10-26")
    assert response.json()["pending"] is False


def test_scheduler_command_carries_configured_database(client, db_path):
    command = client.get("/api/reviews/settings").json()["scheduler_command"]
    assert str(db_path) in command
    assert "-DatabasePath" in command


def test_stale_lock_does_not_disable_prepare_button(client, db_path):
    from app.routers.reviews import clock
    from tests.reviews.test_pending import at

    client.app.dependency_overrides[clock] = lambda: at("2026-11-01", 10)
    inbox.atomic_json(
        db_path.parent / "revisoes" / "revisoes.lock",
        {"at": at("2026-11-01", 8).isoformat(), "token": "old"},
    )
    assert client.get("/api/reviews/semana/2026-10-26").json()["busy"] is False


def test_get_keeps_content_and_digest_from_same_file_read(client, db_path, monkeypatch):
    import hashlib

    file = db_path.parent / "revisoes" / "caixa-de-entrada" / WEEK.filename
    inbox.atomic_json(file, draft())
    expected = hashlib.sha256(file.read_bytes()).hexdigest()
    original = inbox.validate_draft

    def validate(*args, **kwargs):
        result = original(*args, **kwargs)
        file.replace(file.with_suffix(".usado.json"))
        return result

    monkeypatch.setattr(inbox, "validate_draft", validate)
    response = client.get("/api/reviews/semana/2026-10-26")
    assert response.status_code == 200
    assert response.json()["digest"] == expected


def test_invoice_draft_is_read_pending_and_only_discarded(client, db_path):
    from app.routers.reviews import clock
    from core.reviews.pending import ReviewPeriod
    from tests.reviews.test_inbox import enable, invoice_draft, seed_invoice
    from tests.reviews.test_pending import at

    with closing(get_conn(db_path)) as conn:
        enable(conn)
        _, invoice = seed_invoice(conn)
    client.app.dependency_overrides[clock] = lambda: at("2026-11-03", 10)
    url = f"/api/reviews/fatura/{invoice}"
    waiting = client.get(url).json()
    assert waiting["draft"]["status"] == "ausente" and waiting["pending"] is True
    file = (
        db_path.parent
        / "revisoes"
        / "caixa-de-entrada"
        / ReviewPeriod("fatura", str(invoice)).filename
    )
    inbox.atomic_json(file, invoice_draft(invoice))
    ready = client.get(url).json()
    assert ready["draft"]["status"] == "pronto" and ready["pending"] is False
    assert ready["draft"]["frases"][0] == "O total da fatura é R$ 123,45."
    body = {"digest": ready["digest"]}
    # Sem texto para guardar: a fatura só pode ser descartada.
    assert client.post(url + "/use", headers=HEADERS, json=body).status_code == 422
    assert client.post(url + "/discard", headers=HEADERS, json=body).status_code == 200
    assert file.with_suffix(".descartado.json").exists()
    assert client.get("/api/reviews/fatura/abc").status_code == 422
