# Orquestração do que falta: plano de execução

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Integrar no `main` os 27 WPs do MVP, da V1 e do "Depois" que não dependem do dono, na ordem e com os modelos do design aprovado.

**Architecture:** O orquestrador (sessão principal do Claude Code) despacha um worker por WP pelo Orca, cada um na sua worktree e branch. Ele também despacha o revisor e integra em série no `main`, com o gate completo depois de cada merge. Cada WP faz o próprio TDD e segue a linha dele em `docs/plan/05-plano-de-implementacao.md` §3, com as mudanças listadas aqui.

**Tech Stack:** Orca (`orca orchestration`), Claude Code (Opus 5.5, Sonnet 5.5, Haiku 5.5), Codex (`gpt-6.1-sol`, `gpt-6-astra`, `gpt-6.1-terra`), Python 3.12 + uv + FastAPI + SQLite, React + Vite + TypeScript, Playwright, Vitest.

**Spec:** `docs/superpowers/specs/2026-10-27-orquestracao-restante-design.md`. Base: `docs/plan/05-plano-de-implementacao.md`.

## Global Constraints

- Tudo de `.superpowers/sdd/05-plano/global-constraints.md` vale em todo WP. A §1 (modelos) passa a ser a do spec, §3.
- Workers nunca abrem `C:\Users\Felipe\Documents\Extratos`, o `.env`, o banco real do app nem a pasta do Gadgetbridge.
- OKX: só `GET`. Nenhuma chave real em teste; respostas escritas à mão pela documentação pública, com valores fictícios.
- Nenhum worker registra tarefa no Agendador do Windows nem chama `claude -p` de verdade.
- No máximo 6 workers ao mesmo tempo. Cada worktree usa a sua porta de e2e (§"Portas").
- Commits: uma linha em pt-BR, sem `Co-Authored-By`. Sem push.
- Achado alto ou médio volta ao autor com um nível de esforço acima e um teste de regressão. Achado baixo vira pendência em `docs/orquestracao/execucao.md`. Depois da correção, o merge não exige nova revisão.
- Escalada: duas falhas da mesma tarefa sobem um degrau (Sonnet → Sol `high` → Astra `medium` → Astra `high`). `xhigh` só com motivo em `execucao.md`. Fable fora.

## Review Focus

1. **Duas seções novas de Ajustes na mesma onda** (V-1, V-7, V-9, V-10 e depois V-4, V-6). O esperado: depois de cada merge, todas as seções aparecem na navegação de Ajustes e as anteriores continuam abrindo. Teste: cada um desses WPs acrescenta ao `frontend/e2e/ajustes.spec.ts` um caso que abre a própria seção pela navegação. O orquestrador confere no merge que os casos dos WPs anteriores continuam lá.
2. **Segredo novo vazando por um caminho que o WP não toca**: exportação completa, log, resposta do MCP. O esperado: o valor do segredo nunca aparece. Teste: V-1, V-7, V-9 e X-9 gravam um segredo fictício no cofre simulado. Cada um confere que ele não aparece na saída de `app/services/money/exports.py` (exportação completa), em `caplog`, nem em `tools/call` do MCP, quando o MCP já estiver no `main`.
3. **Importação ou sincronização depois de um mês fechado.** É o caso de OKX pela API, DriveWealth, B3 e Pluggy trazendo dado de um mês já fechado. O esperado: o snapshot do fechamento não muda, e o mês só muda se for reaberto com motivo. Teste: 1.9a cria `test_snapshot_imutavel_apos_importacao`. V-1, V-7 e V-8 repetem o caso com a própria fonte.
4. **Dado novo aparecendo no MCP sem decisão.** Sono, humor, Pluggy e Last.fm ficam na lista "nunca expor" (`04` §5.5). O esperado: `tools/list` e as fichas não mudam. Teste: o snapshot de `tools/list` da V-4 fica no `main`. Cada WP de dado novo depois da V-4 (V-1, V-10, X-3, X-9, X-10) roda esse snapshot sem alteração, mais um teste de que as fichas não trazem o campo novo.
5. **Job diário sem rede ou com a fonte fora** (V-7, V-9, V-10, X-2, X-14). O esperado: o app abre e mostra a tela; a fonte aparece em Ajustes como "sem atualização desde <data>", sem zero e sem erro na tela principal. Teste: cada job tem `test_<fonte>_sem_rede_mantem_ultimo_valor_com_data`, com `httpx.MockTransport` levantando `ConnectError` (ou a pasta ausente, na V-10), e `/api/health` responde 200.

---

## Como cada WP roda (vale para as tarefas 2 a 27)

Cada tarefa abaixo diz só o que muda entre WPs: worktree, modelos, porta, ajustes à linha do plano e interfaces. Os passos são sempre estes:

- [ ] **1. Brief.** O orquestrador escreve o brief do WP pelo modelo da §3 do plano 05 ("Briefing de todo WP"). O brief tem as fontes obrigatórias da linha e do mapa §1.1 e os arquivos que o WP pode tocar. Também traz os critérios de aceite literais, já com os ajustes desta tarefa, e o bloco de Interfaces desta tarefa copiado. Inclui ainda o contrato do worker (`codex-contract.md` para Codex), a porta de e2e e a regra de TDD com RED/GREEN no relatório.
- [ ] **2. Despacho.** `orca orchestration worker-start` na worktree `C:/Users/Felipe/Documents/GitHub/tomorrow-path-wp/<id>-<slug>`, branch `wp/<id>-<slug>`, a partir do `main` atual, com o modelo e o esforço da tarefa. Ler o terminal e confirmar que o worker está trabalhando. Se o texto ficou colado sem envio, mandar Enter.
- [ ] **3. Espera.** `orca orchestration check --wait`. Pergunta do worker é respondida com o spec e o plano. Pergunta que só o dono responde vai para `execucao.md` como pendência, e o worker segue pela opção mais conservadora.
- [ ] **4. Gate do worker.** O relatório em `.superpowers/sdd/05-plano/reports/<id>.md` traz RED/GREEN e o bloco do `scripts/check.ps1` verde, com `TOMORROW_PATH_E2E_PORT` da worktree. Sem isso, volta ao worker.
- [ ] **5. Revisão.** Uma sessão nova despachada com o revisor da tarefa (spec §3 "Revisão"). Ela confere o diff contra as fontes e os aceites. Quando a tarefa pede, roda também a revisão de tela (Opus `medium`, `design:design-critique` e `design:accessibility-review` sobre as capturas do e2e) e a de segurança (`security-review`). O resultado vai para `.superpowers/sdd/05-plano/reviews/<id>-<tipo>.md`.
- [ ] **6. Correção.** Achado alto ou médio volta ao autor, com teste de regressão. Baixo vai para `execucao.md`.
- [ ] **7. Integração.** No `main`:
  1. `git merge --no-ff wp/<id>-<slug>`;
  2. mover a migração de `pending/` para o próximo número e registrar em `app/db.py` `_MIGRATIONS`;
  3. em conflito de `openapi.json` ou `types.ts`, regenerar com `uv run python scripts/gen_openapi.py` e `npm run gen:api`;
  4. rodar `scripts/check.ps1` completo com `$env:VIRTUAL_ENV=$null` e a porta 8799.

  Se só o e2e falhar, rodar desktop e celular sozinhos antes de investigar (incidente das portas em `execucao.md`).
- [ ] **8. Registro.** Atualizar a linha em `docs/orquestracao/progresso.md` (quem implementou, quem revisou, "integrado", contagem do topo) e anotar decisões e desvios em `execucao.md`. Commit: `Integra <id>: <título curto>`.
- [ ] **9. Limpeza.** `orca orchestration worker-release` e remoção da pasta temporária do worker: primeiro os pontos de junção com `cmd /c rmdir`, depois `rd /s /q`, só com o prefixo exato do WP.

### Portas

Seis vagas, uma porta de e2e por vaga: 8801, 8802, 8803, 8804, 8805, 8806. A vaga se libera no passo 9. O `main` usa 8799.

### Despacho por modelo

| Modelo da tarefa | Como despachar |
|---|---|
| Opus 5.5, Sonnet 5.5, Haiku 5.5 | worker Claude Code pelo Orca com `--model` do modelo e o esforço da tarefa |
| Sol 6.1, Astra 6, Terra 6.1 | worker Codex pelo Orca com `gpt-6.1-sol`, `gpt-6-astra` ou `gpt-6.1-terra` e `model_reasoning_effort` da tarefa |

Antes do primeiro despacho de cada modelo, conferir os nomes das opções com `orca orchestration worker-start --help`.

---

### Task 1: Documentos e memória com a nova política

**Files:**
- Modify: `docs/plan/05-plano-de-implementacao.md` (§2: nota no topo apontando para o spec; §4: ondas A a D e as três mudanças do DAG; linha 1.9 dividida em 1.9a e 1.9b; linha X-1 com dependência 1.14; X-11 com a dependência 1.11)
- Modify: `docs/orquestracao/progresso.md` (frase da política de modelos; linhas 1.9a e 1.9b no lugar da 1.9; total passa de 76 para 77 WPs)
- Modify: `.superpowers/sdd/05-plano/global-constraints.md` §1 (tabela do spec §3, revisão e escalada; segurança pelo Astra `high`)
- Modify: `docs/orquestracao/execucao.md` (entrada de 28/10 com as decisões do spec §7)
- Modify: memória `economia-de-modelos.md`

- [ ] **Step 1:** Fazer as edições acima. O orquestrador faz isso direto, porque é mecânico.
- [ ] **Step 2:** `powershell -File scripts/check.ps1 -SoDocs`. Esperado: "Tudo verde."
- [ ] **Step 3:** Commit `Atualiza o plano e a política de modelos`.

---

## Onda A (só depende do `main`)

Ordem de subida das primeiras seis vagas: 1.9a, V-4, V-9, V-7, V-10 e 1.3. As demais entram conforme as vagas liberam, na ordem das tarefas.

### Task 2: 1.9a — Fechamento do mês: estado, serviço e rotas

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium`.
**Linha do plano:** 1.9, só a parte de backend.
**Files:** `app/services/rituals/month.py`, `app/routers/rituals_month.py`, `app/migrations/pending/month_close.sql`, `tests/rituals/test_month.py`. Nada em `frontend/`.
**Ajustes à linha:** não depende de 1.4 nem 1.5. As pendências do fechamento vêm de lançamentos sem categoria, faturas escolhidas sem conciliar e importações com prévia aberta, de qualquer fonte. Os aceites de backend da linha valem inteiros: recusa com lista de pendências, snapshot imutável com valor por conta de investimento, classe, moeda e câmbio do dia, e reabrir acrescentando evento. Os aceites de tela e e2e vão para a 1.9b.

**Interfaces:**
- Consome: serviços de 1.6, 1.8, 1.13 e 1.2 do `main`.
- Produz:
  - `GET /api/rituals/months/{month}`;
  - `POST /api/rituals/months/{month}/review`;
  - `POST /api/rituals/months/{month}/close` e `POST /api/rituals/months/{month}/reopen` (corpo com `expected_revision`; `reopen` com `reason`), como em `03` §6;
  - tabelas `month_close` e `month_event` como em `03` §4.1;
  - `app/services/rituals/month.py` exporta `get_month(conn, month: str) -> MonthView`, `close_month(conn, month: str, expected_revision: int) -> MonthView` e `reopen_month(conn, month: str, reason: str, expected_revision: int) -> MonthView`;
  - `MonthView.pending: list[MonthPending]`, com `kind` em `{"sem_categoria", "fatura_sem_conciliar", "importacao_aberta"}`;
  - lista `MonthView.alerts: list[MonthAlert]`, vazia até a V-5.

- [ ] **Teste da Review Focus 3:** `test_snapshot_imutavel_apos_importacao`. Fecha outubro, importa um lote B3 sintético com data em outubro, confere que o `snapshot_json` do evento de fechamento é idêntico byte a byte e que `GET` mostra o lançamento novo como pendência só depois de reabrir.

### Task 3: 1.3 — Leitor OFX

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`.
**Linha do plano:** 1.3.
**Ajustes à linha:** as fixtures são sintéticas, escritas pela norma OFX 1.x (SGML) e 2.x (XML), sem a 0.2. Em `tests/fixtures/ofx/README.md`, registrar que a conferência com os arquivos reais do Inter e do BB fica para depois da 0.2.
**Interfaces:**
- Consome: o contrato de leitor da 1.2.
- Produz: o leitor registrado para a extensão `.ofx` no mesmo registro que os leitores B3 e OKX usam.

### Task 4: V-4 — Servidor MCP somente leitura

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium` (código) e Astra 6 `high` (segurança). Tela de Ajustes: Opus `medium`.
**Linha do plano:** V-4, inteira.
**Ajustes à linha:** `ficha_do_mes` usa `get_month` da 1.9a quando ela estiver no `main`. Se a V-4 integrar antes, `ficha_do_mes` lê só fluxo, categorias, fatura e parcelas dos serviços da 1.8, e o estado do fechamento entra na Task 20 (V-6).
**Interfaces:**
- Produz: `core/reviews/sheets.py` com `week_sheet(conn, start: date, *, today: date) -> dict` e `month_sheet(conn, month: str, *, today: date) -> dict` (data de referência injetada; sem relógio no `core`), usados pela V-6 e pela X-4. Produz também o snapshot `tests/mcp/snapshots/tools_list.json`, da Review Focus 4.

### Task 5: V-7 — OKX por API só leitura

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium` (código) e `high` (segurança). Tela de Ajustes: Opus `medium`.
**Linha do plano:** V-7, inteira.
**Ajustes à linha:** as fixtures em `tests/fixtures/okx/` são escritas à mão pela documentação pública v5. O README diz isso e a data da documentação consultada. Testes das Review Focus 2, 3 e 5.
**Interfaces:**
- Produz: o job diário registrado em `app/jobs/` com o nome `okx_sync`, e `app/services/investments/okx_sync.py::sync(conn, client) -> SyncResult`. A X-14 consome o cliente em `core/integrations/okx.py` para saber quais moedas têm par.

### Task 6: V-9 — Cotações dos EUA pelo Tiingo e câmbio pela PTAX

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium` (código) e `high` (segurança). Telas: Opus `medium`.
**Linha do plano:** V-9, inteira.
**Ajustes à linha:** os preenchimentos de fim de mês pelo extrato da DriveWealth valem quando a V-8 estiver no `main`. Se a V-9 chegar antes, o teste usa um `price` com fonte `drivewealth-extrato` inserido direto. Testes das Review Focus 2 e 5.
**Interfaces:**
- Produz: `app/services/investments/prices.py` com `latest_price(conn, asset_id: int, on: date) -> PriceQuote | None` e `fx_rate(conn, currency: str, on: date) -> FxQuote | None`. Os dois devolvem valor, fonte e data. A X-2 consome esses dois.

### Task 7: V-1 — Meu Pluggy opcional

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium` (código) e `high` (segurança). Tela de Ajustes: Opus `medium`.
**Linha do plano:** V-1, inteira.
**Ajustes à linha:** as fixtures são escritas à mão pela documentação pública da Pluggy, com valores fictícios. A leitura da Resolução Conjunta nº 21/2026 fica no relatório, como pede a linha. Testes das Review Focus 2, 3 e 4.

### Task 8: V-10 — Sono pelo Gadgetbridge

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`. Tela de Ajustes: Opus `medium`.
**Linha do plano:** V-10, inteira.
**Ajustes à linha:** não espera a P-GB. O SQLite sintético é montado pelo esquema `XIAOMI_*` de uma versão fixada do Gadgetbridge, citada no README da fixture. Testes das Review Focus 4 e 5.
**Interfaces:**
- Produz: `core/integrations/gadgetbridge.py::read_sessions(path: Path, since: datetime | None) -> list[SleepSession]`. A X-3 estende o mesmo módulo.

### Task 9: V-8 — Extrato mensal da DriveWealth

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium`. Telas (prévia com REIT, custo inicial): Opus `medium`.
**Linha do plano:** V-8, inteira.
**Ajustes à linha:** a 0.2 está parada, então a V-8 cria o gerador de PDF sintético em `tests/fixtures/pdf/gerador.py`, a partir das linhas de texto da fixture. O formato da função é `gerar_pdf(linhas: list[str], destino: Path) -> Path`, com `reportlab` como dependência de desenvolvimento e o motivo no relatório. A V-8 também cria `core/imports/pdf/__init__.py`, com o registro de leitores de PDF por título. Teste da Review Focus 3.
**Interfaces:**
- Produz:
  - `core/imports/pdf/__init__.py::register(title_pattern: str, reader)` e `::read_pdf(path: Path) -> ImportBatch`, que a 1.5 reaproveita no fim;
  - `tests/fixtures/pdf/gerador.py::gerar_pdf`.

### Task 10: X-1 — Movimentação e Negociação da B3

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium`.
**Linha do plano:** X-1. **Ajuste:** passa a depender só da 1.14. Fixtures sintéticas pelo formato da `R15` §2.2 e §2.3.

### Task 11: X-7 — LLM local para sugerir categoria

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`. Tela: Opus `medium`.
**Linha do plano:** X-7.
**Ajuste:** o cliente local é injetado e, nos testes, é um dublê. O WP não instala modelo nem servidor local. Ajustes diz "desligado" até o dono apontar um endereço local.

### Task 12: X-8 — Listas do Letterboxd, IMDb e Trakt

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`. Tela: Opus `medium`.
**Linha do plano:** X-8, inteira. As fixtures são sintéticas, pelo cabeçalho público de cada exportação.

### Task 13: X-13 — Uma conta ou ativo dividido entre metas

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium`. Tela do seletor da reserva: Opus `medium`.
**Linha do plano:** X-13.
**Ajuste:** a fração entra em `goal_link`, sem quebrar a regra da 3.9 de que um par é a fonte principal de uma meta só. O par passa a ser principal de várias metas quando as frações somam 100%. O e2e `goal-portfolio.spec.ts` continua passando.

### Task 14: Docs das fases 2 e 3 (2.12 e 3.10)

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Haiku 5.5 `low` (linguagem); o orquestrador revisa o conteúdo.
**Linhas do plano:** 2.12 e 3.10, só com o que já está integrado.
**Ajuste:** a agenda do Google (2.1) e o modo offline (2.6) entram como "ainda não", com o passo do dono (P-G, P-T). As notas de versão ficam para os releases. Verificação: `scripts/check.ps1 -SoDocs`.

---

## Onda B

### Task 15: 1.9b — Tela Mês: fechamento e importação

**Implementa:** Opus 5.5 `high`. **Revisa:** Sol 6.1 `medium` (código) e outra sessão do Opus 5.5 `medium` (tela).
**Depende de:** Task 2.
**Linha do plano:** 1.9, a parte de frontend, com `D:mes-fechamento` e `D:mes-importacao`.
**Ajustes à linha:** o e2e `frontend/e2e/mes.spec.ts` importa OFX (fixture da Task 3) e B3 de fixture, e lança um manual. Depois revisa só o que as regras não resolveram, fecha, reabre com motivo e desfaz um lote. O passo "importar PDF de fatura" fica para a 1.5. A manchete, o subtítulo, os passos e o botão "Fechar outubro" seguem a linha. O mesmo e2e passa em 390 px.
**Interfaces:**
- Consome: as rotas da Task 2.
- Produz: o slot de alertas em `frontend/src/views/Mes/Fechamento/`, que lê `MonthView.alerts` e mostra cada um como uma linha. Fica vazio até a V-5.

### Task 16: X-2 — "No CDI, seria R$ X", inflação e percentual ponderado

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium`. Tela: Opus `medium`.
**Depende de:** Task 6.
**Linha do plano:** X-2. As fixtures das séries 12 e 433 do SGS são escritas à mão. Teste da Review Focus 5.

### Task 17: X-14 — CoinGecko para moeda fora da OKX

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`.
**Depende de:** Task 5.
**Linha do plano:** X-14. Teste da Review Focus 5.

---

## Onda C

### Task 18: V-3 — Ano

**Implementa:** Opus 5.5 `high`. **Revisa:** Sol 6.1 `medium` (código) e outra sessão do Opus 5.5 `medium` (tela).
**Depende de:** Task 15.
**Linha do plano:** V-3, inteira.
**Interfaces:**
- Produz: um ponto de extensão para blocos do Ano. `app/services/rituals/year.py` monta `YearView.blocks: list[YearBlock]` a partir de uma lista registrada de provedores, `register_year_block(key: str, provider: Callable[[Connection, int], YearBlock | None])`. No frontend, `frontend/src/views/Ano/blocks.tsx` mapeia `key` para componente. X-3, X-9 e X-10 registram seus blocos aqui.

### Task 19: V-5 — Alertas no fechamento

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium` (código) e Opus 5.5 `medium` (tela).
**Depende de:** Tasks 2 e 15.
**Linha do plano:** V-5, inteira.
**Interfaces:**
- Consome: `MonthView.alerts` e o slot da Task 15.
- Produz: `core/money/alerts.py::month_alerts(conn, month: str) -> list[MonthAlert]`.

### Task 20: V-6 — Revisão agendada pelo Claude

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium` (código) e `high` (segurança). Blocos "Rascunho do Claude" e Ajustes: Opus `medium`.
**Depende de:** Tasks 4 e 15.
**Linha do plano:** V-6, inteira.
**Ajustes à linha:** o WP entrega os scripts e Ajustes › Revisão agendada com o comando do Agendador pronto para copiar. Nenhum teste nem worker registra a tarefa nem chama `claude -p`; o processo filho é simulado, como a linha já pede. O interruptor começa desligado.
**Interfaces:**
- Consome: `week_sheet` e `month_sheet` da Task 4.
- Produz: `app/services/reviews/inbox.py` com a caixa de rascunhos, que a X-4 e a X-5 estendem.

### Task 21: Docs da fase 1 (1.19)

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Haiku 5.5 `low`.
**Depende de:** Tasks 2, 3 e 15.
**Linha do plano:** 1.19.
**Ajuste:** CSV dos bancos, fatura em PDF e celular entram como "ainda não", com o passo do dono.

---

## Onda D

### Task 22: X-3 — Passos e frequência cardíaca de repouso

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`. Blocos: Opus `medium`.
**Depende de:** Tasks 8 e 18.
**Linha do plano:** X-3. Fica desligado por padrão e registra o bloco no Ano por `register_year_block`. Testes das Review Focus 4 e 5.

### Task 23: X-9 — Last.fm

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`. Bloco: Opus `medium`.
**Depende de:** Task 18.
**Linha do plano:** X-9. Chave fictícia no cofre simulado. Testes das Review Focus 2, 4 e 5.

### Task 24: X-10 — Humor de 1 toque

**Implementa:** Opus 5.5 `medium`. **Revisa:** Sol 6.1 `medium`.
**Depende de:** Task 18.
**Linha do plano:** X-10. Um toque no Encerramento e um bloco no Ano por `register_year_block`. Teste da Review Focus 4.

### Task 25: X-4 — Ferramentas MCP de proposta

**Implementa:** Sol 6.1 `high`. **Revisa:** Astra 6 `medium` (código) e `high` (segurança). Tela "Proposta do Claude": Opus `medium`.
**Depende de:** Tasks 4 e 20.
**Linha do plano:** X-4.
**Ajuste:** o snapshot de `tools/list` muda só pelas três ferramentas novas. O teste confere que a conexão do banco do MCP continua só leitura.

### Task 26: X-5 — Rascunho por fatura importada

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Sol 6.1 `medium`.
**Depende de:** Task 20.
**Linha do plano:** X-5. O gatilho é uma importação de fatura de qualquer leitor: hoje cartão via OFX ou manual, e PDF depois da 1.5.

### Task 27: Docs da V1 (V-11, parcial)

**Implementa:** Sonnet 5.5 `medium`. **Revisa:** Haiku 5.5 `low`.
**Depende de:** Tasks 4 a 9, 18 a 20.
**Linha do plano:** V-11.
**Ajustes à linha:**
- O guia descreve os passos do dono como pendentes: chaves em Ajustes, Gadgetbridge, login do Claude da automação e registro no Agendador.
- O `07` não registra "o comando que funcionou na conta real", porque isso só acontece no fim.
- A V-2 fica como "ainda não".

---

## Fim (quando o dono trouxer os insumos)

### Task 28: Lista de pendências do dono

**Files:** `docs/orquestracao/pendencias-do-dono.md` (novo).

- [ ] **Step 1:** Escrever a lista do spec §5. Cada item tem o passo curto e o link para a seção do guia ou do `04` que explica, e o que ele destrava. Ordem: extratos, Google, Tailscale, chaves, Gadgetbridge, automação, Relatório da B3.
- [ ] **Step 2:** `scripts/check.ps1 -SoDocs` verde. Commit `Lista as pendências do dono`.

### Task 29: Retomada depois das pendências

Não despachar antes de o dono entregar cada insumo. Quando chegar, seguir o DAG do plano 05:

| Insumo | Ordem |
|---|---|
| T-1 (extratos e faturas) | 0.2 → 1.4, 1.5 (reaproveita `core/imports/pdf/` e o gerador da V-8) → conferência da 1.3 → caso de PDF no `mes.spec.ts` |
| P-G (Google) | 2.1 → V-2, X-6 |
| P-T (Tailscale) | 1.11 → 2.6 → X-11, X-12 |
| Uso real | 1.12, 2.8, 3.8, V-12, nesta ordem, cada um com o gate verde duas vezes |

Os modelos seguem o spec §3. Com os documentos do plano 05, a 2.1 entra como segredo (Sol `high` e segurança Astra `high`). A 1.11 e a 2.6 entram como borda (Sol `high` e Astra `high`, com telas pelo Opus). Os releases ficam com o orquestrador e a verificação pelo gate.
