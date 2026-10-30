# Revisão de segurança — V-2: merge do main

**Parecer: APROVADO. Critical: 0. Important: 0. Minor: 0.**

- Data: 30/10/2026, America/Sao_Paulo.
- Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-2-blocos-agenda`.
- Branch: `wp/V-2-blocos-agenda`.
- HEAD revisado: `13e500ecf658b7bb6f5a4a6878b932594f17dfb6`.
- Base aprovada da V-2: `4bb04b6`; main integrado: `62f5906`.
- Diffs: `git diff 4bb04b6 13e500e -- app/ core/` e `git diff 62f5906 13e500e -- app/ core/`.

Não encontrei critical, important ou minor nos diffs e cenários conferidos. A combinação de Tasks e blocos conserva os controles de identidade, persistência, revogação e destino de escrita das revisões anteriores.

## Verificações solicitadas

| Controle | Evidência e resultado |
|---|---|
| União dos escopos, inclusive com extras explícitos | `app/jobs/google_calendar.py:126`, `:130`, `:143` e `:334` combinam os extras permitidos já concedidos, os solicitados e Tasks quando sua configuração está ligada. `app/oauth.py:92` elimina duplicatas também no conjunto final. Os testes novos do merge e três sondas independentes conferiram extras explícitos, extras repetidos e chamada direta de `start`, incluindo duplicação dos escopos base. |
| Desligar blocos revoga o grant inteiro | `app/services/time/blocks.py:132` confirma `enabled=0`, `revocation_pending=1`, remoção de `calendar.app.created` e `precisa_entrar` antes de `begin`. `app/jobs/google_calendar.py:110` conclui a revogação antes de publicar outro OAuth. `core/integrations/google_calendar.py:335` envia o refresh token inteiro ao endpoint fixo; só 200 confirma a operação. |
| Novo consentimento conserva Tasks sem recuperar escrita | Com Tasks ligado, o pedido posterior contém os dois escopos de leitura de Agenda e `tasks.readonly`, sem `calendar.app.created`. Importação, sincronização e escrita ficam bloqueadas durante a pendência, inclusive após reinício. As regressões cobriram sucesso e 503; três sondas acrescentaram 204, 302 e 400 com ambas as funções ligadas. Após recuperar a revogação com 200, devolver escrita não solicitada ainda fez o callback falhar. Outro consentimento apenas com leitura e Tasks recuperou a importação sem habilitar blocos. |
| Ligar Tasks preserva escrita já concedida | `app/routers/time_google_tasks.py:59` passa Tasks como extra; a união em `begin` conserva `calendar.app.created`. O teste do merge confirmou os quatro escopos sem repetição, as duas funções habilitadas e escrita funcional na agenda própria. |
| Troca A → B → A com ambas as funções | `app/jobs/google_calendar.py:241`, `:244`, `:257`, `:268` e `:277` preservam destino/blocos somente para a mesma identidade e resumo de Tasks somente para o mesmo hash. Outra conta provoca cascata do vínculo anterior e recebe outra marca de agenda. Além do teste do merge, uma sonda preencheu explicitamente o cache antes de cada troca: o cache não vazio e os blocos anteriores desapareceram, o destino ficou sem agenda até nova criação, o resumo voltou a zero e as cópias locais de Tasks conservaram sua origem. Após outro runtime, renovação e GETs usaram exclusivamente as credenciais da conta atual; IDs iguais de lista/tarefa não misturaram origens nem duplicaram A na volta. |

## Garantias herdadas

**Candidato isolado.** `app/jobs/google_calendar.py:151` cria outro cliente com `refresh_token=""` em `:158`. Escopos e refresh são conferidos em `:164`; identidade de blocos em `:177` e de Tasks em `:188`. O refresh anterior só é capturado do cliente configurado em `:217`, para compensação. Cinco sondas com as duas funções ligadas recusaram 401 na primeira consulta, 401/403 na segunda consulta de identidade, 401 numa página posterior e ausência do escopo de lista. Não houve renovação com a credencial antiga, gravação do candidato no cofre ou publicação de seu access token. Vínculos, cache preenchido, agenda, marca, blocos, origens e resumo anteriores foram preservados; o diagnóstico de Tasks pode registrar seu código seguro de erro, como no X-6. Outro runtime continuou importando e escrevendo pela conta anterior.

**Persistência antes da publicação.** O bloqueio `precisa_entrar` é confirmado em transação própria em `app/jobs/google_calendar.py:223`, antes do cofre em `:232`. A substituição dos vínculos de Agenda, blocos e Tasks pertence à transação de `:234`; a publicação do access token só ocorre em `:318`. `app/db.py:66` mantém rollback também para `BaseException`. Dez sondas combinaram mesma/outra conta com falha do cofre antes da escrita, depois da escrita, INSERT de Tasks, commit da transação conjunta e uma cadeia de falhas de INSERT, restauração do cofre e diagnóstico no banco. Uma conexão SQLite independente observou o bloqueio já confirmado dentro da chamada ao cofre, enquanto a sessão publicada e o cache ainda eram os anteriores.

Os dez cenários conservaram o conjunto anterior ou seu bloqueio, conforme a falha: nos oito casos recuperáveis, as tabelas examinadas, cofre e sessão anteriores foram restaurados, e outro runtime continuou funcional. Nos dois casos de falhas encadeadas, o marcador durável permaneceu após a recuperação do banco e novo runtime; importação, sincronização e escrita foram recusadas com zero chamadas Google. O vínculo, o cache e as origens anteriores não foram atribuídos ao candidato. A suíte herdada também passou nos limites de falha de publicação e reconexão da 2.1.

**Escrita na agenda confirmada.** `app/services/time/blocks.py:64` conserva marca independente e reconciliação da criação incerta. `core/integrations/google_calendar.py:242`, `:250`, `:307` e `:324` exigem correspondência de ID e marca antes de cada mutação, repetindo a verificação após 401 e antes do PUT que sucede 409. Três sondas com Tasks ligado adulteraram somente o destino salvo para o ID concreto da principal, reiniciaram o runtime e tentaram criar, editar ou apagar: todas responderam 503, sem mutação remota de eventos e sem mudar os blocos locais. As regressões herdadas de metadados, marca, criação incerta e repetição também passaram.

**Revogação e concorrência.** O protocolo durável de desconexão em `app/routers/time_calendar.py:148` e `app/jobs/google_calendar.py:82` foi preservado. Também permanecem captura/revalidação da revisão e fechamento do listener fora do lock em `app/routers/time_blocks.py:29` e `app/jobs/google_calendar.py:98`. Os testes herdados de revogação falha, reinício, cofre e invalidação do consentimento concorrente passaram. Tasks não solicitado continua filtrado sem ligar a função; escrita não solicitada continua recusada.

Conferi por comparação Git que `core/integrations/google_calendar.py`, os serviços/rotas de blocos e Agenda e o SQL de blocos são idênticos à base aprovada `4bb04b6`. Cliente, serviço e router de Tasks, OAuth e middleware de segurança são idênticos ao main `62f5906`. Assim, o merge não reescreveu as guardas aprovadas nesses componentes; a combinação nova ficou no runtime.

## Evidência executada

**182 casos passaram, todos com código de saída 0: 157 existentes e 25 sondas independentes.**

Usei o Python da `.venv` existente, sem instalação de dependências. Comando de entrada: `./.venv/Scripts/python.exe -B -`, após somente a atribuição autorizada de `VIRTUAL_ENV` para null. A rodada existente executou:

```python
pytest.main([
    "tests/test_time_blocks.py",
    "tests/test_google_blocks_client.py",
    "tests/test_google_blocks_tasks.py",
    "tests/test_google_tasks.py",
    "tests/test_google_tasks_api.py",
    "tests/test_google_api.py",
    "tests/test_google_client.py",
    "tests/test_google_oauth.py",
    "tests/test_google_calendar.py",
    "-q", "--tb=short", "-p", "no:cacheprovider", "-o", "addopts=",
    "--basetemp=<TemporaryDirectory exclusivo em %TEMP%>/t",
], plugins=[ShortIds()])
```

Saída original da rodada existente:

```text
157 passed in 272.56s (0:04:32)
REVIEW_TEMP_CLEANED=True
CHECKOUT_TMP_EXISTS=False
```

As sondas foram acrescentadas somente ao módulo `tests.test_google_blocks_tasks` carregado em memória, por `pytest_configure`, sem editar testes ou asserts existentes. Seleção: `tests/test_google_blocks_tasks.py -k review_merge`, com os mesmos argumentos de isolamento. IDs parametrizados curtos. Distribuição:

- Cinco recusas de identidade candidata, dez falhas de compensação/persistência e três uniões de escopos.
- Uma troca A → B → A com cache previamente preenchido, três respostas de revogação não confirmada e três operações com destino de escrita adulterado.

Saídas originais das duas rodadas de sondas:

```text
18 passed, 4 deselected in 63.87s (0:01:03)
REVIEW_PROBE_TEMP_CLEANED=True
CHECKOUT_TMP_EXISTS=False

7 passed, 4 deselected in 21.68s
REVIEW_INTEGRATION_TEMP_CLEANED=True
CHECKOUT_TMP_EXISTS=False
```

As três rodadas passaram na primeira execução. Não repeti o gate completo nem e2e. O parecer cobre segurança do código e das simulações indicadas; o uso da API Google real continua pendente do dono, como previsto no WP.

## Escopo e isolamento

Li a seção de integração do relatório V-2, as revisões aprovadas V-2 segurança r2/r3 e X-6, a correção aprovada da 2.1 segurança r3 e seu contexto r2, o spec V-2, o contrato de revisores, restrições globais, linha V-2, Task 29 e regras de integração aplicáveis. Confrontei os dois diffs indicados com essas garantias.

As mudanças de mobile e segurança já vieram do main, sem alteração própria neste merge. O delta próprio de `app/` e `core/` frente ao main corresponde aos componentes V-2 e auxiliares autorizados, incluindo migração, registro de router e exportação. Migrações integradas não foram reescritas. Não identifiquei dependência nova, segredo real, dado do dono, novo log de payload sensível ou teste com rede externa nos diffs examinados. Os testes existentes de privacidade em banco, exportação, respostas, logs e MCP passaram.

Provedores exclusivamente por `httpx.MockTransport`, cofre pela fixture MemoryKeyring e SQLite descartável com dados sintéticos. Os callbacks das sondas foram concluídos em memória; os testes herdados do listener usaram somente loopback. Não consultei nem listei variáveis de ambiente, não abri `.env`, Extratos, banco real ou cofre real. Não usei Docker, cópias de checkout, junções, commit, merge ou push.

Bytecode e cache do pytest ficaram desativados. O `mkdir` do conftest foi suprimido apenas para o caminho exato `tmp/` do checkout; as fixtures restantes foram preservadas. Todos os temporários ficaram em `C:/Users/Felipe/AppData/Local/Temp/`: `tpvm-9d0zq_ug`, `tpvp-sjeuly2x` e `tpvi-wkcaak32`. `TemporaryDirectory` removeu os três, e a conferência posterior confirmou sua ausência. `tmp/` permaneceu ausente na worktree.

Índice e árvore permaneceram limpos; branch e HEAD ficaram inalterados. A única entrega persistente desta revisão é este parecer. TodoWrite não está disponível nesta sessão; acompanhei as etapas em memória, uma em andamento por vez.

**Devolutiva: aprovado; critical: nenhum; important: nenhum; minor: 0.** Não resta correção de segurança solicitada nesta revisão.
