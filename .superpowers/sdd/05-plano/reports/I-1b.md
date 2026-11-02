# I-1b — carga histórica de dinheiro

DONE — implementação no commit `5092e579dfe44785fbc31a2443f64501f3b04e58`, branch `wp/I-1b-historico`, com worktree limpa. Passaram a suíte completa anterior de 2.406 testes de backend, a regressão final de 164 testes após a proteção do segundo commit, 264 testes de frontend e os e2e finais (484 desktop e 474 celular), conforme as retomadas expressamente autorizadas pelo coordenador. Revisão Astra, gate completo na `main`, integração e limpeza das pastas recusadas pela política ficam com o coordenador.

Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/I-1b-historico`. Base: `e4bed8ecda88b5afef4fdda01697fa25dc6daec0`.

## Andamento

- [x] Ler spec, instruções comuns, contrato, ADR-05 e pipeline da I-1.
- [x] Escrever e executar testes RED dos requisitos.
- [x] Implementar migração, correspondência, corte e lote histórico.
- [x] Regenerar OpenAPI e tipos TypeScript.
- [x] Corrigir o aviso após mover a data de abertura, com RED/GREEN.
- [x] Concluir as verificações do gate, com retomadas expressamente autorizadas pelo coordenador e sem `-SemE2E`.
- [x] Conferir diff e commitar na branch do WP; relatório pronto para entrega ao coordenador.

TodoWrite não está disponível neste harness; o checklist registra o andamento.

## O que mudou e decisões

- `import_profile.category_map_json` guarda correspondência fora do contrato da IA. A API expõe `category_map`, com chaves sem caixa, acento ou espaços nas pontas; valores são IDs inteiros positivos de categorias ativas ou `null`. A criação aceita o mapa e a edição usa a mesma revisão otimista do perfil. Chaves que se normalizam para o mesmo texto com escolhas diferentes são recusadas.
- O mapa explícito vence o nome de categoria e as regras, inclusive quando a escolha é `null`. Categoria incompatível com o sinal fica sem categoria, conforme a compatibilidade já usada pela I-1. Categoria arquivada entre prévia e commit provoca `preview_stale`; não há troca silenciosa de uma escolha já vista.
- `GET /api/imports/batches/{id}/category-hints` retorna lista de `text`, `normalized_text`, `count`, `mapped` e `category_id`. Agrupa variações de caixa e acento e consulta a correspondência atual do perfil. A consulta lê somente a coluna de categoria e contagens; o teste verifica ausência de descrições, valores e nomes sintéticos que aparecem nas descrições, tanto na resposta como nos logs.
- `POST /api/imports/preview` aceita `cutoff_on` para CSV/XLSX. Linhas posteriores ficam fora de `import_row`, da deduplicação, do total e do commit; `cutoff_excluded_count` conserva a contagem. A primeira e a última data e a sobreposição por mês cobrem o arquivo completo, inclusive meses excluídos pelo corte. A sobreposição é a foto das transações ativas da conta na geração da prévia, por mês de `posted_on`.
- `BatchOut.before_opening_count` conta as linhas incluídas anteriores à abertura atual da conta; `RowOut.before_opening` sinaliza essas linhas na consulta da prévia. Mover a abertura pela rota existente de contas atualiza os avisos ao consultar novamente o lote. O saldo e a data da conta não são alterados pela importação.
- Prévia com outro corte cria outro lote; o mesmo corte reapresenta a prévia existente. Arquivo já confirmado tem prioridade sobre qualquer prévia mais nova do mesmo arquivo, independentemente do corte. Se duas prévias foram lidas antes do primeiro commit, a segunda não pode confirmar o mesmo arquivo novamente; a checagem fica dentro da transação do commit e preserva a idempotência do ADR-05.
- `POST /api/imports/{id}/commit` aceita `historical: true` apenas em lote tabular. Criações com categoria entram revisadas; as demais continuam pendentes. O reconhecimento existente de transferência mantém a transferência pendente, como antes. Fatura, parcela, deduplicação, decisão humana, transação atômica e desfazer usam os caminhos existentes.
- O lote guarda `historical`, `reviewed_count`, `unreviewed_count`, `cutoff_excluded_count` e `skipped_duplicate_count`. As contagens de revisão medem somente as criações, depois dos vínculos financeiros; a de duplicatas soma os efeitos que não criam lançamento (`vincular`, `alterar`, `ignorar`). Repetir o commit devolve a marca e as contagens gravadas; desfazer conserva a trilha.
- A exportação completa já enumera as colunas de `import_profile` e `import_batch`; não precisou mudar o serviço. Há teste de exportação do mapa e da marca/contagens históricas.
- Migração entregue sem número no nome, `app/migrations/pending/import_history.sql`; entrada provisória 44 em `app/db.py`, para o coordenador renumerar no merge. Teste de upgrade localiza a migração pelo nome, preserva perfil/lote antigos e valida as FKs.
- Nenhuma dependência nova. Nenhuma tela foi alterada; o contrato `docs/contracts/import-mapping-v1.schema.json` foi preservado.

## Evidência RED/GREEN

Ambiente de todos os testes: `TEMP` e `TMP` em `X:/dev-tmp/tomorrow-path/I-1b`, `PYTEST_ADDOPTS=--basetemp=X:/dev-tmp/tomorrow-path/I-1b/pytest`, `VIRTUAL_ENV` limpo antes de `uv`. Nenhum dado real, cofre real ou rede externa foi usado.

1. `uv run pytest tests/test_import_history.py -q` antes da implementação: **9 failed, 4 passed in 21.62s**. As nove falhas cobrem mapa não aceito, rota de categorias ausente, corte ignorado, campos/commit histórico ausentes e migração ausente. Os quatro casos de IDs inválidos já eram recusados pelo contrato antigo, que ainda não aceitava o novo campo. Log: `X:/dev-tmp/tomorrow-path/I-1b/red.log`.
2. `uv run pytest tests/test_import_history.py tests/test_import_profiles.py -q`: **29 passed in 48.05s**. Log: `X:/dev-tmp/tomorrow-path/I-1b/green-1.log`.
3. `uv run pytest tests/test_import_history.py tests/test_import_profiles.py tests/test_imports_service.py tests/test_imports_api.py tests/test_money_links_imports.py tests/test_tabular.py -q`: **159 passed in 119.72s**. Esta regressão ocorreu antes da última correção do aviso de abertura; o gate completo cobre a versão final. Log: `X:/dev-tmp/tomorrow-path/I-1b/focused.log`.
4. `uv run pytest tests/test_import_history.py -k opening_warning -q`: **1 failed, 16 deselected in 4.37s**, pois a contagem continuava 2 após mover a abertura para antes das linhas; o esperado era 0. Log: `X:/dev-tmp/tomorrow-path/I-1b/red-opening.log`.
5. Após calcular a contagem usando a abertura atual: `uv run pytest tests/test_import_history.py -q` → **17 passed in 25.25s**. Inclui limite com todas as linhas excluídas, preservação das transferências pendentes, exportação, validação de chaves, isolamento por conta, anulados e upgrade. Log: `X:/dev-tmp/tomorrow-path/I-1b/green-final.log`.
6. Na conferência final, a resposta de `PATCH /api/imports/{id}/rows/{number}` ainda devolvia o padrão `before_opening=false`. O caso foi acrescentado ao teste de abertura; `uv run pytest tests/test_import_history.py -k opening_warning -q` → **1 failed, 16 deselected in 4.72s**, com `False` em vez de `True`. Log: `X:/dev-tmp/tomorrow-path/I-1b/red-row-warning.log`. A consulta de linhas passou a ser compartilhada pelo GET da prévia e pelo retorno do PATCH, incluindo a comparação com a abertura atual.
7. `uv run pytest tests/test_import_history.py -q` após essa correção → **17 passed in 39.24s**. Log: `X:/dev-tmp/tomorrow-path/I-1b/green-row-warning.log`.
8. A conferência do diff identificou o caso de duas prévias com cortes diferentes, ambas lidas antes de qualquer commit. `uv run pytest tests/test_import_history.py -k sibling_cutoff -q` → **1 failed, 17 deselected in 81.90s**: a segunda prévia confirmou com 200 quando deveria devolver 409. Log: `X:/dev-tmp/tomorrow-path/I-1b/red-sibling.log`.
9. Depois de bloquear o segundo commit, o mesmo teste mostrou outro ponto do cenário: a reapresentação ainda escolhia a prévia mais nova (ID 2), em vez do lote confirmado (ID 1). Resultado: **1 failed, 17 deselected in 7.51s**. Log: `X:/dev-tmp/tomorrow-path/I-1b/red-sibling-priority.log`. A busca passou a priorizar lotes confirmados.
10. `uv run pytest tests/test_import_history.py tests/test_import_profiles.py tests/test_imports_service.py tests/test_imports_api.py tests/test_money_links_imports.py tests/test_tabular.py -q` após as duas correções → **164 passed in 175.18s (0:02:55)**. Log: `X:/dev-tmp/tomorrow-path/I-1b/focused-final.log`. Também passaram `ruff check`, `ruff format --check` (378 arquivos), `mypy app core scripts` (196 arquivos) e `scripts/gen_openapi.py --check`.

A primeira execução dos testes adicionais teve **1 failed, 16 passed in 32.78s**: `test_overlap_cutoff_and_opening_date_with_existing_ofx` encontrou `NOT NULL constraint failed: transaction.content_key` na montagem sintética de uma transação de outra conta. A fixture foi completada com `content_key`, sem alteração de produção; o log de `green-final.log` foi substituído pela execução final verde citada acima.

## Gate completo

`powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1`, com `TOMORROW_PATH_E2E_PORT=8823` e `VITEST_MAX_WORKERS=2`, passou as etapas 1–8 e parou no build pelos dois mocks de `frontend/e2e/mes.spec.ts` que não tinham os novos campos obrigatórios do contrato. Os dados sintéticos de `batchOut`/`rowOut` foram completados; nenhum assert foi alterado. Log completo: `X:/dev-tmp/tomorrow-path/I-1b/gate.log`.

O coordenador autorizou expressamente a retomada após a correção dos mocks: “Retome build, vitest e os dois e2e; guarde o bloco das etapas 1-8 no relatório. Eu rodo o gate completo no main depois do merge.” Depois disso, a conferência do diff identificou a falha de idempotência de prévias com cortes diferentes descrita na evidência 8–9; o backend recebeu essa proteção e passou a regressão final de 164 testes.

A cobertura final da correção foi autorizada novamente pelo coordenador: “Aceito a regressão focada e os e2e finais; registre no relatório o bloco de 2406, os 164 focados depois da correção e o que mudou no commit tabular. O pytest completo roda no main depois do merge, e a revisão Astra vai olhar essa mudança no commit.” A mudança no commit tabular é uma consulta, sob `BEGIN IMMEDIATE`, que recusa `preview_stale` se outro lote da mesma conta e hash já estiver confirmado; a busca de reapresentação passou a ordenar lotes confirmados antes de prévias. O mesmo commit continua devolvendo seu resultado já gravado, e desfazer/reimportar continua permitido.

Resumo original completo, sem edição:

```text
==> Resumo do gate — TomorrowPath
HEAD e4bed8e · branch wp/I-1b-historico · árvore limpa: não · 2026-11-02 20:05 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     19.4 s 0 achados em 2603 arquivos e 0 commits
privacidade das fixtures   ok                      6.3 s 2 passed, 2406 deselected in 4.09s
ruff check                 ok                      0.6 s All checks passed!
ruff format --check        ok                      0.7 s 378 files already formatted
mypy                       ok                      1.5 s Success: no issues found in 196 source files
pytest                     ok                    2915.6 s 2406 passed, 2 deselected in 2912.78s (0:48:32)
contrato da API            ok                     12.1 s openapi.json e types.ts em dia
oxlint                     ok                      1.2 s > oxlint --deny-warnings
build                      FALHOU (código 1)      19.5 s       Type 'undefined' is not assignable to type 'boolean'.
vitest                     não rodou                 0 s 
e2e desktop                não rodou                 0 s 
e2e celular                não rodou                 0 s 
Falhou em 'build'.
```

Retomada autorizada:

- `npm run build` → exit 0 após completar os mocks. Log inicial: `X:/dev-tmp/tomorrow-path/I-1b/build-green.log`; build final: `X:/dev-tmp/tomorrow-path/I-1b/build-final.log`. O aviso existente de chunk acima de 500 kB foi mantido.
- `npm test` → **34 arquivos e 264 testes aprovados**, exit 0, 11,85s. Log: `X:/dev-tmp/tomorrow-path/I-1b/vitest.log`.
- Depois da última correção, `scripts/scan_secrets.py` → **0 achados em 2603 arquivos e 0 commits**; `pytest -m privacidade -q` → **2 passed, 2407 deselected in 11.08s**, exit 0. Logs: `X:/dev-tmp/tomorrow-path/I-1b/secrets-final.log` e `X:/dev-tmp/tomorrow-path/I-1b/privacy-final.log`.
- Varredura após o commit → **0 achados em 2603 arquivos e 1 commits**, exit 0. Log: `X:/dev-tmp/tomorrow-path/I-1b/postcommit-secrets.log`.
- Desktop inicial: **483 passed, 2 skipped, 1 failed (9.3m)**. Falhou `e2e/dinheiro.spec.ts:598`, “regras: acessibilidade, texto, rolagem e alvos no tema dark”: o JS local não carregou por `net::ERR_NO_BUFFER_SPACE`; o h1 não chegou a existir e o guard capturou o erro de console. Nenhum assert foi modificado. Log: `X:/dev-tmp/tomorrow-path/I-1b/e2e-desktop.log`; captura, trace e contexto preservados em `X:/dev-tmp/tomorrow-path/I-1b/e2e-desktop-initial-artifacts/` antes da próxima execução. O celular não iniciou nessa tentativa porque o comando parou na falha do desktop.
- Os dois projetos completos foram retomados no backend final com `--workers=1`, para reduzir a pressão sobre os recursos do Chromium, preservando todos os casos, asserts e `retries: 0`.
- `npx --no-install playwright test --project=desktop --workers=1` → **484 passed, 2 skipped (19.8m)**, exit 0. O caso de regras no tema dark que falhou por recursos na primeira execução passou em 2,9s. Log: `X:/dev-tmp/tomorrow-path/I-1b/e2e-desktop-final.log`.
- `npx --no-install playwright test --project=celular --workers=1` → **474 passed, 12 skipped (15.1m)**, exit 0. Log: `X:/dev-tmp/tomorrow-path/I-1b/e2e-celular-final.log`.
- `npm run lint` após completar os mocks → exit 0. Log: `X:/dev-tmp/tomorrow-path/I-1b/oxlint-final.log`.

O coordenador respondeu ao `ask`: “Não mude o arquivo: deixe os artefatos nativos no C: e limpe ao terminar (frontend/test-results que não for evidência). Acabei de pôr no main a variável PLAYWRIGHT_OUTPUT_DIR no playwright.config.ts; ela chega à sua branch no merge e vale para os próximos WPs.” `frontend/playwright.config.ts` não foi alterado pelo worker.

Uma primeira execução passou por segredos, privacidade, lint, formato e mypy; foi interrompida pelo próprio worker em cerca de 5% do pytest para corrigir o sinalizador do retorno do PATCH citado acima. Nenhuma falha de teste havia sido registrada; somente o processo do gate deste WP, identificado pelo caminho exclusivo do log e pelo comando lançado pela sessão, e seus filhos foram encerrados. O log parcial permanece em `X:/dev-tmp/tomorrow-path/I-1b/gate-interrupted.log`; a execução seguinte, cujo resumo está acima, foi feita por inteiro até a falha no build.

## Arquivos e autorrevisão

Commit: `5092e579dfe44785fbc31a2443f64501f3b04e58` — `Permite importar histórico com categorias e data de corte`. Mensagem de uma linha, sem corpo nem trailer. `git status --porcelain` vazio após o commit; `git diff --check` e `git diff --cached --check` sem erros.

Arquivos deste worker (`git diff --name-only e4bed8ecda88b5afef4fdda01697fa25dc6daec0..HEAD`), todos dentro de “pode tocar”, incluindo a adequação dos dados sintéticos do e2e:

```text
app/db.py
app/migrations/pending/import_history.sql
app/models/import_profiles.py
app/models/imports.py
app/routers/imports.py
app/services/imports/batches.py
app/services/imports/profiles.py
frontend/e2e/mes.spec.ts
frontend/openapi.json
frontend/src/api/types.ts
tests/test_import_history.py
```

Conferi o próprio diff. Os problemas encontrados — aviso de abertura desatualizado, sinalizador do PATCH, mocks tipados incompletos e possibilidade de confirmar duas prévias do mesmo arquivo — foram corrigidos e têm evidência acima. Não identifiquei outra pendência de implementação; a revisão independente Astra medium ainda não foi realizada.

O `main` avançou enquanto este WP rodava; a lista literal abaixo inclui diferenças de commits que só estão na `main`, além dos 11 arquivos do worker. Ela não deve ser usada como a lista de propriedade deste WP; a lista desde a base acima é a referência para essa conferência. `git diff --name-only main..HEAD`, no encerramento:

```text
.superpowers/sdd/05-plano/global-constraints.md
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-gate-interrompido-separadores.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-gate-interrompido.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-gate.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-green-final.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-green-pure.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-green.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-postcommit-secrets.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-red-eval.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-red-mask.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-red-pure.log
.superpowers/sdd/05-plano/reports/A-1-r2-correcao/r2-red-separators.log
.superpowers/sdd/05-plano/reports/A-1.md
.superpowers/sdd/05-plano/reports/C-3.md
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-409-noite-celular.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-409-noite-desktop.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-confirmada-celular.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-confirmada-desktop.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-fatura-celular.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-fatura-desktop.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-lote-celular.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-lote-desktop.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-sugestao-celular.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-sugestao-desktop.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-vazio-celular.png
.superpowers/sdd/05-plano/reports/F-2-capturas/transferencias-vazio-desktop.png
.superpowers/sdd/05-plano/reports/F-2.md
.superpowers/sdd/05-plano/reports/G-2.md
.superpowers/sdd/05-plano/reviews/C-3-review.md
.superpowers/sdd/05-plano/reviews/F-2-codigo.md
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/carregando-dia-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/carregando-dia-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/carregando-noite-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/carregando-noite-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/completa-dia-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/completa-dia-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/completa-noite-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/completa-noite-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/desatualizado-dia-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/desatualizado-dia-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/desatualizado-noite-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/desatualizado-noite-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/erro-dia-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/erro-dia-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/erro-noite-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/erro-noite-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-dia-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-dia-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-folha-dia-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-folha-dia-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-folha-noite-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-folha-noite-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-noite-1280.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/lancamentos-noite-390.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/transferencias-409-noite.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/transferencias-confirmada.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/transferencias-fatura.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/transferencias-lote.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/transferencias-sugestao.png
.superpowers/sdd/05-plano/reviews/F-2-tela-evidence/transferencias-vazio.png
.superpowers/sdd/05-plano/reviews/F-2-tela.md
.superpowers/sdd/05-plano/reviews/G-1-review-evidence/1280-409-renomear.png
.superpowers/sdd/05-plano/reviews/G-1-review-evidence/1280-dia-renomear.png
.superpowers/sdd/05-plano/reviews/G-1-review-evidence/1280-goalform-area-arquivada.png
.superpowers/sdd/05-plano/reviews/G-1-review-evidence/1280-noite-metas-link.png
.superpowers/sdd/05-plano/reviews/G-1-review-evidence/390-dia-renomear.png
.superpowers/sdd/05-plano/reviews/G-1-review-evidence/390-noite-areas.png
.superpowers/sdd/05-plano/reviews/G-1-review-evidence/review.spec.mts.txt
.superpowers/sdd/05-plano/specs/_rodada-1102-comum.md
app/db.py
app/migrations/pending/import_history.sql
app/models/import_profiles.py
app/models/imports.py
app/models/sleep.py
app/routers/imports.py
app/routers/rituals_day.py
app/services/goals/fit.py
app/services/imports/batches.py
app/services/imports/profiles.py
app/services/rituals/today.py
docs/orquestracao/execucao.md
docs/orquestracao/progresso.md
frontend/e2e/hoje.spec.ts
frontend/e2e/mes.spec.ts
frontend/e2e/offline.spec.ts
frontend/e2e/tasks.spec.ts
frontend/openapi.json
frontend/playwright.config.ts
frontend/src/api/types.ts
frontend/src/components/QuickCapture/PastedList.tsx
frontend/src/components/QuickCapture/QuickCapture.css
frontend/src/components/QuickCapture/index.tsx
frontend/src/components/QuickCapture/lines.ts
frontend/src/views/Mobile/Capture.tsx
frontend/tests/capture-lines.test.ts
mcp_server/queries.py
mcp_server/schemas.py
tests/mcp/snapshots/tools_list.json
tests/mcp/test_server.py
tests/test_calendar_fit_mcp.py
tests/test_import_history.py
```

## Textos novos

Mensagens de erro de API:

- “Confira a correspondência das categorias.”
- “Escolha uma categoria ativa.”
- “A data de corte só vale para planilhas.”
- “A importação como histórico só vale para planilhas.”
- “Este arquivo já foi importado; abra o lote confirmado.”

## Pendências e temporários

- As verificações e o commit foram concluídos conforme as duas autorizações expressas do coordenador acima. Não houve uma execução única verde de `check.ps1` na versão final; o coordenador executará o gate completo integrado na `main`.
- A revisão independente Astra medium, o merge em `main`, a renumeração da migração e a remoção da worktree são do coordenador, conforme o despacho; o worker não toca `main` nem faz push.
- Evidências temporárias em `X:/dev-tmp/tomorrow-path/I-1b/` devem ser preservadas até a conferência do relatório e removidas pelo coordenador ao integrar. A worktree contém `.venv` e `frontend/node_modules`, preparados por `uv sync` e `npm ci`; saem junto com a worktree ao fim do trabalho supervisionado.
- Sem Docker, conforme as restrições do projeto; nenhum recurso Docker criado ou alterado.
- A revisão automática de aprovação recusou a limpeza recursiva de temporários antes de executar o comando, com o motivo `blocked by policy`. O comando verificava que os alvos eram internos à worktree ou ao temporário exclusivo do WP e que não continham arquivos rastreados; não foi tentada outra forma de apagar as pastas. O coordenador deve removê-las após conferir as evidências.

Pastas existentes cuja limpeza foi recusada:

- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/I-1b-historico/frontend/test-results/`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/I-1b-historico/tmp/`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/I-1b-historico/.pytest_cache/`
- `X:/dev-tmp/tomorrow-path/I-1b/pytest/`

A remoção do arquivo `X:/dev-tmp/tomorrow-path/I-1b/heartbeat.active` também foi recusada pela política. O helper foi identificado exclusivamente pelo comando do heartbeat e pelo Dispatch ID e encerrado pelo próprio PID; não resta loop de heartbeat ativo. O sinalizador permanece para a limpeza do diretório do WP pelo coordenador.
