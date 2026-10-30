# Revisão de segurança — WP V-2, rodada 2

**Parecer: APROVADO. Critical: 0. Important: 0. Minor: 0.**

- Data: 29/10/2026, America/Sao_Paulo; conclusão em 30/10/2026 UTC.
- Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/V-2-blocos-agenda`.
- Branch: `wp/V-2-blocos-agenda`.
- HEAD revisado: `96c33a5e404f36edbf199b439ab5103175ce9eb8`.
- Base da correção: `11f3d4b1803ecaf70408eea908ce1feda588eb80`.
- Diff examinado: `git diff 11f3d4b..HEAD`.

Os quatro important da primeira revisão estão corrigidos nos cenários conferidos. Não reproduzi novo desvio de segurança nos caminhos de recuperação, reconciliação da agenda, repetição de escrita ou início concorrente do consentimento.

## I1 — destino de escrita: corrigido

Referências: `app/migrations/pending/time_blocks.sql:11`, `app/services/time/blocks.py:65`, `core/integrations/google_calendar.py:242`, `core/integrations/google_calendar.py:307` e `core/integrations/google_calendar.py:323`.

A marca aleatória é persistida separadamente do ID e enviada na criação. Antes de POST, PUT ou DELETE de evento, o cliente busca os metadados e exige correspondência tanto do ID quanto da marca. A repetição após 401 e o PUT que sucede um conflito 409 passam novamente pela verificação.

Além das regressões do autor, troquei somente o ID salvo pelo ID real da principal e por outra secundária sintética com mesmo nome e papel owner. Criação, edição e exclusão foram recusadas com 503, com zero mutações de eventos, no runtime atual e em outro sobre o mesmo banco e cofre. Os registros locais permaneceram intactos. Metadados com marca correta e ID divergente também bloquearam as três operações. Uma marca alterada após o POST de conflito impediu o PUT seguinte.

## I2 — desconexão com revogação falha: corrigido

Referências: `app/routers/time_calendar.py:148`, `app/routers/time_calendar.py:150`, `app/jobs/google_calendar.py:81`, `app/jobs/google_calendar.py:107` e `app/routers/time_calendar.py:83`.

A intenção de desconectar e a remoção do vínculo/cache são confirmadas na mesma transação, sob o lock das mutações, antes da chamada de revogação. O marcador independente sobrevive à cascata. A sessão em memória é bloqueada e a credencial fica disponível somente para concluir a revogação. Trocar os dados do cliente durante essa recuperação é recusado.

As regressões de 400 e 503 passaram no runtime atual e após reinício. Nas sondas adicionais, erros de conexão e timeout também conservaram o bloqueio após reinício. Sincronizar tornou-se uma operação sem rede; ligar blocos e escrever foram recusados. Tentar conectar durante a pendência só repetiu a revogação. Após 200, a recuperação concluiu a desconexão sem publicar outro OAuth; um consentimento posterior exige outra ação explícita.

## I3 — confirmação de revogação: corrigido

Referências: `core/integrations/google_calendar.py:335`, `core/integrations/google_calendar.py:341` e `app/jobs/google_calendar.py:85`.

Somente 200 confirma revogação. A falta da credencial gera erro. As regressões cobrem 200, 204, 302, 400, 401 e 503, incluindo desligamento e desconexão. Acrescentei 201, 202, 204, 301, 307, 308, 401, 403, 404, 410, 429 e 500 no fluxo de desconexão: todos mantiveram `revoked=0`, vínculo ausente, bloqueio após reinício e possibilidade de recuperação por um 200 posterior. Nenhum redirect foi seguido.

Também passaram os casos existentes de falha do cofre antes e depois de apagar a credencial: a confirmação 200 persistida permite concluir a limpeza após reinício sem depender de outra revogação.

## I4 — pedido de ligar em andamento: corrigido

Referências: `app/routers/time_blocks.py:29`, `app/routers/time_blocks.py:39`, `app/jobs/google_calendar.py:97`, `app/jobs/google_calendar.py:104` e `app/jobs/google_calendar.py:139`.

O pedido conserva a revisão capturada junto da leitura da conexão e a revalida antes de publicar o fluxo. Desconectar e desligar invalidam pedidos que ainda não instalaram OAuth. O fechamento do listener continua fora do lock do runtime.

As duas regressões com pausa no fechamento passaram. Acrescentei barreiras antes da entrada em `begin()`, depois de a rota ter lido a conexão, intercalando desconexão bem-sucedida, desconexão com revogação 503 e desligamento. Nos três casos, o pedido anterior terminou em 503, não substituiu o fluxo vigente e não liberou escrita. As barreiras usam eventos entre threads, sem espera arbitrária para ordenar a corrida.

## Evidência executada nesta revisão

**137 casos passaram: 111 existentes e 26 sondas independentes. Código de saída 0.**

Usei o Python já instalado na própria worktree, sem instalação nem sincronização de dependências. `VIRTUAL_ENV` foi limpo por atribuição, como autorizado. A execução foi equivalente a:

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
  "-o", "addopts=", "--basetemp=<TemporaryDirectory exclusivo fora da worktree>/t"
], plugins=[ReviewPlugin()])
```

O plugin acrescentou as sondas apenas aos módulos carregados em memória, sem mudar código em disco nem asserts existentes. Os provedores e as barreiras foram injetados nos testes; as operações verificadas executaram o código deste HEAD. Distribuição das 26 sondas: quatro trocas de destino, uma reconciliação com marca ambígua, doze respostas de revogação, dois erros de transporte, três intercalações antes de `begin()`, três divergências do ID nos metadados e uma repetição após 409.

Saída final:

```text
137 passed in 258.13s (0:04:18)
```

Saídas das sondas, com dados exclusivamente sintéticos:

```text
R2 I1 destination=primary-id restart=True: event_mutations=0
R2 I1 destination=secondary restart=True: event_mutations=0
R2 I1 duplicate_marker: mutation_blocked=True
R2 I2/I3 revoke_status=204: durable_block=True recovery_200=True
R2 I2 transport=network: durable_block=True
R2 I2 transport=timeout: durable_block=True
R2 I4 before_begin action=disconnect: stale_enable_rejected=True
R2 I4 before_begin action=failed-disconnect: stale_enable_rejected=True
R2 I4 before_begin action=disable: stale_enable_rejected=True
R2 I1 metadata_id_mismatch operation=delete: event_mutations=0
R2 I1 conflict_retry: second_mutation_blocked=True
```

`git diff --check 11f3d4b..HEAD` terminou sem achados. `git status --porcelain=v1` permaneceu vazio e HEAD/branch permaneceram os informados.

## Caminhos adicionais e limites

- A reconciliação exige uma marca única na lista e a confirmação dos metadados antes de escrever. Marca duplicada foi recusada sem criar agenda nem alterar evento. As regressões de criação com resposta perdida, falha ao persistir e resultado temporariamente invisível passaram; a criação incerta não provocou outro POST de agenda.
- A identidade da conta vem do token candidato antes de sua publicação. As regressões preservaram agenda e blocos na mesma conta e descartaram o vínculo anterior na troca de conta. Os testes herdados de falha de cofre/persistência da reconexão passaram.
- Não identifiquei segredo real, dado real nem novo log de payload sensível no diff. Os testes existentes de logs, respostas, banco, exportação e MCP passaram. A nova tabela de desconexão contém somente ID e confirmação; a marca da agenda não é uma credencial de acesso. Destinos externos permanecem fixos, sem redirects.
- Os nove arquivos do diff correspondem ao WP, aos auxiliares autorizados ou às ampliações para runtime e desconexão registradas na seção da correção do relatório do autor e incluídas no despacho. Sem dependência nova ou mudança de UI nesta correção.

Li a primeira revisão, a seção da correção de `reports/V-2.md`, o spec V-2, as restrições globais, o contrato com foco em “Se você for revisor”, a linha V-2, a Task 29 e as regras de integração aplicáveis. A aprovação cobre esta revisão de código e simulações; o projeto Google real continua pendente do dono, como previsto no spec.

Todas as reproduções usaram `httpx.MockTransport`, MemoryKeyring e fixtures SQLite sintéticas. Os callbacks foram concluídos diretamente em memória; os testes existentes do listener se limitam ao loopback. Não consultei nem listei variáveis de ambiente, não abri `.env`, Extratos, banco real ou cofre real. Não rodei gate completo, e2e, Docker, commit, merge ou push.

Bytecode e cache do pytest ficaram desativados. O `mkdir` de `tmp/` no carregamento do conftest foi suprimido somente para esse caminho; os basetemps exclusivos sob o diretório de reviews foram removidos por TemporaryDirectory. A conferência final encontrou `tmp/` vazio na worktree, preservado e não usado como basetemp. Nenhum arquivo da worktree, índice, HEAD ou branch foi alterado; a única entrega persistente desta revisão é este relatório.

Usei `orca-cli`, `orchestration` e `verification-before-completion`. TodoWrite não está exposto nesta sessão; acompanhei em memória leitura, inspeção, reproduções e parecer. Não resta achado de segurança a devolver ao autor nesta rodada.
