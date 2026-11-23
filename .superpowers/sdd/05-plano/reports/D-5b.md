# D-5b — Plano, decisões e orquestração conferidos contra o código

- Modelo: Claude Fable 5.2 (`claude-fable-5-2`). Esforço: a sessão não informa o nível configurado.
- Branch `Felipe-Assis/d5b-plano`, sha `a4f5e65`, 11 commits sobre o `main` (`1f4caf2`), rebase feito no fim.
- Gate: `powershell -File scripts/check.ps1 -SoDocs` verde (segredos: 0 achados; privacidade: 3 passed).
- Só documentação. Nenhum código, teste ou configuração alterado. Temporário `X:/dev-tmp/tomorrow-path/D-5b/` apagado.

## Documentos alterados

| Documento | Motivo |
|---|---|
| `docs/plan/06-decisoes-pendentes.md` | Tirei da lista de aberto o desfazer de hábito no celular (resolvido em 19/11, `74a5a00`); marquei o que está na fila da rodada de 23/11 (N-4, N-5) sem dar como pronto; registrei a decisão do orquestrador sobre IPVA/IPTU e que a retrospectiva do ano espera o dono |
| `docs/orquestracao/progresso.md` | "Rodada atual" apontava a de 09/11; acrescentei a de 23/11 com N-1 integrada (`a053a21`) e N-2 a N-6 fora do `main`; contagem 68/77 conferida; I-3 não é mais "próxima rodada" |
| `docs/orquestracao/pendencias-do-dono.md` | Nomes atuais de Ajustes (Google Agenda, IA (OpenAI), CDI e inflação); item 12 passa a citar as duas variáveis, porque a tela não tem campo; item 14 dizia para avaliar e a avaliação já passou em 19/11; repositório `reading-room`; novo item 18 (aceite do instalador 0.2.0 em conta descartável); seção que aponta as perguntas sem resposta |
| `docs/plan/03-arquitetura.md` | Linhas de estado erradas: `import_profile` "ainda não existe", `/ano` reservada, `/tempo/agenda` vazia, Ajustes em seções, "não há endpoints de Ano nem PWA offline", `calendar_coverage=false`, escopo único do Google, bind só na 8792, "sem LLM remoto", Tailscale adiado; nota datada na tabela de riscos |
| `docs/plan/04-integracoes.md` | `TP_TAILSCALE_OWNER` e `TP_DB_PATH` não existem (são `TOMORROW_PATH_…`), banco é `app.db`; estado de 23/11 do celular e do MCP (16 ferramentas, agenda sem título); chave da OpenAI na tabela do cofre |
| `docs/plan/07-mcp-e-automacao.md` | 5.3 e 7 tratavam como "depois" as propostas (X-4) e o rascunho por fatura (X-5), já entregues |
| `docs/plan/08-gate-e-verificacao.md` | `TOMORROW_PATH_E2E_WORKERS` e `PLAYWRIGHT_OUTPUT_DIR` faltavam; nota de estado: termos proibidos e leitura de XLSX/PDF ainda não estão no teste de privacidade; verificador não é mais fixo no Astra |
| `docs/plan/10-app-desktop-electron.md` | Faltava o estado de 20/11 (instalador 0.2.0 da família e o que resta do aceite) |
| `docs/plan/05-plano-de-implementacao.md` | Resumo parava em 09/11; acrescentei a rodada de 23/11 |
| `docs/adr/README.md` | "Doze decisões" com treze ADRs; coluna Situação dizia "por implementar" e "ainda sem implementação" para o que está em uso |
| `docs/adr/01`, `06`, `07`, `11`, `12` | Nota "Estado em 23/11/2026" onde a implementação andou além: segunda porta e Electron (01); escopos de blocos e Tasks (06, e a linha de status que dizia "não rodou"); desktop inicia as salas (07); resumo de investimentos alinhado (11); ferramentas de proposta (12). Nenhuma decisão foi mudada |
| `docs/research/04-reuso-dos-apps-irmaos.md` | Nota datada: o resumo das salas "ainda não implementado" já existe |
| `docs/README.md` | Aponta o plano da rodada de 23/11 |

## Conferido no código (arquivo:linha)

- Migrações 1 a 49: `app/db.py:9-59`. `import_profile`: `app/migrations/pending/import_profiles.sql:2`.
- Portas 8792 e 8794, ambas em `127.0.0.1`: `app/settings.py:30-32`, `run.py:47-49`; política da 8794: `app/security.py:131,175`.
- Variáveis: `app/settings.py:28-45`; Vite 5175: `frontend/vite.config.ts:14`.
- Gate de 12 etapas, `-SoDocs` (1 e 2) e `-SemE2E` (1 a 10): `scripts/check.ps1:14-32`. E2E: `frontend/playwright.config.ts:7,12,16,23,25`.
- Teste de privacidade sem termos proibidos nem XLSX: `tests/test_fixtures_privacy.py:54-83,111`.
- MCP: 13 ferramentas de leitura e 3 de proposta, `mcp_server/server.py:243-310,371-397`; `requiresUserInteraction` e recusa fora da conversa: `server.py:316,367`; snapshot `tests/mcp/snapshots/tools_list.json`; variável do banco: `server.py:32`.
- Google: escopos em `core/integrations/google_calendar.py:17-21` e `google_tasks.py:13`; polling de 600 s: `app/jobs/google_calendar.py:358`; agenda no "Cabe": `app/services/goals/fit.py:221`; no Hoje: `app/services/rituals/today.py:85`.
- Jobs só com `GET /jobs/{id}`: `app/routers/jobs.py:13`.
- Rotas do frontend: `frontend/src/app/routes.tsx:189-223`. Seções de Ajustes: `frontend/src/views/Ajustes/secoes.tsx:79-117`. Sugestão de categoria só por variável: `Ajustes/SugestaoCategoria` linha 15.
- Desfazer hábito no celular: `frontend/src/views/Mobile/index.tsx:192`.
- IA: `ai_request` e 90 dias: `app/migrations/pending/ai_requests.sql`, `app/services/ai/storage.py:14,39-44`; cofre `openai.api_key`.
- Lembrete do mês nos três primeiros dias: `app/services/reminders.py:95`. Resumo de investimentos: `app/services/investments/valuation.py:335`.
- Desktop: `desktop/rooms.js:3-7`, `desktop/backend.js:78`, `desktop/package.json:3` (0.2.0).
- Sem IPVA/IPTU nem airdrop no código (busca em `app`, `core`, `frontend/src`); 48 `datetime.now` em `app/`.

## Achei e não mudei

- `03` §6: a tabela da API não lista as rotas novas (Ano, Diário, lembretes, IA). Em vez de completar, apontei o `frontend/openapi.json` como lista atual.
- `04`: o corpo é o desenho de 24 e 25/10. Conferi as seções de estado e os nomes de variável e porta; não reconferi linha a linha as 1.400 linhas (por exemplo, a tabela 0.2 ainda põe o `client_id` do Google no `.env`, mas o próprio documento corrige isso no "Estado em 29/10").
- `06`: decisão 62 diz que a S-1 "espera o merge do dono" (registro de 29/10); numeração fora de ordem (73, 75, 74); decisão 64 fala em "histórico só de metadados/hash" e o ADR-13 em texto mascarado guardado 90 dias. As duas valem: o texto fica no banco 90 dias e a lista da tela não o devolve. Não reescrevi.
- `01`, `02` e `09`: não achei estado errado nos marcadores que busquei; não foram relidos inteiros.
- `08` §10 e as políticas de modelo em `05`: registros datados.
- Pendência 16 (push das salas) mantida: o `main` local do `reading-room` está 22 commits à frente do remoto; no `gaming-room` não deu para concluir pelo `git status`.
- ADR-10 e ADRs 02 a 05, 08, 09 e 13: sem nota nova, só a situação no índice.
- Links: nenhum quebrado nos documentos do escopo.

## Defeitos de código

Nenhum defeito novo. Observações que não são defeito: `POST /jobs/{id}/cancel` e `/retry` continuam sem existir (o `03` já diz); a tela Sugestão de categoria não tem campo, só instrui a usar variáveis.

## O que continua em aberto

**Anda sem o dono**
- N-2 a N-6 da rodada de 23/11: ajustes de tela; relógio único e privacidade de XLSX/PDF; prioridade e faixa de valor em Regras; IPVA/IPTU como modelos de conta fixa e airdrop da OKX; "Cabe" da próxima semana.
- Cancelar e repetir job pela API.
- Renda fixa da B3 guardada só como soma por emissor.
- Plano B da revisão agendada por créditos de API (só se o login falhar).
- Pausa longa zerar ou não o contador de duas faltas (ADR-09, fica para o uso real).

**Depende do dono**
- Extratos de Inter, BB e Nubank: 0.2, perfis prontos (1.4), outros layouts de PDF (1.5) e I-3.
- Conta Google real (2.1, V-2, X-6) e Tailscale real (1.11, 2.6).
- Chaves e arquivos reais: OKX, Tiingo/PTAX, DriveWealth, B3 anual, Pluggy, Last.fm, pulseira, Trakt, modelo local, ligar a IA da OpenAI.
- Primeira execução da revisão agendada; aceite visual do banner do Windows; aceite do instalador 0.2.0 em conta descartável.
- Push das salas irmãs.
- Releases 1.12, 2.8, 3.8 e V-12 (gate duas vezes e uso real); X-11 e X-12 adiados por escopo.
- Perguntas sem resposta: cinco do banco de ideias, quatro de finanças no Brasil, duas da conta do Claude e a retrospectiva do ano.
