**Resultado: não aprovado** · HEAD revisado `f8afc3a` (`wp/F-1-fatura`) · 1 alto, 3 médios, 6 baixos

# F-1 — revisão de tela (Opus 5.5)

Escopo: só a parte de tela de `_revisao-rodada-1102.md` (estados, foco, teclado, 390 px, Dia e Noite, status
não só por cor, voz), contra `MASTER.md`, `02-voz-e-tom.md` e a composição das telas de Dinheiro. O backend é
da revisão de código (`F-1-codigo.md`).

No geral a tela está boa. Ela segue a composição de Dinheiro (MoneyNav, `.next-step`, `.ledger`,
`.money-list`, folha nativa). A manchete responde em até 9 palavras e muda com o dado. As pílulas têm ícone,
texto e cor, e a diferença leva ícone além da cor. Não há rolagem horizontal a 390 px. O axe passou em todos os
estados que fotografei, nos dois temas. O "Ligar à compra" mostra o que muda antes de gravar. Os problemas
estão em um estado que não existe (erro), no foco, que cai no `<body>` em três ações, e em um próximo passo
que oferece como primária uma ação que o backend vai recusar.

## Alto

### A1. Erro ao ler a fatura deixa a tela em "Carregando a fatura…" para sempre

`frontend/src/views/Dinheiro/Fatura/index.tsx:103` com `shared.tsx:24` e `Fatura/api.ts:16,23`, `index.tsx:55`.

- **Problema:** o `LoadState` recebe `monthView`, `installments` e `purchases`, que dependem de dados da fatura
  (`enabled: Boolean(month)`, `enabled: accountId !== undefined`). Se `GET /api/money/invoices/{id}` falha
  (500, rede, qualquer erro que não seja 404), essas três consultas ficam desligadas. No TanStack Query v5,
  consulta desligada e sem dado fica `isPending`, e o `LoadState` mostra "Carregando" sempre que alguma está
  pendente sem erro. O `ErrorState` com "Tentar de novo" nunca aparece.
- **Cenário:** servidor local responde 500 na fatura, ou a primeira leitura cai. Medi isso nos 4 casos (390 e
  1280, Dia e Noite): depois de 5 s, a tela ainda mostra "Carregando a fatura…" com o esqueleto. Não tem botão
  de tentar de novo e nada diz que deu errado. Captura: `F-1-tela-evidence/390-erro-dia.png`. O spec pede o
  estado de erro (item 6), e nenhum e2e cobre isso.
- **Correção:** só considerar pendente a consulta que está buscando, por exemplo filtrando
  `query.isPending && query.fetchStatus !== "idle"` no `LoadState`. Isso vale para todas as telas de Dinheiro
  e é mudança em `shared.tsx`, fora do "pode tocar". A outra saída, local, é passar `[invoice]` sozinha ao
  `LoadState` quando `invoice.isError`. Falta também um e2e que simule 500 na fatura e espere
  "Não foi possível carregar a fatura" e "Tentar de novo".

## Médio

### M1. O foco cai no `<body>` em três ações (MASTER inv. 17)

`Lancamentos/Ligar.tsx:74`, `Ligar.tsx:91`, `Fatura/index.tsx:117`.

- **Problema:** o elemento focado some da tela e nada recebe o foco em seguida:
  1. Na folha do lançamento, Enter em "Ligar à compra" troca o botão pelo `<fieldset>` e
     `document.activeElement` vira `BODY`.
  2. "Não ligar agora" faz o mesmo no caminho inverso: o foco também vai para o `BODY`.
  3. Na fatura, Enter em "Conciliar fatura" funciona, mas o botão sai da tela e o foco vai para o `BODY`.
- **Cenário:** medido por teclado no desktop (log em "Evidências"). Nos casos 1 e 2, a folha continua modal e
  o próximo Tab volta para dentro dela, mas o leitor de tela perde o contexto e não anuncia a lista de compras.
  No caso 3, o próximo Tab recomeça do "Pular para o conteúdo", no topo da página. O relatório (§2) registra que
  o título não recebe foco de propósito. Isso resolve o problema do alvo pequeno, mas deixa o foco no `<body>`.
- **Correção:** (1) ao abrir a escolha, mover o foco para o primeiro rádio, ou para a legenda com
  `tabIndex=-1`; (2) ao cancelar, devolver o foco ao botão "Ligar à compra", com ref e `useEffect`;
  (3) depois de conciliar, mover o foco para o "Voltar ao fechamento", que vira a primária e é o passo
  seguinte. Por ser link, ele não cria alvo pequeno. Os três cabem num e2e de teclado no desktop.

### M2. A folha do lançamento fica com duas primárias, e a compra escolhida se perde sem aviso

`Lancamentos/Ligar.tsx:90` com `Lancamentos/parts.tsx:184,194`.

- **Problema:** com a escolha aberta, a folha mostra "Ligar à compra" (primária) e, logo abaixo, a Categoria
  e "Marcar como revisado" (também primária). A pessoa escolhe a compra, lê "O estorno passa a seguir a
  categoria da compra: Lazer", vê o campo Categoria ainda em "Sem categoria" e aperta "Marcar como revisado".
  O vínculo não é gravado, o estorno é revisado sem categoria, e nada avisa que a escolha foi descartada.
- **Cenário:** capturas `lancamentos-ligar-estorno.png` do autor e
  `F-1-tela-evidence/1280-ligar-iof-escolha-noite.png`: dois botões cheios de acento na mesma folha, a 390 e a
  1280 px. O MASTER (§5.2, regra 3, e o checklist §9) pede um primário. Na folha o caso é parecido.
- **Correção:** enquanto a escolha estiver aberta, esconder (ou desabilitar com `aria-disabled` e uma
  explicação) a Categoria e "Marcar como revisado". A outra saída é a escolha virar a única ação da folha até
  "Ligar à compra" ou "Não ligar agora". O e2e deveria conferir que só há uma primária com a escolha aberta.

### M3. O próximo passo oferece "Conciliar fatura" como primária quando a recusa é certa, e sem total impresso a mensagem fica errada

`Fatura/index.tsx:117` e `index.tsx:92-93`; regra em `app/services/money/invoices.py:190-198`.

- **Problema:** o backend recusa conciliar (a) com lançamento para revisar (`invoice_pending`) e (b) sem total
  impresso (`invoice_difference`). Nos dois casos, a tela mantém "Conciliar fatura" como a primária e o título
  "Conciliar a fatura":
  - Em (a), a manchete diz "Faltam 2 lançamentos para revisar na fatura de março.", mas a primária é a ação
    que vai falhar. "Revisar os 2 lançamentos", que é o passo de verdade, fica como secundária
    (`F-1-tela-evidence/1280-pendente-dia.png`).
  - Em (b), `diff` é `null`, então cai no `setError(failure.message)` e a pessoa lê "Os itens não conferem com
    o total informado.". Não existe total informado, e a tela não oferece como informá-lo
    (`F-1-tela-evidence/390-vazia-noite.png`). Com isso, o fechamento continua travado sem saída, que é
    justamente o problema que o WP veio resolver (Contexto do spec).
- **Correção:** (a) com `pending > 0`, a primária passa a ser "Revisar os N lançamentos", o título vira algo
  como "Revise os lançamentos antes de conciliar", e "Conciliar fatura" sai ou vira secundária. O spec pede
  para não esconder o botão só na recusa por diferença. (b) Sem total impresso, dizer o que falta
  ("A fatura está sem o total impresso. Informe o total para conciliar.") e mapear o código para esse texto.
  Pôr "Total impresso" na folha "Editar datas" usa o mesmo PATCH (`informed_total_cents` já é aceito), mas
  amplia o spec: decisão do orquestrador. Se ficar fora, registrar como pendência.

## Baixo

- **B1. Textos do backend fora do vocabulário.** `index.tsx:92-93` mostra direto "Os itens não conferem com o
  total informado." e "Revise os itens antes de conciliar.". A tela inteira fala "lançamentos" e "total
  impresso", e o glossário (`02-voz-e-tom.md`, Dinheiro) usa "lançamento". O melhor é a tela mapear
  `invoice_difference` e `invoice_pending` para os próprios textos, como já faz com `revision_conflict`:
  "A soma dos lançamentos não bate com o total impresso. Diferença de R$ 50,00." e "Revise os N lançamentos
  antes de conciliar.".
- **B2. "Ligar à compra" em toda saída.** `Ligar.tsx:22`: toda despesa sem IOF mostra, na folha de revisão,
  "Se este lançamento é o IOF de uma compra internacional, ligue-o à compra." e um botão. Na revisão do mês,
  isso aparece em centenas de compras comuns (`390-ligar-iof-antes`). A decisão de não esconder pela descrição
  é do orquestrador, mas dá para recolher: mostrar o texto e o botão em destaque só quando a descrição sugere
  IOF ou a conta tem compra em moeda estrangeira no período, e deixar nos outros casos um link discreto.
  Precisa de decisão do orquestrador ou do dono.
- **B3. Valores desalinhados nos Totais quando um valor quebra a linha.** `Fatura.css:11`: os `div` da grade
  esticam, e o `display: grid` interno divide a altura sobrando entre `dt` e `dd`. Com "R$ 130,00 a mais no
  total impresso" em duas linhas, os outros valores descem uns 20 px em relação aos rótulos
  (`1280-lista-rica-dia.png`, `1280-fatura-diferenca-noite.png`). Correção: `align-content: start` em
  `.invoice-facts > div`. A 1280 px, "Restante" fica sozinho numa segunda linha. Uma grade de 3 colunas, ou
  "Pago" e "Restante" num grupo próprio, leria melhor.
- **B4. Botões do próximo passo mudam de largura no celular.** Na fatura conciliada a 390 px
  (`390-fatura-conciliada.png`), "Voltar ao fechamento" e "Editar datas" ficam mais estreitos que o cartão. No
  estado sem conciliar, os botões ocupam a largura toda. O MASTER inv. 16 pede ações empilhadas em largura
  cheia. Vale conferir `.next-step__actions` quando o corpo tem `role=status` preenchido.
- **B5. Linha de IOF e estorno ligados não dizem a qual compra.** Na tabela da fatura, aparecem só "Estorno
  ligado à compra" e "IOF de compra internacional" (`1280-lista-rica-dia.png`). A folha de Lançamentos diz a
  compra ("Estorno ligado à compra COMPRA…, 05/07, R$ 80,00"). Repetir o nome curto da compra na tabela
  ajuda a conferir a diferença sem trocar de tela.
- **B6. A página 404 não tem MoneyNav e oferece "Importar extrato ou fatura" como única saída.**
  `index.tsx:34-41`. Quem chega por um link velho do Fechamento fica sem o caminho de volta para Dinheiro.
  Incluir `<MoneyNav />` e, se possível, um "Ver o fechamento".

## O que está certo (conferido)

- Hierarquia: kicker como trilha ("Dinheiro · Fatura do {banco} de {mês}"), `h1` único com até 9 palavras e
  sem dois-pontos, subtítulo só com datas ("Fecha 24/01 · vence 01/02"). Próximo passo antes do apoio. Um
  primário por tela nos estados sem conciliar, conciliada e mês fechado (no mês fechado, só a secundária).
- Status: as pílulas "Sem conciliar" (`i-atencao`) e "Conciliada em dd/mm" (`i-revisado`), a diferença com
  `i-atencao` e o texto, e a situação dos lançamentos com ícone e texto. Nenhum valor verde ou vermelho: a saída
  usa `−` e ícone, o estorno usa `+` e `i-estorno`.
- Estados: carregando (esqueleto, `role=status`), desatualizado (ErrorState "Fatura desatualizada" com a
  última leitura embaixo), vazio (sem lançamentos e sem total), 404, pendente, diferença, mês fechado e
  conciliada. Todos foram fotografados nos dois temas, nas duas larguras, com axe limpo e sem rolagem
  horizontal. A exceção é o erro (A1).
- Diálogo "Ligar à compra": `<fieldset><legend>`, rádios com alvo de 44 px, efeito em `role=status`
  ("O estorno passa a seguir a categoria da compra: …"). As setas trocam a escolha e anunciam o efeito. Esc
  fecha a folha e devolve o foco a "Revisar ESTORNO…".
- Coerência com Dinheiro: `.ledger` empilha no celular com data, valor, categoria e pílula, igual a
  Lançamentos. A moeda original usa o mesmo `exchange` ("US$ 19,99 → R$ 100,00"), e o IOF aparece "à parte" ou
  "incluído", como no glossário.
- Voz: sem exclamação, reticências de um caractere, botões com verbo e objeto, o aviso de 409 diz o que
  aconteceu e o que fazer. "Conciliar" aparece aqui como ação sobre a fatura, como pede o spec e como o
  Fechamento já escreve ("Fatura do … sem conciliar"). O glossário só proíbe "conciliar" como nome do
  fechamento do mês. Vale registrar "conciliar a fatura" no glossário para fechar a dúvida.

## Evidências

Worktree só leitura. Nada foi editado ou commitado nela (`git status --porcelain` vazio no fim; o `tmp/e2e-*`
foi limpo pelo teardown). Porta 8826, saídas em `X:\dev-tmp\tomorrow-path\F-1-tela-rev`. O `dist` testado
contém a tela (`grep "Desligar da compra" frontend/dist/assets/app-*.js`), e
`git diff 0a71ce2 HEAD -- frontend/src` está vazio.

1. e2e do autor, desktop e celular:
   ```
   TOMORROW_PATH_E2E_PORT=8826 npx playwright test e2e/fatura.spec.ts --output=X:/dev-tmp/tomorrow-path/F-1-tela-rev/out
   12 passed (34.9s)
   ```
   Vi as 12 capturas (`fatura-sem-conciliar`, `fatura-conciliada`, `fatura-diferenca-noite`,
   `fatura-mes-fechado-noite`, `fatura-compra-parcelada`, `lancamentos-ligar-estorno`, a 390 e a 1280 px).
2. Spec só de revisão, fora da worktree (`X:\dev-tmp\tomorrow-path\F-1-tela-rev\spec\rev.spec.ts`, config
   própria com projetos de 1280 e 390 px, mesma porta; a pasta foi apagada no fim, e as capturas que
   importam estão em `F-1-tela-evidence/`). Cobre 404, carregando, erro, desatualizado, vazia,
   pendente e lista com câmbio, IOF e estorno, nos dois temas, mais o "Ligar à compra" de IOF em Dia e Noite,
   com axe e rolagem horizontal em cada um:
   ```
   estados dia/noite × desktop/celular: 4 failed — só a asserção suave do estado de erro (A1);
     axe e rolagem passaram em todos os outros estados
   ligar capturas dia/noite × desktop/celular: 4 passed
   ```
3. Teclado no "Ligar à compra" (desktop):
   ```
   abre: h2||ESTORNO kb-…
   tab: button|button|Ligar à compra
   depois de Enter em Ligar à compra: body||…                 ← M1
   tab: input|radio|
   seta: input|radio|
   efeito: O estorno passa a seguir a categoria da compra: Lazer kb-….
   tab: button|button|Ligar à compra
   tab: button|button|Não ligar agora
   depois de Enter em Não ligar agora: body||…                ← M1
   Esc: diálogo visível=false foco=button|button|Revisar ESTORNO kb-…
   ```
4. Foco depois de conciliar pelo teclado: `foco depois de conciliar: BODY` (M1).
5. Capturas que sustentam os achados, copiadas para `reviews/F-1-tela-evidence/`: `390-erro-dia.png` (A1),
   `1280-ligar-iof-escolha-noite.png` (M2), `1280-pendente-dia.png` e `390-vazia-noite.png` (M3),
   `1280-lista-rica-dia.png` (B3, B5) e `1280-desatualizado-dia.png` (estado desatualizado ok).
