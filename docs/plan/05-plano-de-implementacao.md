# 05 — Plano de implementação e de orquestração

## Resumo

- Este é um plano: diz como construir o TomorrowPath quando o dono decidir começar. Nada aqui foi implementado.
- Antes de qualquer código vem a **Fase -1** (§9): três testes baratos com arquivos e uso reais. Ela define quais leitores de fatura existem (F-13) e pode mudar o escopo.
- O MVP tem **34 WPs**: 4 na Fase 0, 12 em Dinheiro (incluindo a primeira parte do celular), 8 em Tempo, 8 em Metas e salas e 2 nos repositórios irmãos. A V1 tem 5. Os WPs **K** (keystone) são 7: modelo de dinheiro, deduplicação, leitor de fatura, capacidade, contrato de sala, PWA/Serve e fila offline.
- Cada WP roda numa worktree e branch próprias. O processo é TDD, revisão por outro modelo, verificação separada e merge serializado pelo orquestrador.
- Divisão de trabalho igual à do Gaming Room (Ruling R53): o **Codex `gpt-6-astra`** pega backend bem especificado, parsers com formato conhecido, CRUD e verificação; o **Claude** pega keystones, UI, julgamento de UX e segurança. Quem implementa nunca revisa o próprio WP.
- São no máximo 4 implementadores ao mesmo tempo, em 13 ondas. O caminho crítico passa pelo modelo de dinheiro, pela importação, pelo fechamento, pela PWA e pelo Hoje (§4).
- Cada fase termina num release usado de verdade. As telas da fase seguinte só começam depois desse release, para que o uso real corrija o rumo.
- O gate é um `check.ps1` único, com e2e em desktop e em 390 px (§6).

Fontes: brief de produto (`01`, manda no escopo), integração com as salas (`02`), arquitetura (`03`), integrações (`04`), ADRs, pesquisa `05` e `06`, `MASTER.md` e drafts em `docs/design/`. Modelo de processo, lido sem alterar nada em 24/10/2026: `gaming-room/docs/plan/05-orchestration-plan.md`, `.superpowers/sdd/05-orchestration-plan/{codex-contract,global-constraints,progress}.md`.

---

## 1. Princípios de execução

1. **Um WP = uma worktree = um branch `wp/<id>-<slug>`.** Dois agentes nunca escrevem na mesma worktree. O worker só toca os arquivos listados no WP. Se precisar de outro arquivo, pede ao orquestrador.
2. **TDD em todo código.** Primeiro o teste que falha, depois a implementação mínima, depois a refatoração. O relatório traz o comando e a saída do RED e do GREEN. Parsers e cálculos nascem de fixtures: as anonimizadas da 0.2 e os números do apêndice do brief.
3. **Contrato primeiro.** O WP de API entrega o `openapi.json` regenerado. Quando UI e API andam em paralelo, a UI parte do contrato acordado no spec. A linha normalizada de importação (1.1) e o contrato das salas (3.4) são fixados antes de quem os consome.
4. **Revisão independente.** A revisão é feita por outro modelo (Claude revisa Codex e o Astra revisa Claude). Nos WPs **K**, o revisor é Fable 5.1 high. Achados vêm com cenário de falha concreto.
5. **Verificação separada.** Um verificador que não implementou roda o gate do zero e cola a saída. "Pronto" sem essa saída não conta.
6. **Design antes de pixel.** Tela de ritual (Hoje, Encerramento, Semana, Mês, Metas, Salas) só começa com draft aprovado (desktop e 390 px, Dia e Noite). Telas de área (listas e formulários) seguem `ui-kit.html` e o `MASTER.md` e passam pela crítica de design.
7. **Merge serializado pelo orquestrador**, na ordem do DAG. Arquivos de conflito previsível seguem §7.
8. **Simplicidade** (CLAUDE.md global). Não há WP de infraestrutura sem F-xx. Uma camada extra só entra com requisito citado no WP. Dependência nova é declarada no relatório e justificada.
9. **Cada fase termina em uso real.** O release 0.1 é o primeiro fechamento de verdade. As telas da fase 2 esperam por ele; as da fase 3 esperam o 0.2. WPs de `core/` sem tela podem adiantar-se para preencher vagas da onda.
10. **Dados reais nunca entram no repositório.** Faturas e extratos do dono ficam numa pasta local fora do git. No repositório só entram fixtures sintéticas ou anonimizadas, com teste de privacidade.

**Antes da onda A** (trabalho do orquestrador, não é WP): registrar o repositório no Orca e criar `.superpowers/sdd/05-plano/` com `codex-contract.md` e `global-constraints.md`. Os dois são adaptados do Gaming Room: porta 8792, cabeçalho `X-TomorrowPath: 1`, erro `{code, message}`, valores em centavos, celular 390 px e alvos de 44 px. Os relatórios vão para `.superpowers/sdd/05-plano/reports/wp-<id>.md`.

## 2. Papéis e política de modelo × effort

| Papel | Quem | Effort | Skills | Quando |
|---|---|---|---|---|
| Orquestrador | sessão principal do Claude Code, Fable 5.1 | high | `orchestration`, `superpowers:subagent-driven-development`, `superpowers:dispatching-parallel-agents` | sempre: escreve o spec do WP, despacha pelo Orca, mergeia, numera migrações, regenera o contrato |
| Keystone | Claude Fable 5.1 | xhigh | `superpowers:test-driven-development`, `engineering:system-design` | WPs **K** |
| Feature com julgamento | Claude Opus 5.5 | high | TDD, `engineering:testing-strategy` | lógica de UX (hábitos, ritmo, Semana), integrações sensíveis (Google), Reading Room |
| Frontend de ritual | Claude Opus 5.5 | high | TDD, `frontend-design`, `ui-ux-pro-max` | Hoje, Mês, Semana, Metas, Salas |
| Feature bem especificada | Codex `gpt-6-astra` | high | contrato do worker Codex | parsers com fixture, CRUD, regras, exportação, cliente HTTP com spec fechado, telas de área |
| Designer | Claude Opus 5.5 (ou Fable 5.1, que venceu a composição do Hoje na D0) | high | `frontend-design`, `design:design-system`, `ui-ux-pro-max` | D-1 e ajustes de draft |
| Revisor de código | modelo diferente do implementador; Fable 5.1 nos **K** | high | `code-review`, `superpowers:receiving-code-review` (no implementador) | fim de todo WP |
| Crítico de design + a11y | Claude Opus 5.5 | high | `design:design-critique`, `design:accessibility-review` | fim de todo WP com tela |
| Segurança | Claude Fable 5.1 + segunda revisão do Astra | high | `security-review` | 0.1, 1.11, 2.1, 2.6 |
| Verificador | Codex `gpt-6-astra` (só comandos, sem julgar design) | high | `superpowers:verification-before-completion` | após revisão aprovada |
| Depurador | Claude Fable 5.1 | xhigh | `superpowers:systematic-debugging` | 3ª rodada de revisão reprovada ou falha intermitente |
| Mecânico | Claude Haiku 5.5 | low | — | renomear, changelog, formatação; nunca um WP |

**Política de modelo × effort**

| Situação | Implementa | Revisa | Por quê |
|---|---|---|---|
| Contrato que outros consomem, regra de dinheiro, deduplicação, segurança da borda (K) | Fable 5.1 xhigh | Fable 5.1 high (+ Astra se for segurança) | um erro aqui vira retrabalho em todos os dependentes |
| Lógica com nuance de produto ou UX, telas de ritual | Opus 5.5 high | Astra high (código) + Opus (design) | o julgamento importa mais que a velocidade |
| Formato conhecido com fixture, CRUD, export, telas de área | Astra high | Opus 5.5 high (+ crítico de design se houver tela) | spec fechado; o revisor Claude segura a qualidade |
| Verificação | Astra high | — | roda comandos e cola a saída |

**Quando usar o Codex e quando usar o Claude**: o Codex fica com o que o spec e as fixtures descrevem por inteiro. O Claude fica com o que pede escolha: texto em pt-BR na voz da marca, composição visual, regra sem fixture pronta, risco de segurança. Lições do Gaming Room (`progress.md`, 13/10/2026): depois de iniciar um worker Codex, ler o terminal e confirmar "Working" antes de esperar, porque o spec pode ficar colado sem envio. Limpar pasta temporária que o Codex não consegue apagar é tarefa do orquestrador. Se um WP do Codex precisar de retrabalho grande, ele volta para o Claude.

**Briefing de todo WP**: ID e título; documentos e seções a ler; worktree e branch; arquivos que pode tocar e os que não pode; critérios de aceite literais desta tabela; o que já foi decidido ou descartado (ADRs); processo TDD; relatório com RED/GREEN, saída do gate, arquivos tocados e dúvidas.

## 3. Pacotes de trabalho

Legenda: **K** = keystone. Tamanho: **P** cabe num despacho curto; **M** é um despacho com uma rodada de revisão; **G** é um despacho longo, com risco de duas rodadas. "Pode tocar" vale além dos testes do próprio WP. Migrações entram em `app/migrations/pending/<slug>.sql` (§7). Routers ficam em arquivos próprios.

### Fase 0 — fundação

| ID | WP | F-xx | Depende | Pode tocar | Aceite (literal) | Tam. | Agente |
|---|---|---|---|---|---|---|---|
| 0.1 | Esqueleto copiado do Gaming Room | F-00 | Fase -1 concluída | `app/{main,settings,security,errors,db}.py`, `app/routers/health.py`, `app/jobs/`, `core/integrations/secrets.py`, `scripts/{check,run_dev}.ps1`, `scripts/gen_openapi.py`, `run.py`, `pyproject.toml`, `frontend/` (Vite, cliente, typegen, configs de teste), `tests/conftest.py`, `tests/e2e_server.py`, `README.md` | `check.ps1` verde num clone limpo; `uv run python run.py` responde `GET /api/health` em `127.0.0.1:8792` e serve a SPA; Host fora da allowlist recusado com `{code, message}`; mutação sem `X-TomorrowPath: 1` recebe 403; nenhuma resposta tem cabeçalho CORS; erro de validação devolve `{code, message}` sem ecoar o payload; migração de banco vazio → v1 testada, e migração que falha deixa o banco anterior utilizável; `test_openapi_sync` verde; todo arquivo copiado tem comentário de origem `gaming-room@07eab5c`; `run_dev.ps1` sobe 8792 + 5175 e encerra só os processos que iniciou | G | Astra; revisão Opus + segurança Fable |
| 0.2 | Fixtures bancárias anonimizadas | F-11, F-12, F-13 | T-1 | `tests/fixtures/banks/<banco>/`, `tests/fixtures/banks/_gen/` (gerador só de desenvolvimento), `tests/fixtures/README.md`, `tests/test_fixtures_privacy.py` | cada par banco × formato do inventário T-1 tem ao menos um arquivo sintético que reproduz encoding, separador, colunas e posições do PDF, com valores do apêndice; cada fixture tem `esperado.json` (contagem, soma em centavos, total impresso); README diz origem, data e o que foi trocado; o teste de privacidade falha se aparecer CPF válido, cartão que passa no Luhn ou um termo da lista local de termos proibidos (arquivo fora do git) | M | Opus; revisão Astra |
| 0.3 | Design system no código e shell responsivo | F-01, F-02 | 0.1 | `frontend/src/styles/`, `frontend/public/fonts/`, `frontend/src/app/` (shell, rotas, `nav.ts`), `frontend/src/components/{Button,PageHeader,EmptyState,ErrorState}/`, `frontend/tests/a11y.test.tsx` | `tokens.css` byte a byte igual a `design-system/tomorrow-path/tokens.css` (teste); o build não referencia fonte, CSS ou script remoto (teste); trilho lateral a partir de 1024 px e navegação inferior em 390 px; alvos interativos ≥ 44 × 44 px em 390 px (e2e mede o retângulo); sem rolagem horizontal em 390 px; axe sem violação séria em Dia e Noite; toda rota do MVP mostra estado vazio sem número fictício; Noite só por escolha explícita | M | Opus; crítico de design |
| D-1 | Drafts que faltam | F-02, F-22, F-34 | — | `docs/design/drafts/` | há draft aprovado, em desktop e 390 px, Dia e Noite, para Hoje, Encerramento, Mês (fechamento e importação), Semana, Metas, Salas e envio de arquivo pelo celular (os que já existem são conferidos, não refeitos); crítica sem item alto aberto; só tokens do design system | M | Opus ou Fable (designer); crítico Opus |

### MVP fase 1 — Dinheiro (e início do celular) → release 0.1

| ID | WP | F-xx | Depende | Pode tocar | Aceite (literal) | Tam. | Agente |
|---|---|---|---|---|---|---|---|
| 1.1 **K** | Modelo de dados de dinheiro | F-10, F-14, F-15 | 0.1 | `app/migrations/pending/money.sql`, `app/models/money.py`, `app/services/money/{accounts,categories,transactions}.py`, `app/routers/money_core.py`, `core/money/`, `core/imports/normalized.py` | dinheiro só em centavos inteiros (modelo recusa float); categorias iniciais em pt-BR seedadas; **pagamento de fatura de R$ 4.312,80 registrado como transferência não altera as saídas de R$ 9.870,35**; transferência própria não vira receita; STEAMGAMES guarda `1999` USD escala 2 e `-10915` centavos, e o IOF de 437 é outra transação contada uma vez; estorno reduz despesa sem aumentar receita; `UNIQUE(purchase_id, number)` e `UNIQUE(account_id, competence_month)` testados; `PRAGMA foreign_key_check` vazio; contrato `NormalizedRow` publicado para os parsers | G | Fable xhigh; revisão Fable high |
| 1.2 **K** | Importação, deduplicação e desfazer | F-11, F-19 | 1.1 | `app/migrations/pending/imports.sql`, `app/services/imports/`, `app/routers/imports.py`, `core/imports/dedup.py`, `app/jobs/` (job de parsing) | repetir o mesmo arquivo na mesma conta não cria lançamento; OFX e CSV sobrepostos do mesmo período geram 0 duplicata e mandam os casos ambíguos para revisão; FITID igual com conteúdo diferente vira conflito e nunca sobrescreve; duas compras idênticas confirmadas como distintas continuam duas; crash simulado antes do commit não deixa efeito, e depois do commit não reaplica; undo de lote exclusivo restaura o estado anterior (comparação de snapshot); undo preserva transação compartilhada com outro lote; undo com edição posterior ou mês fechado é recusado com explicação; reimportar depois do undo funciona; upload com caminho UNC ou acima do limite é recusado; log sem valor nem descrição (teste captura o log) | G | Fable xhigh; revisão Fable high |
| 1.3 | Leitor OFX | F-11 | 0.2, 1.1 | `core/imports/ofx.py` | lê todas as fixtures OFX (SGML sem fechamento, cp1252, vírgula decimal, decimais misturados) e a soma bate com `esperado.json`; usa só a biblioteca padrão; arquivo vazio ou corrompido gera erro com `code` próprio, nunca exceção crua; função pura, sem I/O | M | Astra; revisão Opus |
| 1.4 | Perfis CSV/XLSX por banco | F-12 | 0.2, 1.2 | `core/imports/tabular.py`, `app/services/imports/profiles.py`, `app/routers/import_profiles.py` | um perfil por banco do inventário, cada um com fixture e soma que bate; UTF-8 com BOM e cp1252; metadados antes do cabeçalho (Inter); xlsx com extensão `.xls` (BTG); layout desconhecido com nome conhecido (Mercado Pago) é recusado, nunca lido errado; alterar o perfil cria revisão e exige nova prévia | M | Astra; revisão Opus |
| 1.5 **K** | Leitor de fatura PDF | F-13 | 0.2, 1.1 | `core/imports/pdf/__init__.py` (registro), `core/imports/pdf/<banco>.py` | só existem leitores dos bancos do inventário T-1; teste dourado: a soma dos lançamentos bate com o total impresso, senão o erro é `total_divergente`; "próximas faturas" é ignorado; "n/N" vira identidade de parcela; dólar e IOF preservados; senha de PDF só em memória (não aparece em log, banco ou arquivo temporário); PDF sem texto vira `nao_suportado`, sem OCR; `pdfplumber` é a única dependência nova | G | Fable xhigh; revisão Fable high |
| 1.6 | Fatura, parcelas, transferências e estorno | F-14, F-15 | 1.2 | `app/services/money/{invoices,installments,transfers}.py`, `app/routers/money_invoices.py`, `app/routers/money_transfers.py`, `app/migrations/pending/money_links.sql` | na fatura do apêndice, os R$ 1.180,00 de parcelas antigas aparecem separados das compras novas; o pagamento visto no extrato e no cartão vira 1 transferência e 0 gasto, antes e depois de chegar a segunda ponta; transferência sugerida nunca se confirma sozinha; parcela importada substitui a previsão em vez de somar; estorno parcial reduz a categoria; desfazer vínculo em mês aberto devolve as pontas à revisão; em mês fechado recebe 409 | G | Opus; revisão Fable high |
| 1.7 | Regras de categoria que aprendem | F-16 | 1.2 | `core/money/rules.py`, `app/services/money/rules.py`, `app/routers/money_rules.py` | corrigir uma categoria oferece regra "descrição contém"; a prévia mostra o alcance sem gravar; vence a primeira regra por prioridade; regras aplicadas já na prévia da importação; sem regex livre; "% categorizado sem toque" calculado por mês | M | Astra; revisão Opus |
| 1.8 | Limites, fluxo, parcelas futuras, exportação e backup | F-18, F-19 | 1.6, 1.7 | `core/money/flow.py`, `app/services/money/{limits,exports}.py`, `app/routers/{money_limits,exports,backups}.py`, `scripts/backup.py` | outubro do apêndice: entradas 1.240.000, saídas 987.035, fluxo 252.965 centavos; Restaurantes excede em 21.240 e Mercado tem 11.978 de folga; parcelas futuras somam 294.000 (hipótese §5.5); limite no pai e no filho no mesmo mês é recusado; exportação CSV e XLSX traz todas as entidades de domínio e manifesto, sem segredo; backup feito pela API SQLite é restaurado numa cópia com `integrity_check` ok | M | Astra; revisão Opus |
| 1.9 | Ritual do fechamento: estado e tela Mês | F-17, F-02, F-04 | 0.3, D-1, 1.4, 1.5, 1.6, 1.8 | `app/services/rituals/month.py`, `app/routers/rituals_month.py`, `frontend/src/views/Mes/`, componentes novos do Mês, `frontend/e2e/mes.spec.ts` | e2e com banco descartável: importar OFX e PDF de fixture → revisar só o que as regras não resolveram → fechar → reabrir com motivo → desfazer um lote; fechar com pendência é recusado e lista as pendências; o fechamento grava snapshot imutável e reabrir acrescenta evento; o mesmo e2e passa em 390 px, com revisão de lançamento por toque; crítica de design sem item alto | G | Opus; revisão Astra + crítico |
| 1.10 | Telas de Dinheiro | F-10, F-12, F-16, F-18, F-19, F-02 | 0.3, 1.4, 1.7, 1.8 | `frontend/src/views/Dinheiro/`, `frontend/src/views/Ajustes/` (importar e exportar), componentes de lista e formulário | `/dinheiro/{contas,lancamentos,importar,categorias,regras,limites}` têm estados vazio, carregando, erro e desatualizado; importar mostra a prévia antes de gravar; regra criada a partir de uma correção; exportar baixa o arquivo; axe sem violação séria em Dia e Noite; em 390 px sem rolagem horizontal e com alvos de 44 px | G | Astra; revisão Opus + crítico |
| 1.11 **K** | PWA base, segurança do Tailscale Serve e envio pelo celular | F-03, F-04 | 1.9, 1.10, P-T | `app/security.py` (só o bloco do Serve), `app/settings.py` (`TP_ALLOWED_HOSTS`, `TP_TAILSCALE_OWNER`), `frontend/public/manifest.webmanifest`, `frontend/src/sw.ts`, ícones a partir de `assets/brand/`, `docs/dev/celular.md` | Host `.ts.net` com `Tailscale-User-Login` diferente do dono, ou sem ele, recebe 403 `not_owner`; Host `.ts.net` em rota fora da lista do celular recebe 403 `not_on_mobile`; Host `127.0.0.1:8792` ignora cabeçalhos `Tailscale-*`; o bind continua `127.0.0.1` (teste da configuração); mutação vinda do celular ainda exige `X-TomorrowPath: 1`; manifest válido e service worker registrado (Playwright); o service worker não guarda resposta de `/api/money` nem de `/api/imports` (teste inspeciona o cache); um PDF enviado em 390 px chega à prévia; o Host real recebido pelo Serve é registrado e conferido com o dono no primeiro dia (04 §4.3) | M | Fable xhigh; segurança Fable + Astra |
| 1.12 | Release 0.1 | F-17, F-19 (verificação) | 1.1–1.11 | `CHANGELOG.md`, `docs/guia-do-usuario.md` | gate verde duas vezes seguidas num clone limpo; e2e de desktop e de 390 px verdes; o primeiro fechamento real do dono, com arquivos fora do repositório, termina em ≤ 15 min (cronometrado e registrado); zero pagamento de fatura contado como gasto no mês real; tag `v0.1.0` | P | verificador Astra + integrador Opus |

A lista de rotas do celular do 04 §4.4 (`/api/today`, `POST /api/habits/{id}/checks`) diverge dos caminhos do 03 §6 (`/rituals/today`, `PUT /time/habits/{id}/records/{date}`). O WP 1.11 usa os caminhos do 03, que é a fonte da API, e acrescenta só `POST /mobile/sync` (2.6).

### MVP fase 2 — Tempo (e celular completo) → release 0.2

| ID | WP | F-xx | Depende | Pode tocar | Aceite (literal) | Tam. | Agente |
|---|---|---|---|---|---|---|---|
| 2.1 | Google Calendar só leitura | F-20 | 0.1, P-G | `core/integrations/google_calendar.py`, `app/oauth.py` (listener temporário), `app/services/time/calendar.py`, `app/routers/time_calendar.py`, `app/migrations/pending/calendar.sql`, `frontend/src/views/Tempo/Agenda/`, seção Google em Ajustes | pede só os escopos decididos na T-4 (ADR-06; 04 §6 #1); PKCE S256 com `state` de uso único, e callback repetido é recusado; tokens só no cofre (cofre em memória nos testes e varredura de banco e log); `syncToken` por agenda, e o cursor só avança depois da última página (teste com falha na última página); 410 reconstrói a geração sem mostrar agenda parcial como atual; RRULE, exceções e fuso testados com biblioteca mantida; sem rede, mostra a data do último sucesso; nenhum teste usa rede real | G | Opus; revisão Astra + segurança Fable |
| 2.2 | Tarefas locais e captura rápida | F-21, F-04 | 0.1, 0.3 | `app/services/time/tasks.py`, `app/routers/time_tasks.py`, `app/migrations/pending/tasks.sql`, `frontend/src/views/Tempo/Tarefas/`, `frontend/src/components/QuickCapture/` | atalho com o app em foco abre a captura; o título basta; data planejada é diferente de vencimento; estados aberta, feita e largada; `POST /time/tasks` idempotente por id do cliente (base da fila da 2.6); em 390 px, capturar leva no máximo 3 toques (e2e) | M | Astra; revisão Opus + crítico |
| 2.3 **K** | Cálculo de capacidade do dia | F-22 | 0.1 | `core/time/capacity.py` | exemplo do apêndice: livre 405 min, capacidade 283 min (4 h 43), tarefas 85 min, **sobra 198 min (3 h 18)**; reuniões sobrepostas contam uma vez; evento fora da janela é ignorado; dia inteiro ocupado bloqueia a janela; evento transparente não ocupa; tarefa sem estimativa marca cobertura parcial, sem inventar minutos; fuso `America/Sao_Paulo`; função pura com fixtures de fronteira | M | Fable xhigh; revisão Fable high |
| 2.4 | Hábitos com força e pausa | F-23, F-04 | 0.1, 0.3 | `core/time/habits.py`, `app/services/time/{habits,pauses}.py`, `app/routers/{time_habits,pauses}.py`, `app/migrations/pending/habits.sql`, `frontend/src/views/Tempo/Habitos/` | caminhada passa de 72% para 73,45% ao marcar hoje (§5.2); dia aberto não reduz a força; pausa congela; em 3×/semana, dia sem marca dentro do período não é falha; o aviso "não falhe duas vezes" só aparece depois de duas oportunidades vencidas; marcar repetidas vezes não duplica; mudar a frequência cria segmento sem reescrever o passado; nenhum texto de streak ou contador que zera (teste de texto) | M | Opus; revisão Fable high |
| 2.5 | Hoje: plano e encerramento | F-22, F-02, F-04 | 1.12 (portão), D-1, 2.1, 2.2, 2.3, 2.4 | `app/services/rituals/{today,day_close}.py`, `app/routers/rituals_day.py`, `frontend/src/views/Hoje/`, componentes do Hoje | `GET /rituals/today` com a agenda simulada do apêndice mostra a sobra de 3 h 18 e o próximo vencimento da fatura (dia 5); a barra planejado × livre tem texto equivalente; no encerramento, amanhã, outro dia ou largar são aplicados de uma vez; reabrir não desfaz tarefa sem avisar; sem agenda conectada, o Hoje funciona só com tarefas; a volta depois de dias sem abrir usa o texto gentil de `02-voz-e-tom.md`, sem lista vermelha de atrasos; e2e em desktop e 390 px; crítica sem item alto | G | Opus; revisão Astra + crítico |
| 2.6 **K** | Fila offline e PWA completa | F-05, F-03, F-04 | 1.11, 2.2, 2.4, 2.5 | `frontend/src/offline/`, `frontend/src/sw.ts`, `app/routers/mobile.py` (`POST /mobile/sync`), `frontend/e2e/offline.spec.ts` | sem conexão, capturar tarefa e marcar hábito entram na fila como "pendente de envio"; enviar a fila duas vezes não duplica nada; o conflito com uma correção feita no PC segue a regra escrita no spec e é testado; qualquer outra ação offline mostra "sem conexão com o PC"; IndexedDB e caches não guardam dado financeiro (teste inspeciona); e2e offline em 390 px | M | Fable xhigh; segurança Fable + Astra |
| 2.7 | Semana: revisão guiada | F-24, F-02 | 2.5, 1.8 | `app/services/rituals/week.py`, `app/routers/rituals_week.py`, `frontend/src/views/Semana/` | três fases (limpar, rever, planejar) com tempo estimado visível; a versão curta de 5 min conta como revisão; o rascunho pode ser retomado; gastos da semana sem transferências; tempo por área; e2e em desktop e 390 px; crítica sem item alto | M | Opus; revisão Astra + crítico |
| 2.8 | Release 0.2 | F-20–F-24, F-03–F-05 (verificação) | 2.1–2.7 | `CHANGELOG.md`, guia | gate verde duas vezes seguidas; e2e: agenda simulada → planejar → encerrar; hábito pausado; celular offline → reconectar; uma semana de uso real anotada (dias com o Hoje aberto); tag `v0.2.0` | P | verificador Astra + integrador Opus |

### MVP fase 3 — Metas e salas → release do MVP

| ID | WP | F-xx | Depende | Pode tocar | Aceite (literal) | Tam. | Agente |
|---|---|---|---|---|---|---|---|
| 3.1 | Metas, marcos e listas finitas | F-30, F-33 | 0.1, 2.2, 2.4 | `core/goals/model.py`, `app/services/goals/`, `app/routers/{goals,lists}.py`, `app/migrations/pending/goals.sql` | área → meta → marco → vínculo com tarefa ou hábito; sem tipo definido pelo usuário; desistir e pausar são estados com evento; progresso append-only, e a mesma fonte não conta duas vezes (`UNIQUE(goal_id, source_key)`); a lista Kurosawa com 4 de 10 mostra 40%; remover item avisa que o denominador muda | M | Astra; revisão Opus |
| 3.2 | Ritmo e "cabe / não cabe" | F-31, F-32 | 3.1, 2.3, 1.8 | `core/goals/{pace,fit}.py`, `app/routers/goals_fit.py` | "Ler 24 livros", 19 em 24/10: esperado 19,5288, faixa 18,5288–20,5288, "no ritmo"; leitura + RPG pedem 10 h contra 8 h livres e o resultado é "não cabe, faltam 2 h"; Japão: R$ 16.800 a R$ 1.400 por mês dão 12 aportes; faltando estimativa, a resposta é "dados insuficientes", nunca "cabe"; custo zero é diferente de desconhecido; sem prazo e sem ritmo nunca aparece "atrasado" | M | Opus; revisão Fable high |
| 3.3 | Salas: portas | F-34 | 0.3 | `core/integrations/rooms_probe.py`, `app/routers/rooms.py` (`GET /rooms`), `frontend/src/views/Salas/` (portas) | `GET /rooms` diz aberta ou fechada sondando o endpoint de saúde de cada sala, conferido no spec, com destinos fixos 8788 e 8790, timeout ≤ 1 s e sem redirect; com a sala fechada, o link continua visível; o hub nunca inicia processo de sala | P | Astra; revisão Opus |
| 3.4 **K** | Contrato de sala v1 congelado | F-35 | — | `docs/contracts/hub-summary-v1.schema.json`, `docs/contracts/examples/{reading,gaming}.json`, `tests/contracts/` | o JSON Schema v1 (04 §3.2) valida os dois exemplos e recusa: `schema_version` 2, medida sem `quality`, campo fora do contrato (notas, caminho de disco, preço pago); resposta limitada a 64 KiB; capas fora da v1 (04 §6 #7) | P | Fable xhigh; revisão Astra |
| 3.5 | Cliente do resumo no hub | F-35 | 3.3, 3.4 | `core/integrations/rooms.py`, `app/services/rooms.py`, `app/routers/rooms_summary.py`, `app/migrations/pending/rooms.sql` | só faz `GET /api/hub/summary` em `127.0.0.1:8788` e `:8790`; redirect e corpo acima de 64 KiB viram erro; versão desconhecida mostra "sala com versão incompatível" e mantém o cache anterior; com a sala fechada, mostra o último resumo com "última consulta em …"; `unknown` nunca vira 0; cache por (sala, leitor, ano); `PUT /rooms/reading/reader` não troca o leitor ativo da sala | M | Astra; revisão Opus |
| 3.6 | Metas de leitura e jogo; "lendo/jogando" no Hoje | F-35, F-30, F-22 | 3.1, 3.5, 2.5 | `app/services/goals/room_progress.py`, bloco das salas em `frontend/src/views/Hoje/` | "Ler 24 livros" progride por observação absoluta do resumo, sem somar snapshots; horas de leitura (estimadas) e de jogo (medidas) nunca somadas sem rótulo; com o exemplo, o Hoje mostra "Grande Sertão: Veredas 62%" e "Silksong 18 h"; sala indisponível não quebra o Hoje | M | Opus; revisão Astra |
| 3.7 | Telas de Metas e Salas | F-30–F-34, F-02 | 2.8 (portão), D-1, 3.1, 3.2, 3.3, 3.5 | `frontend/src/views/{Metas,Salas}/`, componentes de meta e lista | iguais aos drafts (crítica sem item alto); "não cabe" mostra o motivo em texto; pausar e desistir visíveis, sem vermelho; listas com %; Salas mostra portas e resumo; axe sem violação séria; e2e em desktop e 390 px | G | Opus; revisão Astra + crítico |
| 3.8 | Release do MVP | todos do MVP (verificação) | 3.1–3.7, S-1, S-2 | `CHANGELOG.md`, guia, `docs/adr/` (decisões que mudaram) | gate verde duas vezes seguidas; e2e: meta com custo → "não cabe"; sala indisponível mantendo o resto da tela; resumo lido das duas salas reais rodando localmente, sem tocar o banco delas; tag `v0.3.0`; começam as 4 semanas de medição dos critérios de sucesso do brief | P | verificador Astra + integrador Opus |

### Cobertura do MVP

| F-xx | WPs | F-xx | WPs |
|---|---|---|---|
| F-00 | 0.1 | F-17 | 1.9, 1.12 |
| F-01 | 0.3 | F-18 | 1.8, 1.10 |
| F-02 | 0.3, D-1, 1.9, 1.10, 2.5, 2.7, 3.7 | F-19 | 1.2, 1.8, 1.10 |
| F-03 | 1.11, 2.6 | F-20 | 2.1 |
| F-04 | 1.9, 1.11, 2.2, 2.4, 2.5, 2.6 | F-21 | 2.2 |
| F-05 | 2.6 | F-22 | 2.3, 2.5, 3.6 |
| F-10 | 1.1, 1.10 | F-23 | 2.4 |
| F-11 | 0.2, 1.2, 1.3 | F-24 | 2.7 |
| F-12 | 0.2, 1.4, 1.10 | F-30 | 3.1, 3.6, 3.7 |
| F-13 | 0.2, 1.5 | F-31 | 3.2 |
| F-14 | 1.1, 1.6 | F-32 | 3.2 |
| F-15 | 1.1, 1.6 | F-33 | 3.1, 3.7 |
| F-16 | 1.7, 1.10 | F-34 | 3.3, 3.7 |
| | | F-35 | 3.4, 3.5, 3.6, S-1, S-2 |

### V1 — lista curta

| ID | WP | F-xx | Depende | Aceite (resumo testável) | Tam. | Agente |
|---|---|---|---|---|---|---|
| V-1 | Meu Pluggy opcional | F-40 | 3.8, 1.2, 1.7 | sincroniza pelo mesmo caminho de prévia, revisão e deduplicação; ID instável não duplica (04 §2.6); segredo só no cofre; só `/v2/transactions`; a Resolução Conjunta nº 21/2026 lida antes de começar | G | Opus; revisão Astra + segurança Fable |
| V-2 | Blocos de tempo numa agenda própria | F-42 | 3.8, 2.1, 3.2 | escreve só na agenda "TomorrowPath" criada pelo app, com consentimento novo e específico; nenhuma outra agenda alterada (teste) | M | Opus; revisão Astra |
| V-3 | Ano: almanaque | F-43 | 3.8 | retrospectiva de dinheiro, salas, metas e hábitos com os números do apêndice; draft aprovado (`docs/design/drafts/ano*`) | G | Opus; crítico |
| V-4 | MCP somente leitura | F-44 | 3.8 | desligado por padrão; nada da lista "nunca expor" (04 §5.5) sai; nenhuma ferramenta escreve | M | Astra; revisão Opus + segurança Fable |
| V-5 | Alertas pontuais no fechamento | F-45 | 3.8, 1.9 | cobrança duplicada e assinatura que subiu aparecem no fechamento com fixture; não existe painel de alertas | M | Astra; revisão Opus |

## 4. DAG e ondas paralelas

```mermaid
flowchart LR
  FM1[Fase -1: T-1..T-4] --> W01[0.1] & W02[0.2]
  D1[D-1 drafts]
  W01 --> W03[0.3] & W11[1.1 K] & W21[2.1] & W23[2.3 K]
  W03 --> W22[2.2] & W24[2.4] & W33[3.3]
  W01 --> W22 & W24
  W11 --> W12[1.2 K] & W13[1.3] & W15[1.5 K]
  W02 --> W13 & W15 & W14[1.4]
  W12 --> W14 & W16[1.6] & W17[1.7]
  W16 --> W18[1.8]
  W17 --> W18 & W110[1.10]
  W14 --> W19[1.9] & W110
  W15 --> W19
  W18 --> W19 & W110
  D1 --> W19 & W25[2.5] & W37[3.7]
  W03 --> W19 & W110
  W19 --> W111[1.11 K]
  W110 --> W111
  W111 --> W112[1.12 release 0.1]
  W112 -->|portão| W25
  W21 & W22 & W23 & W24 --> W25
  W25 --> W26[2.6 K] & W27[2.7] & W36[3.6]
  W111 & W22 & W24 --> W26
  W18 --> W27 & W32[3.2]
  W26 & W27 --> W28[2.8 release 0.2]
  W21 --> W28
  W22 & W24 --> W31[3.1]
  W31 --> W32 & W36
  W23 --> W32
  W34[3.4 K contrato] --> W35[3.5] & S1[S-1 Gaming Room] & S2[S-2 Reading Room]
  W33 --> W35
  W35 --> W36
  W28 -->|portão| W37
  W31 & W32 & W33 & W35 --> W37
  W37 & W36 & S1 & S2 --> W38[3.8 release MVP]
```

O DAG não tem ciclo: toda aresta vai de uma onda para uma onda posterior na tabela abaixo. A 3.8 depende de todos os WPs do MVP, mas o diagrama só mostra as arestas que importam para o caminho crítico.

| Onda | WPs em paralelo | Implementadores | Observação |
|---|---|---|---|
| -1 | T-1, T-2, T-3, T-4 | 0 (dono + coordenador) | sem código; decide seguir ou ajustar escopo |
| A | 0.1, 0.2, D-1 | 3 | 0.2 só precisa da T-1; D-1 é design |
| B | 0.3, 1.1 K | 2 | um keystone por vez nesta etapa |
| C | 1.2 K, 1.3, 1.5 K, 3.3 | 4 | 3.3 é P e preenche a vaga (o brief a deixa na fase 3; o ADR-07 pede links cedo) |
| D | 1.4, 1.6, 1.7, 2.1 | 4 | 2.1 adiantado para tirar cedo o risco do OAuth; exige o projeto Google (P-G) |
| E | 1.8, 2.2, 2.3 K, 2.4 | 4 | Tempo sem tela de ritual; não depende do dinheiro |
| F | 1.9, 1.10, 3.1 | 3 | duas telas grandes; dois críticos de design |
| G | 1.11 K, 3.4 K | 2 | segurança da borda isolada na onda |
| H | 1.12, 3.2, 3.5, S-1 | 3 + verificador | release 0.1 com o primeiro fechamento real; S-1 no repositório do Gaming Room |
| I | 2.5, S-2 | 2 | as telas da fase 2 começam depois do 0.1 |
| J | 2.6 K, 2.7, 3.6 | 3 | |
| K | 2.8 | verificador | release 0.2 e uma semana de uso |
| L | 3.7 | 1 | telas da fase 3 depois do 0.2 |
| M | 3.8 | verificador | release do MVP |

**Caminho crítico** (13 WPs): 0.1 → 1.1 K → 1.2 K → 1.6 → 1.8 → 1.9 → 1.11 K → 1.12 → 2.5 → 2.6 K → 2.8 → 3.7 → 3.8. Antes dele vem a Fase -1, que define o tamanho do 1.5. O maior risco de atraso está em 1.2 e 1.5 (formatos reais) e no uso entre os releases, que é tempo de calendário e não de agente. Não há estimativa em semanas: a primeira medida útil é o tempo real das ondas A e B.

## 5. WPs nos repositórios irmãos

São WPs separados, despachados no repositório de cada sala, com merge feito lá e não no TomorrowPath. Os dois dependem só do contrato congelado (3.4), copiado para os testes de cada sala com registro de origem. Nenhum toca o banco da sala além de leitura em teste.

| ID | WP | F-xx | Depende | Pode tocar | Aceite (literal) | Tam. | Agente |
|---|---|---|---|---|---|---|---|
| S-1 | Gaming Room: `GET /api/hub/summary` | F-35 | 3.4 | `app/routers/hub.py`, `app/services/hub_summary.py`, `app/models/hub.py`, uma linha no registro de routers, `tests/test_hub_summary.py`, `tests/fixtures/hub/` (cópia do contrato), `frontend/openapi.json` e `src/api/types.ts` regenerados, um ADR novo | a resposta valida contra o schema v1; o GET não grava (teste compara o banco antes e depois); `year` fora de 2000–2100 recebe 400 `invalid_year`; sem preço pago, caminho de disco ou notas; `Cache-Control: no-store`; ≤ 64 KiB; `check.ps1` do Gaming Room verde | M | Astra (o repo já tem contrato Codex); revisão Opus |
| S-2 | Reading Room: `GET /api/hub/summary` | F-35 | 3.4 | `app/routers/hub.py` e serviço correspondente, testes com o banco temporário de `tests/conftest.py`, cópia do contrato em `tests/fixtures/hub/`, `openapi` regenerado pelo `gen_openapi.py` do próprio repo | tudo da S-1, mais: `reader_id` opcional com padrão 1, id inexistente recebe 404 `reader_not_found`; a chamada não troca o leitor ativo (teste); horas de leitura marcadas como `estimated`; suíte do Reading Room verde | M | Opus; revisão Astra (só leitura) |

**Regras do Gaming Room** (`gaming-room/CLAUDE.md`, lido em 24/10/2026): worktree própria e porta de e2e exclusiva em `GAMING_ROOM_E2E_PORT`, sem nunca encerrar servidor de outra sessão. TDD e `check.ps1` antes do commit. Rota alterada exige `gen_openapi.py` + `npm run gen:api`, sem editar `openapi.json` ou `types.ts` à mão. `GET` nunca altera estado. Segredos só no keyring. Commit em pt-BR, uma linha, sem trailers. O merge fica com o dono ou com o orquestrador do Gaming Room.

**Regras do Reading Room**: o repositório é `stacks/librarian/webapp`, um git **privado** dentro do fork **público** `stacks`.
- Todo comando git usa `git -C .../librarian/webapp`. Nunca `git add` ou commit na raiz `stacks`, nunca push para o remoto do fork, e nada de copiar código para fora do webapp.
- A worktree fica fora da árvore do fork, por exemplo `C:/Users/Felipe/Documents/GitHub/_wt/reading-room-hub`.
- O `app.db` real está na pasta do webapp: os testes usam só o banco temporário, e o servidor não sobe contra o banco real durante o WP.
- Não há `CLAUDE.md` nem `AGENTS.md` no webapp (conferido em 24/10/2026). O brief do WP leva estas regras, e os comandos de teste vêm do `README.md` do webapp.

## 6. Definition of Done e gate

Todo WP só está pronto quando:

- os testes novos cobrem o comportamento, com evidência de RED e GREEN no relatório; cálculo novo tem fixture de fronteira, não teste que repete a implementação;
- o gate passa inteiro, verde, rodado pelo verificador e com a saída colada;
- o `openapi.json` foi regenerado e `test_openapi_sync` está verde, se a API mudou;
- a migração nova tem teste de upgrade a partir da versão anterior e backup se reconstruir tabela;
- a tela nova tem estados vazio, carregando, erro e desatualizado; axe sem violação séria em Dia e Noite; e2e em 1440 px e em 390 px; alvos de 44 px no celular; status nunca só por cor; nenhum valor cru fora de `tokens.css`; nenhuma fonte ou CSS remoto;
- logs e respostas não trazem valor, descrição, conta, título de evento, token ou senha (teste onde o WP toca esses dados);
- a revisão foi aprovada sem achado crítico ou importante aberto (máximo de 2 rodadas; na 3ª entra o depurador), e a crítica de design foi aprovada nos WPs com tela;
- a documentação foi tocada onde a decisão mudou (ADR, `MASTER.md`, README);
- o merge foi squash num commit de uma linha em pt-BR, sem trailers.

**Gate `scripts/check.ps1`** (um comando; cada WP só acrescenta o que precisa):

| Etapa | Ferramenta |
|---|---|
| Python | `ruff check`, `ruff format --check`, `mypy` (strict em `core/`), `pytest` (unidades, API, migração, contrato das salas) |
| Contrato | `gen_openapi.py` em modo de conferência + `test_openapi_sync` |
| Frontend | `oxlint`, `tsc -b`, `vitest` (inclui a igualdade de `tokens.css` e o axe das rotas), `vite build` |
| E2E | Playwright com servidor e banco descartáveis na porta `TOMORROW_PATH_E2E_PORT`, projetos `desktop` (1440 × 900) e `celular` (390 × 844, toque); offline só nos testes da 2.6 |
| Privacidade | `test_fixtures_privacy.py` (CPF, Luhn, termos proibidos) |

Os critérios de sucesso do produto (tempo de fechamento, % sem toque, dias com o Hoje aberto) são medidos com o uso nos releases. Nenhum teste automatizado prova esses números, exceto "pagamento de fatura contado como gasto = 0", que é teste (1.1, 1.6).

## 7. Arquivos de conflito previsível

| Arquivo | Regra |
|---|---|
| Migrações (`app/db.py` + `app/migrations/`) | o WP entrega `app/migrations/pending/<slug>.sql` com teste; o orquestrador dá o número definitivo **no merge**, na ordem da onda; migração já mergeada nunca é editada |
| Registro de routers (`app/main.py`) | um router por arquivo; o WP acrescenta uma linha; o orquestrador resolve o conflito |
| Navegação (`frontend/src/app/nav.ts`: trilho e barra inferior) | ordem fixa definida na 0.3 a partir dos rituais (Hoje, Semana, Mês; depois áreas); o WP acrescenta seu item; no celular, a barra inferior só muda com decisão do orquestrador |
| `frontend/openapi.json` + `src/api/types.ts` | nunca editados à mão; o orquestrador regenera depois de cada merge que toca a API; WPs de UI paralelos partem do contrato acordado no spec |
| `frontend/src/styles/tokens.css` | cópia de `design-system/tomorrow-path/tokens.css`; mudança nasce no design system e é copiada na mesma entrega (ADR-08) |
| `design-system/tomorrow-path/MASTER.md` | só o designer e o orquestrador editam; os WPs propõem pelo relatório |
| `app/security.py` | só os WPs de segurança (0.1, 1.11, 2.6) mexem; qualquer outra mudança passa pela revisão de segurança |
| `app/settings.py` | uma chave nova por WP, com default e teste; o orquestrador junta os conflitos |
| `core/imports/pdf/__init__.py` | registro de leitores: uma linha por banco |
| `frontend/src/sw.ts` e `manifest.webmanifest` | só 1.11 e 2.6 |
| `pyproject.toml`/`uv.lock`, `frontend/package.json`/`package-lock.json` | dependência nova justificada no relatório; em conflito, o orquestrador refaz o lock (`uv lock`, `npm install`) em vez de mesclar texto |
| `scripts/check.ps1`, `tests/conftest.py` | só acrescentar etapa ou fixture; mudança de comportamento exige aviso no spec |

## 8. Riscos de execução e mitigação

| Risco | Mitigação |
|---|---|
| Layout de PDF ou CSV muda (o Mercado Pago mudou em set–out/2026, R4) | leitor por banco e layout; layout desconhecido é recusado em vez de lido errado; teste dourado de soma; fixture nova entra pelo processo da 0.2 |
| Dado real vaza para fixture, log ou exportação | arquivos reais fora do git; teste de privacidade no gate; logs testados; segredo só no cofre |
| O agente "confirma" a hipótese do brief | revisor de outro modelo; verificador roda do zero; achado só vale com cenário concreto |
| Conflito de merge entre WPs paralelos | §7; no máximo 4 implementadores; merge serializado |
| Fase 2 construída antes de usar a fase 1 | portões explícitos (1.12 → 2.5, 2.8 → 3.7); só `core/` sem tela se adianta |
| OAuth do Google: consentimento, escopos, token vencendo a cada 7 dias em Testing | projeto em "In production" sem verificação (04 §1.2); P-G feito pelo dono antes da onda D; teste na conta real ainda na 2.1 |
| Host recebido pelo Serve diferente do esperado (04 §4.3 é inferência) | conferir no primeiro dia da 1.11; a allowlist vem de configuração |
| Celular com o PC desligado | o MVP promete só a fila de tarefa e hábito (F-05); o resto mostra "sem conexão com o PC"; o guia explica |
| Worker Codex não inicia ou não consegue limpar pasta temporária | confirmar "Working" depois do despacho; a limpeza fica com o orquestrador (lição do Gaming Room) |
| Repositório público recebe código privado do Reading Room | regras da §5; o revisor confere o `git -C` e o remoto antes de aprovar a S-2 |
| Custo de tokens | política de modelo por risco; Fable só em K e em segurança; Haiku só para tarefa mecânica; tarefa curta sem spawn |
| Perda de contexto entre ondas | relatório por WP em `.superpowers/sdd/05-plano/reports/`; o orquestrador lê só os relatórios da onda anterior e registra decisões em `progress.md` |
| Portas em conflito com as salas no dev | 8792 e Vite 5175 com `strictPort`; e2e numa porta própria; nunca mudar 8788, 8790 ou 5173 |

## 9. Fase -1: testes baratos antes do código

Vêm do brainstorm §7 ("Próximos testes baratos"). Nenhum exige código. Ao fim, o orquestrador registra a decisão: seguir, ou ajustar o escopo (por exemplo, um cartão que só tem PDF escaneado sai da F-13).

| ID | Teste | O dono fornece | Resultado que decide |
|---|---|---|---|
| T-1 | Inventário de arquivos bancários | lista de bancos, contas e cartões usados hoje; de cada um, os 3 últimos extratos (OFX/CSV/XLSX) e as 3 últimas faturas (PDF e, se o banco oferecer, CSV/OFX/XLSX); planilhas antigas que valham importar. Tudo numa pasta local **fora do repositório**. Uma lista de termos proibidos (nome, CPF, números de conta) num arquivo também fora do git | tabela banco × formato × leitor necessário, conferida com `06-arquivos-bancarios.md`; define os leitores da 1.5 e os perfis da 1.4; a 0.2 só começa com ela |
| T-2 | Fechamento manual guiado e cronometrado | um mês real, feito com um roteiro de uma página escrito pelo coordenador, no próximo fechamento da fatura | tempo de referência e os pontos onde doeu; confirma (ou não) que o ritual mensal acontece; é a base do alvo ≤ 15 min |
| T-3 | Hoje estático como página inicial | uma semana usando o draft do Hoje (dados de exemplo) como página inicial do navegador, anotando o que faltou | ajustes no D-1 e no 2.5 antes de qualquer pixel |
| T-4 | Respostas que mudam WPs | celular Android ou iPhone (teste da PWA); agendas do Google além da principal e se aceita `calendar.calendarlist.readonly` (04 §6); os 2 ou 3 dados das salas que quer no Hoje (3.6) | fecha os specs de 1.11, 2.1 e 3.6 |

Pré-requisitos do dono para mais tarde (não bloqueiam a Fase 0):

| ID | O quê | Antes de |
|---|---|---|
| P-G | criar o projeto no Google Cloud e o cliente OAuth desktop, seguindo 04 §1.2 | onda D (2.1) |
| P-T | instalar o Tailscale no PC e no celular, dar um nome neutro à máquina e ligar o HTTPS, seguindo 04 §4.2 | onda G (1.11) |
