# Progresso da execução

Atualizado pelo orquestrador a cada merge. Plano: `docs/plan/05-plano-de-implementacao.md`. Decisões e pendências: `execucao.md`. Relatórios e revisões de cada WP: `.superpowers/sdd/05-plano/reports/` e `reviews/`.

Em 19/11, a [auditoria do hub e das salas](../reviews/2026-11-19-integracao.md) verificou a importação com IA, o contrato dos dois produtores e os fluxos de saldo e importação. A [revalidação](../reviews/2026-11-19-revalidacao.md) ampliou a avaliação para seis layouts, testou a classificação e consultou as duas salas por HTTP real.

Rodada atual: [pendências que andam sem o dono, de 23/11](../superpowers/plans/2026-11-23-pendencias-sem-o-dono.md), WPs N-1 a N-8, D-5a e D-5b. Em 23/11 todos estão no `main` local; o estado de cada um está na tabela do fim desta página.

Segunda onda de 09/11: [Diário e Caminho](../superpowers/specs/2026-11-09-diario-e-caminho-design.md), WPs W-1 a W-5 (Opus e Sonnet na execução; Sol e Terra na revisão).

Rodada de 09/11: [auditoria, correções e "diário visual"](../superpowers/specs/2026-11-09-auditoria-correcoes-e-journal.md) (decisões 70 a 74). Os WPs são K-1 a K-4 (correções de dinheiro, jobs, telas e atualização), U-1 a U-5 (ação com ícone, primeira experiência, Ajustes em subpáginas, datas e entrada em camadas), J-1 a J-3 ("Cabe?", "R$ X por dia", cinco maiores compras) e D-4 (docs). Os resultados ficam no CHANGELOG.

Rodada de 08/11: [correções e integração](rodada-2026-11-08.md). A-1, B-1, I-2b e as correções UI foram integradas e revisadas; as worktrees encerradas foram removidas. Verificações finais aprovadas, incluindo os projetos E2E completos após corrigir isolamento dos testes; aceites externos permanecem documentados.

**68 de 77 WPs do plano original integrados** (contagem conferida em 23/11; as rodadas de 02/11 em diante têm tabelas e documentos próprios). A 1.11, a 2.1, a 2.6, a V-2 e o X-6 entraram antecipados, sem o Tailscale e a conta Google reais. Entre os outros nove há leitores/perfis dependentes de amostras, quatro marcos de release dependentes de aceite e uso real, e widget/bot ainda adiados por escopo (ver `pendencias-do-dono.md`).

Política de modelos desde 28/10/2026 (`docs/superpowers/specs/2026-10-27-orquestracao-restante-design.md` §3): Opus 5.5 nas telas; Sonnet 5.5 no código objetivo; Codex Sol 6.1 high no código com risco (dinheiro, segredo, segurança); revisão sempre por outro modelo (Sol 6.1 ou Astra 6; segurança Astra high; tela Opus medium); Terra 6.1 ou o orquestrador no mecânico; Sonnet escreve docs e Haiku revisa a linguagem. Fable fora. Plano: `docs/superpowers/plans/2026-10-28-orquestracao-restante.md`. Essa política valeu até as rodadas de novembro; a de 23/11 tem a sua, no plano da rodada.

| WP | Fase | O quê | Implementou | Revisou | Estado |
|---|---|---|---|---|---|
| 0.1 | 0 | Esqueleto copiado do Gaming Room e gate | Astra | Opus + Fable (segurança) | integrado |
| 0.2 | 0 | Fixtures bancárias anonimizadas | — | — | bloqueado: faltam os extratos e faturas dos bancos (T-1) |
| 0.3 | 0 | Design system no código e shell responsivo | Opus | Astra + Fable (design) | integrado |
| 0.4 | 0 | Fixtures de investimentos | Astra | Opus | integrado |
| D-1 | 0 | Drafts que faltam e conferência dos existentes | Opus | Fable (design) | integrado |
| 0.5 | 0 | Docs da fase 0 | Sonnet | Haiku (linguagem) | integrado |
| 1.1 | 1 | Modelo de dados de dinheiro | Fable | Fable | integrado |
| 1.2 | 1 | Importação, deduplicação e desfazer | Fable; correção Astra | Fable; Astra | integrado |
| 1.3 | 1 | Leitor OFX | Sonnet; correção Sonnet | Sol | integrado |
| 1.4 | 1 | Perfis CSV/XLSX por banco | — | — | bloqueado pela 0.2 |
| 1.5 | 1 | Leitor de fatura PDF | Sol 6.1 high/xhigh | Astra high (código), Opus high (UI) | Layout Inter entregue e validado na rodada de 03/11; outros bancos/layouts ainda dependem de amostras. Evidências em `2026-11-03-fatura-inter-pdf.md`; a WP permanece parcial para os demais bancos |
| 1.6 | 1 | Fatura, parcelas, transferências e estorno | Astra | Astra | integrado |
| 1.7 | 1 | Regras de categoria que aprendem | Astra | Astra | integrado |
| 1.8 | 1 | Limites, fluxo, parcelas futuras, exportação e backup | Astra | Astra | integrado |
| 1.9a | 1 | Fechamento do mês: estado, serviço e rotas | Sol; correção Sol | Astra | integrado |
| 1.9b | 1 | Tela Mês: fechamento e importação | Opus; correção Opus | Sol (código) + Opus (tela) | integrado |
| 1.10 | 1 | Telas de Dinheiro | Opus; correção Astra | Astra (código) + Opus (design) | integrado |
| 1.11 | 1 | PWA base, segurança do Tailscale Serve e envio pelo celular | Astra high; correção Astra xhigh | Astra high (código) + Astra xhigh (segurança, duas rodadas) | integrado sem o Tailscale real (Serve em 127.0.0.1:8794); telas do celular na 2.6 |
| 1.12 | 1 | Release 0.1 | — | — | a fazer |
| 1.13 | 1 | Modelo de investimentos e contrato dos leitores | Fable; correção Astra | Astra | integrado |
| 1.14 | 1 | Leitor do Relatório Consolidado mensal da B3 | Astra | Astra | integrado |
| 1.15 | 1 | Leitor dos CSVs da OKX (Funding e Trading History) | Astra | Astra | integrado |
| 1.16 | 1 | Tela Investimentos | Astra | Astra (código) + Opus (design) | integrado |
| 1.17 | 1 | Ajustes, base | Astra | Astra (código) + Opus (design) | integrado |
| 1.18 | 1 | Calendário do mês e camada Vencimentos | Astra | Astra (código) + Opus (design) | integrado |
| 1.19 | 1 | Docs da fase 1 | Sonnet | Haiku (linguagem) + orquestrador | integrado |
| 1.20 | 1 | Rotas de importação de investimentos (B3 e OKX) | Astra | Astra | integrado |
| 2.1 | 2 | Google Calendar só leitura | Astra high; correções Astra xhigh e Sol xhigh | três rodadas: código e tela (Astra high, Terra high), segurança (Astra xhigh, Sol xhigh) | integrado com a API simulada; falta conectar a conta real |
| 2.2 | 2 | Tarefas locais e captura rápida | Astra | Opus | integrado |
| 2.3 | 2 | Cálculo de capacidade do dia | Fable | Fable | integrado |
| 2.4 | 2 | Hábitos com força e pausa | Opus | Fable | integrado |
| 2.5 | 2 | Hoje: plano, encerramento e volta | Opus; correção Astra | Astra (código) + Opus (design) | integrado |
| 2.6 | 2 | Fila offline e PWA completa | Astra high; correções Sol xhigh | três rodadas: código e tela (Terra high), segurança (Sol xhigh) | integrado sem o Tailscale real; telas /m, fila offline e sincronização com o PC vencendo |
| 2.7 | 2 | Semana: revisão guiada | Opus; correção Astra | Astra (código) + Opus (design) | integrado |
| 2.8 | 2 | Release 0.2 | — | — | a fazer |
| 2.9 | 2 | Clima pelo backend (Open-Meteo, reserva MET Norway) | Astra | Astra | integrado |
| 2.10 | 2 | Céu vivo no Hoje | Opus; correção Astra | Astra (código) + Opus (design) | integrado |
| 2.11 | 2 | Janela de sono manual e Ajustes › Horários | Astra | Astra (código) + Opus (design) | integrado |
| 2.12 | 2 | Docs da fase 2 | Sonnet | Haiku (linguagem) + orquestrador | integrado |
| 3.1 | 3 | Metas, etapas e listas finitas | Astra | Astra | integrado |
| 3.2 | 3 | Ritmo e "cabe / não cabe" | Astra | Astra | integrado |
| 3.3 | 3 | Salas: portas | Astra | Opus | integrado |
| 3.4 | 3 | Contrato de sala v1 congelado | Fable | Astra | integrado |
| 3.5 | 3 | Cliente do resumo no hub | Astra | Opus | integrado |
| 3.6 | 3 | Metas de leitura e jogo; "lendo/jogando" no Hoje | Opus; correção Astra | Astra | integrado |
| 3.7 | 3 | Telas de Metas e Salas | Opus; correção Astra | Astra (código) + Opus (design) | integrado |
| 3.8 | 3 | Release do MVP | — | — | a fazer |
| 3.9 | 3 | Meta ligada à carteira | Astra | Astra | integrado |
| 3.10 | 3 | Docs da fase 3 e do MVP | Sonnet | Haiku (linguagem) + orquestrador | integrado |
| V-1 | V1 | Meu Pluggy opcional | Sol; correção Sol | Astra (código e segurança) + Opus (tela) | integrado |
| V-2 | V1 | Blocos de tempo numa agenda própria | Sol high; correções Sol xhigh; merge Sol xhigh | código Terra high (duas rodadas), segurança Sol xhigh (três rodadas e o merge) | integrado com a API simulada; falta a conta Google real |
| V-3 | V1 | Ano: almanaque com Meses, Dias, Dinheiro e Prateleira | Opus; correção Opus | Sol (código) + Opus (tela) | integrado |
| V-4 | V1 | Servidor MCP somente leitura | Sol; correção Sol | Astra (código e segurança) + Opus (tela) | integrado |
| V-5 | V1 | Alertas pontuais no fechamento | Sonnet; correção Sonnet | Sol | integrado |
| V-6 | V1 | Revisão agendada pelo Claude | Sol; correção Sol | Astra (código e segurança) + Opus (tela) | integrado |
| V-7 | V1 | OKX por API só leitura | Sol; correção Sol | Astra (código e segurança) + Opus (tela) | integrado |
| V-8 | V1 | Extrato mensal da DriveWealth | Sol; correção Sol | Astra (código) + Opus (tela) | integrado |
| V-9 | V1 | Cotações dos EUA pelo Tiingo e câmbio pela PTAX | Sol; correção Sol | Astra (código e segurança) + Opus (tela) | integrado |
| V-10 | V1 | Sono da Xiaomi Smart Band 8 pelo Gadgetbridge | Sonnet; correção Sonnet | Sol (código) + Opus (tela) | integrado |
| V-11 | V1 | Docs da V1 | Sonnet | Haiku (linguagem) + orquestrador | integrado; guia completo com X-4 (propostas) e X-5 (rascunho por fatura) |
| V-12 | V1 | Release 1.0 | — | — | a fazer |
| X-1 | Depois | Movimentação e Negociação da B3 | Sol; correção Sol | Astra | integrado |
| X-2 | Depois | "No CDI, seria R$ X", inflação e percentual ponderado pelo tempo | Sol; correção Sol | Astra (código) + Opus (tela) | integrado |
| X-3 | Depois | Passos e frequência cardíaca de repouso | Sonnet; correção Sonnet | Sol (código) + Opus (tela) | integrado |
| X-4 | Depois | Ferramentas MCP de proposta | Sol; correção Sol | Astra (código e segurança) + Opus (tela) | integrado |
| X-5 | Depois | Rascunho por fatura importada | Sonnet; correção Sonnet; tela Opus | Sol (código) + Opus (tela) | integrado |
| X-6 | Depois | Importar Google Tasks | Sol high; correções Sol xhigh | três rodadas: código e tela (Terra high), segurança (Sol xhigh) | integrado com a API simulada; falta a conta Google real |
| X-7 | Depois | LLM local para sugerir categoria do que sobrou | Sonnet; correção Sonnet | Sol (código) + Opus (tela) | integrado |
| X-8 | Depois | Importar CSV do Letterboxd, IMDb ou Trakt | Sonnet; correção Sonnet | Sol (código) + Opus (tela) | integrado |
| X-9 | Depois | Last.fm | Sonnet; correção Sonnet | Sol (código) + Opus (tela) | integrado |
| X-10 | Depois | Registro de humor de 1 toque | Opus; correção Opus | Sol (código) + Opus (tela) | integrado |
| X-11 | Depois | Widget do Windows | — | — | a fazer |
| X-12 | Depois | Bot de mensagem para captura | — | — | a fazer |
| X-13 | Depois | Uma conta ou ativo dividido entre metas | Sol; correção Sol | Astra (código) + Opus (tela) | integrado |
| X-14 | Depois | CoinGecko para moeda fora da OKX | Sonnet; correção Sonnet | Sol | integrado |
| S-1 | MVP (salas irmãs) | Gaming Room: `GET /api/hub/summary` | Astra | Astra | integrado (no main do repo irmão, sem push) |
| S-2 | MVP (salas irmãs) | Reading Room: `GET /api/hub/summary` | Astra | Astra | integrado (no main do repo irmão, sem push) |

## Rodada de 02/11/2026

Spec: `docs/superpowers/specs/2026-11-02-importacao-ia-e-coerencia-design.md`.

| WP | Etapa | O quê | Implementou | Revisou | Estado |
|---|---|---|---|---|---|
| C-1 | 1 | Captura de tarefa coerente (web e backend) | Opus; correção Opus high | Terra (2 médios de teste corrigidos) | integrado |
| C-2 | 1 | Captura do app desktop sem duplicata | Sonnet; correção Sonnet high | Terra (3 altos, 2 médios corrigidos) | integrado; smoke do Electron e atalho global verificados em 08/11; banner nativo ainda depende de aceite visual |
| I-1 | 1 | Leitor tabular CSV/XLSX com mapeamento e perfil | Sol; correção Sol xhigh | Astra (2 altos corrigidos) | integrado (migração 43) |
| A-1 | 1 | Base de IA remota (OpenAI) e sugestão de mapeamento | Sol high | Astra high (segurança) | integrado em 08/11 (`c87f071`); avaliação remota G16 depende do dono |
| R-1 | 1 | Carga de rotina por planilha (backend) | Sonnet; correção Sonnet high | Terra (3 médios corrigidos) | integrado (migração 42) |
| F-1 | 1 | Tela da fatura, parcelas, estorno e IOF | Opus; correção Opus xhigh | Sol + Opus (2 altos, 5 médios corrigidos) | integrado |
| I-2 | 2 | Tela de importação genérica (fase 1, sem IA) | Opus; correção Opus xhigh | Sol + Opus (2 altos, 7 médios corrigidos) | integrado; a parte de IA vira I-2b |
| I-3 | 2 | PDF de banco sem leitor, com IA | — | — | adiada, sem rodada marcada (a A-1 já entrou; falta um banco que só exporte PDF e não tenha leitor) |
| R-2 | 2 | Tela de carga inicial e "Começar" | Opus; correção Opus high | Opus (1 médio corrigido) | integrado |
| F-2 | 2 | Transferências entre contas | Opus; correção Opus high | Sol + Opus (2 altos, 5 médios corrigidos) | integrado |
| G-1 | 2 | Áreas da vida | Opus | Opus (aprovado, 5 baixos) | integrado |
| G-2 | 2 | Google Agenda no Cabe e no MCP | Sol; correção Sol xhigh | Astra (1 alto: títulos; corrigido tirando o título do MCP) | integrado |
| I-1b | 2 | Carga histórica: categorias, sobreposição, lote revisado (backend) | Sol | Astra (aprovado sem achados) | integrado (migração 44) |
| C-3 | 2 | Colar várias tarefas na captura | Opus; correção do médio pelo orquestrador | Opus (1 médio corrigido, 8 baixos) | integrado |
| I-2b | 3 | Tela da IA: "Pedir sugestão à IA" e Ajustes › IA | Opus high | Sol medium (contrato) | integrado em 08/11 (`0dafd14`); revisão aprovada, 18 unitários e três cenários com API local real; G16 remoto continua pendente |
| B-1 | 3 | Backup antes da primeira carga e saldo coerente em Contas | Sonnet; correções Sol xhigh e Opus high | Sol high (revisão independente) | integrado em 08/11 (`ac56a14`); 103 testes combinados após merge |
| FX-1 | 3 | Pendências de tela da rodada | Opus | Opus (aprovado, 4 baixos) | integrado |
| FX-2 | 3 | Teste instável e fila do celular | Sonnet; correção Sonnet high | Terra (1 alto, 1 médio corrigidos) | integrado |
| D-3 | 3 | Docs atualizados | Sonnet | Haiku (linguagem) + orquestrador (conteúdo) | integrado |

## Rodada de 23/11/2026

Plano: `docs/superpowers/plans/2026-11-23-pendencias-sem-o-dono.md`. Nenhum destes pacotes depende do dono.

| WP | Onda | O quê | Estado |
|---|---|---|---|
| N-1 | 1 | Histórico do Começar e maiores compras do mês com estornos | integrado (`a053a21`) |
| N-2 | 1 | Ajustes de tela: captura, Começar, Diário, aviso do Google, limites, Contas e Categorias | integrado (`9022579`) |
| N-3 | 1 | Relógio único no backend e privacidade das fixtures XLSX e PDF | integrado (`36f358d`) |
| N-4 | 2 | Ordem e faixa de valor na tela de Regras | integrado (`2f223ed`) |
| N-5 | 2 | IPVA e IPTU como modelos de conta fixa anual; tipo próprio para airdrop da OKX (migrações 50 e 51) | integrado (`2b54f2b`) |
| N-6 | 2 | Sobra da próxima semana e se as metas cabem | integrado (`4150d83`) |
| N-7 | 2 | Texto do lembrete do mês, links de Ajustes e estados vazios sem rota | integrado (`f901b20`) |
| D-5a | 2 | Guia, README e docs de desenvolvimento conferidos contra o código | integrado (`1f4caf2`) |
| D-5b | 2 | Planos, ADRs, progresso e pendências do dono conferidos contra o código | integrado (`b39c018`) |
| N-8 | 3 | Dois e2e que corriam na frente da tela: `mobile-revisions.spec.ts:70` e `comecar.spec.ts:204` (só os testes; o app não mudou) | integrado (`1cb6533`) |
