# Revisão FX-1 — Pendências de tela da rodada

**Resultado: aprovado.** HEAD revisado `ebfc737` (branch `wp/FX-1-telas`). Alto 0 · médio 0 · baixo 4.

Revisor: Claude Opus 5.5 (outra sessão), só leitura. Li o spec FX-1, as revisões de origem (R-2 B2/B3/B4,
F-1-tela B2/B3, G-1 Baixo 1/3/4/5, C-3 B1/B2/B6/B7), o relatório `reports/FX-1.md`, `git diff main...HEAD` (24
arquivos, todos dentro do "pode tocar"), `02-voz-e-tom.md` §6 e as capturas.

## Os 5 itens contra a origem

1. **Começar.** B4: `oldest()` usa `GET /api/money/transactions?limit=1` sem mês. Conferi no backend
   (`app/services/money/transactions.py:206`, `ORDER BY posted_on, id`, `voided_at IS NULL`): o primeiro item é
   mesmo o mais antigo e não inclui anulados. `history` = competência dele se `< month`. B3: `closing` vai ao mês
   anterior quando o atual está vazio e o anterior tem lançamento; o texto do passo acompanha. B2: a manchete nomeia
   o primeiro passo não feito (mesmo critério do destaque `next` da lista) e só volta a "Cinco passos…" com nada
   feito. Vitest e e2e cobrem os três casos e falhariam sem a mudança (RED do autor confere com o diff).
2. **Fatura.** `linkInvite` dá destaque no estorno, na descrição com IOF e quando a conta tem outra despesa em
   moeda estrangeira, não anulada, nos três meses que a escolha já lia. Nos outros casos, botão `ghost` "Ligar como
   IOF de uma compra", que abre a mesma escolha com foco na legenda (e2e confere). "Restante" sozinho: `.invoice-facts__paid
   { grid-column-start: 1 }`. Na captura de 1280, "Pago" e "Restante" ficam juntos na segunda linha.
3. **LoadState** (`Dinheiro/shared.tsx:26`). A condição passou de `isPending && !isError` para
   `isPending && fetchStatus !== "idle"`. Conferi os dois riscos do despacho:
   - **Conteúdo antes dos dados:** só a Fatura tem consulta com `enabled` entre as telas que usam o `LoadState`
     (Lançamentos, Regras, Limites, Transferências, Contas, Categorias, Importar, Mês › Importação, Começar e
     Rotina não têm `enabled` nem `skipToken`; grep em `views/` e `api/`). Na Fatura, quando a fatura chega, as
     dependentes viram `enabled` e o React Query v5 já devolve `fetchStatus: "fetching"` no resultado otimista do
     mesmo render, então o "Carregando" continua. Além disso, o conteúdo da Fatura está preso a `ready` (que exige
     `monthView.data`) e as parcelas têm estado próprio (`parcels`). Nenhuma tela passa a mostrar conteúdo antes.
   - **Erro escondido:** a consulta pausada sem rede (`fetchStatus: "paused"`) continua contando como carregando;
     consulta com erro nunca é `isPending`. Com a fatura falhando, as dependentes ficam `idle` e o erro aparece
     (e2e "erro ao ler a fatura…", RED do autor com o `shared.tsx` antigo: 2 falhas).
   - Teste "nas telas de Dinheiro que usam o componente": só a Fatura tem consulta dependente, então só nela um
     teste falharia antes. Rodei também `dinheiro.spec.ts` e `transferencias.spec.ts` (118 passed).
4. **Áreas.** Nome vazio: erro junto do campo com ícone, `role=alert`, `aria-invalid`, foco fica no input e o Esc
   do `<form>` volta a funcionar; reabrir limpa o erro. Metas: `h2` "Estudo (arquivada)". Renomear com
   `max-width: var(--measure)`. Aviso da região de status com `GoalIcon atencao`.
5. **Captura colada.** B1: foco no alerta (`tabIndex=-1`) por efeito, no PC e no `/m`, lista e tarefa única. B2:
   `escBack={!locked}` no PC e `false` no `/m`. B6: folha em coluna, só a `ol` rola, "Guardar" à vista (e2e mede
   folha sem rolagem, lista com rolagem e botão dentro da tela); título "15 tarefas, 1 fica de fora" e botão
   "Guardar 14 tarefas"/"Nenhuma tarefa para guardar". B7: `phoneFailure` sem "entraram".

## Achados

### Baixo

**B1. Histórico pode dizer "Nenhum lançamento antes de novembro." com outubro preenchido**
(`frontend/src/views/Comecar/api.ts:38`). `history` olha só a competência do lançamento de menor `posted_on`. Se ele
for uma compra de cartão lançada em 28/10 com competência 2026-11 e houver lançamentos de conta corrente de 29 a
31/10 (competência 2026-10), `previousTransactions` > 0 mas `history` = null. A tela mostra o passo 2 "Ainda não"
com "Nenhum lançamento antes de novembro." e, ao mesmo tempo, o passo 5 (B3) manda revisar outubro. O relatório
cita o caso só quando a compra é o único lançamento antigo; ele vale sempre que o mais antigo cai na competência
atual. Correção de uma linha: `history: first && first < month ? first : previousTransactions ? previous : null`.

**B2. No caso do B3, a manchete aponta para importar o mês que acabou de começar.** Em 02/11 com outubro importado
e novembro vazio, o `h1` diz "O próximo passo é importar o mês atual." e o passo 5 diz "Revisar os lançamentos de
outubro e fechar o mês" (captura `1280-comecar-avanco-noite`). É o primeiro passo não feito, como o spec pede, mas
no começo do mês ainda não há o que importar e o fechamento de outubro já é possível. Para o dono decidir: quando
`closing` é o mês anterior, tratar o passo 3 como "pode esperar" na manchete (ou nomear o mês: "importar
novembro", que também atende à regra 5 do §6.2, nome da coisa).

**B3. O convite de IOF troca de botão depois que as leituras chegam** (`Lancamentos/Ligar.tsx:44` e `:81-91`).
Na despesa comum, a folha abre com o link discreto enquanto as três leituras (limit 500 cada) carregam; se a conta
tem compra estrangeira, o link é trocado pelo texto e pelo botão "Ligar à compra". Quem já tinha dado Tab até o link
perde o foco para o `<body>` (o elemento é outro) e o conteúdo da folha desce uma linha. Também passam a sair três
leituras a cada folha aberta, antes só ao escolher. Sugestão: enquanto `loading`, não renderizar nenhum dos dois
(ou reservar a altura), e usar a mesma instância de botão nos dois estados.

**B4. Cobertura do LoadState só pela Fatura.** O spec pede teste "nas telas de Dinheiro que usam o componente". Só
a Fatura tem consulta dependente, então a correção está coberta, mas não há teste que garanta "Carregando" entre a
chegada da consulta principal e a das dependentes (hoje isso vem do resultado otimista do React Query e do `ready`
da Fatura). Um vitest do `LoadState` com um `UseQueryResult` falso (`isPending`, `fetchStatus: "idle"` × `"fetching"`
× `"paused"`) fixaria o contrato para a próxima tela que usar `enabled`.

## Tela e textos

- Capturas novas (minhas) em 390 e 1280, Dia e Noite, dos itens 1, 2, 4 e 5, e as do autor em
  `reports/FX-1-capturas`: sem rolagem lateral, status com ícone e texto ("Feito", "Ainda não", erro com ícone),
  foco visível, alvos de 44 px no celular. O link discreto tem o recuo do `ghost` (≈16 px), como o autor registrou.
  No celular (/hoje do PC a 390 px) a dica do Esc continua: certo, a captura do PC aceita Esc.
- Textos novos conferidos com `02-voz-e-tom.md`: manchetes do Começar com sujeito e verbo, até 9 palavras, sem
  dois-pontos; "Lançamentos desde setembro de 2026."; "Nenhum lançamento antes de novembro."; "Ligar como IOF de
  uma compra"; "(arquivada)"; "5 tarefas, 1 fica de fora"; "Nenhuma tarefa para guardar"; "… ficaram guardadas
  neste celular" segue a frase canônica do guia (linhas 85 e 188). Só o ponto do B2 acima.

## Segurança e escopo

Só frontend; nenhuma rota, migração, dependência, segredo ou log novo. Arquivos todos no "pode tocar". As leituras
novas usam rotas já existentes e não mandam conteúdo para fora.

## Evidências

Worktree limpa (`git status --porcelain` vazio), HEAD `ebfc737`, `dist` mais novo que todo `src` (build do autor
da árvore commitada). Porta 8825, `TEMP`/`TMP` e `PLAYWRIGHT_OUTPUT_DIR` em `X:/dev-tmp/tomorrow-path/FX-1-rev`.

```
npx vitest run tests/comecar.test.ts tests/fatura.test.ts tests/capture-lines.test.ts
  Test Files 3 passed (3) · Tests 40 passed (40)

npx playwright test e2e/comecar.spec.ts e2e/fatura.spec.ts e2e/areas.spec.ts e2e/metas.spec.ts \
  e2e/tasks.spec.ts e2e/offline.spec.ts          (desktop + celular)
  150 passed, 4 skipped (3.7m)

npx playwright test e2e/dinheiro.spec.ts e2e/transferencias.spec.ts   (LoadState nas outras telas)
  118 passed, 4 skipped (1.9m)
```

Grep do `enabled`/`skipToken` nas telas do `LoadState`: só `Fatura/index.tsx:62` e `Fatura/api.ts:16,23`.
Saídas do Playwright apagadas ao terminar; ficaram só `e2e.log` e `e2e2.log` em `X:/dev-tmp/tomorrow-path/FX-1-rev/`.
