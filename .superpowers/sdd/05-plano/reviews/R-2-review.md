**Resultado: não aprovado** · HEAD revisado `a264469` (branch `wp/R-2-comecar`) · alto 0 · médio 1 · baixo 6

Revisão de tela e código (Opus). Só leitura na worktree; nenhum arquivo do WP mudou.

## Achados

### Médio

**M1. Desfazer uma carga joga o foco no `<body>`** (`frontend/src/views/Comecar/Rotina.tsx:274-276`).
Quando o desfazer dá certo, `Batch` troca o botão "Desfazer carga" pela pílula "Desfeita em …". O botão que tinha
o foco sai do DOM, e nada move o foco para outro lugar (`onSuccess` só põe o aviso e invalida as consultas, em
`Rotina.tsx:347`).
Cenário: pelo teclado, Tab até "Desfazer carga" da carga mais recente e Enter. O "Carga desfeita." é lido, mas
`document.activeElement` passa a ser o `<body>`, e o próximo Tab volta ao começo da página (barra lateral). Isso
fere a invariante 17 do MASTER ("O foco nunca cai no `<body>` … se quem abriu sumiu, o foco vai para o próximo
item"). O e2e do desfazer (`comecar.spec.ts`, "carga válida…") clica com o mouse e não confere o foco.
Correção: no `onSuccess`, levar o foco para a linha da carga desfeita (`#carga-<id>` com `tabIndex=-1`) ou para o
próximo "Desfazer carga" da lista, ou para o título "Cargas feitas" quando não houver outro. No e2e, desfazer
com `press("Enter")` e conferir que o foco não está no `body`.

### Baixo

**B1. No Hoje, o "Ver como começar" fica depois da primeira tarefa** (`frontend/src/views/Hoje/index.tsx:40-41`).
`useFirstUse(enabled)` desliga a consulta quando aparece uma tarefa, mas o React Query continua devolvendo o
`data: true` que já estava no cache. Cenário: banco vazio, `/hoje`, o link aparece; "Anotar tarefa" cria uma
tarefa para hoje; o link continua ao lado do "Marcar como feita" até recarregar a página. Correção:
`if (enabled && firstUse.data)` (ou guardar `enabled` numa variável e testar as duas coisas).

**B2. A manchete de `/comecar` não muda com o avanço** (`frontend/src/views/Comecar/model.ts:655-657`).
Com quatro passos feitos, o `<h1>` continua "Cinco passos levam ao primeiro fechamento do mês."; só muda quando
um mês fecha. A narrativa (P1, "a tela responde antes de perguntar") pede que a manchete diga o estado. Sugestão
sem cobrança: a manchete nomeia o próximo passo ("O próximo passo é trazer o histórico.") e cai em "Cinco passos…"
só no banco vazio. Fica como pendência de texto.

**B3. "Ir para o fechamento" no começo do mês leva a um estado vazio** (`model.ts:646-651`). O spec pede o
fechamento do mês atual, e a página faz isso. Mas quem começa em 02/11 com outubro importado e novembro vazio cai
em "Nenhum lançamento em novembro"; o primeiro fechamento possível é outubro. Sugestão para o dono decidir:
apontar para o mês anterior quando ele tem lançamentos e ainda não está fechado. Não é defeito do WP.

**B4. O passo "Trazer o histórico" olha só o mês anterior** (`model.ts:628-633`). Quem trouxe uma planilha até
setembro e ainda não tem outubro vê "Ainda não" e "Outubro ainda não tem lançamentos.". O relatório explica por
quê (o lote não guarda o mês). Aceitável agora; quando a I-2 der o modo histórico, contar qualquer mês antes do
atual (`transactions?month<atual` não existe, então seria uma rota de contagem ou o resumo do Ano).

**B5. Faltam testes para dois caminhos do primeiro uso** (`frontend/e2e/comecar.spec.ts`).
(a) `Abertura.tsx` vai para `/hoje` quando a leitura falha ou passa de 3 s; nenhum teste cobre (um `route.abort()`
em `/api/money/accounts` e `goto("/")` esperando `/hoje` bastam). (b) O link "Ver como começar" tem e2e só em
Contas e Ajustes; Calendário, Fechamento, Lançamentos e Investimentos não têm. Um laço sobre as quatro rotas com
`empty(page)` resolve.

**B6. A contagem do 409 vem de um regex sobre o texto da API** (`model.ts:714-719`). Se a R-1 mudar a frase, a
tela cai na mensagem original (correto, sem erro), mas perde o plural. Melhor a API mandar `changed` num campo;
pendência para a R-1, não para esta tela.

## O que conferi e está certo

- **Primeiro uso não leva quem tem dados e não prende ninguém.** O redirecionamento mora só na rota `/`
  (`Abertura.tsx`), que é o endereço do desktop (`desktop/main.js:158`); o celular abre `/m/hoje`
  (`manifest.webmanifest`) e nunca passa por ali. O critério é "nenhuma conta, lançamento, tarefa, hábito nem
  meta"; conferi no backend que as cinco rotas contam sem filtro escondido (`list_transactions` sem `month` conta
  todos os meses, `list_tasks` sem filtro conta todas, `list_goals` todas; hábitos só não arquivados). Com erro ou
  3 s sem resposta, vai para `/hoje`. `Navigate replace`: o Voltar não volta para `/`; recarregar `/comecar` fica
  em `/comecar` sem nova decisão; link direto (`/hoje`, `/ajustes`, `/comecar`) nunca redireciona. O componente
  desmonta antes de uma resposta atrasada mudar o destino (`alive`).
- **Estado de cada passo vem da API** (`api.ts:470-479`): contas não arquivadas, lançamentos do mês anterior e do
  atual (`limit=1`, só o `total`), tarefas/hábitos/metas, e o estado do mês (`/api/rituals/months/{mês}`).
  Pílula com ícone e texto ("Feito"/"Ainda não"), primário só no primeiro passo por fazer.
- **Saldo e data de abertura:** `AccountIn` exige `opening_date` e a tela de Contas valida saldo e data, então
  "conta cadastrada" já implica os dois; o texto do passo diz isso.
- **Carga de rotina:** modelo baixa como `modelo-rotina.xlsx`; prévia por aba com contagem em texto, linhas com
  erro abertas com "Linha N", título, "Com erro" e "Coluna: motivo" (sem repetir a coluna); áreas novas listadas;
  "Carregar a planilha" só sem erro e com algo novo; o commit manda o `preview_sha256`; resultado com as contagens
  e links para Tarefas, Hábitos e Metas; foco vai ao `<h1>` a cada etapa; lista de cargas com "Desfazer carga";
  o 409 `lote_alterado` mostra "1 item mudou depois da carga. Nada foi apagado." e o que conta como mudança
  (o e2e faz o 409 real, editando a tarefa pela API). Duplo clique protegido por `busyRef`.
- **"Ver como começar"** entra pela prop nova `more` do `EmptyState`, depois da ação, sem trocar título nem texto
  dos estados vazios de Calendário, Fechamento, Contas, Lançamentos e Investimentos; em Ajustes, sob o título; no
  Hoje, só no primeiro uso (ver B1). A Fatura ("Fatura não encontrada") é um 404, não um estado de primeiro uso,
  e ficou fora com razão. Nenhuma tela do `/m` usa esses componentes.
- **Voz:** sem porcentagem, sem barra, sem "faltam N"; "Ainda não", "Nenhuma conta ainda.", "Nada foi gravado."
  estão no tom de `02-voz-e-tom`. O e2e confere que não há "%" na página.
- **Escopo:** fora do "pode tocar" só `EmptyState` (prop opcional) e dois e2e antigos que abrem `/`, registrados
  no relatório. Nada de backend, `openapi.json` ou dependência.
- **Tela:** capturas do relatório e as minhas (390 e 1280, Dia e Noite) sem rolagem lateral, sem alvo abaixo de
  44 px (o e2e mede no celular), axe sem violação séria nas duas paletas. Estados carregando/erro/desatualizado
  pelo `LoadState` nas duas telas. A barra inferior fixa aparece no meio das capturas de página inteira; é efeito
  do `fullPage`, não da tela.

## Evidências

```
# worktree R-2-comecar, HEAD a264469, porta 8822, saídas em X:
$env:TOMORROW_PATH_E2E_PORT=8822; TEMP/TMP=X:/dev-tmp/tomorrow-path/R-2-rev/tmp
npx playwright test e2e/comecar.spec.ts e2e/shell.spec.ts --output=X:/dev-tmp/tomorrow-path/R-2-rev/results
→ 40 passed, 2 skipped (1.4m)    # os 2 pulados são do shell.spec, só desktop, já existiam
log: X:/dev-tmp/tomorrow-path/R-2-rev/e2e.log
capturas: X:/dev-tmp/tomorrow-path/R-2-rev/results/comecar-*/{comecar,rotina,rotina-erro,rotina-carregada}-{dia,noite}.png
git status --short (worktree) → vazio depois do teste
```

O `frontend/dist` da worktree é de 18:07, depois do commit (17:21), e contém "Cinco passos", então o e2e rodou o
código revisado. Vi também as 16 capturas de `reports/R-2-capturas`.

Para aprovar: corrigir M1 com um teste de teclado. B1 é uma linha e vale ir junto; o resto vira pendência.
