## Correção da revisão

Esta seção registra a correção posterior à revisão de `266abc4`; as seções anteriores preservam o histórico da primeira entrega.
Base desta correção: `266abc4aa5b3842a2c6e53867a3f79280bb256cd`.
Estado: DONE_WITH_CONCERNS. Commit: `06b37e32b69332c74971220483f311ebdcec0aff`.

### Foco após falha de salvamento

`Review.tsx` reaproveita o alerta de falha existente: ele recebe uma referência e `tabIndex=-1`.
Quando a mutação termina com erro e o foco está no `body`, um efeito leva o foco para esse alerta.
Se a pessoa já moveu o foco para outro controle durante a espera, ele é preservado.
O `role=alert` continua anunciando o erro; os controles e o campo voltam habilitados e as respostas permanecem.
Não há texto novo, alteração de composição, estilo ou regra de gravação.

A regressão aciona por Enter os oito controles de avanço, retorno, conclusão, versão curta e salvar texto.
O PUT é retido por uma Promise controlada e recebe falha 503 pelo mesmo adaptador de fetch já usado em `semana.spec.ts`.
O teste confere disabled durante a espera, erro visível e focado, controle reabilitado, etapa e texto preservados.
Um nono caso move o foco para Hoje enquanto o PUT está pendente e confirma que o erro não o sobrescreve.
A Promise sempre é liberada em `finally`; não há espera fixa nem mudança no guard do console.

RED, antes da alteração em `Review.tsx`:

```text
npx --no-install playwright test e2e/reviews.spec.ts --grep 'Falha ao salvar' --project=desktop --workers=2
8 failed
1 passed (1.1m)
Error: expect(locator).toBeFocused() failed
Expected: focused
Received: inactive
```

As oito falhas ocorreram no foco do alerta, depois de os controles já voltarem habilitados.
O caso que move o foco passou. Log: `revisao-focus-red.log`, saída 1.

### Isolamento de todos os casos com gravação real

A seleção de período usa um índice sem colisões: `(repeatEachIndex * 4 + caso) * quantidade_de_projetos + projeto`.
Os quatro casos semanais são light, dark, persistência após recarregar e rascunho longo.
Partindo de uma segunda-feira literal histórica, cada índice recua uma semana em UTC.
Assim, cada caso, repetição e projeto recebe uma revisão própria no SQLite descartável do servidor.
Os casos iniciais mensais também recebem meses históricos distintos calculados em UTC, e o nome exato da região acompanha o mês.
Os demais casos mensais simulam todas as mutações de revisão; os novos casos de falha simulam o PUT e só leem a API local real.
Os casos de leitura, descarte e preparo com rotas simuladas não gravam a revisão semanal real.

Uma nova checagem exige `expected_revision=0` no primeiro PUT semanal do teste inicial.
Ela detecta vazamento de estado mesmo sem uma corrida concorrente; os asserts de consumo, texto, persistência, conclusão, axe e largura foram preservados.
Antes do isolamento, o teste inicial reutilizou revisões já gravadas por outros casos e repetições:

```text
npx --no-install playwright test e2e/reviews.spec.ts --grep 'Rascunho do Claude é conferido' --repeat-each=2 --workers=2
7 failed
9 passed (27.1s)
expect(revisions).toEqual([0])
```

Log: `revisao-isolation-red.log`, saída 1. A saída mostra revisões esperadas anteriores, inclusive 5, em vez de 0.

GREEN conjunto, depois do build atualizado:

```text
npx --no-install playwright test e2e/reviews.spec.ts --grep 'Falha ao salvar|Rascunho do Claude é conferido' --repeat-each=2 --workers=2
52 passed (37.8s)
```

Log: `revisao-targeted-green.log`, saída 0. Desktop e celular no mesmo servidor, sem retries, skips ou asserts relaxados.

### Repetição e gate desta correção

Todos os comandos e2e usam `TOMORROW_PATH_E2E_PORT=8808`, `VITEST_MAX_WORKERS=2` e `VIRTUAL_ENV` limpo.
Nenhuma variável de ambiente foi consultada ou listada.
As dependências existentes foram reutilizadas; `npm run build` passou antes dos testes corrigidos (`revisao-build.log`).
O auditor estático da skill frontend-design-premium passou em modo strict, com zero erros e avisos (`revisao-ui-audit.log`).
A referência de interface é o MASTER do design system; Button, alerta e padrões de `semana.spec.ts` foram reutilizados.
A verificação no Chromium cobre teclado, desktop, celular, duas cores nos casos iniciais e movimento reduzido.
Não houve execução com leitor de tela real; a evidência é a semântica de alerta e o foco no navegador.

```text
npx --no-install playwright test e2e/reviews.spec.ts --repeat-each=5 --project=desktop --project=celular --workers=2
230 passed (2.6m)
```

Log: `revisao-reviews-repeat5-final.log`, saída 0. São 23 casos, cinco repetições e dois projetos, com dois workers e um banco descartável compartilhado por invocação.

Comando: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1`, saída 1.

Resumo literal do gate completo:

```text
==> Resumo do gate — TomorrowPath
HEAD 266abc4 · branch wp/fix-e2e-instaveis · árvore limpa: não · 2026-10-30 01:02 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     21.5 s 0 achados em 1942 arquivos e 1 commits
privacidade das fixtures   ok                      7.5 s 2 passed, 2153 deselected in 4.70s
ruff check                 ok                      0.9 s All checks passed!
ruff format --check        ok                      0.7 s 342 files already formatted
mypy                       ok                      3.9 s Success: no issues found in 182 source files
pytest                     ok                    2157.2 s 2153 passed, 2 deselected in 2154.15s (0:35:54)
contrato da API            ok                       10 s openapi.json e types.ts em dia
oxlint                     ok                      0.6 s > oxlint --deny-warnings
build                      ok                     17.3 s [32m✓ built in 956ms[39m
vitest                     ok                       11 s    Duration  9.55s (transform 2.92s, setup 0ms, import 7.55s, tests 3.18s, environment 5ms)
e2e desktop                ok                    389.3 s   427 passed (6.5m)
e2e celular                FALHOU (código 1)     361.7 s   415 passed (6.0m)
Falhou em 'e2e celular'.

```

O gate falhou somente no e2e celular, em `ajustes-design.spec.ts:67`, caso salvar Tema, fora do escopo. O guard de `fixtures.ts:22` recebeu `["console.error"]` em vez de `[]`; não houve falha de assert em `reviews.spec.ts`. O contexto foi preservado em `ajustes-design-salvar-Tema-b4a8a--e-bloqueia-envio-duplicado-celular-error-context.md`, sem copiar o trace zip.
A execução isolada dos dois projetos, com build novo e um worker, está em andamento conforme a exceção expressa do despacho.
O novo `npm run build` passou (saída 0), em `revisao-fallback-build.log`.

```text
npx --no-install playwright test --project=desktop --workers=1
1 failed
426 passed (12.4m)

npx --no-install playwright test --project=celular --workers=1
11 skipped
416 passed (11.1m)
```

Desktop: saída 1, somente `ajustes.spec.ts:281`; log `revisao-desktop-workers1.log`.
Celular: saída 0; log `revisao-celular-workers1.log`. Os 11 skips são condicionais preexistentes do projeto; nenhum skip foi acrescentado.
O gate é aceito pela exceção explícita do coordenador registrada abaixo, e não pela condição original de dois projetos isolados verdes.

### Corrida adicional encontrada na repetição

A primeira execução completa das 230 combinações terminou com `1 failed, 229 passed (2.8m)`.
O caso de persistência no celular, repetição 3, recarregou e encontrou o rascunho anterior no lugar da edição.
O teste só contava o início do PUT; isso não confirma o término do salvamento antes da recarga.
Agora registra `waitForResponse` antes do clique, mantém o contador em dois, exige resposta HTTP bem-sucedida e só então recarrega.
O assert original da edição após a recarga continua igual. Não há espera fixa nem simulação da gravação.
Esse RED adicional está em `revisao-reviews-repeat5.log`; o GREEN está na repetição completa final.
O backend do gate já estava em execução quando essa espera do teste foi ajustada; as etapas de frontend e e2e carregam o código final.




### Falha externa também no desktop isolado

A rodada desktop com `--workers=1` registrou falha em `ajustes.spec.ts:281`, “preferências persistem mesmo com localStorage bloqueado”.
O contexto mostra `expect(page).toHaveURL(/\/semana$/)` recebendo `/ajustes`; o HTML ainda exibia `data-keys=off`.
O arquivo não foi alterado por este WP. Contexto preservado em `ajustes-preferências-persi-c6f43--com-localStorage-bloqueado-desktop-error-context.md`.
O gate foi escalado ao coordenador e uma pergunta solicita decisão antes de declarar aceitação ou ampliar escopo; a condição dos dois projetos isolados verdes ainda não foi satisfeita.

### Decisão sobre a exceção de gate

O coordenador respondeu pelo `orca orchestration ask`:

> Entregar correções com a falha externa registrada. O coordenador aceita o gate com essa exceção: ajustes.spec.ts:281 e ajustes-design.spec.ts:67 são instáveis de outra área, já vistos em pacotes que não os tocam, e viram um pacote próprio. Não amplie o escopo. Termine o celular isolado, commit e worker_done.

A decisão também está em `revisao-decisao-coordenador.md`. A entrega usa essa exceção explícita; não se alega que o gate original ou o desktop isolado ficaram verdes.

Resultado do desktop isolado, saída 1:

```text
npx --no-install playwright test --project=desktop --workers=1
1 failed
[desktop] › e2e/ajustes.spec.ts:281:1 › preferências persistem mesmo com localStorage bloqueado
426 passed (12.4m)
```

Log: `revisao-desktop-workers1.log`. Os 23 casos de `reviews.spec.ts` passaram nesta execução.



### Entrega desta correção

Commit: `06b37e32b69332c74971220483f311ebdcec0aff` — Corrige foco e isolamento dos testes de revisão.
Árvore de trabalho limpa. Branch `wp/fix-e2e-instaveis`; não houve alteração em main, merge, push ou tag. A integração permanece com o coordenador.

Saída de `git diff --name-only 266abc4aa5b3842a2c6e53867a3f79280bb256cd..HEAD`:

```text
frontend/e2e/reviews.spec.ts
frontend/src/views/Semana/Review.tsx
```

Autorrevisão: diff final lido e `git diff --check` sem achados; os dois arquivos estão no escopo. Os asserts existentes foram preservados, e a regressão acrescenta foco, reabilitação, estado inicial isolado e confirmação do PUT. Nenhuma dependência nova, estilo novo, timeout maior ou retry.
O gate foi executado antes do commit, sobre o código final entregue. A única edição durante o backend foi a espera de resposta do teste, antes de o gate chegar às etapas de frontend e e2e.

A limpeza retirou 962 links de diretório do pytest sem recursão e sem seguir destinos. Em seguida, a revisão automática de comandos recusou a remoção recursiva de tmp e frontend/test-results, com `blocked by policy`, mesmo após a validação dos caminhos dentro da worktree e a confirmação de ausência de links. Não houve tentativa de contornar o bloqueio. Conforme a exceção do contrato, permanecem para o coordenador:

- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-e2e-instaveis/tmp`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-e2e-instaveis/frontend/test-results`

Os ambientes preexistentes `.venv`, `frontend/node_modules` e o build de `frontend/dist` foram preservados para revisão. Nenhum Docker foi utilizado. A porta 8808 não ficou em escuta após os testes.

Logs originais: `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/logs/fix-e2e-instaveis`.
Cópia de todos os `.log` e `.md`, sem `.zip`: `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/reports/fix-e2e-instaveis-logs`.
A ferramenta TodoWrite não está disponível nesta sessão; o checklist foi mantido em `revisao-checklist.md`.
Restam a revisão independente, a integração pelo coordenador, a limpeza bloqueada e o pacote próprio para os dois testes instáveis de Ajustes.
