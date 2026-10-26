# Crítica D7 (iteração 6): fatura do Nubank no ciclo real e vencimentos no calendário

Worker D7, 26/10/2026. Brief do coordenador (Orca), decisões 40 a 42 de `docs/plan/06-decisoes-pendentes.md`.

## Resumo

- A fatura do Nubank passou a fechar no dia 24 e vencer no dia 1 em todas as telas que mostravam a data:
  no sábado 24/10 ela **fecha hoje** e **vence 01/11** (antes: fecha 28/10, vence 05/11).
- Telas alteradas: Hoje, Captura, Calendário, Fechamento, Importação, Volta e Semana. Encerramento, Ano e
  as três visões, Metas, detalhe da meta, Ajustes, Investimentos e Salas **não mostram as datas da fatura**;
  nada mudou nelas.
- O Calendário agora vai **do dia 1 ao 31**. Um filete sob cada dia marca o ciclo da fatura: liso de 1 a
  24 (fatura de outubro) e tracejado de 25 a 31 (fatura de novembro). O dia 24 ganhou a marca "Fatura fecha".
- Camada **"Vencimentos"** num interruptor, desligada por padrão. Desligada: contas fixas e faturas são só
  marcas, fora da escala. Ligada: valor no dia e uma lista com os quatro vencimentos, incluindo o de 01/11.
- A regra do tempo continua valendo: às 08:40 a fatura ainda está aberta ("fecha hoje, no fim do dia").
- Conferido: 7 telas × 9 larguras × 2 temas (126 aberturas), sem erro de console, requisição externa,
  resposta ≥ 400, `<use>` órfão nem rolagem horizontal. 46 PNG refeitos e 1 novo.

## 1. O que mudou, tela por tela

| Tela | Antes | Depois |
|---|---|---|
| Hoje (`hoje.html`), bloco Dinheiro | "Fecha · 28/10"; dica "Fecha 28/10 · Vence 05/11" | "Fecha hoje · vence 01/11"; dica "Fecha hoje, 24/10 · Vence 01/11, domingo". O próximo passo (caminhada às 09:00) ficou igual: a fatura entra como linha de apoio |
| Captura (`hoje-captura-celular.html`) | igual ao Hoje | igual ao Hoje |
| Calendário (`mes-calendario.html`) | grade de 28/09 a 08/11; marca de fechamento em 28/09 e 28/10; vencimento da fatura de setembro em 05/10; próximo passo "fecha em 28/10" | grade de 1 a 31 com células vazias fora do mês; filete do ciclo; marca "Fatura fecha" no 24; fatura de setembro paga em 01/10; interruptor "Vencimentos"; próximo passo "A fatura do Nubank fecha hoje, com R$ 4.312,80 até agora, e vence em 01/11." Detalhe do sábado com o bloco "Fatura do Nubank" (até agora, fecha hoje no fim do dia, vence domingo 01/11) |
| Fechamento (`mes-fechamento.html`) | "Fecha 28/10 · vence 05/11"; ao fechar, "Prévia até 24/10, com a fatura ainda aberta" | "Fecha hoje · vence 01/11"; ao fechar, "Outubro fechado até 24/10. A fatura fecha no fim do dia." (estado e aviso) |
| Importação (`mes-importacao.html`), subtítulo | "Fatura do Nubank · fecha 28/10 · R$ 309,42 no total" | "Fatura do Nubank · fecha hoje · R$ 309,42 no total" |
| Volta (`modo-volta.html`) | número "4 dias · fatura fecha" com contagem; "fecha 28/10 · vence 05/11"; dica e folha "Faltam 4 dias para fechar" | "hoje · fatura fecha" sem contagem; "fecha hoje · vence 01/11"; dica e folha "Vence em 8 dias, domingo 01/11" |
| Semana (`semana.html`) | "Logo ali": Fatura fecha 28/10, Fatura vence 05/11; marca de fechamento no dia 28 da "Semana que vem" | "Fatura fecha hoje" (abre o Calendário no dia 24) e "Fatura vence 01/11" (abre o Calendário com Vencimentos ligado); marca de vencimento no domingo 01 |

## 2. O Calendário

### 2.1 Do dia 1 ao fim do mês

Decisão 40: "o calendário segue do dia 1 ao fim do mês". Os dias de setembro e de novembro saíram da grade
(células vazias, sem botão, sem modelo de detalhe), e a semana de 2 a 8/11 saiu inteira. Ficam 5 linhas.
O 01/11 cai no lugar vazio do último domingo; ele não volta como dia: o vencimento aparece na lista da
camada Vencimentos e no próximo passo.

O kit move as setas por índice com 7 colunas. Como a primeira linha começa na quinta, Cima e Baixo continuam
certos (dia ± 7), mas Home e End calculavam a linha por múltiplos de 7. A tela trata Home e End localmente,
pela linha da tabela (conferido: Home no 24 vai ao 19, End vai ao 25; End no 1 vai ao 4).

### 2.2 Ciclo da fatura (25 a 24)

| Escolha | Por quê |
|---|---|
| Filete de 3 px **embaixo** de cada dia, fora da célula | o calor fica intacto; o filete fica sobre a superfície da moldura, então o contraste é o de `--border-strong` (4,36:1 Dia, 3,83:1 Noite, invariante 21) e não depende do passo de calor |
| Liso de 1 a 24, tracejado de 25 a 31 | a diferença é de forma, não de cor. A quebra cai entre o sábado 24 e o domingo 25, na mesma linha |
| Legenda em texto logo abaixo da grade | "Dias 1 a 24 · fatura de outubro, de 25/09 a hoje" e "Dias 25 a 31 · fatura de novembro, até 24/11", com a mesma amostra do filete |
| Texto para leitor de tela | legenda da tabela, `aria-label` do 24 ("fatura do Nubank fecha hoje…") e do 25 ("primeiro dia da fatura de novembro"), pílula no detalhe dos dois dias e a coluna "Marcas" de "Ver em tabela" |

Não usei o tracejado da borda da célula, que o kit reserva para dia fora do mês (`.heat-cell--out`).

### 2.3 Camada Vencimentos

| Estado | O que aparece |
|---|---|
| Desligada (padrão) | marcas "Vencimento" (01 e 30) e "Conta fixa" (10). O dia 10 fica sem cor (já era `data-g="0"`) e **sem o valor de gastos** "R$ 3.200": a conta fixa não conta como gasto do dia, nem no calor nem no número. O detalhe do dia e a dica continuam dizendo "saídas R$ 3.200,00, das quais R$ 3.200,00 de contas fixas". No modo Tudo, o ponto de gasto do dia 10 apagou pelo mesmo motivo |
| Ligada | cada vencimento ganha uma linha própria na célula (ícone + valor, com contorno em `--fg` para não se confundir com os valores da camada): 01 R$ 3.964, 10 R$ 3.200, 30 R$ 286. Abaixo da grade, a lista "Vencimentos" com os quatro, incluindo a fatura de outubro em 01/11, fora do mês. O texto de apoio acrescenta "Vencimentos à parte, com o valor no dia." |

- Controle: o `.switch` do kit (`<button aria-pressed>`, invariante 9), com o rótulo visível "Vencimentos" e
  uma descrição para leitor de tela. Funciona em qualquer uma das quatro camadas.
- `mes-calendario.html#vencimentos` abre com a camada ligada. É o destino de "Fatura vence" na Semana.
- No celular (grade compacta, abaixo de 560 px de contêiner) a célula não tem espaço para valor: com a camada
  ligada, a informação vem pela lista. As marcas continuam.

## 3. Dados novos (`dados-do-dia.md`)

Acrescentei a seção "Fatura e vencimentos no calendário (D7, iteração 6)" e acertei quatro linhas antigas
(Bancos, Fatura do cartão, Volta e composição da fatura). **Valores fictícios.**

| Fato | Valor |
|---|---|
| Fatura de outubro | compras de 25/09 a 24/10, fecha hoje, vence 01/11 (domingo), R$ 4.312,80 até agora |
| Fatura de novembro | de 25/10 a 24/11, vence 01/12 |
| Fatura de setembro (novo) | R$ 3.964,10, fechou 24/09, venceu e foi paga em **01/10** por transferência; saiu do dia 05/10 |
| Lista de vencimentos de outubro | 01/10 fatura de setembro R$ 3.964,10 · 10/10 aluguel e condomínio R$ 3.200,00 · 30/10 conta de luz R$ 286,40, a pagar · 01/11 fatura de outubro R$ 4.312,80 até agora |
| Composição da fatura | "4 dias para fechar" virou "fecha hoje e vence em 8 dias" |

## 4. Conferência

Chromium 1243 com `playwright-core` 1.63 do cache do npx; servidor `python -m http.server` em
`127.0.0.1:8811`, aberto só para a conferência e fechado no fim. Movimento reduzido.

| Conferência | Resultado |
|---|---|
| 7 telas a 320, 375, 390, 640, 768, 1024, 1280, 1440 e 1920, Dia e Noite (126 aberturas) | 0 erro ou aviso de console, 0 exceção, 0 requisição fora de 127.0.0.1, 0 resposta ≥ 400, `scrollWidth` ≤ janela, 0 `<use>` sem símbolo, 1 `h1`, nenhum gatilho de dica sem folha |
| Calendário com Vencimentos ligado, nas mesmas 18 combinações | liga, mostra a lista, sem rolagem horizontal |
| Teclado no Calendário | Home/End pela semana; Baixo do 1 vai ao 8; Cima do 5 e Direita do 31 não saem da grade |
| Destaque pelas marcas | "Vencimento" acende 01 e 30; "Fatura fecha" acende só o 24 |
| Âncoras | `#d-2026-10-24` seleciona o sábado; o link "Fatura vence" da Semana abre o Calendário com a camada ligada |
| Varredura de texto | nenhum "28/10" ou "05/11" ligado à fatura nas telas (sobra "28/10 qua" na tabela do Calendário, que é o dia) |

**Capturas refeitas (46) e nova (1)**, com os mesmos tamanhos e o mesmo enquadramento (janela de 900 px nas
telas de janela, página inteira na Semana e no Volta):

| Tela | Arquivos |
|---|---|
| Hoje, Captura, Calendário, Fechamento, Importação, Volta, Semana | os seis de cada (base, `-noite`, `-1920`, `-1024`, `-768`, `-390`) |
| Calendário | `-detalhe` (dica do sábado com "Fatura fecha" em destaque) e **`mes-calendario-vencimentos.png` (nova, página inteira, camada ligada)** |
| Fechamento | `-detalhe` (outubro fechado, aviso novo) |
| Importação | `-detalhe` (lote importado, com desfazer) |
| Semana | `-detalhe` (dica da quarta; o "Logo ali" aparece embaixo) |

Não refeitas, porque o enquadramento não alcança a fatura: `hoje-detalhe`, `-previa`, `-teclado`,
`-390-folha`, `-barra-direita-oculta`, `-demo-*`, `hoje-captura-celular-detalhe`, `modo-volta-detalhe`,
`modo-volta-aviso`, `semana-folha-390`. Nas capturas de 1440 × 900 do Hoje e da Captura, a linha "Fecha
hoje" fica logo abaixo da dobra.

## 5. Pendências

| Pendência | Para quem |
|---|---|
| As compras de hoje (conserto R$ 780,00 e almoço R$ 129,00) entram na fatura que fecha hoje? Se forem no cartão Nubank, ela fecha em R$ 5.221,80 no fim do dia. As telas dizem "R$ 4.312,80 até agora", o que vale às 08:40 nos dois casos | coordenador / dono |
| Ano › Dias ainda põe o dia 10 (R$ 3.200 de contas fixas) na faixa mais alta da escala. A decisão 41 fala do calendário do mês; se valer para o ano, a mesma camada opcional cabe lá | coordenador |
| O Encerramento (22:10) não fala da fatura. Às 22:10 ela está a duas horas de fechar; daria uma linha de apoio, mas o brief pede para manter o resto | coordenador |
| O roving do kit (`ui-kit.js`, Home/End por múltiplos de 7) assume grade que começa na coluna 1. A correção ficou na tela; o kit pode adotar "Home/End pela linha da tabela" | dono do kit |
| A fatura de setembro (R$ 3.964,10) foi inventada para a camada Vencimentos ter valor | — (registrada em `dados-do-dia.md`) |
| "Fechamento do mês puxado pelo dia 24" (decisão 40): só o texto do Fechamento mudou. O fluxo de fechar outubro continua o mesmo, com a revisão do mês no dia 1 (decisão 32) | coordenador, se quiser um fechamento por ciclo |

Temporários: scripts de troca, conferência e captura e as capturas de comparação ficaram na pasta de
rascunho da sessão, fora do repositório, e foram apagados no fim. Nada em `docs/design/drafts/tmp*`.
Nenhum servidor ou navegador ficou de pé. O kit não foi tocado.
