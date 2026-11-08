# Revisão de produto e pendências — 08/11/2026

Nota do coordenador após a execução: este parecer registra a análise inicial, não o estado atual. A-1/B-1/I-2b foram concluídas e integradas após revisões independentes; a justificativa para ampliar o escopo e o desfecho dos achados estão na [rodada de correções](../orquestracao/rodada-2026-11-08.md). As recomendações originais abaixo foram preservadas.

Revisão independente e só de leitura, sobre o `main` em `1bb0b78`, os docs, o código e as duas branches pendentes (`wp/A-1-ia-openai`, `wp/B-1-backup`). Nenhum arquivo do repositório foi alterado além deste. Nenhum commit, merge ou chave nova.

**Método.** Li o código de cada achado. Reproduzi um deles (hábito futuro) numa base temporária fora do repo. Os outros estão marcados como "lido no código": o caminho está claro, mas não rodei o cenário. Usei o `product-brainstorming` (divergir, provocar, convergir) e o `frontend-design` (texto de erro, estado vazio, consistência de campo) como lentes. Modelo desta sessão: Claude Sonnet 5.5 (`claude-sonnet-5-5`). O pedido era esforço alto; o parâmetro de esforço visível na sessão era 10 (baixo). Não consigo afirmar o esforço real além disso.

**Base das linhas citadas.** Números de linha valem para o `main` em `1bb0b78`. Durante a revisão outras sessões começaram a alterar `transactions.py`, `habits.py` e `Tarefas/index.tsx` no working copy; as linhas podem ter se movido e esses achados podem já estar sendo corrigidos. Conferir `git diff` antes de abrir um WP.

**Escala.** Prioridade: P0 corrompe dinheiro ou dado sem aviso; P1 resultado errado ou erro 500 num fluxo real; P2 engana ou trava a pessoa; P3 acabamento e docs. Dificuldade: P pequena (≤ 1 h), M média (meio dia), G grande (vários dias ou risco de integração).

## 1. Resultado em uma tela

- 16 dos 17 achados se confirmam (um deles, release e aceite externo, não é código). Um é falso positivo na maior parte (meta sem prazo).
- Os que mais pesam: saldo somando lançamentos antes da abertura (B-1 já corrige), IOF que fica velho na compra antiga e o 500 ao mudar a frequência de hábito futuro.
- A B-1 deve entrar primeiro: conserta dois achados e mexe nos arquivos que a troca de campos de data também tocaria.
- A A-1 e a tela da IA (I-2b) não devem entrar nesta rodada. A branch está 65 commits atrás, conflita em `app/db.py`, ainda espera a quinta revisão de segurança e a tela não existe.
- Escopo recomendado: 4 pacotes pequenos (seção 6), sem tabela, dependência ou migração nova.

## 2. Achados contra o código

| # | Achado | Veredito | Evidência | Prio | Dif. | Tipo | Correção recomendada |
|---|---|---|---|---|---|---|---|
| 1 | Saldo soma lançamentos anteriores à data de abertura | Confirmado no main | `app/services/money/accounts.py:16-25`: `SUM(amount_cents)` sem filtro de data. Só essa consulta usa `opening_balance_cents` (grep em `app` e `core`). Importar histórico antigo muda o saldo | P1 | M | Bug de dados | Integrar a B-1: filtro `posted_on >= opening_date` (commit `eae0ac0`) e a prévia que reajusta a abertura nas duas direções |
| 2 | B-1 (backup antes da carga) não está no main | Confirmado | `main...wp/B-1-backup` = 28 só no main, 5 só na branch. `tests/test_backup_before_import.py` só existe na branch. Merge simulado: conflito em `app/services/imports/batches.py` e `frontend/src/views/Mes/Importacao/index.tsx` | P1 | M | Entrega pendente | Resolver os 2 conflitos num WP de integração, rodar o gate e fazer fast-forward. Detalhes na seção 4 |
| 3 | Mover o IOF deixa a compra antiga com IOF velho | Confirmado, lido no código | `app/services/money/transactions.py:288-309`: ao ligar o IOF a uma compra nova, só a nova recebe `iof_cents`/`iof_mode`. O desligamento (`iof_of_id = null`, linhas 275-287) limpa a compra antiga, mas o religamento não. Também não confere se o mês da compra antiga está aberto | P1 | P | Bug de dados | No ramo `iof_of_id` não nulo, se `current["iof_of_id"]` existe e é outro, limpar a compra antiga com o mesmo trecho do ramo nulo (extrair numa função). Teste: ligar a A, religar a B, A volta a `iof_cents` nulo |
| 4 | Mudar a frequência de hábito com início futuro dá 500 | Confirmado e reproduzido | Base temporária: `POST /api/time/habits` com início daqui a 10 dias → 201; `PATCH` com 3 vezes em 7 dias → 500 (`IntegrityError` no log). `_new_segment_start` (`app/services/time/habits.py:228-239`) devolve `today`, e `update_habit` (linhas 206-210) troca o início do segmento pelo mesmo `today`, antes do `start_date`. A restrição exata do banco que falha não foi lida; a causa provável é o início do segmento menor que `start_date` | P1 | P | Bug (500) | `_new_segment_start` devolve `max(today, row["start_date"])`. Dois testes em `tests/test_habits_api.py`: frequência de hábito futuro responde 200 e o segmento começa na data de início; hábito de hoje não muda |
| 5 | GoalForm cria área duplicada ao tentar de novo | Confirmado, lido no código | `frontend/src/views/Metas/GoalForm.tsx` (`mutationFn`): `POST /api/goals/areas` roda antes de `POST /api/goals`. Se a meta falha (409, 422, rede), `draft.area` continua `nova` e a nova tentativa cria outra área igual. `life_area.name` não é único (`app/migrations/pending/goals.sql:2-8`) | P2 | P | Bug de fluxo | Depois de criar a área, guardar o id (`setDraft({area: String(id)})`) e invalidar a lista de áreas; a nova tentativa já usa a área criada. Teste de unidade: meta falha uma vez, retry cria uma só área |
| 6 | Salvamento pendente deixa cancelar, reabrir e fechar tarde | Confirmado nas folhas de Metas e no `HabitDialog` | `Metas/Sheet.tsx` não tem `busy` nem `onCancel`; "Cancelar" em `GoalForm.tsx` não desliga. `HabitDialog.tsx:71,128` idem. O `useEffect` do GoalForm chama `save.reset()` ao reabrir, e o `onSuccess` ainda chama `onClose()` e `dialog.close()` quando a resposta chega, possivelmente na folha reaberta. Já protegidos: Dinheiro (`shared.tsx:67`), Investimentos, Tarefas, `BillDialog` | P2 | P | Bug de fluxo | `Sheet` ganha `busy`: `onCancel` com `preventDefault`, botões com `aria-disabled`. GoalForm passa `save.isPending`; `HabitDialog` faz o mesmo. Sem refatorar os 6 diálogos num componente só (seção 5) |
| 7 | Detalhe da meta sem prazo esconde o ritmo | Falso positivo na maior parte | `docs/plan/06-decisoes-pendentes.md:90` (decisão 45) pede exatamente isto: sem prazo, o ritmo semanal compara só com a semana atual. `Detail.tsx:220` mostra o texto "Nesta semana, X de Y" via `weeklyProgress`. Resíduo: o título ("Faltam 3 jogos, sem prazo.") e o status "Sem prazo" ignoram o ritmo, e o caminho não traça o esperado | P3 | P | Texto | Não mudar código. Opcional: um teste que prove que meta com ritmo e sem prazo mostra a linha semanal. Se o dono quiser mais, mudar o status para "Sem prazo, X por semana" |
| 8 | Erro ao desfazer importação de lista diz que nada foi salvo | Confirmado | `Salas/ListDetail.tsx:67,193-196` junta `inspect`, `upload` e `undo` num só alerta; o texto padrão (`importText.ts:60`) é "Não foi possível ler o arquivo. Nada foi gravado." Se o `undo` falha, os itens continuam na lista: a frase é falsa. O mesmo vale para falha de rede no `upload` depois de o servidor gravar | P2 | P | Texto / confiança | Mensagem por ação. Desfazer: "Não foi possível desfazer a importação. Os itens continuam na lista. Tente de novo." Importar com falha incerta: "Não deu para confirmar a importação. Confira a lista antes de tentar de novo." Manter "Nada foi gravado" só na leitura do arquivo |
| 9 | Validadores de precisão e prazo da meta não batem com a API | Confirmado, lido no código | Front: `parseNumber` aceita qualquer quantidade de casas; a API exige `max_digits=24, decimal_places=6` (`core/goals/model.py:21-23`). Prazo: o front só checa "de hoje em diante" na criação (`!goal`); na edição a API recusa `due_date < start_date` ("Prazo anterior ao início", linha 77). O erro volta como a frase genérica "Dados inválidos na requisição." (`app/errors.py:42`) | P2 | P | UX / validação | `parseNumber` recusa mais de 6 casas e mais de 18 dígitos inteiros, com texto "Use até 6 casas depois da vírgula." Na edição, recusar prazo antes de `goal.start_date`: "O prazo não pode ser antes do início da meta (dd/mm/aaaa)." Testes em `frontend/tests/metas.test.ts` |
| 10 | IA remota (A-1) fora do main e a tela da IA (I-2b) inexistente | Confirmado | A-1: 6 commits na branch, 65 só no main, conflito em `app/db.py`. I-2b não tem arquivo em nenhuma branch; `progresso.md:109` diz "espera a A-1". No main não há `Ajustes › IA` (`frontend/src/views/Ajustes/` não tem pasta de IA) | P2 | G | Entrega pendente | Não integrar nesta rodada. Ver seção 4 e a decisão "adiar" na seção 6 |
| 11 | Release e aceite externo pendentes | Confirmado, não é código | `progresso.md`: 68 de 77 WPs; 1.12, 2.8, 3.8 e V-12 "a fazer"; `pendencias-do-dono.md`: Google Cloud, Tailscale, extratos, chaves | P3 | G (dono) | Processo | Nada para implementar. Só manter a lista do dono curta e datada (item 14 da seção 6, pacote R4) |
| 12 | Tarefas filtradas e vazias dizem "Nenhuma tarefa ainda" | Confirmado | `Tempo/Tarefas/index.tsx:152`: o vazio não olha os filtros (`state`, `planned_on`, `due_on`) | P3 | P | Texto | Se houver filtro ativo: título "Nenhuma tarefa com esses filtros", corpo "Limpe os filtros para ver todas.", ação "Limpar filtros". Sem filtro, manter o texto de hoje |
| 13 | Ano › Agenda promete o Google, mas o dado é sempre nulo | Confirmado | `Ano/Dias.tsx:20` ("A agenda entra aqui quando o Google Agenda estiver conectado"); `Ano/model.ts:233` devolve `null` para a camada; `app/services/rituals/year.py:4` diz que a agenda fica fora. Conectar o Google não muda nada na tela. A decisão 47 é anterior à G-2 | P2 | P (texto) ou M (dado) | Texto enganoso | Menor caminho: tirar a camada Agenda e a frase da camada "Tudo" até existir dado, e anotar na decisão 47. Alternativa em 5.G. Ajustar `frontend/e2e/ano.spec.ts` |
| 14 | Atalhos desligados continuam anunciados por `aria-keyshortcuts` | Confirmado | `app/AppShell/index.tsx:19` põe o atalho de cada link sempre que `block === "app-nav"`; linhas 161 e 181 anunciam `[` mesmo com o atalho desligado ou com a tela menor que 720 px (o handler recusa nos dois casos, linha 80). `QuickCapture` e Hoje já usam `keysOn` | P3 | P | Acessibilidade | Usar o mesmo `useKeysOn` no `NavLinkItem` e nos dois botões de `[` (e só anunciar `[` a partir de 720 px). Teste de unidade no shell: com `keyboard_shortcuts=false` não há `aria-keyshortcuts` |
| 15 | Instrução do dono para a IA é impossível | Confirmado | `docs/orquestracao/pendencias-do-dono.md:31` manda guardar a chave em "Ajustes › IA" e rodar `scripts/ai_eval_mapping.py`. Nenhum dos dois existe no main (`scripts/` só tem `backup.py`, `gen_openapi.py` etc.) | P2 | P | Docs | Mover o item 14 para "Bloqueado até a A-1 e a I-2b entrarem" e tirá-lo da lista de passos que o dono pode fazer hoje |
| 16 | Decisões e status antigos | Confirmado | `06-decisoes-pendentes.md` repete os números 21–27 e 47 (checado por script; o 47 aparece duas vezes, nas linhas 92 e 98). `execucao.md:20-24` ainda mostra WPs integrados como "em andamento". A decisão 47 (Ano) já não vale com o Google conectável. `docs/README.md:68` conta "77 pacotes e os 17 da rodada" | P3 | P | Docs | Não renumerar (outras linhas citam "decisão 45", "decisão 47"). Marcar a segunda como `47b` e as outras repetidas com sufixo, e pôr uma linha no topo das ondas antigas: "estado final em `progresso.md`" |
| 17 | Campos de data nativos inconsistentes | Confirmado | `type="date"` em 13 pontos de 10 arquivos (Contas, NovaConta, Histórico, Manual, Parcelas, GoalForm, Agenda, Sono, Tarefas ×4, Encerramento). `FormInput` com dia/mês/ano só em `Fatura/index.tsx` e `FaturaResumo.tsx` (4 usos). O motivo registrado da troca foi o mês nativo aceitar texto fora do contrato | P3 | M | Consistência | Migrar só os 5 campos de dinheiro que o dono digita (Contas, NovaConta, Histórico, Manual, Parcelas). Deixar filtros e seletores de dia no nativo. Fazer depois da B-1, porque ela mexe em `Contas/index.tsx` e `Importacao/` |

## 3. Oportunidades adjacentes (com evidência)

1. **O PATCH de data de abertura passa a exigir prévia (B-1 suja).** A branch manda `transactions_sum_cents` e `transactions_count` e responde 422/409 sem eles. Só `Contas` e `MoverAbertura` enviam `opening_date` no PATCH (grep), e os dois foram ajustados. Antes de integrar, confirmar que nenhum outro cliente (MCP, exportação, script) faz esse PATCH.
2. **Contas muda a data de abertura sem ajustar o saldo.** Já estava como follow-up da I-2 (`execucao.md`, 02/11). A B-1 fecha isso; não abrir um item novo.
3. **Seis diálogos, cinco jeitos de proteger o salvamento.** Dinheiro, Investimentos, Tarefas e `BillDialog` protegem; Metas e Hábitos não. Só os dois sem proteção entram agora (achado 6).
4. **Stashes antigos no repositório.** `git stash list` mostra entradas das branches `X-13` e `V-9`. Não apaguei: só listar e perguntar ao dono antes de qualquer limpeza.
5. **Working copy do main com mudanças alheias.** `.superpowers/sdd/05-plano/reports/A-1.md`, `B-1.md` e a pasta `A-1-r4-evidence/` estão sujos. Não são desta revisão; quem integrar deve decidir antes de fazer commit.
6. **A pergunta de produto por trás de vários achados é "a tela diz o que aconteceu?".** 8, 12, 13, 14 e 15 são o mesmo tipo de falha: texto que afirma algo que o sistema não sabe ou não faz. Uma revisão de linguagem curta (Haiku) nos textos novos fecha isso.

## 4. Estado das branches pendentes (leitura apenas)

**`wp/B-1-backup`** (worktree `tomorrow-path-wp/B-1-backup`)
- Commits: 5 à frente do main, 28 atrás. Últimos commits de 02/11 e 03/11 (`4c85e35` backup antes da carga, `6e7eacf` cartão de backup e abertura mais cedo, `eae0ac0` saldo a partir da abertura, `78786ec` regra e validação).
- Sujo (não commitado): 10 arquivos, +295/−18, com data de arquivo de 03/11 00:29. Acrescenta a trava da prévia (`opening_preview_required` 422, `opening_preview_changed` 409), a base mostrada vai junto no PATCH, e dois e2e novos (cache da prévia e corrida entre prévia e confirmação).
- Relatório da própria branch: backend focado 75 passed; Vitest 322 passed; e2e focado 138 passed e 4 skipped; auditoria estática sem avisos. **O gate completo e o commit aparecem como "em andamento"** e não há registro do fim. Não rodei nada na branch.
- Merge simulado no main: conflito em `app/services/imports/batches.py` e `frontend/src/views/Mes/Importacao/index.tsx`; `openapi.json` e `types.ts` mesclam sozinhos, mas devem ser regenerados.
- Riscos: o relatório avisa que os achados de tela de `reviews/B-1-tela.md` não foram corrigidos. Há cinco dias sem mudança no sujo: pode ter sido abandonado no meio.
- Recomendação: **integrar primeiro.** Pelo coordenador: commitar o sujo (ou refazer a partir do relatório), fazer merge do main, resolver os 2 conflitos, regenerar contratos, rodar o gate completo e os dois e2e novos, e corrigir os achados de tela pendentes.

**`wp/A-1-ia-openai`** (worktree `tomorrow-path-wp/A-1-ia-openai`)
- Commits: 6 à frente do main, 65 atrás. Último: `81ef022`, "Integra main antes da quarta correção de segurança".
- Preparado (staged, não commitado): 10 arquivos, +456/−20, hora de 02/11 20:32. É a correção da quarta revisão: das células só saem data e valor; o resto vira tipo (`[TEXTO]`, `[NUMERO]`, `[VAZIO]`) mais estatísticas por coluna; URL com `/`, `?` ou `#` vira `[URL]` no cabeçalho.
- Relatório: 777 testes direcionados passaram; Ruff, mypy e `git diff --check` passaram. **O gate completo está "em andamento"**, e faltam a nova revisão de segurança e a avaliação remota com chave real (do dono).
- Merge simulado: conflito em `app/db.py` (ordem das migrações; a A-1 usa a 45 provisória). Muda também `app/services/money/exports.py` e adiciona 1.573 linhas ao `openapi.json`.
- Sem tela: nenhuma mudança em `frontend/src` além de `types.ts` regenerado. A I-2b ("Pedir sugestão à IA" e Ajustes › IA) não foi começada.
- Riscos: é a feature que manda dado para fora do PC. O ADR-13 liga só depois de 100% em data, valor e sinal na avaliação com a chave do dono, que não existe ainda. Quatro rodadas de segurança já acharam vazamento de conteúdo em células; a quinta ainda não rodou.
- Recomendação: **deixar de fora desta rodada.** Atualizar os docs para não prometer a tela (achado 15), e tratar a A-1 como linha própria: commit do sujo, merge do main, quinta revisão de segurança (Astra high), só depois o WP de tela da IA (Opus).

## 5. Alternativas exploradas

Pergunta que guiou: como fechar a rodada com o menor conjunto de mudanças que corrija o que machuca. Dez caminhos, incluindo remoção e inversão.

- **A. Um WP por achado (17).** Rejeitada: custo de coordenação maior que o conserto; vários são uma linha.
- **B. Integrar tudo que está pendente (B-1 e A-1) e só depois corrigir.** Rejeitada para a A-1: 65 commits de atraso e revisão de segurança aberta bloqueariam correções simples. Aceita para a B-1.
- **C. Remoção: tirar a camada Agenda do Ano.** Aceita (achado 13): remove a promessa falsa e um item de teste, sem esperar dado.
- **D. Remoção: adiar a IA remota inteira e tirar o item 14 da lista do dono.** Aceita como decisão de escopo, não como apagar código: a branch continua, mas o produto para de falar dela.
- **E. Remoção: abandonar o `FormInput` e voltar ao campo nativo.** Rejeitada: foi decisão recente do dono, e o mês nativo aceita texto fora do contrato. Reavaliar se a migração dos 5 campos mostrar atrito.
- **F. Inversão: bloquear a UI durante o salvamento em vez de tornar o salvamento seguro para repetir.** Aceita (achado 6). Inverso rejeitado: chave de operação (`operation_id`) em todo PATCH de meta e hábito serve para rede ruim, mas custa contrato novo.
- **G. Inversão: preencher a camada Agenda do Ano com os eventos do Google em vez de tirá-la.** Rejeitada por agora: precisa de contagem por dia no `year.py`, teste e decisão sobre privacidade do título. Voltar quando o dono usar o Google de verdade.
- **H. Área criada junto com a meta no servidor** (um endpoint). Rejeitada: contrato novo para um caso raro. Guardar o id no estado resolve igual.
- **I. Índice único em `life_area.name`.** Rejeitada: migração, e bases reais já podem ter nomes repetidos.
- **J. Um componente de diálogo único com `busy` para os 6 diálogos.** Rejeitada: refatoração sem erro novo que a justifique; corrigir só os dois sem proteção.
- **K. Bloquear lançamento com data anterior à abertura (em vez de filtrar o saldo).** Rejeitada: o dono precisa importar histórico antigo (regra de 02/11).
- **L. Renumerar as decisões.** Rejeitada: há citações por número em docs e relatórios; sufixo `47b` custa menos.

## 6. Escopo convergido

Quatro pacotes, na ordem abaixo. Nada de tabela, dependência ou migração nova. O coordenador avisou durante a revisão que já iniciou IOF, hábitos, A-1 e B-1 e que a UI (Metas, Hábitos, Salas, Tarefas, Ano e atalhos) vai para outro worker, conforme `docs/superpowers/plans/2026-11-08-pendencias-e-integracao.md`. Não li esse plano para não ancorar a revisão; os pacotes abaixo servem para conferir cobertura e prioridade, não para duplicar trabalho em curso. **Implementar de fato:** R1 a R3 (bugs com efeito para o dono). **Só decisão ou experimento:** achados 7, 11, 17, a camada Agenda com dado do Google e a A-1/I-2b.

**R1 — Dinheiro: integrar a B-1 e corrigir o IOF.** Modelo: Sol high (dinheiro). Dificuldade M a G.
- Commit do sujo da B-1, merge do main, 2 conflitos, `openapi.json`/`types.ts` regenerados, correção dos achados de tela da B-1.
- Achado 3 (IOF) em commit separado, com o teste de religar A→B.
- Aceite: gate completo verde, e2e `backup`, `importacao` e `dinheiro` verdes em desktop e 390 px; nenhum outro cliente faz o PATCH de abertura sem prévia; revisão por outro modelo (Astra high).
- Fecha: 1, 2, 3.

**R2 — Hábito futuro.** Modelo: Sonnet. Dificuldade P.
- `_new_segment_start` com `max(today, start_date)` e 2 testes.
- Aceite: o cenário reproduzido responde 200; o teste antigo de hábito de hoje não muda.
- Fecha: 4.

**R3 — Formulários e textos de tela.** Modelo: Sonnet (código fechado) e Haiku (linguagem). Dificuldade M, em arquivos que a R1 não toca.
- Metas: `GoalForm.tsx` (5, 9, 6), `Sheet.tsx` (6); Hábitos: `HabitDialog.tsx` (6); Salas: `ListDetail.tsx` e `importText.ts` (8); Tarefas: `index.tsx` (12); Shell: `AppShell/index.tsx` (14); Ano: `Dias.tsx`, `model.ts` e `e2e/ano.spec.ts` (13).
- Aceite: testes de unidade para o retry da área, os limites do `parseNumber`, o `busy` do `Sheet`, a mensagem de desfazer, o vazio filtrado e o `aria-keyshortcuts` com atalho desligado; Playwright nos fluxos mexidos em desktop e 390 px, com axe em tema claro e escuro; revisão de tela por Opus medium.
- Fecha: 5, 6, 8, 9, 12, 13, 14.

**R4 — Docs.** Modelo: Sonnet escreve, Haiku revisa. Dificuldade P.
- `pendencias-do-dono.md`: item 14 vira "bloqueado até a A-1 e a I-2b"; `06-decisoes-pendentes.md`: sufixos nas decisões repetidas e nota na 47 de que o Ano não usa a agenda; `execucao.md` e `progresso.md`: linha de estado final nas ondas antigas e B-1/A-1 com o estado de hoje.
- Aceite: nenhuma instrução do dono aponta para tela ou script que não exista no main.
- Fecha: 15, 16; deixa 11 como está.

**Fora do escopo (com motivo).**
- A-1 e I-2b: bloqueadas por conflito, quinta revisão de segurança e avaliação com a chave do dono.
- Migrar os 5 campos de data para `FormInput` (17): fazer depois da R1, para não conflitar em `Contas/index.tsx` e `Importacao/`.
- Achado 7: sem código; a decisão 45 já está atendida.
- Achado 11: depende do dono (Google, Tailscale, extratos) e de uma semana de uso.
- Camada Agenda com dado do Google: voltar quando houver uso real.

**Ordem e conflito entre pacotes.** R1 primeiro. R2, R3 e R4 não dividem arquivo entre si nem com a R1 e podem andar juntos. Quem integrar deve remover cada worktree ao terminar, conforme a regra do repositório, e conferir o estado sujo do main (seção 3, item 5) antes de qualquer commit.

## 7. O que ficou sem confirmar

- Achados 3, 5, 6, 8, 9, 12, 13 e 14 vêm da leitura do código; falta um teste que reproduza cada um (o texto de cada pacote pede esse teste primeiro).
- Achado 4: a causa exata do `IntegrityError` não foi lida, só o efeito e o caminho provável.
- Não rodei gate, e2e nem testes das branches A-1 e B-1. O resultado delas é o que os relatórios afirmam.
- Esforço de raciocínio real da sessão: ver o primeiro parágrafo.
