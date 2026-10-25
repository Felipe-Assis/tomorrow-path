# Crítica H1d — Ano, Prateleira, Salas e modo Volta (iteração 3)

Worker H1d, 24/10/2026. Brief: `docs/orquestracao/briefs/h1-telas-v3.md`, parte H1d. Base: MASTER e
ui-kit v3 (K3), `docs/brainstorm/03-interacoes.md` (X1), decisão de direção §11, `dados-do-dia.md`,
crítica D2d/F1d e revisão B5 parte B. Telas em `docs/design/drafts/`: `ano.html`, `ano-prateleira.html`,
`salas.html`, `modo-volta.html`. Nada foi commitado.

## Resumo

1. As quatro telas estão na **casca v3** do kit (barra completa, trilho ou oculta, à esquerda ou à
   direita, atalho `[`, botão "Menu"), copiada do `ui-kit.html`; o comportamento vem do `ui-kit.js`.
2. **Marcos do Ano**: cada bandeira é um botão com rótulo curto (Sofá, Reserva, Salvador, FF VI,
   Violão) e o nome inteiro na dica (hover e foco), na folha (clique, Enter e toque) e no `aria-label`.
   Nenhum rótulo se cruza de 768 a 1920 (medido). As colinas também têm dica e folha por mês.
3. **Contagem animada** nos números grandes (Ano, Prateleira, Salas, Volta), com o `.count` do kit, uma
   vez por tela, quando o bloco entra na vista; dinheiro não conta.
4. **Pastel** onde há categoria em forma preenchida: a faixa de saídas por categoria na folha do mês
   (Ano) e os blocos da agenda do dia (Volta). A colina do Ano continua neutra: é uma série só (sobra),
   não categórica (V1b).
5. Salas: progresso de leitura e de jogo com dica e folha; "Tentar de novo" responde no botão e no
   aviso. Volta: tarefas com dica e folha, "Fazer hoje" responde no lugar, "Deixar de lado" e
   "Começar só com hoje" dão aviso com desfazer e `Ctrl+Z`.
6. Conferido no Chromium (31 combinações): sem rolagem horizontal, sem erro de console, sem requisição
   externa, sem `<use>` sem símbolo; roteiro de 45 passos de teclado, ponteiro e toque, todos ok.
7. Fica para o dono/coordenador: dados novos a registrar em `dados-do-dia.md` (seção "Dados que
   inventei"), e três pedidos ao kit.

## Entregas

| Tela | HTML | PNG |
|---|---|---|
| Ano, caminho | `ano.html` | `ano.png` (1440), `-noite`, `-1920`, `-1024`, `-768`, `-390`, `-detalhe` (dica do marco FF VI), `-folha` (folha do marco), `-390-folha` (folha no celular) |
| Ano, prateleira | `ano-prateleira.html` | os seis sufixos e `-detalhe` (dica da lombada "Duna") |
| Salas | `salas.html` | os seis sufixos e `-detalhe` (dica do progresso do Reading Room) |
| Hoje, modo Volta | `modo-volta.html` | os seis sufixos, `-detalhe` (dica da tarefa) e `-aviso` (depois de "Começar só com hoje", com o aviso e o desfazer) |

Capturas do primeiro quadro (900 px; 844 a 390), `prefers-reduced-motion: reduce` para o PNG mostrar o
estado final; `?theme=dark` abre a Noite. Parâmetro `?open=<id>` abre uma folha (do kit).

## Casca v3 (as quatro telas)

Copiado do `ui-kit.html` (MASTER §5.1): o script do `<head>` que lê tema, estado e lado da barra; o
botão "Menu" (`.nav-reveal`); `id="app-nav"`; o botão da barra (`.app-nav__collapse`, com a tecla
escrita) no pé; o símbolo `i-barra-lateral`; e `<script src="ui-kit.js">` antes do script da página.
**Ajustes virou link** para `ajustes.html`, que a S1 entrega nesta mesma iteração (o kit ainda o mostra
desabilitado; se a tela não chegar, basta voltar ao `aria-disabled`). Saíram do CSS local as regras que
o kit absorveu: `details.fold > summary` com chevron, `a.button { text-decoration: none }` e o segmentado
de links (`.views`), trocado por `.segmented--nav` do kit (só o selo "protótipo" continua local).

## Ano — `ano.html`

| O quê | Como ficou |
|---|---|
| Marcos (B5 I6, X1 E-33) | `<ul class="land__flags" data-roving>` com cinco `<button class="land__flag-btn tip-trigger">`: ícone + rótulo curto no gráfico; nome inteiro, data e origem no `aria-label`; dica (`<template>`) no hover e no foco com 2–4 linhas; folha (`<dialog class="sheet-dialog">`) no clique, no Enter e no toque, com classe em chip, números e **uma** ação ("Ver as parcelas", "Ver a meta", "Ver julho", "Ver em Salas", "Ver os hábitos"). ← → andam entre os marcos; um ponto de Tab |
| Rótulos sem cruzar | cada marco tem o mastro com altura própria (`--pole`: 34, 14, 10, 42 e 4 px) e o lado do rótulo escolhido (Sofá, Salvador e Violão à esquerda; Reserva e FF VI à direita). O script de conferência mede as caixas dos cinco botões e do rótulo "hoje" em cada largura: zero sobreposições de 768 a 1920, e nenhum botão sai do gráfico |
| Colinas (X1 E-34, I-15) | uma área invisível por mês (`.land__month-hit`, roving) com dica: estado, sobra, média do ano (R$ 2.473), livros, marco e "pesou". Clique ou Enter abre a folha do mês, uma só, preenchida pelo JS da página: entradas, saídas, sobra, média, livros, horas de jogo e **saídas por categoria** em `.class-bar` pastel (3 categorias + Outros em `--border-strong`) com a lista de ícone, nome e valor; ação "Ver o mês" |
| Sobra do ano (E-35) | o número da manchete é gatilho de dica (9 meses fechados R$ 22.201 + outubro R$ 2.530) e abre folha no toque |
| Contagem | `O ano em números`: 19, 2, 9 e 33 contam uma vez quando o bloco entra na tela (`IntersectionObserver`); o valor final está no DOM num `.visually-hidden`. Os valores em R$ não contam |
| Gesto de entrada (X1 I-22) | o caminho feito se desenha até hoje em `--motion-reveal` (`pathLength="1"` + `stroke-dashoffset`) e o sol aparece depois, só com `prefers-reduced-motion: no-preference` |
| Celular | as bandeiras ficam só como marca (não há 44 px entre marcos a 22 px um do outro) e os mesmos cinco marcos aparecem numa linha de botões de 44 px abaixo do caminho (`.land__marks`, rola na horizontal); o toque abre a folha. As colinas não são alvo no celular (os cartões "Mês a mês" levam ao mês) |
| Leitor de tela | o caminho deixou de ser `role="img"` (agora tem controles dentro): é `role="group"` com um resumo em texto escondido antes dos botões |

**Custo registrado:** a linha de marcos no celular empurra o próximo passo de 824 para 880 px a 390
(primeiro quadro de 844). Alternativa, se o coordenador preferir: tirar a linha e deixar o detalhe dos
marcos só na tabela "Ver em tabela"; eu fiquei com a linha porque sem ela o toque não chega ao marco.

## Ano, prateleira — `ano-prateleira.html`

| O quê | Como ficou |
|---|---|
| Itens (29) | lombadas, capas, cartazes, cartão-postal e marcas viraram `<button class="shelf__item … tip-trigger">` com o mesmo desenho; dica no hover e no foco (título, origem, data e páginas ou horas); folha única preenchida pelo JS (título, contexto, números e a ação certa por tipo: "Ver as salas", "Ver a lista", "Ver julho", "Ver as parcelas", "Ver a meta", "Ver os hábitos"). O `title=` saiu; o nome inteiro está no `aria-label` |
| Teclado | a prateleira inteira é um grupo roving: um ponto de Tab, ← → entre os 29. Até 1399 px, com os meses dobrados, o ponto de Tab é o primeiro item **visível** (agosto), recalculado ao abrir "Ver o ano inteiro" |
| Contagem | os seis números de "Contagem do ano" (19, 2, 4, 1, 1, 1) contam ao entrar na tela |
| Alvos | marca de 26 → 32 px; no celular, as lombadas têm 18 px de largura (é o desenho), então o vão entre itens foi de 3 para 8 px e a área de toque cresce 5 px para cada lado por um `::before`. Continua abaixo de 44 px: limitação registrada |

## Salas — `salas.html`

| O quê | Como ficou |
|---|---|
| Progresso | "62% lido · página 372 de 600" e "18 h · 41% das conquistas" são botões com dica (lido, página, começou em, ritmo, faltam; jogado, conquistas, última sessão) e folha ("Ver a meta") |
| Contagem | 19, 170 h, 2 e 146 h contam na abertura (`data-unit="hm"` para as horas); os números estão no primeiro quadro |
| Tentar de novo | o botão diz "Tentando…" (`aria-busy`) e, depois, o aviso: "O Gaming Room continua fechado. Os dados são de ontem, 22:10." (5 s, sem desfazer, porque nada saiu da tela) |
| Celular | o botão do progresso tem 44 px; o toque abre a folha; "A sala abre no PC." continua |

## Hoje, modo Volta — `modo-volta.html`

| O quê | Como ficou |
|---|---|
| Tarefas | os 6 chips são `button.cat-chip` com dica (classe, prazo, aberta desde, leva) e folha com duas saídas: **Fazer hoje** (primária: a tarefa vai para a agenda do dia como bloco pastel com a classe e a duração, sem aviso, porque continua na tela) e **Deixar de lado** (sai da tela, aviso "… deixada de lado, com a data." com Desfazer e `Ctrl+Z`; o foco vai para a tarefa vizinha) |
| Próximo passo | "Começar só com hoje" tira as que sobraram, dá aviso com desfazer e o cartão passa a dizer "Pronto: o dia começa só com hoje." com a volta atrás; "Revisar as N" abre a folha da primeira tarefa. O título, o contexto e a manchete recontam (6 → 5 → 0, com contagem curta de `--motion-slow`) |
| Números | "4 dias", "72%" e "62%" contam na abertura e cada um tem dica e folha (fatura, força da caminhada com "dias sem registro não contam contra", Grande Sertão) |
| Pastel | a agenda de "O dia de hoje" usa `.cat-fill.cat-fill--side` (pastel com filete de 2 px na cor cheia, ícone e nome em `--fg`) no lugar do chip, como manda a invariante 21 para bloco de agenda |

## Decisões que precisam de confirmação

| Tema | O que fiz | Por quê |
|---|---|---|
| "Uma contagem por tela" × "contagem nos números grandes" | os números grandes de um mesmo bloco contam **juntos, uma vez**, quando o bloco entra na tela; a manchete não conta | o brief pede contagem nos números grandes; o MASTER §5.3 pede uma por tela. Um grupo é um gesto só. Dinheiro nunca conta (a sobra, o Japão e os R$ dos cartões ficam parados) |
| "Pastel nas áreas" | a colina do Ano **não** foi pintada por categoria; o pastel entrou na faixa de categorias da folha do mês e na agenda do Volta | a V1b define a colina como "série única (sobra) + anotações; emphasis, não categórica", e a invariante 2 não deixa dinheiro ganhar cor. Se o dono quiser a colina pintada, falta decidir **por qual** classe (não há dado de classe por mês) |
| Ajustes na barra | link para `ajustes.html` | a S1 entrega a tela nesta iteração; o kit segue com `aria-disabled` |
| Dois grupos de setas no palco do Ano | colinas (12) e marcos (5) são grupos roving separados, dois pontos de Tab | juntar os dois numa ordem só confundiria (mês, marco, mês…); o resumo em texto diz como navegar |
| Gatilho de número na manchete e nos números do Volta | botão inline (`.num-trigger`, sublinhado pontilhado), 24–30 px de altura na manchete | é o mesmo desenho do gatilho de número do kit (`kit-tipnum`); um alvo de 44 px dentro de uma linha de texto quebraria o parágrafo. No Volta os três números têm 32/44 px |

## Conferência

Chromium do cache do Playwright (`chromium-1243`) por CDP, servidor `python -m http.server` em
127.0.0.1 (parado ao fim), fontes carregadas, movimento reduzido nas capturas. Script na pasta
temporária, apagada ao fim.

| Medida | Resultado |
|---|---|
| Combinações (4 telas × 1440 Dia e Noite, 1920, 1024, 768, 390 + estados de detalhe) | 31; `scrollWidth` igual à janela em todas |
| Exceções, `console.error`, avisos do `Log`, requisições fora de 127.0.0.1, respostas ≥ 400, `<use>` sem símbolo | 0 em todas |
| Rótulos de marco sobrepostos (caixas dos 5 botões + "hoje, 24/10"), botão fora do gráfico | 0 de 768 a 1920 |
| Um `h1` e um primário por tela | sim (Salas 0, as portas) |
| Topo do botão do próximo passo (1440 / 1920 / 1024 / 768 / 390) | Ano 852 / 855 / 864 / 821 / **880**; Prateleira 884 / 884 / 761 / 766 / 805; Salas 841 / 897 / 895 / 877 (a 390 as portas rolam); Volta 607 / 667 / 589 / 612 / 927 (a 390, atrás das 6 tarefas de 44 px) |
| Pontos de Tab no `main` (1440) | Ano 20, Prateleira 9, Salas 7, Volta 14 |
| Alvos abaixo de 32 px (desktop) ou 44 px (390), fora os gatilhos inline de número | só a marca da Prateleira a 390 (32 px de caixa, 44 com o `::before`) |

Roteiro de interação (45 passos, todos ok): Tab entra nas colinas e a dica abre no foco; → anda e a dica
acompanha; Enter abre a folha do mês com a faixa de categorias (4 segmentos, 4 linhas); Esc fecha e
devolve o foco; o Tab seguinte vai ao primeiro marco; Enter no marco abre a folha; Esc duas vezes fecha
folha e dica; hover e clique no marco e na colina; a sobra do ano no hover; contagem com valor final
19, 2, 9, 33 no DOM e depois de rodar; o botão da barra recolhe para o trilho; toque no marco a 390 abre
a folha, e bandeiras e colinas não são alvo no celular; Prateleira: hover, clique com a folha preenchida
e a ação certa, foco de volta, → para o item seguinte, ponto de Tab certo a 1440 e a 1024, toque a 390;
Salas: hover, clique, "Tentar de novo" no botão e no aviso, contagem termina em 19, 170 h, 2, 146 h,
toque a 390; Volta: hover, folha, Deixar de lado com aviso e recontagem (5), foco na vizinha, `Ctrl+Z`
traz de volta (6), Fazer hoje sem aviso e com a linha na agenda, Começar só com hoje (0, cartão
"Pronto"), Desfazer no aviso (5), dica no número da força, pastel nos blocos da agenda, toque a 390.

**Contraste:** nenhum par de texto novo (as dicas, folhas e botões usam `--fg` sobre `--surface`, já
medidos). Não texto novo: o segmento "Outros" da faixa em `--border-strong` sobre `--surface` (4,36 /
3,83, registrado), o sublinhado pontilhado do gatilho de número (decorativo) e o fundo do hover da
colina (`--fg` a 6 %, decorativo).

## Dados que inventei (para `dados-do-dia.md`)

Para as dicas e folhas, com os números do dia como base: saídas por categoria de cada mês (Moradia
R$ 3.200,00 fixo; Mercado, Lazer, Transporte, Saúde, Restaurantes, Presentes, Assinaturas, Casa e
manutenção, e "Outros" fechando o total de saídas da tabela do Ano; outubro: Moradia 3.200,00, Mercado
1.420,15, Restaurantes 812,40, Outros 4.437,80); média de sobra do ano R$ 2.473; novembro "parcelas
futuras R$ 1.470" e dezembro "13º previsto"; sofá 12 parcelas, total R$ 4.920,00; reserva em 14 meses,
R$ 715 por mês; Salvador na categoria Lazer › Viagem; FF VI em 23 sessões; violão "5 de 12 músicas"
antes da pausa; Grande Sertão começou em 11/10, 30 páginas por dia, faltam 228 páginas; Silksong última
sessão ontem das 20:40 às 22:10; tarefas do Volta com "aberta desde" (19 a 23/10) e duração (10 min a
1 h); fatura com 4 dias para fechar; caminhada 21 feitos em 30 dias, 6 sem registro; 6.672 páginas no
ano. Se algum número bater de frente com outra tela, a tabela do dia manda.

## Pedidos ao kit e ao MASTER

| Para quem | Pedido |
|---|---|
| Kit (`ui-kit.js`) | folha **preenchida pelo dado** antes de abrir (um `<dialog>` para N gatilhos): Ano (meses), Prateleira (29 itens) e Volta (tarefas) fizeram isso com um listener de captura no clique. Um `data-sheet-fill` (ou um evento `tp:sheet-open` cancelável) evitaria o JS por tela |
| Kit (`ui-kit.js`) | `.count` adiado: `data-count-to` + `IntersectionObserver` para números fora do primeiro quadro (Ano e Prateleira repetem o mesmo trecho) |
| Kit (`ui-kit.css`) | gatilho de número inline (`.num-trigger`: sublinhado pontilhado, `cursor: help`) usado na manchete do Ano e nos números do Volta; o espécime `kit-tipnum` é o mesmo caso |
| MASTER §5 | a bandeira de marco (`.land__flag` + `.land__flag-btn`: mastro com altura por marco, botão com ícone e rótulo curto, nome inteiro na dica) como bloco do Ano, se a Prateleira ou o Mês vierem a usar marcos no gráfico |
| Coordenador | registrar os dados acima em `dados-do-dia.md`; decidir se a colina do Ano fica neutra (como está) ou ganha classe |

## Como foi feito

Um script Python aplicou as mudanças às quatro telas a partir do estado F1d (casca lida do
`ui-kit.html` na hora, substituições com contagem conferida); um script Node capturou e mediu por CDP e
outro rodou o roteiro de interação. Os três, o perfil do Chromium e o relatório ficaram em
`docs/design/drafts/tmp-h1d/`, apagada ao fim. O JavaScript das telas é o do kit mais o mínimo da
página: tema nos links (já existia), contagem adiada, preenchimento das folhas genéricas, as ações do
Volta e o "Tentar de novo" de Salas. Nada lê ou grava de verdade.

## Correções da revisão B6 (F3b, 24/10/2026)

Worker F3b. Brief `docs/orquestracao/briefs/f3-correcoes-finais.md`, revisão
`docs/brand/09-revisao-final-b.md`, com a "Regra do tempo" de `dados-do-dia.md`. Só as quatro telas
desta crítica; o kit não foi tocado.

### O que mudou

| Achado | Tela | Antes → depois |
|---|---|---|
| I1 | Volta | `.volta-frame` com `height: auto; min-height: var(--stage-h)`: a moldura cresce com a etiqueta. Medido de 320 a 1920: nenhum chip ou número passa do quadro |
| I2 | Volta | depois de "Começar só com hoje" (ou da última "Fazer hoje"), o foco vai para o título do cartão (`tabindex="-1"`); "Começar só com hoje" e "Revisar as 0" saem e fica um botão, "Abrir o Hoje". Desfazer e `Ctrl+Z` devolvem as tarefas e os botões, com o foco na primeira tarefa |
| I3 | Volta | "6 tarefas de dias anteriores" → 3 (Marcar dentista, Revisar a proposta, Ligar para a tia); IPVA, orçamento do eletricista e livros entram em "O dia de hoje" como blocos "hoje" |
| M1 | Volta | `h1` "Hoje, sábado, 24 de outubro." → "3 tarefas esperaram; nada se perdeu." (a data fica no rótulo; a frase acompanha a contagem: "1 tarefa esperou…", "Tudo resolvido; nada se perdeu.") |
| I5 | Ano | números de "O ano em números" com `container-type: inline-size` na célula e `clamp(var(--step-3), 19cqi, var(--step-5))`: nenhum transbordo a 1024, 1280 e 1440 |
| I7 | Ano, Prateleira | em Hábitos, "Sono na janela · 5 de 6 dias esta semana", com "hábito com folga de 30 min, sem nota"; sem força nem pontuação, porque a tabela do dia não tem a força do sono |
| I8 | Ano | no celular, sem a linha de marcos (os marcos seguem no gráfico, na tabela "Mês a mês" e na Prateleira), colinas de 200 para 140 px, sem a faixa das estações (o céu já tem a cor), ilustração de 56 px ao lado de "2026", sem o subtítulo da capa |
| I8 | Prateleira | legenda dentro do palco, na linha de "Marcos em lista", com rótulos curtos ("livro", "jogo", "filme"); no celular, sem a linha de apoio da manchete (repete a prateleira e a contagem) |
| I8 | Volta | no celular, 3 chips em vez de 6, os três números numa linha, sem o rótulo e a linha de apoio (repetem a manchete), ilustração de 96 px |
| M7 | Salas | fileiras com a borda direita esmaecida (`mask-image`); o título fica só fora da capa |
| M8 | Ano | só outubro leva ao calendário (`mes-calendario.html#d-2026-10-24`); os outros meses ficam como texto |
| M9 | Ano | "Gasto" e "Gasto na viagem" → "Saídas" e "Saídas na viagem" |
| M11 | Ano, Prateleira, Salas, Volta | um `<symbol id="i-tempo">` só |
| M12 | Ano | "R$ 2.530 até agora" à esquerda da linha de hoje; Metas e Hábitos em duas colunas iguais a partir de 720 px |
| M13 | Prateleira | "Sugerido porque **Ensaio sobre a Cegueira** terminou em 18/10." num só nó, sem "Voltar ao caminho" (o segmentado já tem "Caminho"); rótulos da contagem alinhados (`align-content: start`: a sobra da linha esticava o rótulo de "Jogos zerados") |
| M14 | Ano, Prateleira | meses fechados só com o ícone (o texto fica para o leitor de tela; o cabeçalho diz "✓ mês fechado"); notas dos números mais curtas, mantendo a origem; legenda curta |
| M15 | Salas | mesma causa da M13: "19" e "2" agora começam na mesma altura de "170 h" e "146 h" |
| 320 px | Ano, Prateleira | a lista de metas quebra a linha antes da pílula e o cartão de outubro quebra o estado: a 320 px, não há mais rolagem horizontal (antes, 28 e 9 px) |

### Medições

Chromium headless 1243, servidor local na porta 8871, movimento reduzido. 4 telas × 6 tamanhos (320,
390, 768, 1024×768, 1440, 1920) × Dia e Noite: nenhum erro de console, nenhuma requisição externa,
nenhuma rolagem horizontal, nenhum `<use>` sem símbolo, nenhum id repetido. Roteiro do Volta (teclado,
`Ctrl+Z`, "Fazer hoje" nas três): ok.

| Topo do primário (px) | 390, B6 → agora (barra inferior em 779) | 1024 × 768 | 1440 × 900, B6 → agora |
|---|---|---|---|
| Ano | 880 → 727 | 864 (fora) | 852 |
| Prateleira | 805 → 721 | 748 (fundo em 780) | 884 → 844 |
| Volta | 927 → 710 | 692 | 661 |

Palavras visíveis no `<main>` a 1440 (sem texto só para leitor de tela): Ano 372 → 363, Prateleira
280 → 265, Salas 232 → 204, Volta 169 → 184 (as 3 tarefas de hoje entraram na agenda do dia).

PNG recapturados: as 6 variantes das quatro telas, `ano-detalhe`, `ano-folha`, `ano-390-folha` (agora
a folha da sobra do ano, porque a linha de marcos saiu do celular), `ano-prateleira-detalhe`,
`salas-detalhe`, `modo-volta-detalhe` e `modo-volta-aviso`.

### Fica para o dono e para o coordenador

- **Decisões do dono, sem mexer:** a colina do Ano continua neutra (§5, item 1); o céu vivo no Volta
  (item 3, M2) não foi feito; "Dias" e "Dinheiro" continuam no segmentado com o selo "protótipo"
  (item 5); Salas continua sem primário (item 6); sono como meta (item 2) não entrou.
- **Não resolvido:** o Ano a 1024 × 768 continua com o primário em 864 px (manchete de três linhas e
  palco de 466 px); a capa do Ano na Noite (M3) é uma ilustração PNG de céu claro e só muda com uma
  arte nova; M4 (placas com tom de material) não foi feito: o MASTER manda "nada de capa pintada" e a
  placa é do kit.
- **Para a F3a, pelo coordenador:** a `.plain-list` do kit não quebra a linha antes da pílula e
  passava da tela a 320 px; corrigi só nestas telas.
- Temporários em `docs/design/drafts/tmp-f3b/`, removidos ao fim; servidor parado.
