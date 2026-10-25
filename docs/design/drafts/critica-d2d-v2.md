# Crítica D2d — Ano, Prateleira, Salas e o modo Volta (iteração 2)

Worker D2d, 24/10/2026. Quatro HTML responsivos em `docs/design/drafts/`: `ano.html` (o Almanaque v2
com o caminho do ano, padrão recomendado pela V1b), `ano-prateleira.html` (a alternativa situacional
escolhida: a prateleira do ano), `salas.html` e `modo-volta.html` (o Hoje depois de dias sem abrir).
Cada tela abre pela manchete, tem um protagonista e um próximo passo (N1); a casca, o trilho de 84 px,
a barra inferior e a faixa de áreas são copiados do `ui-kit.html` na hora de gerar, sem CSS próprio.
Cores pelos tokens (ligados por caminho relativo, inclusive a paleta da Noite corrigida pela C3c) e os
dez ícones novos da I2c lidos de `assets/icons/` antes da captura final. Conferido no Chromium:
28 combinações de tela, largura e tema sem rolagem horizontal, sem erro de console, sem requisição
externa e sem recurso ausente. Protótipos estáticos com dados fictícios: nada lê ou grava de verdade.
Os `*-celular.html` e PNG da v1 do grupo (Ano e Salas) saíram daqui; a v1 continua em `../v1/`.

## Entregas

| Tela | HTML | PNG (Dia salvo indicação) |
|---|---|---|
| Ano, caminho | `ano.html` | `ano.png` (1440), `ano-noite.png`, `ano-1024.png`, `ano-768.png`, `ano-390.png`, `ano-1920.png` |
| Ano, prateleira (modo) | `ano-prateleira.html` | os mesmos seis sufixos |
| Salas | `salas.html` | os mesmos seis sufixos |
| Hoje, modo Volta | `modo-volta.html` | os mesmos seis sufixos |

Capturas do primeiro quadro: 390 × 844 no celular; 900 px de altura nas outras larguras. `?theme=dark`
abre a Noite e os links entre telas levam o tema junto (só no protótipo).

## O que mandou nas decisões

Decisão de direção §10 e §10.1 (manchete como `h1`, um protagonista, um próximo passo, cor categórica
sempre com ícone e nome, Aurora só como marca, trilho de 84 px), `02-voz-e-tom.md` (vocabulário fixado:
Sala fechada, Deixada de lado, força do hábito, o texto do modo Volta), `03-identidade-visual.md` (cor
v2), N1 (`narrativa-e-hierarquia.md` §2, fichas 3.9 e 3.10, tabela responsiva 4.3), V1b
(`02b-visualizacoes-ano-e-situacionais.md`: Almanaque v2 como padrão, Prateleira como visão, modo
Volta prototipado), as revisões B3a e B3b (C2, I1, I3, I7, M9, M16, M17) e as decisões da C2 (casca
do kit, "Um caminho que cabe.", um só dia, Gaming Room fechado, celular não abre `127.0.0.1`).

## Ano — `ano.html`

- **Manchete:** "Faltam 68 dias, e 2026 está no ritmo." (7 palavras, uma linha a 1440). Linha de apoio só
  com números: 19 de 24 livros · Japão R$ 7.200 de 24.000 · Sobra do ano R$ 24.731.
- **Protagonista:** a capa do almanaque. "2026" em step-6 com "Um caminho que cabe." (C2 da B3b), a
  ilustração v2 da estação (primavera, porque é outubro; `09-ano-primavera-*`, recorte por largura com
  `<picture>`) e, embaixo, **o caminho do ano** da V1b: céu em quatro faixas de estação, uma colina
  por mês com a altura pela sobra do mês, o caminho feito em tinta até hoje e tracejado em novembro e
  dezembro, o sol de hoje em Aurora com linha pontilhada, cinco bandeiras de marco com ícone e nome
  (parcela, marco, viagem, Gaming Room, pausar), três rótulos diretos dentro da colina (julho, abril,
  outubro). Acima, o segmentado **Caminho · Dias · Dinheiro · Prateleira** com os ícones `ano-caminho`,
  `ano-dias`, `dinheiro` e `ano-prateleira` (I2c).
- **Próximo passo:** "Outubro está importado, com 4 lançamentos para revisar." → [Revisar os 4 de
  outubro] → `mes-fechamento.html`. É o estado real do Mês (I3 da B3b), não mais "fecha depois da fatura".
- **Apoio:** "O ano em números" (seis números em `.almanac__numbers` do kit, cada um com a origem:
  estimadas pelo Reading Room, medidas pelo Gaming Room); "Mês a mês" em doze cartões com o céu da
  estação, o meio sol, estado com ícone, sobra, livros com `livro-terminado`, horas jogadas com
  `gaming-room` e um destaque; "Ver em tabela" recolhido (entradas, saídas, sobra, livros, total);
  Metas (pílulas com ícone) e Hábitos (força em cinco barrinhas, texto ao lado; violão "Pausado desde
  02/10").
- **O que mudou e por quê:** a v1 abria com "2026" e seis números iguais, e a tabela de 10 × 5 dominava
  (N1 §1.2: "a ilustração é pequena e solta"). Agora a resposta vem primeiro, a ilustração vira a capa
  (decisão §10: "o Ano tem estações") e a tabela vai para "Ver em tabela" (N1 P7). A visualização do
  ano é a recomendada pela V1b, com uma diferença de construção: a forma é um SVG esticável
  (`preserveAspectRatio="none"`, traço sem escala) e os rótulos são HTML, para o texto não encolher com
  a largura. Isso resolve a pendência da V1b (o SVG rolava na horizontal a 390 px): aqui a paisagem
  cabe em qualquer largura e só perde os rótulos das bandeiras e os valores abaixo de 1200 px; os
  nomes ficam no `title`, no texto oculto e em "Mês a mês". "Planos que cabem." não aparece (C2).
- **Iteração registrada:** 1 → 2: os rótulos das estações no alto do céu colidiam com as bandeiras e com
  o sol ("inverno" sob "Final Fantasy VI zerado"); foram para uma linha própria abaixo dos meses, com
  um filete por estação. O rótulo de julho ("sobrou R$ 3.390") cruzava a crista; desceu para dentro da
  colina. O herói terminava a 978 px a 1440 (próximo passo fora do primeiro quadro); a capa encolheu de
  200 para 160 px, o gráfico de 240 para 220 e o `h1` passou a caber em uma linha (`max-width: 40ch`):
  herói de 251 a 853 px. 2 → 3: a bandeira "Salvador" em mastro alto saía do gráfico por cima da
  ilustração; o mastro passou a ser o próprio item, com altura `min(58px, crista − 26px)`, então nunca
  passa da borda do céu. 3 → 4: a 1024 os rótulos "Final Fantasy VI zerado" e "hoje, 24/10" se
  sobrepunham; rótulos de bandeira e valores agora só a partir de 1200 px.
- **Responsivo:** 1920: conteúdo a 1560 px, capa 190, gráfico 260, seis cartões por linha. 1440: capa
  160, gráfico 220, números em 6 colunas, cartões em 6. 1024: barra lateral, bandeiras só com ícone,
  números em 3, cartões em 4. 768: trilho de 84 px (do kit), capa 130, gráfico 200, cartões em 3. 390:
  faixa de áreas e barra inferior, o herói sangra até a borda, capa 100, gráfico 150 com meses e estações,
  segmentado em duas linhas, três números à vista e "Mais 3 números do ano" recolhido (N1 4.3), cartões
  em 2.
- **O que ainda falha:** a altura da colina é a sobra do mês, que o dono precisa confirmar (V1b deixou
  em aberto: poderia ser saídas ou horas livres). Os céus das estações usam `--aurora-wash`,
  `--surface-2`, `--surface-3` e `--accent-wash` porque os tokens `--sky-*` pedidos pela V1b à C3 ainda
  não existem; na Noite, inverno e primavera ficam parecidos. As visões Dias e Dinheiro do segmentado
  levam aos protótipos da V1b em `../visualizacoes/` (não foram refeitas nesta rodada); Prateleira leva
  à tela deste grupo. A entrada animada (opacidade, 0/90/180 ms) roda a cada abertura no protótipo; no
  app, só na primeira abertura do ritual na sessão (N1 §5).

## Ano, prateleira — `ano-prateleira.html` (modo situacional)

- **Por que esta alternativa:** das três visões da V1b, a Prateleira é a que mais "conta a narrativa com
  imagem e menos texto", como o dono pediu (§10, item 5), e a única em que o conteúdo dá a cor, como
  nas salas. Entra como **modo**: um cartão discreto diz por que foi sugerida ("Ensaio sobre a Cegueira
  terminou em 18/10") e "Voltar ao caminho" sai do modo (V1b §3: o contexto sugere, o dono escolhe,
  nunca entra sozinho sem aviso).
- **Manchete:** "2026 em 29 marcos: 19 livros, 4 filmes, 2 jogos." Apoio: 1 viagem · 1 meta concluída ·
  última parcela do sofá · violão pausado.
- **Protagonista:** a prateleira do ano, dois andares de seis meses (1024 em diante), três andares de
  quatro (trilho) e quatro de três (celular). Lombadas com altura pelas páginas e ponto ouro
  (Reading Room), capa escura com ponto plasma (Gaming Room), cartaz com o ícone `filme`, cartão-postal
  da viagem com o meio sol, marcas de parcela, marco e pausa. Legenda com miniaturas das formas.
  "Marcos em lista" recolhido traz os 29 em tabela, com data e origem (texto equivalente, N1 P2).
- **Próximo passo:** "Grande Sertão: Veredas em 62%; Silksong em 18 h." → [Ver as salas] (o que terminar
  entra sozinho). A V1b rotulava o botão como "Abrir o Reading Room" apontando para Salas; corrigido.
- **Apoio:** contagem do ano com o ícone de cada tipo (`livro-terminado`, `gaming-room`, `filme`,
  `modo-viagem`, `marco`, `parcela`); Metas e Hábitos iguais ao Ano.
- **O que mudou em relação à V1b:** de 12 colunas a 1440 para duas prateleiras de 6: com 12, março
  (cinco itens) empilhava em três fileiras e parecia desordem. Os itens viraram `<li>` com texto oculto
  (tipo, título, data) em vez de `<span>` só com `title`. O `shelf__caption` esconde os marcos no celular
  (ficam na lista).
- **Iteração registrada:** 1 → 2: a legenda reduzia as capas com `transform: scale(0.6)` e o texto
  invadia a lombada; passou a ter miniaturas próprias (10 × 24, 16 × 22, 26 × 18 px). A nota do modo
  ocupava uma linha inteira e empurrava o herói; a 1024 em diante fica ao lado do segmentado. Altura
  mínima dos andares de 120 para 112 px: herói de 264 a 848 px a 1440.
- **O que ainda falha:** com capas reais a prateleira fica melhor e mais pesada; precisa do fallback de
  placa (invariante 15). Títulos verticais cortam com reticências em 18 px de largura; a lista traz o
  nome inteiro. No celular o herói é longo (474 a 1533 px): quatro andares; a alternativa seria mostrar
  só os últimos três meses com "Ver o ano inteiro", decisão para a próxima rodada.

## Salas — `salas.html`

- **Manchete:** "Lendo Grande Sertão; jogando Silksong." (N1 3.10). Apoio: Reading Room aberta · Gaming
  Room fechada desde ontem, 22:10 (um só estado em todas as telas, I3 da B3b).
- **Protagonista:** as duas portas em arco do kit (`.room-door`, borda na cor da sala, `--radius-door`),
  cada uma com a capa grande dentro (placa 140 × 210 px a 1440, 180 a 1920, 104 no celular). A capa é
  um placeholder em CSS com título e autor; no app entra a capa real com fallback de placa. O título
  real fica em texto abaixo ("Lendo agora", barra de 62%, "página 372 de 600"). Dois números do ano
  por sala, com a origem ("estimadas pela sala", "medidas pela sala").
- **Próximo passo:** as duas portas são o próximo passo, sem primário (N1 §7 aceitou): "Abrir o Reading
  Room" com ícone de link externo na aberta; "Tentar de novo" na fechada. **No celular** o link some e
  entra "A sala abre no PC." com o ícone de PC (decisão C2 item 4; I7 da B3b).
- **Sala fechada:** forma, não só cor: borda tracejada, fundo `--surface-2`, pílula "Sala fechada" com o
  ícone `sala-fechada`, o texto fixado da voz ("O Gaming Room não está rodando. Estes dados são da
  última consulta, ontem às 22:10.") e o último dado com a data, nunca zero.
- **Apoio:** Listas como **fileiras de capas** (N1: "as listas ganham capas em vez de linhas de texto"):
  cartazes com o ícone do tipo (`filme`, série, curso), título e um selo de estado no canto, sempre com
  ícone e texto embaixo (Visto, Vendo ep. 34 de 60, Quero ver, Encerrada na 3ª temporada, Concluído,
  12 de 30 aulas). "Desisti" virou **encerrado/encerrada** (I1 da B3b). No celular a fileira rola no
  próprio contêiner. "Nova lista" é botão fantasma; nenhum primário na tela.
- **O que mudou em relação à v1:** o parágrafo de abertura ("Reading Room e Gaming Room continuam sendo
  apps próprios…") saiu (N1 P6); a capa foi de 56 para 140 px; a porta deixou de ser um link inteiro
  (o nome acessível era o cartão todo, M16) e o link é só o botão; a cor da sala continua só na borda e
  no ponto (invariante 4) e o nome está sempre escrito.
- **Iteração registrada:** 1 → 2: a 1440 as portas terminavam a 984 px, com o botão fora do primeiro
  quadro; a placa encolheu de 160 para 140, o título da obra de step-2 para step-1, os números de
  step-3 para step-2 e os espaços de 24 para 16 px: portas de 177 a 831 px, com os dois botões visíveis.
- **O que ainda falha:** o texto sobre a placa usa `--noite-100` (primitivo) porque não há token "texto
  sobre placa"; pedido ao design system (`--on-plate`). A ilustração `04-salas-fechadas` só entra
  quando as duas salas estão fora, caso que esta tela não mostra. Os ícones `sala-aberta` e
  `sala-fechada` a 16 px ainda se parecem (achado da D1c); a pílula resolve pelo texto.

## Hoje, modo Volta — `modo-volta.html`

- **Manchete:** "Hoje, sábado, 24 de outubro." (texto fixado em `02-voz-e-tom.md` §2: a manchete é a
  data; nunca conta os dias de ausência). Apoio: 6 tarefas de dias anteriores · 1 fatura para importar ·
  nada se perdeu. O rótulo acima diz "modo Volta, sugerido porque o app ficou fechado", com o ícone
  `modo-volta` da I2c.
- **Protagonista:** "Enquanto o app ficou fechado": a ilustração `05-volta-janela-aberta` e quatro fatos.
  O primeiro mostra as 6 tarefas como **chips com a cor e o ícone da classe** (`.cat-chip` do kit,
  `data-cat="vida-*"`, ícones `classe-*`): dinheiro, casa, pessoal, saúde, trabalho, família. Os outros
  três são uma linha cada: fatura fecha em 4 dias, caminhada a 72% ("dias sem registro não contam
  contra"), Grande Sertão a 62%.
- **Próximo passo:** "Começar só com hoje ou revisar as 6?" → [Começar só com hoje] (primário) e
  [Revisar as 6]. A linha de contexto diz o que o primário faz (leva as 6 para Deixadas de lado, com a
  data; dá para trazer de volta), com o vocabulário fixado (B3a).
- **Apoio:** "O dia de hoje" com os três números na ordem fixada (Livre 4 h 43 · Planejado 1 h 25 ·
  Sobra 3 h 18) e a agenda com a classe de cada bloco; "Como calculamos" recolhido; Dinheiro com a
  fatura de setembro "Para importar" e outubro "Importado, 4 para revisar"; "Ver o Hoje sem o modo"
  como saída.
- **O que mudou em relação ao protótipo da V1b:** casca v2 (trilho, barra inferior), ícone próprio do
  modo, tarefas com cor de classe em vez de frase ("pagar IPVA, responder o eletricista… e mais 3"),
  próximo passo em cartão com filete de tinta (N1 P3) e os fatos em uma linha cada.
- **Iteração registrada:** 1 → 2: a primeira tela a 1440 tinha 117 palavras de prosa; os quatro fatos
  foram cortados ("A fatura do cartão fecha em 4 dias, 28/10, e a de setembro ainda não foi importada"
  → "Fatura fecha em 4 dias, 28/10; a de setembro ainda não foi importada"), a explicação do primário
  encurtou e a ilustração no celular foi de 150 para 120 px (próximo passo a 840 px, dentro de 844).
- **O que ainda falha:** os botões são inertes (o fluxo de "Deixadas de lado" fica para o plano de
  implementação). Três das seis tarefas são inventadas para a tela ("Marcar dentista", "Revisar a
  proposta", "Ligar para a tia"); o apêndice só dá três. Com dados reais, a soma de palavras do
  primeiro quadro fica acima do teto de 45 da N1 (medi 115 a 1440 contando as linhas de apoio e as
  seções de baixo, que entram no primeiro quadro); o coordenador esclareceu à D2b que o teto vale para
  prosa, não para dado estruturado, e os chips, números e pílulas não contam.

## Responsivo (tabela da N1 4.3, como ficou)

| Tela | 390 | 768 (trilho) | 1024 | 1440 | 1920 |
|---|---|---|---|---|---|
| Ano | herói sangrado, capa 100 + gráfico 150 só com ícones, 3 números + recolhido, cartões em 2 | capa 130 + gráfico 200, números em 3, cartões em 3 | igual ao 768 com barra lateral, cartões em 4 | capa 160 + gráfico 220 com rótulos, números em 6, cartões em 6 | 1560 px, capa 190 + gráfico 260 |
| Prateleira | 4 andares de 3 meses; marcos só na lista | 3 andares de 4 | 2 andares de 6; nota do modo ao lado do segmentado | igual | igual, mais largo |
| Salas | uma porta por linha, capa à esquerda dentro do arco, "A sala abre no PC."; fileiras rolam | duas portas lado a lado, capa 120 | igual ao 768 | capa 140, listas em 3 colunas | capa 180, portas maiores |
| Modo Volta | ilustração 120 centrada, chips em linhas, botões em largura cheia | ilustração 220 à esquerda, chips em 2 colunas | igual | apoio em 2 colunas | ilustração 280 |

## Conferência

Chromium do cache do Playwright por CDP (sem instalar nada), servidor `python -m http.server` próprio
na porta 8937 (parado ao fim), fontes carregadas (Newsreader e Inter), `prefers-reduced-motion: reduce`
nas capturas para o PNG mostrar o estado final.

| Medida | Resultado |
|---|---|
| Combinações (4 telas × 1920, 1440 Dia e Noite, 1024, 768, 390 Dia e Noite) | 28, nenhuma com `scrollWidth` maior que a janela |
| Erros de console, exceções, requisições fora de `127.0.0.1`, respostas ≥ 400, `<use>` sem símbolo | 0 em todas |
| Manchete e protagonista no primeiro quadro | sim nas 28: `h1` entre 59 e 149 px; herói começa entre 177 e 474 px (o maior é a Prateleira a 390, abaixo do segmentado e da nota) |
| Próximo passo no primeiro quadro | Volta e Salas sim em todas; Ano a 390 (853), 1440 (885) e 768 (889) mostra o topo do cartão; Prateleira a 1440 começa a 880 |
| Um primário por tela | Ano 1, Prateleira 1, Volta 1, Salas 0 (as portas) |
| Alvos abaixo de 32 px (desktop) e 44 px (celular) | nenhum do conteúdo; só o `.skip-link` do kit (40 px no celular) |
| `href="#"` | nenhum; Dinheiro, Tempo e Ajustes com `aria-disabled` |
| Palavras de prosa no primeiro quadro (1440 / 390) | Ano 24 / 24 · Prateleira 35 / 32 · Salas 66 / 46 · Volta 115 / 46 |

O `aria-current` marca Ano (barra lateral e inferior) nas duas telas do Ano, Salas (barra lateral e faixa)
em Salas e Hoje no modo Volta; subtela marca o pai (MASTER §5.1).

## Contraste dos pares novos (WCAG 2.x, cores resolvidas dos tokens no navegador)

| Uso | Par | Dia | Noite |
|---|---|---|---|
| valor direto e caminho feito sobre a colina | `--fg` / `--surface-3` | 8,84 | 10,91 |
| rótulo da estação sobre o céu de verão | `--fg-muted` / `--aurora-wash` | 5,32 | 5,85 |
| rótulo da estação sobre o céu de outono (e texto da sala fechada) | `--fg-muted` / `--surface-2` | 5,67 | 7,10 |
| rótulo da estação sobre o céu de inverno | `--fg-muted` / `--surface-3` | 4,72 | 6,29 |
| rótulo da estação sobre o céu de primavera | `--fg-muted` / `--accent-wash` | 5,16 | 5,97 |
| caminho à frente (tracejado) sobre a colina | `--path-ahead` / `--surface-3` | 3,36 | 3,09 |
| linha de hoje sobre a superfície | `--aurora` / `--surface` | 4,72 | 7,07 |
| linha de hoje sobre o céu de primavera | `--aurora` / `--accent-wash` | 3,98 | 5,41 |
| bandeira e rótulo sobre o céu de outono | `--fg` / `--surface-2` | 10,62 | 12,32 |
| título da capa em placa | `--noite-100` / `--room-plate` | 9,50 | 14,82 |
| borda da porta do Reading Room | `--room-reading` / `--surface` | 4,00 | 6,93 |
| borda tracejada do Gaming Room (sala fechada) | `--room-gaming` / `--surface-2` | 4,35 | 7,40 |
| ponto ouro sobre a placa | `--room-reading-on-plate` / `--room-plate` | 4,87 | 7,59 |
| ponto plasma sobre a placa | `--room-gaming-on-plate` / `--room-plate` | 5,71 | 8,91 |
| contorno das capas pequenas (listas, cartaz) | `--border-strong` / `--surface-2` | 4,04 | 3,48 |
| nome da tarefa no chip de classe (dinheiro) | `--fg` / `--cat-vida-dinheiro-wash` | 9,74 | 11,11 |
| nome da tarefa no chip de classe (família) | `--fg` / `--cat-vida-familia-wash` | 9,14 | 12,11 |
| borda do chip de classe (saúde) | `--cat-vida-saude` / `--surface` | 3,69 | 5,69 |
| ícone da pílula Sala aberta | `--status-progress` / `--surface` | 6,32 | 7,40 |

Todos os textos acima de 4,5 e os não textos acima de 3; o menor é o tracejado do caminho à frente na
Noite (3,09), já no limite registrado pela V1b. O sol de hoje (`--aurora-soft`) é decorativo e leva o
anel de superfície; a posição é dada pela linha pontilhada em `--aurora`. As medidas foram feitas com
o `tokens.css` corrente, que já tinha a Noite corrigida pela C3c no momento da captura final.

## Pedidos a outros workers e ao MASTER

| Para quem | Pedido |
|---|---|
| C3 | tokens `--sky-verao|outono|inverno|primavera` (Dia e Noite) para o céu do Ano e dos cartões mensais; hoje uso washes e superfícies, e na Noite inverno e primavera se confundem |
| Design system | token de texto sobre placa (`--on-plate`) para a capa sem imagem; os protótipos usam `--noite-100` |
| MASTER | registrar os blocos `.headline`, `.next` (filete de 4 px em tinta) e o segmentado de visões do Ano; o caminho do ano como elemento-assinatura do Ano no lugar do "duas colunas, sem gráfico" do `.almanac` |
| Dono | confirmar se a altura da colina é a sobra do mês; se a Prateleira deve ser sugerida por contexto (livro terminado na semana) ou só escolhida; se "Doze coisas" de dezembro entra no mesmo cartão mensal |

## Como foi feito

Os quatro HTML foram gerados por um script Python a partir de um modelo de dados único (apêndice do
brief para outubro; janeiro a setembro iguais aos da V1b e da D1c) e da casca lida do `ui-kit.html`;
os ícones foram lidos de `assets/icons/` na hora, então a captura final usa os desenhos da I2c. O
script, o perfil do Chromium e o relatório de medidas ficaram numa pasta temporária apagada ao fim. Os
HTML são estáticos e completos; o único JavaScript é o do tema (copiado do kit, sem `paintColor`), a
propagação do tema nos links e a troca de visão do segmentado.

## Correções da revisão B5 (worker F1d, 24/10/2026)

Fonte: `docs/brand/08-revisao-telas-v2-b.md` (parte B) e `docs/design/dados-do-dia.md` (dados do
dia, que manda sobre as duas revisões). As quatro telas passaram para os blocos do kit da K2
(MASTER §5.2): `.page`, `.headline` com `__kicker`/`__title`/`__sub`, `.stage` com `__frame` e
`__foot`, `.next-step` com `__body`/`__title`/`__meta`/`__actions`, `.room-cover`, `.visually-hidden`
e a entrada `.enter` do kit. O CSS local ficou só com o apoio e o que é de cada tela; nenhuma
classe local redefine um bloco do kit (conferido por `grep` dos seletores locais contra o
`ui-kit.css`; sobram só regras de filho, como `.almanac__numbers .note` e `.table-view table`).
Os 24 PNG foram recapturados (1440 Dia e Noite, 1920, 1024, 768, 390) com o Chromium headless do
cache do Playwright, `prefers-reduced-motion: reduce`, primeiro quadro (900 px; 844 a 390).

### Achado → o que mudou

| # | Telas | O que mudou |
|---|---|---|
| **C1** | Ano, Prateleira, Volta | RPG: pílula **Sem prazo** e "2 de 5 jogos" nas três telas (como em Metas e na tabela de dados). Volta: "Fatura fecha em 4 dias" sem a fatura de setembro; em Dinheiro, uma linha só "Outubro · Importado, 4 para revisar" (o mesmo estado do Ano e do Mês) e a fatura do cartão com os dados do dia (fecha 28/10, vence 05/11, R$ 4.312,80). A linha de apoio da manchete do Volta perdeu "1 fatura para importar" |
| **I1** | as 4 | `.headline` do kit (rótulo com `<b>Ano</b>`, `headline__long`/`__short` para a data, `h1.headline__title--long`, `headline__sub`), `.stage` + `.stage__frame` + `.stage__foot`, `.next-step`, `.visually-hidden`. Apagados os `.page`, `.headline*`, `.hero*`, `.next*`, `.sr` e o `@keyframes enter` locais. A capa do almanaque deixou de se chamar `.cover` (agora `.capa__art`), e a placa da capa em Salas virou `.room-cover--plate` |
| **I4** | Ano, Prateleira | Manchete "Faltam 68 dias: 19 livros e R$ 7.200 guardados." (a primeira opção da revisão); linha de apoio "Sobra do ano R$ 24.731 · 1 meta atrás do ritmo". A lista Metas das duas telas tem as 5 ativas na ordem de atenção: japonês (Atrás do ritmo por 3 aulas, 12 de 30 aulas, até 31/03/2027, como em `metas.html`), livros, Japão, RPG (Sem prazo), Kurosawa (Sem prazo) |
| **I5** | Ano | "2026" e a frase na mesma linha da ilustração (120 px a 1440, à direita); gráfico de 220 px logo abaixo. Os 6 números ficam à vista a partir de 768 como `<div>` normais; abaixo de 720, os 3 últimos abrem por um botão `aria-expanded` ("Mais 3 números do ano"), não mais um `<details>` com `display: contents`. Os cartões mensais ficaram só com estado e sobra; livros, horas de jogo e marco foram para "Ver em tabela" (duas colunas novas). O segmentado saiu de cima do palco e foi para o `.stage__foot`, ao lado da legenda. Próximo passo a 1440: cartão a 820 px, botão de 852 a 884 (antes 885); a 1920, 855; a 390, 824 |
| **I6** | Ano | Bandeiras vizinhas: "Última parcela do sofá" passou a ter o rótulo à esquerda (`--end`), então não cruza "Reserva de R$ 10.000"; "Violão pausado" ficou só com o ícone (`land__flag--iconly`), com o nome na dica (`title`), no texto oculto e na tabela |
| **I7** | Ano, Prateleira | A 390 o segmentado é uma linha de 4 (ícone em cima, nome embaixo, 44 px cada), no pé do palco; o gráfico foi de 150 para 200 px; a legenda do palco some no celular (N1 4.2) |
| **I8** | Ano | O nome de cada mês passado em "Mês a mês" é link para `mes-calendario.html` (o protótipo só tem o calendário de outubro; no app, o mês certo). "Dias" e "Dinheiro" continuam nos protótipos da V1b, agora como links com o selo "protótipo" (M6) |
| **I9** | Ano | "sobrou R$ 1.098" e "sobrou R$ 3.390" → "R$ 1.098" e "R$ 3.390" (a legenda já diz "altura da colina: sobra do mês") |
| **I10** | as 4 | `summary` dos recolhidos e os links soltos com `min-height: var(--target-min)` (44 px até 719); o título de lista em Salas ("Clássicos do Kurosawa") idem; o nome do mês nos cartões do Ano idem. O script de medida não achou alvo abaixo do mínimo nas 24 combinações |
| **I11** | as 4 | Todo `summary` (Ver em tabela, Marcos em lista, Como calculamos) com o chevron `i-chevron` de 16 px, que gira 90° quando aberto dentro de `prefers-reduced-motion: no-preference`. Regra local (`details.fold > summary`), pedida ao kit |
| **I12** | Prateleira | Até 1399 px (N1 4.3: 1024 igual ao 768) a prateleira abre com ago, set e out e o botão "Ver o ano inteiro" (`aria-expanded`) mostra os 12 em 4 colunas; a 390, 3 colunas. Lombadas, capas de jogo, cartazes e cartão-postal ficaram sem título visível: o título está na dica, no texto oculto e em "Marcos em lista". A legenda de cada mês ficou só com a contagem. Próximo passo: 884 px a 1440 (antes 880, mas agora com o botão no quadro), 761 a 1024, 766 a 768 e 805 a 390 (antes 1565) |
| **I13** | Volta | Palco `stage__frame--art`: a janela aberta é a arte de fundo (contida à direita, bruma do kit) e, por cima, uma etiqueta da superfície com o título, os 6 chips e três números com rótulo de até 3 palavras: "4 dias · fatura fecha", "72% · força da caminhada", "62% · Grande Sertão". "Dias sem registro não contam contra" foi para a dica (`title`) e o texto oculto do hábito. No celular a ilustração fica em cima (120 px) e a etiqueta embaixo. Contexto do próximo passo cortado para 14 palavras |
| M1 | Ano, Prateleira, Salas | `a.button { text-decoration: none }` local; regra pedida ao kit |
| M2 | as 4 | `.headline__kicker` do kit com o ritual em `<b>` e a data em `headline__long`/`headline__short` |
| M4 | Prateleira | "2 · 69 h nos dois, medidas pela sala" |
| M5 | Ano | Total da tabela R$ 24.731,25 (R$ 24.731 na manchete e nos números) |
| M6 | Ano, Prateleira | Segmentado como `<nav class="segmented views">` de links com `aria-current="page"` na visão aberta (`.views .segmented__option[aria-current="page"]` local, pedido ao kit); o JS que navegava pelo `data-href` saiu |
| M9 | Ano, Prateleira | Céu do gráfico e dos cartões mensais com `--sky-verao/outono/inverno/primavera` (já existiam no `tokens.css`); na Noite as quatro estações se distinguem. Miniatura "jogo zerado" com contorno interno `--border-strong` |
| M10 | Prateleira | "29 marcos: 19 livros, 4 filmes, 2 jogos." (7 palavras) |
| M11 | as 4 | Linhas de apoio com " · " no texto, não só no CSS |
| M12 | Ano, Prateleira | Ícone e nome nas listas Metas e Hábitos com `gap: var(--space-2)` |
| M15 | Salas | Títulos das listas e estados nunca abaixo de `--step--1` (12,8 px; 13 no celular). A placa com "tom de material da obra" **não** foi feita: o MASTER §5.2 manda capa por `.room-cover` (imagem ou placa `--room-plate`), "nada de capa falsa pintada"; a capa pintada com título e primitivo `--noite-100` saiu. Quando houver capa real, a cor vem dela |

Mudanças de desenho que não eram achados, para registro: o segmentado de visões do Ano e da
Prateleira desceu para o pé do palco (é o controle do protagonista e deixa manchete → palco → próximo
passo sem nada no meio); a nota do modo Prateleira virou "modo Prateleira" no rótulo da manchete e a
frase "Sugerido porque Ensaio sobre a Cegueira terminou em 18/10. Voltar ao caminho" no pé do palco;
em Salas a descrição "filmes, séries e cursos ficam no próprio TomorrowPath" saiu (orçamento de prosa)
e a seção Listas deixou de animar (o apoio não anima, MASTER §5.2 regra 6); no Volta o rótulo da
manchete diz "modo Volta · última abertura em 18/10" (dado da tabela do dia). Os `11px` dos meses e
estações do gráfico a 390 viraram `--step--1`.

### Conferência (24 combinações: 4 telas × 1440 Dia e Noite, 1920, 1024, 768, 390)

| Medida | Resultado |
|---|---|
| Rolagem horizontal, erro de console, requisição fora de `127.0.0.1`, resposta ≥ 400, `<use>` sem símbolo | 0 em todas |
| Um `h1` e um primário por tela | sim (Salas 0, as portas) |
| Próximo passo no primeiro quadro (topo do botão) | Ano 852 / 855 / 864 / 821 / 824 (1440 / 1920 / 1024 / 768 / 390); Prateleira 884 / 884 / 761 / 766 / 805; Volta 607 / 667 / 589 / 612 / 811 |
| Alvos abaixo de 44 px (390) ou 32 px (desktop) em link, botão e `summary` do `main` | nenhum |
| Palavras visíveis no `main` (total / 1º quadro a 1440 · a 390), contando rótulos de dado | Ano 383 / 122 · 74 · Prateleira 291 / 142 · 89 · Salas 239 / 104 · 78 · Volta 176 / 161 · 94 |
| Prosa estimada no 1º quadro a 1440 (sem chips, números, pílulas e legendas) | Ano ~30 · Prateleira ~36 · Salas ~30 · Volta ~45 |

O total de palavras do Ano caiu de 442 para 383 e o da Prateleira de 532 para 291; o que resta é em
grande parte rótulo de dado (meses, números, pílulas). No Volta o primeiro quadro a 1440 já mostra
"O dia de hoje" e "Dinheiro" (o cartão termina em 670 px), por isso a contagem bruta é alta.

### O que fica para outros

| Para quem | Pedido |
|---|---|
| `dados-do-dia.md` (coordenador) | faltam linhas que estas telas usam: meta "Terminar o curso de japonês" (12 de 30 aulas, até 31/03/2027, Atrás do ritmo por 3 aulas; vem de `metas.html`); as 3 tarefas a mais do modo Volta (Marcar dentista, Revisar a proposta, Ligar para a tia); Reading Room "última consulta hoje às 08:12"; "Ensaio sobre a Cegueira terminou em 18/10" (gatilho da Prateleira); os marcos do ano (última parcela do sofá 05/03, reserva de R$ 10.000 em 28/03, Salvador 10 a 15/07, Final Fantasy VI zerado em agosto). O brief F1 limita a edição às telas, por isso não escrevi lá |
| Kit (K2/K3) | `a.button { text-decoration: none }`; marcador de `summary` (chevron que gira) para todo recolhido; segmentado de links com `aria-current="page"` (as visões do Ano são páginas, não estado); a grade das listas Metas/Hábitos com ícone + nome + pílula, que Ano e Prateleira repetem |
| V1b / F1 seguinte | "Dias" e "Dinheiro" ainda abrem os protótipos da V1b fora da casca (selo "protótipo" até serem refeitos) |
