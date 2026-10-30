# Correção dos e2e instáveis — 29/10/2026

> Atualização da revisão: DONE_WITH_CONCERNS, commit 06b37e32b69332c74971220483f311ebdcec0aff. A seção **Correção da revisão**, ao fim, contém a entrega atual e a exceção de gate aceita pelo coordenador. O registro anterior a essa seção é histórico da primeira implementação.

Estado: DONE_WITH_CONCERNS, concluído na branch `wp/fix-e2e-instaveis`.
Commit: `266abc4aa5b3842a2c6e53867a3f79280bb256cd` — Corrige isolamento e avanço da revisão semanal.
Base: `02e21051562d2bd560cba5646ded38ac54410a57`.
Worktree: `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-e2e-instaveis`.
Logs duráveis: `C:/Users/Felipe/Documents/GitHub/tomorrow-path/.superpowers/sdd/05-plano/logs/fix-e2e-instaveis/`.

## Causa e correção

O teste do rascunho longo termina uma revisão pela API real. O servidor do Playwright usa um
único SQLite descartável por invocação, compartilhado entre os workers, projetos e repetições.
O período era fixo por projeto. Na segunda repetição, GET `/api/rituals/weeks/2026-10-05`
devolve uma revisão concluída; `savedScreen` escolhe `fim` e `Review` não monta `Rascunho`.
A captura da primeira falha mostra “A revisão da semana está feita.” e “Abrir o Hoje”.
Por isso o botão não aparece, independentemente do tempo de espera.

A causa reproduzida não é o envelhecimento do período nem o carregamento de `Rascunho`.
GET `/api/reviews/semana/{period}` já estava simulado com status `pronto`; a decisão de não
montar o componente ocorre antes dessa consulta. `pending_reviews` não participa desse caminho.
`tests/e2e_server.py` não fixa o relógio do backend; `page.clock` fixa somente o navegador.
Não foi necessário mudar relógio ou regra de período pendente.

Agora o teste usa uma segunda-feira histórica distinta por projeto e `repeatEachIndex`.
As datas são calculadas em UTC a partir de um literal, sem depender da data atual. Os projetos
alternam semanas, e as repetições recuam duas semanas; não há colisão com o outro teste de
persistência de revisão. A gravação, a conclusão e todos os asserts continuam passando pela
API real; somente o rascunho segue simulado, como antes.

Há uma segunda causa, no produto, para o timeout posterior em “Concluir a revisão”.
O teste esperava apenas começar POST `/use`, mas a mutação só termina depois da resposta e das
atualizações de consultas. Durante esse intervalo, `go` retorna sem avançar porque
`save.isPending` é verdadeiro. Os botões de avançar, voltar, concluir e versão curta continuavam
habilitados: um clique parecia disponível, era ignorado e a etapa seguinte nunca aparecia.

`Review.tsx` agora desabilita os controles de troca de etapa durante o salvamento pendente.
O botão existente fornece o estado `disabled` nativo e seu estilo. O link para Limites conserva
seu `aria-disabled` e o handler protegido. Conflitos e limite de texto mantêm o comportamento anterior.
Sem texto, composição, CSS ou regra de gravação novos.

A regressão retém a resposta de POST `/use` por uma Promise controlada pelo teste, verifica que
“Seguir para planejar” está desabilitado, libera a resposta em `finally` e completa a revisão.
Não há espera de tempo fixa: o teste força o intervalo que antes dependia da carga da máquina.

## RED e GREEN

Preparação: `uv sync --frozen`, `npm ci`, `npm run build` em `frontend/`.
Todos os comandos e2e usam `TOMORROW_PATH_E2E_PORT=8808`, `VITEST_MAX_WORKERS=2`
e `VIRTUAL_ENV` limpo, sem consultar ou listar o ambiente.

RED, antes da correção, em `frontend/`:

```text
npx --no-install playwright test reviews.spec.ts:96 --project=desktop --workers=1 --repeat-each=5
4 failed
1 passed (2.4m)
Test timeout of 30000ms exceeded.
Error: locator.click: Test timeout of 30000ms exceeded.
- waiting for getByRole('button', { name: 'Usar como ponto de partida' })
```

Log: `reviews-red.log`. A primeira execução concluiu a revisão, e as quatro seguintes
falharam no mesmo clique da linha 103. O contexto da falha confirmou o estado concluído.

GREEN, depois da correção, em `frontend/`:

```text
npx --no-install playwright test reviews.spec.ts:96 --workers=1 --repeat-each=5
10 passed (33.2s)
```

Log: `reviews-green.log`. Cinco execuções em desktop e cinco em celular no mesmo servidor.
Sem retries, skips, aumento de timeout ou relaxamento de asserts.

Segundo RED, com a regressão de salvamento pendente e antes de alterar `Review.tsx`:

```text
npx --no-install playwright test --config=../tmp/repro.config.mts reviews.spec.ts:96 --project=desktop --workers=1 --repeat-each=5
5 failed
await expect(page.getByRole("button", { name: "Seguir para planejar" })).toBeDisabled();
```

Log: `reviews-pending-red.log`. As cinco falhas foram no novo assert: o botão estava habilitado
com a resposta de `/use` retida. O config temporário reaproveitou apenas o nosso servidor e2e
já iniciado na porta 8808 pela rodada dos secundários; herdou os projetos e guardas originais,
desligou criação e teardown de servidor e usou outro outputDir. Não foi versionado.

Segundo GREEN, após novo `npm run build`, com config normal e servidor novo:

```text
npx --no-install playwright test reviews.spec.ts:96 --workers=1 --repeat-each=5
10 passed (36.6s)
```

Log: `reviews-pending-green.log`. Cinco desktop e cinco celular, agora com a resposta retida
e o assert do botão desabilitado. O gate completo começou pelas etapas de backend durante essa
rodada; o servidor focado terminou antes de o gate iniciar o e2e.

## Casos secundários

Comando: `npx --no-install playwright test drivewealth.spec.ts:80 ceu.spec.ts:105 metas.spec.ts:203 --workers=1 --repeat-each=5`.
O caso do Céu é parametrizado em quatro horários: são 60 execuções no total, nos dois projetos.
Primeira rodada: `60 passed (3.4m)`; segunda: `60 passed (3.6m)`.
Logs: `secondary-before.log` e `secondary-after.log`. Não reproduziram as falhas e não foram
alterados; não se alega que a instabilidade sob carga desses casos esteja corrigida.

`npm test -- tests/weather.test.ts` passou em duas séries de cinco rodadas: 4 testes por rodada.
O timeout sob carga ainda não foi reproduzido; não há evidência para alterar o teste ou produto.

## Gate e entrega

Gate completo final aprovado, código 0: 2.153 testes de backend, 242 de frontend,
418 e2e desktop e 407 celular. Commit concluído; árvore de trabalho limpa.
Nenhuma dependência nova. Nenhum Docker utilizado, conforme o contrato deste projeto.
Não foi tocado o main; a integração fica com o coordenador, conforme o despacho.
A ferramenta TodoWrite não está exposta nesta sessão.

A revisão automática bloqueou a remoção recursiva (`blocked by policy`), mesmo com a validação
do caminho absoluto dentro da worktree. Conforme a exceção do contrato, preservei as pastas
abaixo para limpeza pelo coordenador; não tentei contornar o bloqueio:

- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-e2e-instaveis/tmp`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-e2e-instaveis/frontend/test-results`

Os logs de evidência já estão na pasta durável indicada no início do relatório. Os ambientes
`.venv`, `frontend/node_modules` e o build em `frontend/dist` foram preservados para revisão.

## Autorrevisão e limites

O diff está restrito ao teste de rascunho longo e aos controles da revisão semanal.
O novo `disabled={save.isPending}` comunica a trava de salvamento que `go` já conferia;
não muda a regra de gravação.
O `Button` compartilhado repassa `disabled` ao elemento nativo e já possui o estilo para esse
estado. Nenhum novo componente ou abstração foi necessário. A resposta simulada é liberada
em `finally`, inclusive quando o assert falha.

O relógio do servidor continua real, como nos demais e2e. As semanas deste teste estão no passado
e não dependem da seleção automática do período pendente. A revisão não usa mais a mesma chave
entre projetos ou repetições; o banco ainda é descartado ao terminar a invocação do Playwright.

Os problemas de foco de DriveWealth/Metas, o rótulo vazio do Céu e o timeout de weather sob carga
continuam como follow-ups não reproduzidos, com as repetições registradas. Não foram tratados
como corrigidos só porque passaram isolados.

## Primeira rodada do gate e ajuste

O primeiro gate passou backend (2.153), contrato, lint, build e Vitest (242), mas o desktop terminou
com 415 passagens e três falhas: Ajustes 281 e os conflitos “minha”/“nova” em Semana 87.
Log completo: `check-1.log`. O teste do rascunho longo passou nessa rodada.

As duas falhas de conflito vieram da minha primeira implementação: acrescentei `disabled` também
para conflitos e texto longo. Os testes existentes clicam durante o conflito para conferir que
nenhum PUT adicional é enviado; com o botão desabilitado, o click passou a esperar indefinidamente.
Restringi a correção a `save.isPending`, que é a causa demonstrada do clique perdido. Os testes
existentes não foram alterados. A validação conjunta final passou:

```text
npx --no-install playwright test reviews.spec.ts:96 semana.spec.ts:87 --workers=1 --repeat-each=5
40 passed (1.4m)
```

Log: `reviews-conflict-green.log`. São cinco execuções de rascunho longo e de cada uma das três
variantes de conflito, em desktop e celular. O segundo gate completo passou sem exceções.

## Resumos literais dos gates

Comando nas duas rodadas: `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1`,
com `TOMORROW_PATH_E2E_PORT=8808`, `VITEST_MAX_WORKERS=2` e `VIRTUAL_ENV` limpo.
Os logs completos estão em `check-1.log` e `check-2.log`, na pasta de logs duráveis indicada acima.
O gate é o do implementador, antes do commit; o código validado é o mesmo entregue no commit final.

Primeira rodada, código 1:
```text

==> Resumo do gate — TomorrowPath
HEAD 02e2105 · branch wp/fix-e2e-instaveis · árvore limpa: não · 2026-10-29 22:54 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     16.8 s 0 achados em 1942 arquivos e 0 commits
privacidade das fixtures   ok                     13.3 s 2 passed, 2153 deselected in 10.09s
ruff check                 ok                        1 s All checks passed!
ruff format --check        ok                        1 s 342 files already formatted
mypy                       ok                     12.5 s Success: no issues found in 182 source files
pytest                     ok                    2181.1 s 2153 passed, 2 deselected in 2177.30s (0:36:17)
contrato da API            ok                     13.2 s openapi.json e types.ts em dia
oxlint                     ok                      0.9 s > oxlint --deny-warnings
build                      ok                     20.8 s [32m✓ built in 1.41s[39m
vitest                     ok                     12.7 s    Duration  11.08s (transform 3.92s, setup 0ms, import 9.84s, tests 2.65s, environment 7ms)
e2e desktop                FALHOU (código 1)     461.6 s   415 passed (7.6m)
e2e celular                não rodou                 0 s 
Falhou em 'e2e desktop'.
```

Segunda rodada, código 0:
```text

==> Resumo do gate — TomorrowPath
HEAD 02e2105 · branch wp/fix-e2e-instaveis · árvore limpa: não · 2026-10-29 23:43 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     20.8 s 0 achados em 1942 arquivos e 0 commits
privacidade das fixtures   ok                     87.7 s 2 passed, 2153 deselected in 85.15s (0:01:25)
ruff check                 ok                      0.7 s All checks passed!
ruff format --check        ok                      0.9 s 342 files already formatted
mypy                       ok                        2 s Success: no issues found in 182 source files
pytest                     ok                    2460.4 s 2153 passed, 2 deselected in 2457.47s (0:40:57)
contrato da API            ok                     12.2 s openapi.json e types.ts em dia
oxlint                     ok                      0.8 s > oxlint --deny-warnings
build                      ok                     18.4 s [32m✓ built in 1.05s[39m
vitest                     ok                     17.5 s    Duration  15.69s (transform 12.45s, setup 0ms, import 14.30s, tests 6.46s, environment 6ms)
e2e desktop                ok                    405.6 s   418 passed (6.7m)
e2e celular                ok                    377.1 s   407 passed (6.2m)
Tudo verde.
```

A falha transitória de Ajustes 281 não apareceu na segunda rodada. Ela não foi alterada e fica
registrada para acompanhamento; não foi usada a exceção de repetir apenas e2e na entrega final.

## Arquivos e estado final

Saída de `git diff --name-only 02e21051562d2bd560cba5646ded38ac54410a57..HEAD`:

```text
frontend/e2e/reviews.spec.ts
frontend/src/views/Semana/Review.tsx
```

Os dois arquivos estão no escopo da correção da revisão e da sua regressão. O relatório e os
logs ficam fora do git, no local exigido pelo despacho. `git status --short` terminou vazio.
A porta 8808 não tem processo em escuta; os servidores iniciados pelos e2e foram encerrados.
A integração fica com o coordenador, conforme a instrução expressa de não tocar no main.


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
