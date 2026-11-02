**Resultado: não aprovado** · HEAD revisado `2b187cb` (branch `wp/I-2-tela-importacao`) · 1 alto, 4 médios, 7 baixos

Revisão de tela da I-2, fase 1 (itens 1, 2, 5 a 10; IA fora). Revisor: Claude Opus 5.5, só leitura da worktree.
Base: `_revisao-rodada-1102.md` (parte de tela), spec `I-2.md`, `reports/I-2.md`, MASTER.md, `02-voz-e-tom.md`,
`docs/design/drafts/mes-importacao.html` (anterior ao mapeamento; não tem desenho para ele) e o brainstorm
`04-rodada-1102-etapa1.md` itens 1 a 4.

## Alto

### A1. "Mover a abertura" apaga o aviso mas deixa o saldo da conta errado
`frontend/src/views/Mes/Importacao/index.tsx:228-232` (`moveOpening`) e `Historico.tsx:137-141`.

O botão manda só `opening_date` no PATCH da conta e mantém `opening_balance_cents`. O saldo da conta é
`opening_balance_cents + SUM(todas as transações)`, sem olhar a data (`app/services/money/accounts.py:15-24`).
O saldo de abertura que o dono informou vale para a data antiga. Depois do botão, ele passa a valer para a data
nova, e as linhas do histórico entre a data nova e a antiga são somadas por cima. É exatamente o "dobra o saldo"
do item 4 do brainstorm. A diferença é que agora o aviso some e a tela parece resolvida.

Cenário: conta aberta em 01/03 com saldo R$ 5.000,00 (o saldo real em 01/03). Planilha de fevereiro com saídas
de R$ 1.200,00 e uma entrada de R$ 3.000,00. O dono clica em "Mover a abertura para 05/02" e importa. O saldo
fica R$ 6.800,00, mas o certo é R$ 5.000,00 mais o que aconteceu depois de 01/03. O e2e
(`e2e/importacao.spec.ts:253-255`) só confere que o aviso some e não olha o saldo.

O brainstorm pede "com o saldo daquele dia, se a planilha tiver coluna de saldo; senão, o dono informa". Correção
sugerida: o botão abre uma folha "Mover a abertura para dd/mm/aaaa" com o campo "Saldo em dd/mm/aaaa",
pré-preenchido com `saldo de abertura atual − soma das linhas antes da abertura` (o lote tem os valores; o
servidor pode devolver a soma junto de `before_opening_count`). Diga o que muda: "O saldo de abertura passa a
ser o deste dia. As linhas da planilha até 28/02 entram depois dele." Mande `opening_date` e
`opening_balance_cents` no mesmo PATCH. No e2e, confira o saldo da conta depois de importar.

## Médio

### M1. Fora do modo histórico, não há aviso de abertura nem de sobreposição
`index.tsx:303-308`. `Historico` só aparece com "Histórico (planilha antiga)" marcado, e o padrão é "Extrato do
mês" (`setHistorical(false)` em `askPreview`). Quem chega pela primeira vez, cria a conta com abertura hoje (o
padrão de `NovaConta.tsx:25`) e importa uma planilha de três anos sem trocar o rádio não vê aviso nenhum. A
prévia mostra "N lançamentos conferidos" e o saldo dobra. A sobreposição por mês também só aparece no histórico,
e é aí que a chave de conteúdo não pega a duplicata (brainstorm item 3).

Correção: mostre o aviso de abertura (e a ação de A1) na prévia de planilha em qualquer modo, porque
`before_opening_count` já vem no lote. Quando o arquivo cobre mais de dois meses ou há linhas antes da abertura,
sugira o modo histórico com uma linha ("Esta planilha vai de jan/2023 a out/2026. Parece um histórico.").

### M2. Depois de refazer a prévia ou mover a abertura, o foco cai no `body` e depois pula sozinho
`index.tsx:101-107` e `index.tsx:304`. `load()` marca `focusHeading.current = true`, mas o efeito só roda quando o
`title` muda. Há dois casos:
- **"Salvar correspondência e refazer a prévia":** a contagem não muda, então o título continua "3 lançamentos
  lidos." (é o que o e2e espera, linha 243). Como o `Historico` tem `key={batch.id}` e o lote é novo, ele é
  montado de novo. O botão focado some, o foco vai para o `body` e o leitor de tela não ouve nada.
- **"Mover a abertura…":** o lote é o mesmo e o título também. O botão some porque o aviso some, e o foco cai
  no `body`.

Nos dois casos, `focusHeading` fica `true`. Na próxima vez que o título mudar, por exemplo ao decidir uma linha
"Para conferir", o foco salta para o `h1` sem o dono ter pedido.

Correção: zere `focusHeading` quando o título não muda e leve o foco a um alvo explícito. Depois de refazer a
prévia, vá para o `h2` "Histórico da planilha" ou para uma mensagem de status ("Prévia refeita com a
correspondência."). Depois de mover a abertura, vá para um status "Abertura movida para 05/02/2023." Teste com
`expect(page.locator(":focus"))` depois de cada um.

### M3. "Linha do cabeçalho" pede um número que a tela não mostra
`Mapeamento/index.tsx:144-150, 152-158`. A amostra começa *depois* do cabeçalho detectado e não numera as linhas.
Quem nunca mapeou uma coluna e tem um extrato com 6 linhas de cabeçalho do banco (nome, agência, período) não
vê essas linhas nem o número delas, e o campo "Linha do cabeçalho" fica no chute. Esse é o caso mais comum em
que a detecção automática erra. Correção: numere as linhas da amostra ("Linha 7") e mostre as linhas antes do
cabeçalho, apagadas, com uma ação "Usar esta linha como cabeçalho" em cada uma. Se a API não devolver essas
linhas, mostre ao menos o número da linha do arquivo na amostra e no cabeçalho atual ("Cabeçalho lido na linha
1: Data, Descrição, Valor").

### M4. Repetir "Salvar correspondência" depois de uma falha cria categorias em dobro
`index.tsx:211-226` (`saveCategories`). As categorias novas são criadas uma a uma antes do PATCH do perfil, e a
escolha na tela continua "Criar categoria nova". Se a segunda criação falhar (nome repetido, por exemplo duas
linhas "Mercado"/"Supermercado" com o mesmo nome digitado) ou se o PATCH der 409, o dono vê o erro e clica de
novo. A primeira categoria é criada outra vez ou dá conflito de nome, sem dizer qual. Correção: antes de enviar,
junte as escolhas "nova" pelo nome (sem caixa e acento) e crie cada nome uma vez. Depois de criar, troque a
escolha local para `{kind: "categoria", id}` para que repetir não crie de novo. Recuse com a mensagem no campo
um nome igual ao de uma categoria existente ("Já existe “Mercado”. Escolha ela na lista.").

## Baixo

- **B1. Tabela de categorias a 390 px:** o select "No TomorrowPath" fica cortado ("Mercado celularn…") e só se
  vê rolando o quadro de lado (`Importacao.css:13`, `min-width: 12rem` na célula). A tabela rola dentro do quadro
  como o spec pede, mas o controle principal fica escondido. No celular, empilhe cada linha (texto da planilha,
  "N linhas", select embaixo).
- **B2. "Aplicar às iguais" com 80 categorias:** o agrupamento sem caixa e acento cobre os textos iguais (decisão
  registrada no relatório). Para o risco do brainstorm (80 categorias), falta uma ação em lote: "Deixar as
  restantes sem categoria" ou "Seguir as regras nas restantes". Fica como pendência.
- **B3. A conversão ao vivo fica longe dos campos no celular:** a 390 px, "Como as primeiras linhas vão entrar"
  vem depois de todos os campos, cerca de 2.000 px abaixo dos selects. O exemplo do sinal também fica abaixo.
  Como o mapeamento é tarefa de PC, basta pôr o quadro de conversão logo depois da amostra quando a tela for
  estreita.
- **B4. A amostra não mostra que coluna virou o quê:** os cabeçalhos da tabela não dizem "Data", "Valor" etc.
  depois da escolha. Uma marca no `th` da coluna escolhida ("Valor ← Valor") ajuda quem nunca mapeou.
- **B5. Planilha reconhecida diz a mesma coisa duas vezes:** o h1 "Planilha reconhecida como “X”." e o h2
  "Reconhecido como “X”" (com concordância diferente). O h2 pode ser "Perfil “X”" ou sair.
- **B6. Aviso de abertura sem a consequência:** "2 linhas são de antes da abertura de Conta, em 01/03/2023." não
  diz por que isso importa. Junto com A1: "Elas somariam ao saldo de abertura, que já as inclui."
- **B7. Celular:** "Planilhas e CSV: mapeie no PC" aparece logo abaixo da opção "CSV OKX", que funciona no
  celular. Ajuste para "Planilhas e CSV do banco: mapeie no PC, em Mês › Importação." Dia e Noite só têm captura e
  axe na tela do mapeamento. Histórico, reconhecida e Ajustes foram capturados só no Dia, e `targets()` (44 px)
  não roda no histórico nem na folha "Nova conta".

## O que está bom

- O mapeamento tem amostra que rola dentro do quadro sem rolagem de página (`noHorizontalScroll` em 390 e 1280).
  As 5 linhas convertidas ao lado, no desktop, ficam fixas enquanto se rola. O exemplo do sinal está escrito
  como frase ("Esta linha vira saída de R$ 1,00: …, 01/01/2024."). As linhas que não leem dizem o motivo ("Data
  não lida", com ícone e texto, não só cor).
- A escolha entre extrato do mês e histórico tem a consequência ao lado de cada opção. O texto "Comece pelos
  últimos 12 meses" está lá. O resultado diz quantos entraram revisados e quantos ficaram para revisar.
- A sobreposição por mês tem estado com ícone e texto ("Já tem lançamentos" / "Vazio"), a data de corte sugerida
  está certa e "Data de corte: …, 1 linha fica de fora" aparece depois de aplicar.
- "Nova conta" fica ao lado do seletor e no estado sem conta, e o foco volta para o seletor com a conta nova.
  Perfis em Ajustes têm renomear, apagar e o 409 explicado em linguagem do dono. Os links `?origem=` estão
  certos e Dinheiro › Importar não diz mais "ainda não estão disponíveis".
- Voz: sentence case, sem exclamação, "−R$" com o sinal certo, erros com o que houve e o que fazer, "Nada foi
  gravado" nos erros de leitura. "Débito (saídas)"/"Crédito (entradas)" nomeiam colunas do arquivo, então são
  aceitáveis apesar do glossário.

## Evidências

- e2e da importação nos dois projetos, porta 8829, `PLAYWRIGHT_OUTPUT_DIR=X:/dev-tmp/tomorrow-path/I-2-tela/playwright`,
  `TEMP`/`TMP` em `X:/dev-tmp/tomorrow-path/I-2-tela/tmp`:
  `npx playwright test e2e/importacao.spec.ts` → **20 passed (59.8s)** (desktop e celular). Log:
  `X:/dev-tmp/tomorrow-path/I-2-tela/e2e.log`. Capturas novas no mesmo diretório (mapeamento 390/1280 Dia e Noite,
  histórico, reconhecida, Ajustes com perfil em uso). Conferi também `reports/I-2-capturas/`.
- A1 confirmado na leitura do saldo (`accounts.py:15-24`: soma todas as transações, sem filtro pela abertura) e
  do PATCH (`index.tsx:229`: só `opening_date`). O e2e do histórico não confere o saldo.
- M2: o e2e confirma que o título continua "3 lançamentos lidos." depois de refazer a prévia
  (`importacao.spec.ts:243`). Com `key={batch.id}` (`index.tsx:304`) e o efeito preso a `[title]`
  (`index.tsx:101`), o foco não tem para onde ir.
- A worktree continua limpa depois do e2e (`git status --porcelain` vazio, sem `tmp/` nem `test-results/`).
  Os temporários ficam em `X:/dev-tmp/tomorrow-path/I-2-tela/` como evidência. Quem limpa: o coordenador, depois
  de ler esta revisão.
