# Revisão de código — X-9 Last.fm

**Resultado: NÃO APROVADO.** Critical: 0 · Important: 1 · Minor: 2.

Base: `b3da01a..3a6777dcef6bba26d0fb735ab219506cccf6d6a5`, sem alterações de merges de main. Revisão somente de leitura da worktree, índice e branches; este relatório é o único arquivo escrito deliberadamente, no destino autorizado fora da worktree.

## Important

### I1 — Sincronização antiga repõe dados apagados e pode atribuí-los à conta nova

**Local:** `app/services/lastfm.py:66` e `app/services/lastfm.py:79`; fluxo relacionado em `app/jobs/lastfm.py:30` e `app/routers/lastfm.py:73`.

**Cenário:** o job lê usuário e chave e começa a consulta HTTP; enquanto aguarda, a pessoa desconecta a integração, por outra aba ou durante a execução diária em segundo plano. O DELETE apaga configuração e resumos, mas o job continua e insere novamente o resumo em `lastfm_year`. Se outra conta já foi conectada, o mesmo job grava o resumo da conta antiga e marca a configuração nova como `ok`, pois os writes não conferem a identidade da configuração que originou o trabalho. O frontend bloquear botões durante o próprio job manual não protege contra o job diário nem contra outra aba.

**Evidência executada:** reprodução sem rede e com SQLite `:memory:`, usando a migração real e `service.sync`; o cliente simulado executa o equivalente a desconectar e conectar outro usuário antes de devolver o resumo antigo. Saída: `active_user= new-user status= ok` e `shown_artist= Old Account Artist`. O mesmo interleaving sem reconexão repõe linhas que deveriam permanecer apagadas e que entram na exportação completa.

**Correção sugerida:** invalidar trabalhos da conexão anterior e verificar, dentro da transação que grava cada resumo/estado, que a configuração ainda corresponde à conexão que iniciou a consulta. Uma identificação da conexão deve mudar inclusive ao reconectar o mesmo usuário; comparar apenas o nome não cobre esse caso. Descartar também falhas tardias da conexão anterior, que hoje podem alterar o estado da nova via `record_failure`.

**Regressão esperada:** bloquear o MockTransport com eventos, desconectar durante a chamada, liberar a resposta e confirmar que nenhuma linha reaparece; repetir conectando outra conta e reconectando o mesmo usuário, verificando que resumo e estado não recebem o resultado antigo. Não manter transação de escrita aberta enquanto aguarda rede.

## Minor

### M1 — Estado fora do contrato comum de integrações

**Local:** `app/migrations/pending/lastfm.sql:3` e `app/services/lastfm.py:23`.

`docs/plan/04-integracoes.md` §0.3, fonte da área Ajustes no mapa §1.1, pede uma linha em `integration_state` para cada integração. Last.fm mantém somente `lastfm_config`; portanto não aparece na coleção de integrações de `/api/settings`. A seção própria continua mostrando o estado, limitando o impacto, mas a decisão descrita no relatório não tem ADR nem item em `06`, como exige o princípio de rastreabilidade do plano. Reutilizar o registro comum ou formalizar a exceção antes do merge, com decisão do coordenador; não duplicar regras sem necessidade.

### M2 — Data sem hora na última sincronização

**Local:** `frontend/src/views/Ajustes/LastFm/index.tsx:62` e `frontend/src/views/Ajustes/LastFm/index.tsx:69`.

A seção reutiliza `date` de Integracoes, que mostra somente dia/mês. Após duas tentativas no mesmo dia, a pessoa não consegue identificar a hora da última leitura válida. O §0.3 de `04-integracoes.md` pede data e hora. Exibir também a hora local na seção de Ajustes; o resumo compacto do Ano pode continuar com a data.

## Verificação e cobertura

- Lidos: brief X-9, Task 23, Global Constraints e Review Focus do plano de orquestração, linha X-9 e mapa §1.1, R03 §7, menção no brief de produto, regras comuns de integração, restrições globais, relatório do implementador e seção de revisão do contrato.
- Executado: `.venv/Scripts/python.exe -m pytest tests/test_lastfm.py tests/mcp/test_server.py -q -o addopts=''` → **33 passed in 19.01s**. Inclui segredo fora de DB/exportação/log/API/MCP/auditoria, snapshot MCP, falha sem rede, calendário anual, job diário e upgrade da migração. IDs parametrizados curtos.
- Reprodução adicional de I1 em memória, sem arquivo de teste novo, sem cofre e sem rede.
- `git diff --check b3da01a..HEAD`: sem achados. `git status --short`: vazio antes e depois dos testes.
- Nenhum gate completo, Docker ou teste com API real executado. Não abri .env, Extratos, banco real ou variáveis de ambiente.
- Arquivos alterados pelo WP conferem com as permissões do brief, incluindo auxiliares e contratos gerados. Não encontrei segredo ou dado real no diff; fixtures declaradamente sintéticas e transportes dos testes simulados. O ajuste global do filtro httpx preserva os demais argumentos para os filtros existentes.
- Evidência do gate completo permanece a do relatório do implementador; não foi reexecutada nesta revisão. A crítica de texto/composição visual cabe ao coordenador/Opus conforme o brief.

## Limite da validação da API externa

O relatório reconhece que o intervalo anual nos métodos weekly não foi confirmado com a API real. Consultei as fontes oficiais: [weekly artists](https://www.last.fm/api/show/user.getWeeklyArtistChart), [weekly tracks](https://www.last.fm/api/show/user.getWeeklyTrackChart), [chart list](https://www.last.fm/api/show/user.getWeeklyChartList) e [recent tracks](https://www.last.fm/api/show/user.getRecentTracks). Os métodos weekly descrevem intervalos e remetem à lista de charts disponíveis; isso não demonstra por si só que um intervalo anual arbitrário seja rejeitado nem que seja aceito. Não transformei essa incerteza em defeito confirmado; a verificação real autorizada continua pendente, conforme já registrado pelo autor.
