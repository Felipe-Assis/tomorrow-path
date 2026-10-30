# Revisão de segurança — X-6: importar Google Tasks

**Parecer: APROVADO. Critical: 0. Important: 0. Minor: 0.**

- Data: 29/10/2026.
- Worktree: C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/X-6-google-tasks.
- Branch: wp/X-6-google-tasks.
- HEAD revisado: c2771e21e4c31caded88d34d066901b14c4ad14b.
- Diff: git diff 4500d27d124ed63890c7b49143e7133f9bedbeda..HEAD.
- Escopo: segurança do consentimento incremental, isolamento da conta, privacidade, atomicidade e ausência de escrita remota.

## Achados

Nenhum critical, important ou minor identificado no diff e nos cenários executados. Não há correção de segurança solicitada nesta revisão.

## Controles conferidos

| Controle | Evidência e resultado |
|---|---|
| Mesmo protocolo da 2.1 | app/jobs/google_calendar.py:100 mantém o candidato em client(publish=False). Escopo de eventos e refresh token são validados antes da persistência; Tasks também exige identidade válida antes de habilitar (:110). |
| Bloqueio durável antes do cofre | app/jobs/google_calendar.py:121 confirma precisa_entrar numa transação independente antes de vault.set (:130). A configuração de Tasks participa da mesma transação que substitui o vínculo (:132). O access token só é publicado em :177, depois do commit. |
| Compensação e reinício | app/jobs/google_calendar.py:154 restaura o segredo anterior antes de recuperar o status. Se a restauração e a escrita posterior de diagnóstico falharem, o marcador anterior permanece durável. app/services/time/google_tasks.py:66 recusa esse vínculo antes das consultas de identidade/Tasks, inclusive num runtime novo. |
| Consentimento incremental | app/jobs/google_calendar.py:84 une escopos já concedidos com os extras solicitados. app/routers/time_google_tasks.py:59 acrescenta somente tasks.readonly ao ligar; o conjunto base continua com os dois escopos de leitura de Agenda. A sonda também preservou calendar.app.created já registrado, sem acrescentá-lo por iniciativa de X-6. |
| Consentimento parcial | Sem Tasks concedido, a função fica desligada; não importa sem permissão. Se Tasks for concedido sem calendarlist ou sem uma identidade primary inequívoca, o candidato é recusado antes de alterar cofre, token ativo ou vínculo anterior. |
| Identidade e deduplicação | app/services/time/google_tasks.py:44 exige calendarlist e exatamente uma primary com ID concreto, recusando inclusive o alias primary. Salva SHA-256 do ID, nunca seu valor em claro nos campos novos. A importação revalida o hash (:70) e deduplica por hash da conta + tasklist_id + task_id (:76); o índice único da migração reforça essa regra. |
| Troca de conta | A e B com os mesmos IDs de lista/tarefa produzem origens distintas. Voltar a A não duplica A. Uma mudança inesperada de identidade recusa o lote antes de consultar Tasks. As cópias locais anteriores permanecem, conforme o contrato; a origem de A não é atribuída a B nem usada para sobrescrever suas tarefas. |
| Edição local | app/services/time/google_tasks.py:77 apenas conta uma origem já existente e segue adiante. Não altera título, prazo, planejamento ou estado de cópia local já editada. |
| Importação atômica | core/integrations/google_tasks.py:77 termina paginação e validação antes de devolver o lote. app/services/time/google_tasks.py:74 grava todas as tarefas e o resumo de sucesso na mesma write_tx; app/db.py:62 faz rollback também para BaseException. Falha de página, rede ou SQL não publica lote parcial. |
| Somente tarefas abertas | Parâmetros showCompleted=false, showDeleted=false e showHidden=false; o parser também exclui concluídas, apagadas e ocultas e exige needsAction. Título acima do limite ou prazo inválido recusa o lote. |
| Nenhuma escrita em Tasks | core/integrations/google_tasks.py:41 só faz GET para o host fixo tasks.googleapis.com. Nos cenários executados, as únicas operações externas que não foram GET foram POST de OAuth ao endpoint de token. A revogação do fluxo anterior continua separada da importação. |
| Superfícies públicas e logs | app/services/time/tasks.py:74 expõe apenas source como metadado novo. GoogleTasksStatus não contém identidade nem credencial. O filtro em core/integrations/google_tasks.py:17 cobre URLs de Tasks no HTTPX. Logs capturados em DEBUG e erros não mostraram os valores sintéticos de conta, credenciais, notas ou links. |
| Exportação nova e MCP | task.csv e google_tasks_config.csv preservam o hash e a proveniência necessária, sem conta em claro ou token. Notas e links não são persistidos. A projeção explícita existente do MCP também não devolve os campos externos novos. |
| Borda e rede | Rotas passam pelo middleware existente de Host e proteção das mutações por cabeçalho/origem; GET de status só lê e usa no-store. Cliente de produção mantém trust_env=False, HTTPS fixo, timeout e redirects desativados. IDs de listas são codificados como segmento de caminho. |

A exportação completa preexistente de Agenda continua incluindo calendar_id. O relatório de X-6 registra a autorização expressa do coordenador para manter esse contrato da 2.1; os testes desta revisão conferiram separadamente os campos novos de X-6. Não tratei essa retenção autorizada como achado novo.

## Testes executados

Python da .venv existente, com -B, cache do pytest desligado, traceback curto e basetemp exclusivo fora da worktree, abaixo da pasta de reviews. VIRTUAL_ENV foi apenas atribuído a null, como autorizado. Nenhuma variável de ambiente foi consultada ou listada.

A rodada dos testes existentes executou:

```python
pytest.main([
    "tests/test_google_tasks.py",
    "tests/test_google_tasks_api.py",
    "tests/test_google_api.py::test_reconnect_keeps_one_consistent_account",
    "tests/test_google_api.py::test_failed_client_context_never_publishes_token",
    "-q", "--tb=short", "-p", "no:cacheprovider", "-o", "addopts=",
    "--basetemp=" + str(Path(scratch) / "data"),
])
```

Resultado original, exit 0:

```text
31 passed in 64.20s (0:01:04)
```

Cobriu os 20 casos de X-6 e os 11 casos de reconexão/publicação da 2.1: falha antes/depois do cofre, falta de refresh token, escopo insuficiente, falha do bloqueio inicial, falha do vínculo/commit, compensação, falhas encadeadas e reinício, troca bem-sucedida e recusa da publicação por contexto que falhou.

Acrescentei nove sondas independentes apenas ao módulo de teste em memória, por plugin do pytest:

| Casos | Verificação |
|---|---|
| nolist, primary, absent, many | Candidato B sem calendarlist, com alias primary, sem primary ou com duas primary é recusado; vínculo, estado e token de A permanecem. Nos três casos de identidade inválida na leitura, nenhuma chamada a Tasks acontece. No nolist, a conta anterior A continua importando normalmente com os escopos que já possuía. |
| vault, binding | Falha depois da escrita no cofre ou no INSERT da configuração Tasks compensa e conserva a origem de A. Uma conexão SQLite independente, aberta dentro da escrita do cofre, já observa precisa_entrar confirmado; o access token candidato ainda não foi publicado. Após runtime novo, só A é consultada e nada duplica. |
| chain | Falha ao inserir a configuração Tasks, falha ao restaurar o cofre e falha também no UPDATE de diagnóstico. Depois da recuperação do banco e de criar outro runtime, importar responde 503 com zero chamadas Google; só a tarefa e a configuração de A permanecem. |
| account_keys_and_optional_scopes | Preserva um escopo opcional preexistente e verifica A → B → A com IDs externos iguais: duas origens distintas, sem duplicar na volta a A. |
| new_surfaces_private | Logs em DEBUG, API, MCP e os campos novos da exportação não mostram conta em claro, credenciais, notas ou links. O dump também não contém credenciais, notas ou links; mantém os IDs de Agenda preexistentes conforme a autorização descrita acima. API não expõe os campos externos. Todas as chamadas Tasks são GET. |

A primeira execução terminou com:

```text
1 failed, 8 passed, 14 deselected in 28.17s
```

A falha era da expectativa da sonda nolist: ela exigia bloquear também a conexão anterior A, embora A continuasse válida com calendarlist já concedido. A própria sonda já confirmara que o candidato B fora recusado e que token/vínculo/estado anteriores permaneciam. Corrigi somente essa expectativa no código em memória, exigindo importação bem-sucedida com A e nenhuma duplicação, e repeti só o caso:

```text
1 passed, 22 deselected in 4.18s
```

**Resultado: 40 casos distintos validados (31 existentes + nove sondas).** A falha inicial da sonda foi registrada acima; não houve alteração do produto para fazer teste passar.

## Fontes, limites e estado final

Li o brief e o relatório de X-6; linha X-6 e mapa de fontes de Tempo no plano 05; R02 §4.1 e trechos aplicáveis de modelo/recomendação; 04 §0 e §1; ADR-05 e ADR-06; Task 29, Global Constraints e Review Focus; restrições globais, gate 08 e contrato, inclusive “Se você for revisor”. Li o relatório da 2.1, sua seção de correções e as três revisões 2.1-seguranca, r2 e r3, confrontando o fluxo novo com a proteção aprovada na rodada 3.

Os 21 arquivos do diff correspondem ao brief e às ampliações de escopo registradas no relatório: OAuth/job compartilhados, auxiliares de migração/export/router, subseção Google, origem na lista, contrato gerado e testes. O diff do OpenAPI acrescenta somente quatro rotas de Tasks, GoogleTasksStatus e source em Task; não altera rotas existentes. Não identifiquei dado real, segredo real, dependência nova ou ampliação indevida no diff.

Não executei gate completo, e2e, instalação ou chamada Google real. A aprovação é do código e dos cenários simulados; a configuração do projeto Google e a conferência de consentimento com a conta real continuam com o dono. A sobreposição com V-2 e a renumeração da migração já estão atribuídas ao coordenador no relatório de implementação.

Worktree, índice, HEAD e branches foram preservados. git status --porcelain=v1 permaneceu vazio; branch e HEAD continuaram os informados; git diff --check do intervalo terminou sem erros. Sem commit, merge ou push, conforme o despacho de revisão.

As duas rodadas de sondas e a rodada dos testes existentes usaram exclusivamente httpx.MockTransport, MemoryKeyring e bancos/dados sintéticos das fixtures. Os diretórios exclusivos x6-sec-* foram removidos por TemporaryDirectory; conferência final não encontrou nenhum deles. Temporários preexistentes do autor foram preservados. Nenhum Docker, .env, Extratos, banco real ou cofre real foi aberto.

Skills usadas: orchestration/orca-cli para o despacho, systematic-debugging para conferir a falha da sonda e verification-before-completion para a evidência final. TodoWrite não está exposta nesta sessão; acompanhei em memória as etapas de fontes, inspeção, testes e parecer, uma por vez. O único artefato durável escrito por esta revisão é este relatório.

## Apêndice — sondas reproduzíveis

Executar a partir da worktree revisada. O runner abaixo repete as nove sondas corrigidas sem gravar testes no checkout, com temporários removidos ao sair:

```powershell
$env:VIRTUAL_ENV=$null
@'

from pathlib import Path
from tempfile import TemporaryDirectory
import pytest
source = r'''
from app.jobs.google_calendar import GoogleRuntime
from app.jobs import google_calendar as reviewed_job
from contextlib import contextmanager
from sqlite3 import OperationalError

OPTIONAL = "https://www.googleapis.com/auth/calendar.app.created"

def review_provider(client):
    state = {"candidate": "a", "identity": "valid", "calls": [], "optional": False}
    def handler(request):
        state["calls"].append(request)
        if request.url.path == "/token":
            form = parse_qs(request.content.decode())
            account = (form["refresh_token"][0].rsplit("-", 1)[1]
                       if form["grant_type"] == ["refresh_token"] else state["candidate"])
            scopes = [EVENTS_SCOPE, LIST_SCOPE, SCOPE]
            if state["optional"]:
                scopes.append(OPTIONAL)
            if state["identity"] == "nolist":
                scopes.remove(LIST_SCOPE)
            return httpx.Response(200, json={
                "access_token": "synthetic-access-" + account,
                "refresh_token": "synthetic-refresh-" + account,
                "expires_in": 3600, "scope": " ".join(scopes)})
        account = request.headers.get("Authorization", "").rsplit("-", 1)[-1]
        if request.url.host == "tasks.googleapis.com":
            assert request.method == "GET"
            if request.url.path.endswith("/@me/lists"):
                return httpx.Response(200, json={"items": [{"id": "synthetic-list"}]})
            return httpx.Response(200, json={"items": [{
                "id": "synthetic-task", "title": "Synthetic task", "status": "needsAction",
                "notes": "synthetic-private-note", "links": [{"link": "synthetic-private-link"}]}]})
        if request.url.path.endswith("calendarList"):
            identity = state["identity"]
            rows = [{"id": "synthetic-account-" + account + "@example.invalid", "primary": True}]
            if identity == "primary":
                rows[0]["id"] = "primary"
            elif identity == "absent":
                rows[0]["primary"] = False
            elif identity == "many":
                rows.append({"id": "synthetic-other@example.invalid", "primary": True})
            return httpx.Response(200, json={"items": rows, "nextSyncToken": "synthetic-list-cursor"})
        return httpx.Response(200, json={"items": [], "nextSyncToken": "synthetic-events-cursor"})
    client.app.state.google_client_factory = lambda: httpx.Client(
        transport=httpx.MockTransport(handler), trust_env=False)
    return state

@pytest.mark.parametrize("mode", ["nolist", "primary", "absent", "many"],
                         ids=["nolist", "primary", "absent", "many"])
def test_review_identity_rejects_before_publication(client, db_path, google, mode):
    state = review_provider(client)
    connect(client)
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 200
    runtime = client.app.state.google
    old = (runtime.access_token, runtime.vault.get("google.refresh_token"))
    before = client.get(BASE + "/status").json()
    with closing(get_conn(db_path)) as conn:
        binding = tuple(conn.execute("SELECT * FROM google_tasks_config").fetchone())
    state.update(candidate="b", identity=mode)
    assert enable(client)[1] is False
    assert (runtime.access_token, runtime.vault.get("google.refresh_token")) == old
    assert client.get(BASE + "/status").json() == before
    with closing(get_conn(db_path)) as conn:
        assert tuple(conn.execute("SELECT * FROM google_tasks_config").fetchone()) == binding
    state["calls"].clear()
    result = client.post(BASE + "/import", headers=HEADERS)
    if mode == "nolist":
        assert result.status_code == 200
        assert result.json()["new_count"] == 0
        assert all(r.headers.get("Authorization") == "Bearer synthetic-access-a"
                   for r in state["calls"] if r.method == "GET")
    else:
        assert result.status_code == 503
        assert not any(r.url.host == "tasks.googleapis.com" for r in state["calls"])

@pytest.mark.parametrize("mode", ["vault_after", "binding", "chain"],
                         ids=["vault", "binding", "chain"])
def test_review_tasks_binding_restart(client, db_path, google, monkeypatch, mode):
    state = review_provider(client)
    connect(client)
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).status_code == 200
    runtime = client.app.state.google
    original_set = runtime.vault.set
    old_access = runtime.access_token
    observations = []
    def save(name, value):
        if value == "synthetic-refresh-b":
            with closing(get_conn(db_path)) as conn:
                observations.append(conn.execute("SELECT status FROM calendar_connection").fetchone()[0])
                assert conn.execute("SELECT account_key FROM google_tasks_config").fetchone()[0] == hashlib.sha256(b"synthetic-account-a@example.invalid").hexdigest()
            assert runtime.access_token == old_access
            original_set(name, value)
            if mode == "vault_after":
                raise RuntimeError("synthetic vault after write")
            return
        if value == "synthetic-refresh-a" and mode == "chain":
            with closing(get_conn(db_path)) as conn:
                conn.execute("CREATE TRIGGER review_mark BEFORE UPDATE ON calendar_connection BEGIN SELECT RAISE(ABORT,'synthetic failure'); END")
                conn.commit()
            raise RuntimeError("synthetic restore failure")
        original_set(name, value)
    if mode in ("binding", "chain"):
        with closing(get_conn(db_path)) as conn:
            conn.execute("CREATE TRIGGER review_binding BEFORE INSERT ON google_tasks_config BEGIN SELECT RAISE(ABORT,'synthetic failure'); END")
            conn.commit()
    state["candidate"] = "b"
    with monkeypatch.context() as fault:
        fault.setattr(runtime.vault, "set", save)
        assert enable(client)[1] is False
    assert observations == ["precisa_entrar"]
    with closing(get_conn(db_path)) as conn:
        assert conn.execute("SELECT account_key FROM google_tasks_config").fetchone()[0] == hashlib.sha256(b"synthetic-account-a@example.invalid").hexdigest()
        assert conn.execute("SELECT COUNT(*) FROM task").fetchone()[0] == 1
        if mode in ("binding", "chain"):
            conn.execute("DROP TRIGGER review_binding")
        if mode == "chain":
            assert conn.execute("SELECT status FROM calendar_connection").fetchone()[0] == "precisa_entrar"
            conn.execute("DROP TRIGGER review_mark")
        conn.commit()
    state["calls"].clear()
    with monkeypatch.context() as resumed:
        resumed.setattr(client.app.state, "google", GoogleRuntime(client.app))
        result = client.post(BASE + "/import", headers=HEADERS)
    if mode == "chain":
        assert result.status_code == 503
        assert state["calls"] == []
    else:
        assert result.status_code == 200
        assert result.json()["new_count"] == 0
        assert all(r.headers.get("Authorization") == "Bearer synthetic-access-a"
                   for r in state["calls"] if r.method == "GET")

def test_review_account_keys_and_optional_scopes(client, db_path, google):
    state = review_provider(client)
    connect(client)
    state["optional"] = True
    with closing(get_conn(db_path)) as conn:
        scopes = json.loads(conn.execute("SELECT scopes FROM calendar_connection").fetchone()[0])
        conn.execute("UPDATE calendar_connection SET scopes=?", (json.dumps(scopes + [OPTIONAL]),))
        conn.commit()
    query, ok = enable(client)
    assert ok and set(query["scope"][0].split()) == {EVENTS_SCOPE, LIST_SCOPE, SCOPE, OPTIONAL}
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 1
    state["candidate"] = "b"
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 1
    with closing(get_conn(db_path)) as conn:
        assert {r[0] for r in conn.execute("SELECT external_account FROM task")} == {
            hashlib.sha256(b"synthetic-account-a@example.invalid").hexdigest(),
            hashlib.sha256(b"synthetic-account-b@example.invalid").hexdigest()}
    state["candidate"] = "a"
    assert enable(client)[1]
    assert client.post(BASE + "/import", headers=HEADERS).json()["new_count"] == 0

def test_review_new_surfaces_private(client, db_path, google, caplog):
    import logging
    from app.services.money.exports import export_data
    from mcp_server import queries
    state = review_provider(client)
    with caplog.at_level(logging.DEBUG):
        connect(client)
        assert enable(client)[1]
        assert client.post(BASE + "/import", headers=HEADERS).status_code == 200
    responses = client.get(BASE + "/status").text + client.get("/api/time/tasks").text
    task = client.get("/api/time/tasks").json()["items"][0]
    assert task["source"] == "google_tasks"
    assert not ({"external_account", "external_list_id", "external_id"} & task.keys())
    with closing(get_conn(db_path)) as conn:
        mcp = json.dumps(queries.tasks(conn, None))
        dump = "\n".join(conn.iterdump())
        with ZipFile(io.BytesIO(export_data(conn, "csv"))) as archive:
            exported = archive.read("task.csv").decode("utf-8-sig") + archive.read("google_tasks_config.csv").decode("utf-8-sig")
    for private in ("synthetic-account-a@example.invalid", "synthetic-access", "synthetic-refresh",
                    "synthetic-private-note", "synthetic-private-link"):
        assert private not in responses + exported + mcp + caplog.text
    for private in ("synthetic-access", "synthetic-refresh", "synthetic-private-note", "synthetic-private-link"):
        assert private not in dump
    assert all(r.method == "GET" or r.url.path == "/token" for r in state["calls"])

'''
class ReviewPlugin:
    def pytest_configure(self, config):
        import tests.test_google_tasks_api as target
        exec(compile(source, '<x6-security-probes>', 'exec'), target.__dict__)
root = Path('C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reviews')
with TemporaryDirectory(prefix='x6-sec-probes-', dir=root) as scratch:
    result = pytest.main(['tests/test_google_tasks_api.py', '-k', 'review_', '-q',
        '--tb=short', '-p', 'no:cacheprovider', '-o', 'addopts=',
        '--basetemp=' + str(Path(scratch) / 'data')], plugins=[ReviewPlugin()])
raise SystemExit(result)

'@ | & ./.venv/Scripts/python.exe -B -
```

