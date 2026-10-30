# Revisão de segurança — WP V-2

**Parecer: NÃO APROVADO. Critical: 0. Important: 4. Minor: 0.**

- Data: 29/10/2026.
- Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-2-blocos-agenda`.
- Branch: `wp/V-2-blocos-agenda`.
- HEAD revisado: `11f3d4b1803ecaf70408eea908ce1feda588eb80`.
- Base: `4500d27d124ed63890c7b49143e7133f9bedbeda`.
- Diff: `git diff 4500d27d124ed63890c7b49143e7133f9bedbeda..HEAD`.

## Important — I1: o ID salvo permite redirecionar criação, edição e exclusão

**Local principal: `app/services/time/blocks.py:70` e `:75`. Relacionados: `core/integrations/google_calendar.py:253` e `app/migrations/pending/time_blocks.sql:8`.**

`_calendar()` aceita qualquer ID não nulo salvo em `block_calendar.calendar_id` e o atribui ao cliente. O cliente apenas recusa ID vazio e o literal `primary`; não verifica se o destino corresponde à agenda criada para aquele vínculo. A restrição SQL também só impede o literal `primary`. A recusa de `calendar_id` no corpo da API e o teste da agenda homônima não cobrem a troca do campo persistido exigida pelo despacho.

**Cenário reproduzido:** ligar, criar um bloco na agenda própria e substituir somente o ID salvo por `other-app-created@example.invalid`, representando outra agenda secundária acessível ao mesmo grant. Sem nova autorização nem criação de agenda, editar o bloco, criar outro UUID e apagar o primeiro envia respectivamente PUT, POST e DELETE para esse outro destino. As três operações retornam sucesso no provedor sintético. O resultado é igual com o runtime atual e após criar outro GoogleRuntime sobre o mesmo banco/cofre.

**Impacto:** a fronteira de escrita depende integralmente de um campo substituível. O escopo do Google limita quais agendas o provedor aceita; o app não garante a identidade da agenda específica apresentada à pessoa. A sonda comprova o envio das mutações e a ausência da verificação local, com outra agenda sintética autorizável pelo mesmo grant; não foi usado um Google real.

**Correção sugerida:** guardar uma comprovação protegida da criação e da associação ao vínculo, independente do campo de ID que pode ser trocado, e conferir a correspondência antes de toda mutação. Divergência precisa bloquear a escrita antes da chamada externa. Nome da agenda e papel owner não comprovam essa origem.

**Regressão:** trocar somente o ID salvo, inclusive após reinício, e exigir zero POST/PUT/DELETE de eventos para o destino divergente. Cobrir criação, edição e exclusão; manter o cenário normal e a troca legítima de conta.

## Important — I2: falha ao desconectar conserva escrita e sincronização liberadas

**Local principal: `app/routers/time_calendar.py:149` e `:153`. Relacionados: `app/services/time/blocks.py:46` e `app/jobs/google_calendar.py:214`.**

A desconexão chama a revogação antes de bloquear o vínculo. Se ela falha, sai pelo 503 sem mudar `enabled`, `revocation_pending`, o status durável ou a sessão em memória. O bloqueio preventivo implementado para desligar blocos não foi aplicado à desconexão com escrita ligada.

**Cenário reproduzido:** conectar e ligar blocos, salvar um bloco e fazer `/revoke` responder 503. DELETE da conexão retorna 503, mas o banco continua com `enabled=1`, `revocation_pending=0` e status diferente de `precisa_entrar`. Um POST de sincronização retorna 200 e o PUT seguinte altera o bloco no provedor sintético. Criar outro runtime não corrige o estado: sincronização e escrita continuam funcionando após reinício, sem novo consentimento.

**Impacto:** depois de uma tentativa de retirar acesso que falhou na revogação, o app ainda usa o grant de escrita. Isso viola o foco explícito de manter escrita bloqueada em todos os caminhos de falha de revogação.

**Correção sugerida:** confirmar o bloqueio durável e a intenção de desconectar antes da primeira chamada externa, sob a mesma exclusão das mutações; limpar/bloquear a sessão em memória. Conservar a credencial necessária para repetir uma revogação pendente. A recuperação dessa intenção deve concluir a desconexão, sem iniciar consentimento de leitura ou retomar sincronização automaticamente.

**Regressão:** com blocos ligados, falhar a revogação da desconexão e exigir zero chamadas de leitura/escrita posteriores, tanto no runtime atual quanto em outro. Depois repetir a desconexão com sucesso e confirmar ausência de vínculo, token e reabertura automática.

## Important — I3: HTTP 400 de revogação é tratado como confirmação

**Local principal: `core/integrations/google_calendar.py:283`. Relacionados: `app/jobs/google_calendar.py:92`, `:94` e `app/routers/time_calendar.py:152`.**

`revoke()` aceita qualquer HTTP 400 como sucesso, sem analisar o erro. Esse comportamento já existia na 2.1 e agora sustenta a remoção efetiva do escopo de escrita no novo fluxo de desligamento. A documentação oficial define 200 como revogação processada e 400 como erro acompanhado de código. [Google OAuth para apps desktop — Token revocation](https://developers.google.com/identity/protocols/oauth2/native-app#tokenrevoke).

**Cenários reproduzidos, com resposta sintética `400 {"error":"invalid_request"}`:**

1. Desligar devolve 200 e uma URL de consentimento só de leitura; o marcador `revocation_pending` vira falso. Cancelar esse login e começar outro não repete a revogação. O app perdeu a indicação de que ainda precisa remover o grant.
2. Desconectar devolve 200, remove o vínculo e apaga a credencial usada para revogar, embora a resposta recebida fosse erro.

**Impacto:** não há confirmação de que o escopo saiu de fato no Google. O bloqueio local do desligamento funciona nesse caso, mas o grant remoto pode continuar válido e a recuperação é encerrada indevidamente. O segundo cenário também descarta o meio de repetir a revogação.

**Correção sugerida:** aceitar sucesso confirmado pelo protocolo e propagar os erros de revogação; um 400 genérico não confirma retirada do acesso. Manter bloqueio, credencial e pendência até conseguir revogar ou estabelecer de forma verificável que o grant já foi invalidado.

**Regressão:** cobrir 400 com código de erro em desligar e desconectar. Exigir erro seguro, escrita bloqueada, pendência durável e nova tentativa real da revogação; só limpar a pendência/credencial após confirmação.

## Important — I4: pedido de ligar em andamento sobrevive à desconexão concluída

**Local principal: `app/jobs/google_calendar.py:81`, `:84` e `:109`. Relacionados: `app/routers/time_blocks.py:29`, `:34` e `app/routers/time_calendar.py:148`.**

`begin()` fecha o fluxo anterior antes de adquirir o lock. Enquanto esse fechamento está em andamento, outra requisição pode desconectar e incrementar `revision`. Quando a primeira requisição consegue o lock, ela cria outra revisão e um novo OAuth sem conferir se a ação que a iniciou foi invalidada. A checagem de conexão de `/blocks/enable` aconteceu antes dessa janela.

**Cenário reproduzido com barreiras, sem espera arbitrária:**

1. Com blocos ligados, iniciar POST de ligar novamente e pausar sua primeira chamada a `old.close()`, após a leitura da conexão.
2. Em outra requisição, concluir DELETE da conexão com 200; a resposta confirma `connected=false`.
3. Liberar o fechamento pausado. O POST antigo retorna 200 com um novo fluxo de escrita, criado depois da desconexão.
4. Concluir o consentimento daquele pedido iniciado antes de desconectar. O callback é aceito, o vínculo reaparece, `enabled=true`, a sincronização funciona e um PUT cria um bloco.

**Impacto:** uma ação anterior à desconexão pode reconectar e liberar escrita. A reprodução depende da conclusão do consentimento pendente; não houve reconexão sem callback. O teste sequencial de callback antigo passa, pois ele não cobre a criação tardia de um novo fluxo por uma requisição já em andamento.

**Correção sugerida:** associar o início de autorização à geração/intenção vigente antes de fechar o listener e revalidá-la sob o lock antes de publicar o novo fluxo. Desconectar ou desligar deve invalidar também os pedidos que ainda não instalaram o OAuth. Preservar o fechamento fora do lock para evitar a inversão de locks que o autor já tratou.

**Regressão:** intercalar ligar/fechamento/desconectar com barreiras e exigir que o pedido anterior seja recusado e não possa recriar vínculo ou escrita. Cobrir também desligar concorrente com um início de autorização.

## Verificações e evidência

**94 casos passaram: 83 existentes e 11 sondas independentes.** Os asserts das sondas de defeito confirmam o comportamento incorreto observado; passar nesses asserts não significa aprovação.

Comando efetivo da rodada principal, pelo Python da própria worktree:

```text
.venv/Scripts/python.exe -B -
pytest.main([
  "tests/test_time_blocks.py",
  "tests/test_google_blocks_client.py",
  "tests/test_google_api.py",
  "tests/test_google_client.py",
  "tests/test_google_oauth.py",
  "tests/test_google_calendar.py",
  "-q", "-s", "--tb=short", "-p", "no:cacheprovider",
  "-o", "addopts=", "--basetemp=<temporário exclusivo fora da worktree>"
], plugins=[ReviewPlugin()])
```

Saídas relevantes:

```text
saved_id=live: writes_to_other_calendar=3 ownership_check=False
saved_id=restart: writes_to_other_calendar=3 ownership_check=False
disconnect_failure=live: durable_block=False sync_allowed=True write_allowed=True
disconnect_failure=restart: durable_block=False sync_allowed=True write_allowed=True
revocation_400=disable: error_reported_as_success=True pending_cleared=True next_login_retries_revocation=False
revocation_400=disconnect: error_reported_as_success=True revocation_credential_discarded=True
enable_failure=vault: candidate_not_published=True previous_session_preserved=True writing_blocked=True
enable_failure=db: candidate_not_published=True previous_session_preserved=True writing_blocked=True
enable_failure=mark: candidate_not_published=True previous_session_preserved=True writing_blocked=True
disconnect_success: stale_callback_rejected=True restart_network_calls=0 writing_blocked=True
93 passed in 215.98s (0:03:35)
```

Sonda adicional, com seleção `-k security_pending_enable`:

```text
disconnect_race: pending_enable_started_before_disconnect=True disconnect_success=True stale_consent_accepted=True sync_resumed=True writing_enabled=True
1 passed, 20 deselected in 3.12s
```

A primeira versão da instrumentação dessa corrida esperava o nome da thread que chamou o TestClient, mas a rota síncrona executa em outra thread. Parou em `synthetic entry timeout` (`1 failed, 20 deselected in 29.75s`), sem chegar à intercalação pretendida. A sonda final usa a primeira entrada em `close()` como barreira; o resultado acima foi confirmado sem alterar o produto.

`git diff --check 4500d27d124ed63890c7b49143e7133f9bedbeda..HEAD` terminou sem achados. `git status --porcelain=v1` permaneceu vazio e HEAD permaneceu o informado antes e depois das execuções.

## Controles preservados

- A solicitação normal usa somente os dois escopos de leitura; ligar acrescenta `calendar.app.created` no mesmo PKCE. Consentimento parcial mantém leitura com blocos desligados. Callbacks anteriores já instalados são invalidados por state/revision.
- A troca candidata continua em `client(publish=False)`. O marcador durável antecede a gravação no cofre; o vínculo/cache e o novo estado de blocos são substituídos em uma transação. O access token só é publicado após esse commit. Os testes herdados da 2.1 e as três novas falhas de ativação passaram, incluindo falha no INSERT de `block_calendar`.
- Desligar confirma `enabled=0`, revogação pendente, retirada do escopo local e `precisa_entrar` antes da rede. Os testes de 503, cancelamento e reinício mantêm escrita bloqueada e cache legível. I3 trata da confirmação remota e I4 da concorrência.
- Desconectar após desligar, cancelar o consentimento ou falhar a revogação do desligamento funciona nos testes existentes. A desconexão sequencial bem-sucedida rejeita callback antigo e o novo runtime não faz chamadas externas. I2 e I4 são as lacunas demonstradas.
- Não há exclusão remota de agenda/blocos ao desligar ou desconectar. A exclusão explícita de um bloco usa o destino selecionado pelo serviço, sujeito ao I1.
- A API recusa campos extras de destino/evento, exige UUID e horário com fuso, e usa título da meta local. GETs de domínio leem o cache; mutações passam pela proteção local existente.
- Não identifiquei segredo real, dado real ou novo log de payload sensível no diff. Os testes DEBUG de cliente, banco, exportação, respostas e MCP passaram; os valores sintéticos de token, Client ID, Client Secret e IDs Google verificados não apareceram nos logs capturados. Os destinos externos são fixos, com redirects desativados.

## Fontes, escopo e isolamento

Lidos o brief e o relatório V-2; a linha V-2 e o mapa de fontes do plano 05; 04 §0 e §1, com foco em §1.1, §1.3, §1.4 e §1.10; 01 F-42 e Princípio 3; 06 decisão 8; Task 29, Global Constraints e Review Focus do plano de orquestração; as restrições globais e o contrato, inclusive “Se você for revisor”; o relatório da 2.1, suas correções e as três revisões de segurança. As decisões explícitas do despacho prevaleceram para revogação integral, bloqueio durável, nova leitura e desconexão em qualquer estado. A consulta à documentação pública do Google foi somente leitura; todos os testes de provedores foram simulados.

Os 18 arquivos do diff correspondem ao escopo do WP, auxiliares previstos e ampliações para OAuth/job/desconexão registradas no relatório do autor. Não reabri as mensagens de autorização citadas pelo autor. Sem dependência nova. A numeração final da migração fica com o integrador. Arrastar tarefas permanece fora.

Usei `orchestration` e `orca-cli` para o fluxo do worker, e `systematic-debugging`/`verification-before-completion` para investigação e conferência. TodoWrite não está exposto nesta sessão; leitura, inspeção, reproduções e parecer foram acompanhados em memória e concluídos.

Nenhum arquivo da worktree, índice, HEAD ou branch foi alterado. Não houve commit, integração, instalação de dependências, gate completo, e2e ou Docker. Não consultei nem listei variáveis de ambiente; apenas limpei VIRTUAL_ENV por atribuição, conforme autorizado. Nenhum .env, Extratos, banco real, pasta do Gadgetbridge ou cofre real foi aberto.

As sondas foram inseridas somente no módulo de testes em memória por um plugin, com `httpx.MockTransport`, MemoryKeyring e fixtures SQLite sintéticas do projeto. Bytecode e cache do pytest ficaram desativados; o mkdir de `tmp/` no carregamento do conftest foi suprimido exclusivamente para esse caminho, evitando criar arquivos na worktree. Os basetemps exclusivos abaixo do diretório de reviews foram removidos por TemporaryDirectory. A conferência final encontrou `tmp/` vazio na worktree, que foi preservado e não foi usado como basetemp. O teste existente do listener usa apenas loopback; as reproduções chamam complete() diretamente e não usam requisições por socket.

A única entrega persistente desta revisão é este relatório. A correção dos quatro important e seus testes de regressão ficam com o autor/coordenador; a conferência da conta real continua com o dono.

## Reprodução dos quatro achados

Execute na worktree revisada. O comando abaixo insere sete casos no módulo em memória: dois de ID trocado, dois de desconexão malsucedida, dois de HTTP 400 e um da corrida. Os asserts demonstram o comportamento atual e devem ser invertidos nas regressões das correções.

```powershell
$env:VIRTUAL_ENV=$null
@'
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch
import pytest

source = r'''
from app.jobs.google_calendar import GoogleRuntime

@pytest.mark.parametrize("restart", [False, True], ids=["live", "restart"])
def test_security_saved_id_redirects_writes(client, remote, db_path, monkeypatch, restart):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    with closing(get_conn(db_path)) as conn:
        conn.execute("UPDATE block_calendar SET calendar_id='other-app-created@example.invalid'")
        conn.commit()
    original_factory = client.app.state.google_client_factory
    altered_writes = []
    def handler(request):
        if request.method in ("POST", "PUT", "DELETE") and "/events" in request.url.path:
            altered_writes.append((request.method, request.url.path))
            return httpx.Response(204 if request.method == "DELETE" else 200, json={} if request.method != "DELETE" else None)
        with original_factory() as http:
            return http.send(request)
    monkeypatch.setattr(client.app.state, "google_client_factory", lambda: httpx.Client(transport=httpx.MockTransport(handler), trust_env=False))
    with monkeypatch.context() as phase:
        if restart:
            phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
        new_block = "22345678-1234-4234-8234-123456789abc"
        assert client.put(f"/api/time/blocks/{new_block}", headers=HEADERS, json=BODY).status_code == 200
        assert client.delete(f"/api/time/blocks/{BLOCK}", headers=HEADERS).status_code == 204
    assert [method for method, path in altered_writes] == ["PUT", "POST", "DELETE"]
    assert all("/calendars/other-app-created@example.invalid/events" in path for method, path in altered_writes)
    print("saved_id=" + ("restart" if restart else "live") + ": writes_to_other_calendar=3 ownership_check=False")

@pytest.mark.parametrize("restart", [False, True], ids=["live", "restart"])
def test_security_failed_disconnect_still_writes(client, remote, db_path, monkeypatch, restart):
    enable(client, remote)
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    remote["revoke_failure"] = True
    assert client.delete("/api/time/calendar/connection", headers=HEADERS).status_code == 503
    with closing(get_conn(db_path)) as conn:
        row = conn.execute("SELECT b.enabled,b.revocation_pending,c.status FROM block_calendar b JOIN calendar_connection c ON c.id=b.connection_id").fetchone()
        assert row["enabled"] == 1 and row["revocation_pending"] == 0 and row["status"] != "precisa_entrar"
    remote["calls"].clear()
    with monkeypatch.context() as phase:
        if restart:
            phase.setattr(client.app.state, "google", GoogleRuntime(client.app))
        assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200
        assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    assert any(request.method == "PUT" and "/events/" in request.url.path for request in remote["calls"])
    print("disconnect_failure=" + ("restart" if restart else "live") + ": durable_block=False sync_allowed=True write_allowed=True")

@pytest.mark.parametrize("action", ["disable", "disconnect"], ids=["disable", "disconnect"])
def test_security_revocation_400_is_success(client, remote, db_path, monkeypatch, action):
    enable(client, remote)
    original_factory = client.app.state.google_client_factory
    revocations = []
    def handler(request):
        if request.url.path == "/revoke":
            revocations.append(True)
            return httpx.Response(400, json={"error": "invalid_request"})
        with original_factory() as http:
            return http.send(request)
    monkeypatch.setattr(client.app.state, "google_client_factory", lambda: httpx.Client(transport=httpx.MockTransport(handler), trust_env=False))
    response = (client.post("/api/time/blocks/disable", headers=HEADERS) if action == "disable"
                else client.delete("/api/time/calendar/connection", headers=HEADERS))
    assert response.status_code == 200
    assert len(revocations) == 1
    if action == "disable":
        status = client.get("/api/time/blocks/status").json()
        assert status["enabled"] is False and status["revocation_pending"] is False
        client.app.state.google_oauth.close()
        assert client.post("/api/time/calendar/connect", headers=HEADERS).status_code == 200
        assert len(revocations) == 1
        print("revocation_400=disable: error_reported_as_success=True pending_cleared=True next_login_retries_revocation=False")
    else:
        assert response.json()["connected"] is False
        assert client.app.state.google.vault.get("google.refresh_token") is None
        print("revocation_400=disconnect: error_reported_as_success=True revocation_credential_discarded=True")



import threading

def test_security_pending_enable_survives_disconnect(client, remote, monkeypatch):
    enable(client, remote)
    old_flow = client.app.state.google_oauth
    original_close = old_flow.close
    entered = threading.Event()
    released = threading.Event()
    responses = []
    failures = []
    def paused_close():
        if not entered.is_set():
            entered.set()
            assert released.wait(15), "synthetic release timeout"
        original_close()
    monkeypatch.setattr(old_flow, "close", paused_close)
    def pending_request():
        try:
            responses.append(client.post("/api/time/blocks/enable", headers=HEADERS))
        except BaseException as error:
            failures.append(error)
    worker = threading.Thread(target=pending_request, name="synthetic-pending-enable")
    worker.start()
    try:
        assert entered.wait(15), "synthetic entry timeout"
        disconnected = client.delete("/api/time/calendar/connection", headers=HEADERS)
        assert disconnected.status_code == 200
        assert disconnected.json()["connected"] is False
    finally:
        released.set()
        worker.join(15)
    assert not worker.is_alive() and not failures
    assert len(responses) == 1
    assert responses[0].status_code == 200
    finish(client, responses[0])
    assert client.get("/api/time/calendar/status").json()["connected"] is True
    assert client.get("/api/time/blocks/status").json()["enabled"] is True
    remote["calls"].clear()
    assert client.post("/api/time/calendar/sync", headers=HEADERS).status_code == 200
    assert client.put(f"/api/time/blocks/{BLOCK}", headers=HEADERS, json=BODY).status_code == 200
    assert any(request.method == "GET" for request in remote["calls"])
    assert any(request.method == "POST" and "/events" in request.url.path for request in remote["calls"])
    print("disconnect_race: pending_enable_started_before_disconnect=True disconnect_success=True stale_consent_accepted=True sync_resumed=True writing_enabled=True")

'''
class ReviewPlugin:
    def pytest_configure(self, config):
        import tests.test_time_blocks as target
        exec(compile(source, '<V-2-security-probes>', 'exec'), target.__dict__)

repo_tmp = (Path.cwd() / 'tmp').resolve()
original_mkdir = Path.mkdir
def mkdir_without_worktree_tmp(self, *args, **kwargs):
    if self.resolve() == repo_tmp:
        return None
    return original_mkdir(self, *args, **kwargs)

root = Path('C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reviews').resolve()
with TemporaryDirectory(prefix='V-2-security-', dir=root) as temporary:
    assert Path(temporary).resolve().is_relative_to(root)
    with patch.object(Path, 'mkdir', mkdir_without_worktree_tmp):
        result = pytest.main([
            'tests/test_time_blocks.py', '-k', 'security_',
            '-q', '-s', '--tb=short', '-p', 'no:cacheprovider',
            '-o', 'addopts=', '--basetemp=' + str(Path(temporary) / 'cases')
        ], plugins=[ReviewPlugin()])
raise SystemExit(result)
'@ | & ./.venv/Scripts/python.exe -B -
```

