# Correção de coerência de dinheiro

Implementação concluída na branch `wp/fix-dinheiro-coerencia`, base `bd28d9d3d0f6019e0aba947e7825a6a3886438f4`.
Task `task_4eb3c9192bcb`, dispatch `ctx_e66a5a31876b`.

## Implementação e decisões

- Decisão 60: PATCH e regras de categoria propagam categoria e origem aos estornos ativos da compra, incrementando a revisão na mesma transação. A função compartilhada fica em `money/categories.py` e verifica todos os meses afetados antes de escrever. Um estorno em mês fechado devolve o `409 month_closed` existente e toda a operação volta atrás.
- PATCH de categoria própria no estorno ligado retorna `422 reversal_category`, com a mensagem “O estorno segue a categoria da compra.”. As prévias das regras e das propostas do Claude excluem esses estornos; aplicar a proposta continua usando `update_transaction`.
- Importação: `apply_import_category` também chama a propagação. Atualmente esse caminho só categoriza uma inserção; os efeitos vincular/alterar preservam a categoria existente (alterar grava FITID/namespace). Transferência confirmada limpa categoria, mas já recusa compras com estornos ativos dependentes. Não há outro caminho que grave categoria em lançamento.
- Fila e folha de Lançamentos usam o texto acima no lugar do seletor para estorno ligado e não oferecem sugestão local de categoria. Nenhum CSS ou composição foi alterado.
- Decisão 61: `valuation.summary` distingue ausência de movimento elegível de soma líquida zero. Conta e total ficam com guardado/rendeu `null` e motivo `sem_movimentacao`; `guardado_unknown_count` continua contando valores desconhecidos em movimentos existentes, não a ausência de movimentos. `overview._summary` apenas chama o resumo compartilhado. O motivo sem movimentação mantém a precedência que já tinha no overview quando coexistem contas com valor desconhecido.
- O coordenador autorizou explicitamente pelo Orca a mesma guarda no Ano: conta sem nenhum movimento elegível até a data torna o total desconhecido; histórico elegível anterior com nenhum aporte no ano permite zero anual. O cálculo continua usando os movimentos do ano e preserva contas arquivadas durante o ano, sem inventar retiradas.
- Snapshots antigos não são migrados nem reescritos. A regressão preserva explicitamente um snapshot antigo com guardado zero; um novo fechamento congela `null`.

## Auditoria dos consumidores

- `app/services/investments/__init__.py` reexporta o resumo de valuation; o endpoint e o fechamento usam a mesma função.
- `benchmarks.py` usa valuation para as posições e já exige histórico de caixa com `_has_cash_history` para calcular retorno. Não soma guardado como inteiro nem converte `None` para zero.
- `goals/portfolio_progress.py` usa o aplicado conhecido da posição ou movimentos elegíveis por ativo, recusando ausência, valor desconhecido e dados incompletos antes da soma. A origem do dado da meta é diferente do guardado da conta e foi preservada.
- `mcp_server/queries.py` e `core/reviews/sheets.py`: não há ferramenta nem campo de investimentos/guardado no MCP atual. `app/services/reviews/inbox.py` valida números das fichas de mês/semana/fatura; essas fichas também não incluem investimentos. Não foi inventada uma ampliação desse contrato.
- OpenAPI e tipos foram regenerados sem diferença: os campos monetários já eram anuláveis e os motivos/erros já eram texto.

## TDD

Comando inicial: `uv run pytest -q tests/test_money_coherence.py`.

RED: `11 failed in 21.49s`. Falhas esperadas: categoria antiga e revisão parada nos estornos; PATCH próprio aceito; compra aceita apesar do estorno em mês fechado; estorno incluído na prévia da regra; API e fechamento retornando zero; total misto omitindo a conta sem histórico.

GREEN inicial: `11 passed in 19.87s`.

Proposta do Claude: `uv run pytest -q tests/test_money_coherence.py -k claude`.
RED: `1 failed, 1 passed, 13 deselected in 13.51s`, pois a quantidade incluía o estorno ligado. O caso fechado já estava protegido pela propagação implementada.

Ano: `uv run pytest -q tests/rituals/test_year.py -k 'without_movement_history or only_previous_history or unknown_account'`.
RED: `2 failed, 1 passed, 27 deselected in 10.05s`: a conta sem histórico e o total misto ainda davam zero. Histórico anterior já permitia zero.
O teste antigo com uma conta arquivada e outra sem movimentos passou a esperar desconhecido, conforme a decisão explícita do coordenador. As regressões de aporte em conta arquivada e de valor desconhecido de ano anterior foram mantidas.

Interface: após build, `npx --no-install playwright test dinheiro.spec.ts --project=desktop -g 'estorno ligado'`.
RED: `1 failed`, por ausência do texto que substitui o seletor. Na primeira tentativa GREEN, o teste passou pelas verificações de texto/controle, mas procurou “Editar” onde o botão existente se chama “Revisar”; o seletor do teste foi corrigido. A regra de produção não foi relaxada.

GREEN ampliado: `uv run pytest -q tests/test_money_coherence.py tests/rituals/test_year.py tests/test_money_rules.py tests/test_investments_api.py tests/test_investments_overview.py tests/mcp/test_proposals.py`.
Resultado: `169 passed in 348.93s (0:05:48)`.

GREEN da interface: `npx --no-install playwright test dinheiro.spec.ts -g 'estorno ligado'`.
Resultado: `2 passed (58.8s)` (desktop e celular). Porta 8801, VITEST_MAX_WORKERS=2.

O primeiro gate foi interrompido pelo próprio worker após registrar uma falha no backend (21% concluído no log parcial). A coleta identificou `test_corporate_event_does_not_create_position_or_guardado`: ele ainda exigia zero para bonificação sem compra/venda/vencimento. A busca pela mesma expectativa encontrou `test_crypto_deposit_is_event_without_contribution_or_invented_position` na OKX, também um evento sem aporte elegível.

Comando isolado: `uv run pytest -q tests/test_b3_annual.py::test_corporate_event_does_not_create_position_or_guardado tests/test_okx_imports.py::test_crypto_deposit_is_event_without_contribution_or_invented_position`.
RED: `2 failed in 44.01s`, ambos por `None == 0`. As expectativas foram alinhadas à decisão 61 com asserts de guardado/rendeu desconhecidos e motivo `sem_movimentacao`; as verificações de evento e ausência de posição foram preservadas. Nenhuma lógica de importação foi alterada para esse ajuste.
GREEN do mesmo comando: `2 passed in 6.19s`. O gate completo foi reiniciado depois desse ajuste.

## Progresso

- Rastreio e RED: concluídos.
- Implementação e GREEN ampliado: concluídos.
- Gate completo: etapas 1 a 10 passaram; a repetição autorizada dos dois projetos e2e completos também passou após a correção do teste da Pulseira.
- Nenhuma dependência nova, Docker, leitura de dado real, `.env`, listagem de ambiente, stash ou push.
- Revisão independente e merge pertencem ao coordenador.

## Gate e entrega

O gate completo passou das etapas 1 a 10: 2.007 testes de backend e 226 testes Vitest, sem falhas, além de segredos, privacidade, lint, formato, tipos, contrato e build. No desktop, `e2e/reviews.spec.ts:96` passou pelo uso e salvamento do rascunho longo, mas atingiu o timeout procurando o botão “Concluir a revisão” na etapa semanal; resultado `1 failed, 403 passed (7.3m)`. A mudança em `reviews/inbox.py` se limita à seleção de lançamentos para proposta de categoria, não ao fluxo de revisão semanal que falhou. O projeto celular não rodou nessa chamada, porque o gate para no primeiro erro.

Conforme o despacho, foi iniciado novo `npm run build` seguido de `npx --no-install playwright test --project=desktop` e `npx --no-install playwright test --project=celular`, cada projeto isolado, mesma porta 8801. Não houve alteração de código, assert ou timeout para essa repetição. O desktop terminou com `1 failed, 403 passed (8.0m)`: o teste de rascunho longo passou sem alterações, mas `ajustes.spec.ts:489` falhou comparando as coordenadas do texto e do ícone de erro da Pulseira (`text.y=8887.484375`, `icon.y+height=8703.484375`). Ajustes/Pulseira não está no diff.

O coordenador respondeu pelo Orca: “Entregar com ressalva: se o celular passar e ajustes.spec.ts:489 (Pulseira) passar isolado nos dois projetos, conta como gate. A máquina está com três gates ao mesmo tempo; o gate completo do main roda de novo na integração.” O celular completo passou: `393 passed, 11 skipped (7.7m)` (skips condicionais existentes). Contudo, `npx --no-install playwright test ajustes.spec.ts -g 'Pulseira: no estado de erro'` falhou nos dois projetos: `2 failed`; desktop comparou `8887.484375 < 5886.234375` e celular `10505.9375 < 8273.9375`. Portanto essa condição de aceite não foi atendida, e nova orientação foi solicitada ao coordenador antes de commitar. Nessas tentativas, teste e produto de Pulseira ainda estavam intactos; o diagnóstico e a autorização posteriores estão abaixo.

Os erros e traces sintéticos foram preservados em `reports/fix-dinheiro-coerencia-logs/reviews-desktop-error.md`, `reviews-desktop-trace.zip`, `pulseira-desktop-error.md`, `pulseira-desktop-trace.zip` e nos pares `pulseira-isolated-{desktop,celular}-{error.md,trace.zip}`. Os logs completos RED/GREEN e dos gates também estão nesse diretório.
Resumo literal do gate completo:

```text
==> Resumo do gate — TomorrowPath
HEAD bd28d9d · branch wp/fix-dinheiro-coerencia · árvore limpa: não · 2026-10-29 15:07 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     18.9 s 0 achados em 1775 arquivos e 0 commits
privacidade das fixtures   ok                     12.1 s 2 passed, 2007 deselected in 7.03s
ruff check                 ok                      6.2 s All checks passed!
ruff format --check        ok                      4.2 s 330 files already formatted
mypy                       ok                      4.7 s Success: no issues found in 177 source files
pytest                     ok                     2665 s 2007 passed, 2 deselected in 2658.62s (0:44:18)
contrato da API            ok                     11.2 s openapi.json e types.ts em dia
oxlint                     ok                      0.8 s > oxlint --deny-warnings
build                      ok                     23.8 s [32m✓ built in 1.47s[39m
vitest                     ok                     12.1 s    Duration  10.74s (transform 3.55s, setup 0ms, import 9.60s, tests 2.33s, environment 6ms)
e2e desktop                FALHOU (código 1)     442.9 s   403 passed (7.3m)
e2e celular                não rodou                 0 s 
Falhou em 'e2e desktop'.
```

## Diagnóstico da Pulseira e ampliação autorizada

O coordenador informou um GREEN isolado no main e pediu investigação em vez de aceitar a ressalva. A comparação contra `main` confirmou ausência de mudanças no produto Ajustes, CSS, OpenAPI, tipos, lockfile, fixture/servidor e configuração e2e. Um novo build da branch produziu `1 failed, 1 passed (11.2s)` no teste isolado, portanto não bastou reconstruir.

Para o controle, os dois arquivos fonte de Lançamentos modificados foram substituídos temporariamente pelo conteúdo de `main`; o build passou a conter o frontend fonte de main (o outro diff de frontend era apenas o teste de Dinheiro, não embarcado). O backend permaneceu na branch; o trace confirmou somente endpoints inalterados: settings, accounts, band mockado, integrações, configuração de benchmarks e configuração de revisão, sem summary, Ano ou proposta/categoria. Cada execução usou o banco sintético novo do servidor e2e. Um `try/finally` restaurou os bytes dos arquivos; `git diff --name-only` ficou vazio para alterações não staged após a restauração.

Esse frontend de main passou uma vez (`2 passed (8.5s)`), mas `--repeat-each=5` reproduziu o problema: **4 failed, 6 passed (19.4s)**, duas falhas em cada projeto. A instrumentação temporária, sem remover os asserts, comparou a leitura sequencial com uma leitura conjunta no mesmo frame. No caso falho, os valores sequenciais eram ícone y=7842.875 e texto y=9671.9375; na leitura conjunta eram ícone y=9858.9375, altura 20, e texto y=9832.9375: alinhamento correto. Seções de Ajustes carregam em paralelo e deslocam os dois elementos entre as chamadas de `boundingBox`. O teste comparava posições de instantes diferentes.

O coordenador autorizou explicitamente corrigir `frontend/e2e/ajustes.spec.ts:489` em commit separado, com o assunto “Estabiliza o teste da Pulseira em Ajustes”. A correção lê as duas caixas numa avaliação síncrona do DOM e mantém literalmente as duas comparações de y e x. Não há relaxamento de assert, timeout maior, retry nem alteração no produto de Pulseira. As alterações temporárias foram restauradas e os scripts de diagnóstico foram removidos com tmp.

GREEN focado, após rebuild final: `npx --no-install playwright test ajustes.spec.ts dinheiro.spec.ts -g 'Pulseira: no estado de erro|estorno ligado'` → **4 passed (13.0s)**.

## Resultado final

Após o build da branch restaurada e a correção autorizada do teste, `npm run lint` passou e os dois projetos completos terminaram com código zero: desktop **404 passed (7.4m)**; celular **393 passed, 11 skipped (6.1m)**. Os skips condicionais existentes foram preservados. Todas as execuções usaram `VIRTUAL_ENV` removido, `TOMORROW_PATH_E2E_PORT=8801` e `VITEST_MAX_WORKERS=2`.

Isso conclui o gate pela alternativa autorizada no despacho: etapas 1 a 10 verdes no gate completo, novo build e os dois projetos e2e executados separadamente com sucesso. A chamada original do gate não foi toda verde; suas falhas e a investigação estão registradas acima, sem ocultar as tentativas anteriores. Logs finais: `fix-dinheiro-coerencia-logs/final-rebuild.log`, `final-frontend-lint.log`, `final-focused-e2e.log`, `final-desktop.log` e `final-celular.log`.

Commits, sem push:

- `fc49fd92c12d1f63186b77fd06e2c52c47e0b8e9` — Corrige categorias de estornos e guardado sem histórico (15 arquivos).
- `ea0e1896b65ab28cad1334f3dcc458c01cf4db52` — Estabiliza o teste da Pulseira em Ajustes (somente `frontend/e2e/ajustes.spec.ts`).

A revisão final do diff e `git diff --check` passaram. Não houve mudança de schema, dependência ou snapshot existente. A revisão independente e o merge seguem com o coordenador.

Limpeza concluída: `tmp` (incluindo `tmp/pytest`) e `frontend/test-results` foram removidos; `Test-Path` confirmou ausência. Os logs e traces necessários foram copiados antes para o diretório deste relatório. Permanecem apenas o ambiente local de dependências e o build do frontend; nenhum container Docker foi criado ou usado. `git status --short` ficou vazio após os dois commits e a limpeza.

## Correção da revisão

Task `task_fc6620caf07e`, dispatch `ctx_7094598198b6`; base da correção `ea0e1896b65ab28cad1334f3dcc458c01cf4db52`.

### Alterações

- **I1:** `benchmarks.compare` consulta a completude de `valuation.summary.total` antes de simular CDI/IPCA. Uma conta sem movimento elegível, mesmo sem posição, torna a comparação desconhecida com `reason=sem_movimentacao`. Não há filtro por posição nessa decisão. A guarda existente que detecta movimento inicial posterior à primeira posição continua em vigor.
- **I2:** o TWR só é calculado depois das guardas de histórico de movimentos. Ausência de movimentos, valor desconhecido e histórico inicial incompleto retornam `time_weighted_pct=None` e `time_weighted_approximate=False`, pelos padrões do modelo. O valor conhecido da posição atual continua disponível. A ausência de taxas, isoladamente, não invalida um TWR que pode ser calculado com movimentos e posições suficientes.
- **M1:** o coordenador confirmou pelo Orca a redação “Faltam dados das entradas e retiradas para calcular o guardado.” em Ano/Dinheiro e “faltam dados das entradas e retiradas” em Meses. A alternativa “Sem aportes registrados” foi descartada após conferir que `saved_cents=null` também cobre movimentos registrados com valor desconhecido; “entradas e retiradas” já é o termo usado por Investimentos. Os dois textos preservam essa distinção sem afirmar falta de posição.
- Conta com movimentos conhecidos e sem posição continua simulável: a regressão verifica o total integral de CDI/IPCA, enquanto `current_cents` fica desconhecido. O frontend de Investimentos já oculta o botão quando os índices e o percentual são desconhecidos; o novo e2e verifica esse comportamento com `reason=sem_movimentacao`, sem alterar o componente.

Esta correção substitui a conclusão anterior da auditoria de consumidores sobre `benchmarks.py`: a guarda existente não era suficiente para contas sem posição e era executada depois do cálculo do TWR.

### RED e GREEN

Backend RED:

```powershell
$env:VIRTUAL_ENV=$null
uv run pytest -q tests/test_benchmarks.py -k 'without_cash_history or insufficient_cash_history or missing_position_of_an_account'
```

Resultado: **4 failed, 2 passed, 15 deselected in 8.86s**. A conta sem histórico nem posição ainda retornava CDI parcial de 103020 centavos com as taxas sintéticas da fixture. A conta sem histórico com posição retornava o motivo antigo. Duas posições de 100000 e 110000 centavos produziam `10.0` sem movimentos e também quando o movimento inicial tinha valor desconhecido. Os controles de histórico tardio e de movimento conhecido sem posição já passavam.

Backend GREEN:

```powershell
uv run pytest -q tests/test_benchmarks.py tests/test_benchmarks_core.py tests/test_money_coherence.py tests/test_investments_overview.py
```

Resultado: **55 passed in 81.29s (0:01:21)**. Os testes usam SQLite temporário e taxas sintéticas via `httpx.MockTransport`. Ruff check e format dos dois arquivos Python também passaram.

Interface RED, após `npm run build`, em `frontend/`:

```powershell
$env:TOMORROW_PATH_E2E_PORT='8801'
$env:VITEST_MAX_WORKERS='2'
npx --no-install playwright test ano.spec.ts benchmarks.spec.ts --project=desktop -g 'guardado sem histórico|sem movimentos não oferece'
```

Resultado: **1 failed, 1 passed (14.7s)**. O Ano ainda exibia “sem conta de investimento com posição”. O teste de Investimentos já passava com o contrato corrigido, confirmando que não era necessária uma mudança adicional no componente.

Interface GREEN, após novo build:

```powershell
npx --no-install playwright test ano.spec.ts benchmarks.spec.ts -g 'guardado sem histórico|sem movimentos não oferece'
```

Resultado: **4 passed (17.6s)**, desktop e celular. O teste do Ano confere Meses e Dinheiro, ausência de zero e da explicação incorreta, link para investimentos, acessibilidade nos dois temas, largura e alvos no celular.

Logs duráveis: `fix-dinheiro-coerencia-logs/review-red.log`, `review-green.log`, `review-red-build.log`, `review-e2e-red.log`, `review-green-build.log` e `review-e2e-green.log`.

### Gate da correção

O comando `powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1` passou as etapas 1 a 10: 2.011 testes de backend e 226 Vitest, além de segredos, privacidade, lint, formato, tipos, contrato e build. A execução usou `VIRTUAL_ENV` removido, `TOMORROW_PATH_E2E_PORT=8801` e `VITEST_MAX_WORKERS=2`. Log completo: `fix-dinheiro-coerencia-logs/review-gate.log`.

O desktop terminou com **1 failed, 405 passed (6.4m)**. A falha foi em `frontend/e2e/propostas.spec.ts:281`, “Descartar permite desfazer sem POST: tarefa”: a fixture detectou um `console.error`; o trace identifica `Failed to load resource: net::ERR_NO_BUFFER_SPACE` ao carregar `/api/settings`. O diff desde `bd28d9d` está vazio para esse teste, a fixture, a tela de tarefas e o componente de propostas. O celular não rodou nessa chamada porque o gate para no primeiro erro. Erro e trace preservados em `review-propostas-desktop-error.md` e `review-propostas-desktop-trace.zip`, no diretório de logs.

A alternativa autorizada pelo despacho foi concluída: `npm run build`, `npx --no-install playwright test --project=desktop` e `npx --no-install playwright test --project=celular`, em chamadas sequenciais separadas dos projetos, mantendo as mesmas variáveis e sem alterar código, assert, timeout ou retry. O build passou; desktop **406 passed (6.7m)**; celular **395 passed, 11 skipped (7.7m)**. Os dois projetos retornaram código zero. O teste de propostas que falhou na chamada original passou na repetição. Os 11 skips são condicionais existentes, sem mudança nesta correção. Logs: `review-rebuild.log`, `review-desktop.log` e `review-celular.log`.

O gate foi atendido pela alternativa expressamente autorizada: etapas 1 a 10 verdes e novo build seguido dos dois projetos completos verdes isoladamente. A chamada original do gate falhou no e2e desktop; esse resultado permanece registrado abaixo, sem tratá-la como uma execução integralmente verde.

Resumo literal da chamada original:

```text
==> Resumo do gate — TomorrowPath
HEAD ea0e189 · branch wp/fix-dinheiro-coerencia · árvore limpa: não · 2026-10-29 17:06 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     24.9 s 0 achados em 1775 arquivos e 2 commits
privacidade das fixtures   ok                     10.1 s 2 passed, 2011 deselected in 6.67s
ruff check                 ok                      0.8 s All checks passed!
ruff format --check        ok                      0.8 s 330 files already formatted
mypy                       ok                      2.8 s Success: no issues found in 177 source files
pytest                     ok                    2203.1 s 2011 passed, 2 deselected in 2200.32s (0:36:40)
contrato da API            ok                      9.4 s openapi.json e types.ts em dia
oxlint                     ok                      0.7 s > oxlint --deny-warnings
build                      ok                     17.3 s [32m✓ built in 991ms[39m
vitest                     ok                     11.2 s    Duration  9.67s (transform 2.76s, setup 0ms, import 7.48s, tests 3.06s, environment 6ms)
e2e desktop                FALHOU (código 1)     388.8 s   405 passed (6.4m)
e2e celular                não rodou                 0 s 
Falhou em 'e2e desktop'.
```

### Escopo e entrega da correção

Seis arquivos no diff da correção: `app/services/investments/benchmarks.py`, `tests/test_benchmarks.py`, `frontend/src/views/Ano/Dinheiro.tsx`, `frontend/src/views/Ano/Meses.tsx`, `frontend/e2e/ano.spec.ts` e `frontend/e2e/benchmarks.spec.ts`. Não há mudança de contrato, dependência, CSS, schema nem snapshot. Nenhum Docker, stash, push, `.env` ou dado real foi usado. Revisão independente e integração seguem com o coordenador.

Commit da correção: **`0f99c73639fac10d459e128bafc92fd1bac7c4fd` — Corrige índices e retorno sem histórico de investimentos**. Mensagem de uma linha, sem trailer, sem push. `git status --short` ficou vazio e `git diff ea0e189..HEAD --check` passou. A leitura do diff não encontrou mudanças fora do escopo nem novos problemas; a revisão independente continua com o coordenador.

Saída de `git diff --name-only ea0e189..HEAD`, conferida contra o despacho:

```text
app/services/investments/benchmarks.py
frontend/e2e/ano.spec.ts
frontend/e2e/benchmarks.spec.ts
frontend/src/views/Ano/Dinheiro.tsx
frontend/src/views/Ano/Meses.tsx
tests/test_benchmarks.py
```

**Limpeza bloqueada pela política automática:** o comando PowerShell de remoção recursiva foi recusado com `blocked by policy`, antes de executar. Ele usava `Remove-Item -LiteralPath`, validava os caminhos sob a raiz da worktree e recusava links de diretório. Não tentei contornar a recusa. `Test-Path` confirmou que permanecem as duas pastas abaixo; a exceção de limpeza do `codex-contract.md` permite entregar com os caminhos registrados para o coordenador apagar:

- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-dinheiro-coerencia/tmp`
- `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/fix-dinheiro-coerencia/frontend/test-results`

São os temporários e resultados sintéticos dos testes deste trabalho; os logs necessários já estão no diretório durável deste relatório. Os ambientes de dependências preexistentes e o build do frontend foram preservados. O encerramento do Playwright terminou com código zero e a verificação da porta 8801 encontrou zero listeners. Nenhum Docker foi criado ou reutilizado.

Durante o gate, o coordenador pediu remover o `fix-dinheiro-coerencia-logs/collected.log` antigo: a coleta de testes incluía identificadores sintéticos que disparavam a varredura de segredos no main. Removi somente esse arquivo, sem abrir nem reproduzir seu conteúdo, e confirmei a ausência com `Test-Path=False`. Os outros logs foram preservados.

O usuário acrescentou a integração na branch principal às instruções globais. O coordenador confirmou pelo Orca que, nesta orquestração, ele fará essa integração depois da revisão independente e pediu encerrar o trabalho do worker com gate, commit, relatório e `worker_done`, sem alterar main. A integração continua como obrigação da entrega do pacote pelo coordenador; não será declarada concluída neste relatório sem evidência do merge.
