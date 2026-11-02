# Registro da execução

Diário curto da execução do plano (`docs/plan/05-plano-de-implementacao.md`). Relatórios e revisões
completos ficam em `.superpowers/sdd/05-plano/reports/` e `reviews/`, fora do git.

## Retomada (28/10/2026)

Design `docs/superpowers/specs/2026-10-27-orquestracao-restante-design.md`; plano `docs/superpowers/plans/2026-10-28-orquestracao-restante.md`. O dono não tem agora os extratos, o Google Cloud e o Tailscale: a execução segue em tudo que não depende deles, nas ondas A a D, e deixa essas pendências e os releases para o fim. Decisões do orquestrador aceitas com o design: até 6 workers ao mesmo tempo (portas de e2e 8801 a 8806); 1.9 dividida em 1.9a e 1.9b; OFX pela norma; X-3, X-9 e X-10 depois da V-3; V-5 depois da 1.9b; X-11 para o fim; e2e do Mês sem PDF de fatura até a 1.5; respostas de API escritas à mão pela documentação pública; nenhum worker registra tarefa no Agendador; o gerador de PDF sintético nasce na V-8; segurança revisada pelo Astra high.

## Ondas A e B (26/10/2026)

| WP | Quem fez | Revisão | Estado |
|---|---|---|---|
| D-1 drafts | Opus 5.5 | Fable (design): APROVADO | em `main` |
| 0.1 esqueleto e gate | Codex gpt-6-astra | Opus: REPROVADO, depois REPROVADO (N1), corrigido pelo coordenador; Fable (segurança): APROVADO | em `main`, gate verde |
| 3.4 K contrato de sala | Fable 5.1 | Astra: REPROVADO (nome real no exemplo), corrigido pelo coordenador | em `main` |
| 2.3 K capacidade do dia | Fable 5.1 | Fable: APROVADO | em `main` |
| 0.4 fixtures de investimentos | Codex gpt-6-astra | Opus: APROVADO, médios corrigidos | em `main` |
| 0.3 design system e casca | Opus 5.5 | Astra (código): REPROVADO; Fable (design): APROVADO | rodada de correção |
| 1.1 K modelo de dinheiro | Fable 5.1 | Fable em andamento | em revisão |
| 1.13 K modelo de investimentos | Fable 5.1 | — | em andamento (a partir da 1.1) |
| 2.2 tarefas e captura | Codex gpt-6-astra | — | em andamento (a partir da 0.3) |
| 2.4 hábitos | Opus 5.5 | — | em andamento (a partir da 0.3) |
| 3.3 salas: portas | Codex gpt-6-astra | — | em andamento (a partir da 0.3) |

Decisões do coordenador nesta onda:
- O scanner de segredos só acusa atribuição com valor literal de 16+ caracteres; palavra solta não conta.
- `.invalid` e `exemplo.*` são domínios de exemplo; sequência de um único dígito não é cartão (`08` §4).
- Pelo Orca, o Fable roda com effort `high` (o `xhigh` trava numa pergunta do Claude Code).

Pendências abertas:
- T-3 (uma semana com o Hoje estático) depende do dono; o critério fica aberto no draft do Hoje.
- D-1, médios da revisão: pílula "Neste celular" contradiz o erro sem conexão; título e botão do envio
  fixos em "PDF da fatura" mesmo para extrato CSV/OFX; orçamento de texto P5 estourado nos drafts;
  nenhum draft leva à tela de envio. Resolver antes da 1.11 (designer) e no WP de docs da fase 1.
- MASTER invariante 6 diz 'Automático' para o tema; o 03 §7 e o GC §8 dizem Noite só por escolha explícita, e foi isso que a 0.3 seguiu. Corrigir o MASTER no WP de docs (0.5).
- 0.4 revisão APROVADA com 2 médios para resolver na integração: (M1) os blobs são LF; o README e o esperado não devem afirmar CRLF, e os leitores aceitam os dois; (M2) a aba Renda Fixa tem 17 colunas e o formato real tem 19 (2 sem nome): registrar nos Limites do README.
- 2.3 APROVADA (0 alto, 0 médio). Baixos para a 2.5 e a 2.11: evento com fim antes do início é descartado em silêncio; estimativa negativa aceita; acordar = deitar vira 24 h; filtrar cancelados/recusados é dever de quem chama. O mypy não roda em tests/ (3 avisos de tipo em tests/test_capacity.py).
- 0.3: o botão para ocultar/mover a barra lateral ficou para a 1.17 (Ajustes), como o implementador documentou.
- 2.2 entrega tarefas sem área/classe; a 3.1 acrescenta `task.area_id` (cor da classe) na API; o seletor na captura fica para a 2.5 e a 3.7.
- 0.3 APROVADA na segunda revisão. Baixo para a 1.17: com localStorage bloqueado, o botão de atalhos em Ajustes mostra 'ligado' com os atalhos desligados.
- 1.1 APROVADA na segunda revisão e integrada (money.sql = versão 2). Baixos para a 1.6: N2 baixar total_count abaixo de uma parcela existente não é bloqueado; N3 duas linhas de IOF podem apontar para a mesma compra; B4-B10 do relatório da 1.1.
- A tabela `settings` (03 §4.4, singleton com `revision`) nasce na 3.5, em `settings.sql` própria, só com `reading_reader_id`; fuso, janelas, margem e previsões entram com 2.11, 1.17 e 1.8, sem recriar a tabela.
- 2.2: o texto visível usa 'Deixada de lado'/'Deixar de lado' (voz); o valor do estado na API segue o 03.
- 3.5 APROVADA. Para a 3.7: M1 datas como 'hoje/ontem às' (04 §3.6); baixos: título grudado no texto, reader_not_found mostrado como versão incompatível, reader_id enorme dá 500, exceção fora do httpx consome a tentativa.
- 2.2 APROVADA na segunda revisão. Para a 2.5: M3 (faixa do Anotar acima do h1), B9 'Tarefa guardada.' continua anunciado depois de trocar de página, B10 alerta 4xx antigo depois do Esc, B11 Esc guarda o rascunho mas o botão descarta.
- 2.4 integrada. Decisões da correção: trocar para diário começa hoje; início no passado = 422 before_today; manchete 'Hoje teve Caminhada.' (sem flexão de gênero); M5 é guarda no cliente. Baixos B1-B11 no relatório da 2.4 (levar para a 2.12).
- e2e celular instável: shell.spec.ts:90/107 (atalho com foco em campo criado por evaluate; corrida de foco). A 3.1 investiga e corrige o teste.
- Várias worktrees rodando e2e ao mesmo tempo esgotam portas efêmeras do Windows (net::ERR_NO_BUFFER_SPACE). Não é falha de código: repetir depois de alguns minutos; o gate do main é a referência.
- 1.15: depósito/saque de cripto muda a posição mas não conta no guardado (ADR-11), com aviso 'entrada sem valor em reais'; CSVs sobrepostos deduplicados por ID de origem (tabela auxiliar).
- 1.7 integrada após correção dos médios com testes de regressão, sem segunda revisão (política de economia). Limitação: prioridade 0 em conflito exige ajuste manual da regra anterior.
- 1.14 e 1.6 integradas após correção dos achados com testes de regressão, sem segunda revisão (política de economia). 1.14: reimportação incompleta é recusada (b3_file_invalid). 1.6 B1 (estorno) fica de follow-up.
- Incidente: na 1.8, um traceback do pytest no Windows mostrou as variáveis de ambiente da sessão, incluindo ACCESS_TOKEN (variável do Windows, não o .env). Nenhum arquivo do repo ou relatório ficou com o valor (conferido); a saída ficou no terminal do worker e no histórico da sessão do Codex. Recomendado ao dono trocar esse token. Regra nova no GC.
- S-1 pronto no branch local `wp/S-1-hub-summary` do Gaming Room (commits ee56359 e 4c2038d), revisado e corrigido. Não foi integrado ao main do Gaming Room nem enviado: fica para o dono decidir o merge naquele repositório.
- S-2 pronto no branch local `wp/S-2-hub-summary` do Reading Room (commits ca63399 e 46dd714), revisado e corrigido. Não integrado nem enviado: o merge fica com o dono.
- 1.17 integrada após corrigir o alto de design (estado vazio sem ação) e os médios de código e design, com testes; sem segunda revisão (economia). Baixos B1-B7 no relatório.
- Follow-up 1.13: o summary de investimentos devolve guardado=0 quando a conta não tem movimentos (só posição); a 1.16 corrige só no overview da tela. Alinhar o summary depois.
- 1.18 integrada após corrigir os altos de design (fatura já fechada; contas fixas antes do cadastro) e os médios, com testes; sem segunda revisão. Médio 7 e baixos no relatório; revisão de lançamentos depende da 1.10.
- 2.9 integrada; o médio (aba com clima desligado não retoma o timer quando outro aparelho religa) foi rebaixado a follow-up pelo coordenador: uso pessoal, resolve ao recarregar. Levar para a 2.10.
- Lacuna achada na revisão da 1.16: os leitores da B3 e da OKX não tinham rota HTTP. Criado o WP 1.20 (rotas de importação de investimentos) no plano; a tela de envio continua sendo a da 1.10.
- 3.9 integrada após corrigir o alto (troca de ativo mantinha guardado antigo) com regressões; sem segunda revisão. A 3.9 não teve crítica de design (controle mínimo); levar o seletor ao crítico da 3.7.
- 2.11 integrada após corrigir os médios de código e o alto de design (Horários com grupos de dias), com testes; sem segunda revisão. Baixos B1-B5 no relatório. O bloco de sono no Hoje fica para a 2.5.
- e2e desktop falhou uma vez após integrar a 2.11 e passou ao repetir (109/109; celular 105/105): mesma instabilidade sob carga registrada antes.
- S-1 e S-2 integrados no main do Gaming Room (7a52660) e do Reading Room (89703c2), a pedido do dono, sem push; testes do hub verdes (24 e 28). Os ambientes locais receberam tzdata e jsonschema.
- Decisão do dono (26/10/2026): telas podem ser feitas pelo Claude (Opus). Para não parar enquanto faltam os extratos, o portão de fase das telas foi relaxado: 1.10 (sem leitores bancários; importação de investimentos já funciona), 2.5 (Hoje sem a Agenda do Google, que entra com a 2.1) e 3.7 começam agora; o aprendizado de uso real vem quando os dados chegarem.
- 3.7: os e2e de metas/salas gravam capturas em ../tmp com caminho fixo (fora do outputDir). Corrigir na rodada de correção da 3.7 ou na 3.10.
- 1.10 integrada após corrigir 2 altos e 4 médios de código e 5 médios de design, com regressões; sem segunda revisão. Baixos no relatório (faixa de valores fora do formulário de regra, barra de limite sem cor da categoria, navegação interna como lista de links).
- 2.5 integrada após corrigir os médios de código e de design com regressões; sem segunda revisão. Hoje sem a Agenda do Google (2.1) e com o céu reservado para a 2.10.
- 3.7 integrada após corrigir médios e baixos de código e os médios de design, com regressões; decisões 45 e 46 em 06; capturas de e2e passaram a usar outputPath.
- 3.6 integrada após corrigir 2 altos, 2 médios e 1 baixo com regressões; sem segunda revisão.
- 2.10 integrada após corrigir 3 médios de código, o médio de design e os baixos, com regressões; aviso BSD-2 do SunCalc no dist.
- 2.7 integrada após corrigir 1 alto e 3 médios de código e os médios de design; no caminho, corrigidas duas corridas reais de foco/estado (folha compartilhada em Metas/Sheet.tsx e GoalForm reabrindo vazio).
- Gate do main após a 2.7: 1 falha transitória no e2e desktop; repetidos sozinhos, desktop 233/233 e celular 227 (6 pulados) verdes.
- Incidente (28/10): o revisor da 1.3 (Sol) listou variáveis ORCA e mostrou ORCA_AGENT_HOOK_TOKEN e ORCA_AGENT_LAUNCH_TOKEN no próprio transcript. São tokens locais do Orca; nenhum arquivo do repo ficou com eles. Mesma regra do GC: nunca enumerar o ambiente.
- Instabilidade do e2e sob carga (28/10): dinheiro.spec.ts:469 (contas/desatualizado) falha com 'Route is already handled' ao trocar mocks com page.unrouteAll(ignoreErrors); regras 'erro sem dado' também falhou uma vez. Tratar à parte (follow-up do e2e).
- 1.9a: correção do important (digest) pelo Sol xhigh, pela regra de voltar ao autor com um nível acima.
- 1.3 integrada após corrigir 4 important (arquivo truncado, separadores, moeda, BANKID) com regressões; fixtures pela norma, conferência com arquivos reais depois da 0.2. Gate do main verde (1280 pytest, e2e 233/227).
- V-10 integrada após corrigir 4 important e 5 médios de tela com regressões; migração 22 (gadgetbridge). Gate do main: celular falhou 1 sob carga e passou sozinho (233). Pendências: unidades do Gadgetbridge a conferir com arquivo real; snapshot do MCP quando a V-4 entrar.
- Incidente (28/10): git stash é compartilhado entre worktrees; a V-9 aplicou por engano o stash da X-13 e desfez. Regra: workers não usam stash, usam commit na própria branch.
- 1.9a integrada após corrigir o important do digest da revisão; migração 23 (month_close). Decisões: 409 month_pending com a lista em GET; review atômico; snapshot avaliado em min(hoje em SP, fim do mês) (ajuste no ADR-11).
- V-4 integrada após corrigir 4 important (2 de código, 2 de vazamento) e 4 médios de tela; migração 24 (mcp). week_sheet e month_sheet recebem today por parâmetro (sem relógio no core). O teste que impede o MCP de expor sono cobre as noites da V-10.
- Testes que dependiam da ordem ou de estado corrigidos no main: migração do mês (por nome), atalho da Semana (sem exigir o h1 'Semana'), céu x tema (settings fixo) e dinheiro 'erro sem dado' (uma rota com a falha ligada e desligada, sem unrouteAll). Com 8 ou mais gates ao mesmo tempo, o e2e falha em casos variados por carga; repetir sozinho continua sendo a referência.
- Follow-up: horarios-falhas.spec.ts:37 (foco em 'Salvar noite') falha sob carga; a V-9 aponta Sono.retry agendando o foco antes de a montagem e as consultas terminarem. Investigar no main.
- Os workers Codex às vezes listam variáveis ORCA_* no começo e mostram tokens locais do Orca no próprio transcript (X-13 de novo). Não saem do PC; a regra de não listar o ambiente segue no GC.
- X-8 integrada (migração 25, list_import) após corrigir 2 important e o alto de tela (prévia e desfazer na importação de listas). Layout do CSV do Trakt é nosso (sem export oficial): conferir com arquivo real.
- Docs das fases 2 e 3 (2.12 e 3.10) integrados; Haiku revisou a linguagem. Notas: 'janela' na Semana do guia e 'streak' no ADR-09.
- V-8, X-1, V-7 e V-9 integradas em lote, com um gate só (os quatro passaram o gate completo na própria worktree com o main integrado): migrações 26 (b3_annual), 27 (okx_sync) e 28 (quotes). Testes de migração de OKX, B3 anual e cotações passaram a localizar a própria migração por nome. Gate do main: backend 1604 verde; e2e falhou por carga e passou sozinho (desktop 282, celular 275).
- Pendências de conferência com dados reais: PDF real da DriveWealth, primeira sincronização real da OKX (só GET) e do Tiingo/PTAX, sinal CREDIT do Pluggy.
- Erro do orquestrador (28/10): um git reset --hard no main para desfazer um merge descartou edições não commitadas de relatórios em andamento (1.9b e V-1); os workers foram avisados para reescrever. Para desfazer merge, usar git revert ou commit dos relatórios antes.
- Codex passou a abrir o aviso de atualização ao iniciar; a V-6 falhou duas vezes no despacho até escolher 'Skip until next version'. Se um worker Codex falhar em agent_readiness/dispatch_input, olhar o terminal antes de repetir.
- V-3: Ano sem livros/jogos datados (contrato das salas só traz totais), sem viagem e sem camada Agenda; 'Tudo' usa só camadas com dado. Follow-up: ampliar o contrato hub-summary para itens datados.
- Correção do orquestrador: a falha do fix-horarios-foco no main veio de rodar o e2e sem npm run build (dist antigo). Para repetir só o e2e no main, sempre reconstruir antes.
- Follow-up da 1.19: Dinheiro > Importar diz que banco não entra por arquivo, mas Mês > Importação lê OFX; o link Revisar do Meu Pluggy leva a /dinheiro/importar em vez de Mês > Importação. Corrigir num WP pequeno.
- Incidente (28/10): disco C: cheio (pastas tmp de pytest/e2e nas worktrees somavam 99 GB). O gate do main deu 187 erros por isso. Removidas as pastas tmp das worktrees sem worker ativo (82,7 GB). Regra nova: o orquestrador limpa o tmp da worktree logo depois de integrar o WP.
- 1.9b, V-1, X-13, X-7, docs da fase 1 e a correção do foco em 'Salvar noite' integrados; migrações 29 (pluggy) e 30 (goal_fractions). Gate do main: backend 1727 verde; celular falhou por carga e passou sozinho (313). Achado na integração: o filtro de log da Alpha Vantage trocava httpx.URL por texto e o filtro do Pluggy deixava a URL passar; corrigidos os dois.
- O computador reiniciou no meio da onda C; os workers foram retomados do estado em disco, sem perda.
- Para o dono apagar à mão: D:\tomorrow-path-tmp\V-3-ano (temporário de teste da V-3; a remoção automática foi bloqueada pela checagem de segurança).
- X-2 e X-14 integradas (migrações 31 benchmarks e 32 coingecko); gate do main verde completo.
- V-5 integrada: alertas gravados no snapshot ao fechar (mês fechado só muda ao reabrir), texto sem artigo. Gate do main verde completo. Corrigido no main o teste que achava '500' num timestamp .500Z.
- V-3 integrada (Ano). Decisões: sem livros/jogos datados, viagem e camada Agenda; destaques do Dinheiro = 3 maiores + Impostos; o guardado do ano conta só os movimentos do ano. Gate do main: backend 1838 verde; celular falhou por carga e passou sozinho (334).
- X-10: 'sem registro' conta a partir do primeiro dia com humor registrado (decisão do orquestrador; os dias antes da função existir não contam).
- O Sol 6.1 xhigh ficou sem capacidade no meio da correção da V-6 ('Selected model is at capacity'); retomado com uma mensagem no terminal. Um revisor do X-10 ficou com o prompt colado sem enviar; resolvido com Enter.
- X-3 e X-9 integradas (migrações 33 daily_metrics e 34 lastfm); .gitattributes fixa LF no módulo do Gadgetbridge (o teste da X-3 lê os bytes). Gate do main verde completo.
- V-6 e X-10 integradas (migrações 35 reviews e 36 day_mood) e docs da V1 (V-11, parcial). Gate do main verde completo.
- Achado na integração de X-4 com X-7: o bloco 'Proposta do Claude' mostrava 'Carregando propostas…' e sumia quando vinha vazio, empurrando a fila de Lançamentos (o e2e do X-7 pegou). Corrigido no main: o bloco só aparece quando há proposta, aviso ou erro.
- Mesmo padrão no 'Rascunho do Claude' da Semana (V-6): mostrava 'Carregando o rascunho…' e sumia, empurrando a Semana (e2e semana.spec.ts:116 pegou sob carga). Corrigido no main. Integrada a correção de tela do X-5 (nomes únicos por cartão, um 'Preparar agora' por mês).
- X-4 e X-5 integradas (migração 37 review_proposals), com a correção de tela do X-5. Gate final do main verde completo: pytest 1990, e2e desktop 403 e celular 392.
- Fim da retomada de 28/10: 63 de 77 WPs integrados. Os 14 restantes dependem do dono; lista em `docs/orquestracao/pendencias-do-dono.md`.
- 29/10/2026: pendências sem o dono. Brainstorm fechou as decisões 60 a 62 em `06`. O timer do clima (2.9) e o e2e de `dinheiro.spec.ts` já estavam corrigidos. Integrado o guia das propostas do Claude e do rascunho por fatura (V-11 completa).
- 29/10/2026: o dono pediu só Codex Astra, effort high ou mais, e antecipou Google (2.1, V-2, X-6) e celular sem Tailscale (1.11, 2.6) com dados simulados, mudando a Task 29. Revisão: nova sessão do Astra high (código) e xhigh (segurança); telas criticadas pelo Astra high. A T-4 não foi respondida: a 2.1 usa os dois escopos de `04` §1.3 e o dono escolhe as agendas.
- 29/10/2026: o worker da correção da 2.1 consultou o ambiente antes de ler o brief e a saída do próprio terminal mostrou os tokens de sessão do Orca (ORCA_AGENT_*). Sem credencial do app, nada gravado em arquivo; registrado como nos incidentes anteriores.
- 29/10/2026: 1.11 integrada depois da segunda revisão de segurança (C1 corrigido com entrada própria do Serve em 127.0.0.1:8794); gate do main verde completo na primeira rodada (2077 pytest, 405 desktop, 394 celular).
- 29/10/2026: correção de dinheiro integrada (decisões 60 e 61): estorno segue a compra; guardado sem histórico fica desconhecido no resumo, no fechamento, nos índices (CDI/IPCA e percentual ponderado) e no Ano. O teste da Pulseira em Ajustes media as duas caixas em leituras separadas e falhava 4 em 10 no main; passou a ler as duas no mesmo frame. Os traces do Playwright ficaram fora do repositório.
- Follow-ups: `reviews.spec.ts:96` (concluir a revisão semanal) estoura o tempo sob carga em pacotes que não o tocam; recarga do `--reload` no Windows trava no teste de console oculto, também no launcher antigo.
- 29/10/2026: gate do main com a correção de dinheiro verde pela exceção: backend 2098, contrato, lint e build ok; vitest falhou por tempo em weather.test.ts sob carga e passou sozinho (226); e2e repetidos sozinhos: desktop 407 + drivewealth.spec.ts:80 (passou 5 de 5 isolado), celular 397.
- 29/10/2026, noite: sem urgência, o dono pediu Sol ou Terra para os novos workers. Autor Sol high; correção Sol xhigh; revisão de código e de tela Terra high; segurança Sol xhigh em sessão nova; mecânico Terra low. Workers que já rodavam no Astra terminam no Astra.
- Follow-up: testes instáveis sob carga, que falham em pacotes que não os tocam e passam sozinhos: reviews.spec.ts:96, drivewealth.spec.ts:80, ceu.spec.ts:105, weather.test.ts (timeout de 5 s). Os de dinheiro.spec.ts (571 e 651) e ajustes.spec.ts:489 já foram estabilizados.
- 29/10/2026: 2.1 integrada depois de três rodadas de revisão (reconexão com outra conta não mistura token, vínculo e cache; recorrências com UNTIL/EXDATE/RDATE; Semana e Hoje com cobertura atrasada; mensagens por causa). Follow-up de tela: B1 (ícone do aviso sozinho no celular) e B2 (data de leitura competindo com o conteúdo).
- 29/10/2026: gate do main com a 2.1 verde pela exceção: backend 2153, contrato, lint, build e vitest ok; e2e repetidos com um worker: celular 407, desktop 417 + reviews.spec.ts:96. Esse teste falhou 4 de 5 no main isolado: não é carga; foi aberto o pacote fix-e2e-instaveis (Sol high).
- 29/10/2026: 2.6 integrada depois de três rodadas (limite de bytes no sync antes de decodificar; fila que não trava com recusas; estados honestos e foco no celular). Migrações renumeradas: 38 calendar, 39 mobile. Os logs da 2.6 ficavam na pasta logs/ ignorada da worktree; copiados para reports/2.6-logs sem traces.
- 29-30/10/2026: gate do main com 2.1 e 2.6 verde completo na primeira rodada: pytest 2176, vitest 226, e2e desktop 441 e celular 431. fix-e2e-instaveis achou a causa de reviews.spec.ts:96 (o teste concluía a revisão de uma semana fixa no SQLite compartilhado, e a repetição seguinte já encontrava a revisão feita) e um defeito de produto (os botões da revisão semanal ficavam habilitados mas ignoravam o clique enquanto salvava); em correção após revisão.
- 30/10/2026: X-6 integrado depois de três rodadas (identidade da conta por SHA-256 da agenda primary; resumo preservado só na mesma conta; mensagem certa para 403 de calendarList). Migração 40 google_tasks. Pendente no merge da V-2: alinhar a semântica dos escopos extras (o X-6 sempre soma aos concedidos; a V-2 substituía com lista explícita), para desligar os blocos não tirar o escopo do Tasks.
- Follow-up: mais dois e2e instáveis em Ajustes, vistos em pacotes que não os tocam: ajustes.spec.ts:281 (preferências com localStorage bloqueado) e ajustes-design.spec.ts:67 (guard de console.error ao salvar o Tema). Tratar num pacote próprio, como o fix-e2e-instaveis.
- 30/10/2026: gate do main com o X-6 verde completo na primeira rodada: pytest 2209, e2e desktop 445 e celular 435. A primeira tentativa parou na varredura de segredos por links do pytest numa pasta temporária que um revisor deixou em reviews/; removida com cuidado e o contrato do revisor agora proíbe temporários dentro do checkout.
- 30/10/2026: fix-e2e-instaveis integrado. reviews.spec.ts isola o período por caso, projeto e repetição (o SQLite do e2e é compartilhado), espera a resposta do PUT antes de recarregar, e Review.tsx desabilita avançar, voltar e concluir enquanto salva e devolve o foco ao erro se falhar. reviews.spec.ts passou 230/230 com repeat-each=5.
- 30/10/2026: o main ficou vermelho por data: calendario.spec.ts:175 usa vencimento no dia 30 e, desde 30/10, a ocorrência de hoje continua após desativar (regra correta de bill_occurs); a conta que sobra quebra shell.spec.ts:44 em /mes/2026-10. Os e2e fixam outubro de 2026, mas o backend do e2e usa a data real. Passado ao pacote fix-e2e-ajustes como prioridade: relógio fixo no servidor do e2e.
- 30/10/2026: V-2 integrada (migração 41 time_blocks). O merge com o main foi feito na branch por um worker Sol xhigh e revisado só na segurança: escopos extras sempre somam aos concedidos (semântica do X-6); desligar os blocos revoga o grant e pede de volta só o Tasks quando ligado; identidade do candidato lida só com as credenciais dele; escrita só na agenda confirmada como do app.
- 30/10/2026: gate do main com a V-2: backend 2278, contrato, lint, build e vitest ok; e2e desktop 455 + as 3 falhas por data já conhecidas (calendario.spec.ts:175 e shell.spec.ts:44 light/dark), que o fix-e2e-ajustes corrige com relógio fixo no servidor do e2e. O celular não rodou por causa do desktop.
- 30/10/2026: fix-e2e-ajustes integrado (Sonnet; revisão Terra high e conferência do coordenador na correção). O servidor do e2e fixa o dia do calendário em 26/10/2026; shell.spec.ts zera contas fixas na rota simulada; ajustes.spec.ts tem um teste com servidor simulado e outro, só no desktop, pela API real com localStorage bloqueado; defeito de produto corrigido: o atalho de uma tecla ignorava a primeira tecla logo depois de ligar em Ajustes (data-keys do html atrasado em relação ao botão).
- Follow-up: os outros 44 usos de datetime.now no backend seguem com a data real no e2e; drivewealth.spec.ts:80, ceu.spec.ts:105 e metas.spec.ts:203 não foram investigados.
- 30/10/2026: gate do main verde completo na primeira rodada depois do fix-e2e-ajustes: pytest 2278, vitest, e2e desktop 460 e celular 449. Auditoria final: nenhuma branch com commit fora do main; os logs da 1.11 e da 2.1 que estavam na pasta logs/ ignorada das worktrees e a saída do revisor da V-2 foram trazidos para o main sem traces.

## Rodada de 02/11/2026: importação genérica, IA de formato, coerência da captura e lacunas

- 02/11/2026: três auditorias (criação de tarefa, importação e IA, pendências contra as specs). Escopo, decisões do dono e ondas em `docs/superpowers/specs/2026-11-02-importacao-ia-e-coerencia-design.md`. Decisões do dono: chave da OpenAI no cofre com "Trazer do .env"; linhas mascaradas com valor podem ir à OpenAI (ADR-13, exceção à G4); carga inicial de dinheiro e rotina; entram fatura, transferências, áreas, agenda no Cabe/MCP e docs.
- 02/11/2026: o orquestrador extraiu `insert_task(con, body)` (e11809f) antes do despacho, para C-1 e R-1 usarem a mesma inserção sem conflito.
- Etapa 1 despachada: C-1 (Opus medium), C-2 (Sonnet medium), I-1 (Sol high), A-1 (Sol high), R-1 (Sonnet medium), F-1 (Opus high). Portas 8811 a 8816.
- 02/11/2026: o C: chegou a 0 MB durante os gates da etapa 1 (o `pyproject.toml` fixa `--basetemp=tmp/pytest` na worktree; a A-1 juntou ~20 GB). Temporários dos workers passam a ir para `X:/dev-tmp/tomorrow-path/<WP>` (TEMP, TMP, `PYTEST_ADDOPTS=--basetemp=...`). O orquestrador removeu 74 worktrees antigas já mescladas (e as branches com `-d`) e os `node_modules`/`.venv` delas; o C: voltou a ~120 GB livres.
- Follow-ups mecânicos: (1) `playwright.config.ts` com `outputDir` por variável, para a saída do e2e ir ao X:; (2) `tests/test_daily_metrics.py::test_log_da_leitura_nao_traz_valores` dá falso positivo quando `relativeCreated` do log contém o número procurado (visto pela C-1); conferir só os campos de mensagem.
- 02/11/2026: correções da I-1 e da F-1 em xhigh (Sol e Opus) porque as revisões acharam altos em dinheiro e em estado de tela (regra: correção sobe um degrau a partir de high).
- 02/11/2026: C-2 e C-1 integradas; gate do main verde completo na primeira rodada (pytest 2283, e2e desktop 471 e celular 461), com temporários no X:. A árvore só tinha relatórios em escrita pelos workers.
- 02/11/2026: F-1 integrada. Follow-ups baixos: B2 (o convite "Ligar à compra" fica em destaque só quando a descrição sugere IOF ou a conta tem compra em moeda estrangeira no período; nos outros casos, link discreto: decisão do orquestrador), "Restante" sozinho a 1280 px, nome da compra só quando está na mesma fatura, a grade `.money section` sem esticar também em Contas e Categorias, e a correção geral do LoadState em `shared.tsx` (consultas dependentes desligadas contam como pendentes).
- 02/11/2026: G16 adaptada para mapeamento (ADR-13 item 10): o kit de layouts sintéticos da A-1 substitui os 200 lançamentos; o dono roda scripts/ai_eval_mapping.py com a chave real antes de ligar a IA (entra nas pendências do dono).
- 02/11/2026: o revisor de segurança da G-2 (Astra) listou variáveis ORCA_* no próprio terminal ao começar; os tokens de sessão do Orca apareceram na saída da ferramenta (contexto do Codex), não em arquivo. São locais e por terminal; o terminal é liberado ao fim da revisão. Reforçado: nunca listar ambiente.
- 02/11/2026: A-1 falhou duas vezes na revisão de segurança (mascaramento por regex deixa escapar identificadores fragmentados). Escalada: correção pelo Astra high com desenho por lista de permissão (só passa data ou valor comprovado; o resto com dígitos vira marcador); revisão seguinte pelo Sol xhigh em sessão nova.
- 02/11/2026: G-2: as ferramentas de agenda do MCP deixam de devolver o título do evento (decisão do orquestrador depois do achado alto de nomes, e-mails e links nos títulos); devolvem só início, fim, dia inteiro e ocupado/livre.
- 02/11/2026: G-1 integrada (revisão Opus aprovada). Follow-ups baixos: nome vazio ao renomear tira o foco e o Esc deixa de cancelar; e2e sem Enter e 409 no renomear; em Metas o grupo de área arquivada não diz 'arquivada'; o campo de renomear ocupa a largura toda no desktop; aviso de erro sem ícone.
- 02/11/2026: brainstorm do fim da etapa 1 em docs/brainstorm/04-rodada-1102-etapa1.md. Entram I-1b (carga histórica no backend) e C-3 (colar várias tarefas); I-2 e R-2 ganham acréscimos; F-2 ganha o lote de transferências de alta confiança.
- 02/11/2026: gate do main com C-1, C-2, R-1, I-1, F-1, G-1 e G-2: tudo verde (pytest 2409, e2e desktop 484) menos 1 teste do celular, hoje.spec.ts:630 da C-1 (rota de Ajustes lendo resposta descartada depois do fim do teste). Corrigido pelo orquestrador; 20/20 com repeat-each=10 nos dois projetos.
