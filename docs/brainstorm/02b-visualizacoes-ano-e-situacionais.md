# 02b — Visualizações do Ano e modos situacionais

Worker V1b, 2026-10-24 (iteração 2). Base: `docs/brand/01-decisao-de-direcao.md` §10, o brief
`docs/orquestracao/briefs/v1b-visualizacoes-ano.md`, o draft atual `docs/design/drafts/ano.html`
e a crítica `critica-d1c.md` §4, a referência `docs/research/07-referencias-de-ux.md` §4 e §6, o
banco de ideias `01-banco-de-ideias.md` §5 (A-01 a A-12) e §14, os tokens novos da C3
(`--cat-*`, `--aurora-*`, `--heat-*`) e os ícones novos da I2 (`assets/icons/categoria-*`,
`calendario-*`, `modo-*`). Skills: `superpowers:brainstorming` (pensar largo, decidir sozinho e
registrar; os protótipos são os spikes), `dataviz` (forma antes da cor; validador rodado) e
`frontend-design`.

## Resumo

1. **24 ideias** para o Ano (seção 1); 5 viraram protótipo, 7 viraram apoio ou modo dentro de um
   protótipo, 12 ficaram com veredito e motivo.
2. **Recomendação: o Ano padrão é o Almanaque v2 com o caminho do ano** (`ano-almanaque.html`):
   manchete, a paisagem das estações como protagonista, um próximo passo, números com unidade
   honesta e os 12 meses em miniatura. É a única das cinco que fala a língua da marca (caminho,
   horizonte, sol) e que se lê em três segundos.
3. **Três alternativas viram visões dentro do Ano**, escolhidas por um segmentado acima do
   protagonista: **Dias** (mapa de calor por camada), **Dinheiro** (rio de categorias com
   2026 × 2025) e **Prateleira** (marcos com capas). O **Relógio** fica como visão de dezembro e
   capa do almanaque: é bonito, mas barra radial compara pior que barra reta.
4. **9 modos situacionais** propostos (seção 3) com gatilho e saída; 3 prototipados: **volta
   depois de dias sem abrir**, **fim de ano** e **mês pesado**.
5. **Para a C3:** a paleta categórica passa no Dia e **reprova na Noite** (5 tintas acima da faixa
   de luminosidade e `--ceu-400` abaixo do croma); o passo 1 das escalas de intensidade empata com
   "sem registro"; faltam tokens de céu por estação. **Para a I2:** ícones de filme, de livro
   terminado, de exportar e das quatro visões do Ano (seção 5).
6. Tudo capturado em Dia e Noite, 1440 e 390, sem erro de console e **sem overflow horizontal em
   390, 768, 1024, 1440 e 1920** (medido). Contrastes novos na seção 7.

## Arquivos entregues

Todos em `docs/design/visualizacoes/`. Cada HTML gera quatro PNG: `nome.png` (1440, Dia),
`nome-noite.png`, `nome-celular.png` (390, Dia), `nome-celular-noite.png`.

| Arquivo | O quê | Ritual na casca |
|---|---|---|
| `ano-almanaque.html` | Almanaque v2: o caminho do ano (proposta de Ano padrão) | Ano |
| `ano-calor.html` | Mapa de calor de 365 dias por camada (Tudo, Gastos, Agenda, Feito, Hábitos) | Ano |
| `ano-radial.html` | O relógio do ano: 12 fatias, sobra por mês, anel de horas de hobby, estações e o sol de hoje | Ano |
| `ano-rio.html` | Rio de categorias (área empilhada, 10 categorias × 10 meses) e 2026 × 2025 | Ano |
| `ano-marcos.html` | A prateleira do ano: marcos com capas de livros, jogos, filmes, viagem e parcelas | Ano |
| `modo-volta.html` | Modo situacional: Hoje depois de dias sem abrir | Hoje |
| `modo-fim-de-ano.html` | Modo situacional: o Ano em dezembro (doze coisas, cabe?, o que continua) | Ano |
| `modo-mes-pesado.html` | Modo situacional: o Mês quando categoria passou do limite, fatura perto e parcelas | Mês |

Formato: casca única do kit (`.app-nav`, `.area-strip`, `.bottom-nav`), CSS do design system por
caminho relativo, tema por `?theme=dark`, sem CDN, sem imagem remota, JavaScript só para o tema e
para a troca de camada do mapa de calor. Só `var(--token)`; os únicos valores crus são posições e
tamanhos vindos de dado (`--w`, `--d`, `--m`, `--dm`, `--h`, `--v`, `--l`, `--a`, `--b`).

---

## 1. Divergir: 24 ideias para o Ano

A pergunta do ritual: **"Como foi o ano até aqui, e o que ainda cabe nele?"** (em dezembro:
"como foi, e o que levo para o próximo?"). Forma escolhida pelo trabalho do dado, antes da cor
(`dataviz`, `choosing-a-form.md`).

| # | Ideia | O que mostra | Forma (dataviz) | Veredito |
|---|---|---|---|---|
| 1 | **O caminho do ano** (paisagem das estações) | colinas = o que sobrou no mês; o caminho da marca corre pelo alto até hoje; o céu muda com a estação; bandeiras nos marcos; o sol é hoje | série única (sobra) + anotações; emphasis, não categórica | **protótipo A**, proposta de padrão |
| 2 | **Mapa de calor de 365 dias por camada** | um quadrado por dia; cor escurece com gasto, compromissos, feitos ou hábitos; camada ligável | heatmap sequencial, um matiz por camada | **protótipo B** |
| 3 | **Ano em pixels** (12 linhas × 31 colunas) | a mesma grade do item 2, por mês e dia do mês | heatmap | virou a forma do B abaixo de 1280 px e no celular: mesma marcação, só muda a posição |
| 4 | **Relógio do ano** (radial) | janeiro no alto; fatia = mês; barra radial = sobra; anel = horas de hobby; aro = estações; sol = hoje | radial de série única + anel sequencial | **protótipo C**; vira visão de dezembro e capa |
| 5 | **Rio de categorias** | área empilhada das 10 categorias de gasto, janeiro a outubro | stacked area categórica (`--cat-*` em ordem fixa) | **protótipo D** |
| 6 | **Prateleira do ano** (linha do tempo de marcos com capas) | cada coisa terminada fica na prateleira do mês: lombadas, capas, cartazes, cartão-postal, parcela, bandeira | não é gráfico: é conteúdo com cor (regra-mãe das salas) | **protótipo E** |
| 7 | Almanaque editorial v2 | manchete, números grandes com unidade honesta e origem, próximo passo | stat tiles (o número é a figura) | base do A; os números ficam |
| 8 | 12 meses em miniatura | um cartão por mês: estado, sobra, livros, horas, um destaque; céu da estação | small multiples de texto | apoio do A |
| 9 | Cartão-postal por mês | um cartão com céu, colina e uma coisa do mês | small multiples editoriais | virou "Doze coisas de 2026" no modo fim de ano |
| 10 | O ano em números grandes | seis fatos, um por cartão, sem ranking (R5 4.4) | stat tiles | apoio do A e capa do fim de ano |
| 11 | Comparação com o ano anterior | 2026 × 2025 por categoria, mesmo período | dumbbell (antes → depois), 1 matiz, 2 tons | apoio do D |
| 12 | Ondas de hábitos | força mês a mês de cada hábito | sparklines, small multiples | não prototipado; dado existe (F-28); entra no Ano como apoio quando houver 3+ hábitos |
| 13 | Balança do plano | planejado × real por mês, divergente | diverging bar | **descartado**: pede orçamento mensal, que o banco de ideias tirou (Z, "sem orçamento total") |
| 14 | O ano em horas | para onde foi a atenção: leitura, jogo, reunião, hobby | stacked column, 3–4 séries | não prototipado; seria a segunda camada do rio ("Tempo"); fica para quando a agenda estiver conectada |
| 15 | Mapa semana × hora | quando o ano aconteceu (dia da semana × hora) | heatmap 7 × 24 | não prototipado; o apoio do B (média por dia da semana) cobre a metade útil; a hora fica para V1 |
| 16 | Régua das metas | os percursos das metas lado a lado numa régua de 12 meses | gantt | **descartado** no Ano: é a tela Metas; duplicaria o percurso |
| 17 | Calendário do que vem | parcelas e vencimentos dos próximos meses (future log) | colunas de série única | virou apoio do modo mês pesado ("Parcelas até março") |
| 18 | Sobra mês a mês anotada | um gráfico, uma série, três rótulos | column chart | absorvido pelo caminho (as colinas são isso) |
| 19 | Doze coisas de 2026 | um destaque por mês, proposto pelo app e editado pelo dono (A-10) | cartões editáveis | modo fim de ano |
| 20 | Carregar o ano anterior | continuar, virar nova, deixar de lado (A-07) | lista com três ações | modo fim de ano |
| 21 | O plano de 2027 cabe? | R$ e horas pedidas pelas metas × sobra prevista (A-06) | frase com números | próximo passo do modo fim de ano |
| 22 | Almanaque exportável | HTML e Markdown com os dados dentro (A-11) | ação | botão secundário no fim de ano |
| 23 | Dois anos em linhas | 2026 × 2025 em texto (A-08) | tabela | **descartado** em favor do dumbbell (11), que mostra o mesmo em menos espaço |
| 24 | Ano em pixels de humor | um quadrado por dia com a nota do dia | heatmap | **descartado**: nota do dia é placar (R5 §7, "não copiar") |

Regras que valeram para todas: um eixo; série única em `--data-1`, nunca no acento; cor
categórica sempre com ícone e nome; status com ícone e texto; dinheiro sem verde/vermelho; texto
nunca na cor da série; legenda para 2+ séries e tabela equivalente para todo gráfico; dica no
hover e no foco; tudo dentro de `prefers-reduced-motion`.

---

## 2. Os cinco protótipos do Ano

Dados: outubro é o apêndice do brief; janeiro a setembro são inventados (seção 6). A data é
sábado, 24 de outubro de 2026; faltam 68 dias.

### A. `ano-almanaque.html`: o caminho do ano (proposta de padrão)

- **Pergunta:** como foi o ano até aqui, e o que ainda cabe?
- **Manchete:** "Faltam 68 dias de 2026, e o ano está no ritmo: 19 de 24 livros, R$ 7.200
  guardados para o Japão." Apoio: "Sobraram R$ 24.731 até agora. O mês mais folgado foi julho,
  mesmo com Salvador; o mais apertado, abril."
- **Protagonista:** SVG de 1200 × 340. Céu em quatro faixas (verão, outono, inverno, primavera,
  pelas datas de 2026). O chão é uma curva por mês cuja altura é a sobra (entradas − saídas); o
  caminho (`--path-done`) corre pela crista até hoje e segue tracejado (`--path-ahead`) por
  novembro e dezembro, como o percurso das Metas. O sol de hoje (`--aurora-soft` com anel de
  superfície) e uma linha pontilhada em `--aurora` marcam 24/10. Cinco bandeiras (`marco.svg`)
  com rótulo em duas alturas. Três rótulos diretos, dentro da colina: julho (maior), abril (menor)
  e outubro (até agora).
- **Próximo passo:** "Outubro está importado, com 4 lançamentos para revisar." → [Revisar os 4
  de outubro].
- **Apoio:** "O ano em números" (seis, com origem: estimadas pelo Reading Room, medidas pelo
  Gaming Room); "Mês a mês" em 12 cartões com o céu da estação e o meio sol; Metas e Hábitos.
- **O que funciona:** a marca inteira está na tela sem logotipo (caminho, horizonte, sol);
  dá para ler em três segundos onde o ano está, o que sobrou e o que marcou; os meses futuros
  têm forma (tracejado, cartões esmaecidos) em vez de vazio.
- **O que ainda falha:** no celular a paisagem rola na horizontal (760 px mínimos para o texto
  do SVG não cair abaixo de 80%); a implementação deve ter uma variante vertical ("rolo", meses
  de cima para baixo) com a mesma marcação. A sobra como altura precisa ser confirmada pelo dono
  (alternativa: saídas, ou horas livres). O rótulo "sobrou" em cada cartão usa o termo de
  `02-voz-e-tom.md` ("Sobra") no passado; conferir com a B2a.
- **Iteração registrada:** 1 → 2: os rótulos das bandeiras colidiam ("Final Fantasy VI" sobre
  "violão pausado") e o rótulo de abril cruzava o caminho; as bandeiras passaram a duas alturas
  (40 e 66 px) e os valores foram para dentro da colina. As notas dos números ficavam em uma
  linha só por um `white-space: nowrap` herdado; corrigido para só o valor.

### B. `ano-calor.html`: os dias de 2026

- **Pergunta:** quando o ano foi cheio, e quando foi caro?
- **Manchete:** "Os dias mais cheios de 2026 foram as terças de março; os mais caros, os
  sábados." Apoio: "Fora o dia 10, que é o do aluguel." A frase é verdadeira nos dados gerados
  (média por dia da semana calculada, não escrita à mão).
- **Protagonista:** grade de 365 células. **Uma marcação só, duas posições:** cada célula leva
  `--w`/`--d` (semana, dia da semana) e `--m`/`--dm` (mês, dia do mês). A 1280 px ou mais, o CSS
  coloca por semana (53 colunas × 7 linhas, 14 px); abaixo, por mês (12 linhas × 31 colunas,
  16 px; 7 px no celular). Camadas por `data-layer` no contêiner (a única interação com
  JavaScript da tela): Tudo e as três camadas neutras usam `--heat-verde-1..5`; Gastos usa
  `--heat-aurora-1..5`. Nível por quantil dos dias registrados. "Sem registro" é um ponto, não um
  preenchimento; "ainda não chegou" é contorno; hoje leva o anel do acento. Cada célula tem
  `title` com data e os quatro valores; a tabela por mês carrega os números para quem não passa o
  mouse.
- **Próximo passo:** os três dias mais caros fora o aluguel → [Abrir 10 de outubro no Mês].
- **Apoio:** média de compromissos e de gasto por dia da semana (duas barras de série única, com
  o máximo em tinta).
- **O que funciona:** a troca de camada responde à pergunta do dono ("em quais dias houve mais
  eventos, gastos e coisas feitas"); a legenda tem cinco passos, sem registro, futuro e hoje.
- **O que ainda falha:** as 365 células não recebem foco (seriam 365 paradas de Tab); a tabela
  cobre, mas o equivalente por dia só existe no `title`. Os marcos (fatura fecha, salário) ficam
  para o calendário do mês (V1a); no ano, poluem. O passo 1 das escalas fica a 1,2:1 do fundo:
  pedido à C3 (seção 5); por ora, contorno no passo 1.
- **Iteração registrada:** 1 → 2: a grade de semanas (16 px) estourava 390 e 1024 px; passou a
  14 px e a trocar para a grade de meses abaixo de 1280. 2 → 3: "sem registro" empatava com o
  passo 1; virou ponto.

### C. `ano-radial.html`: o relógio do ano

- **Pergunta:** o ano tem ritmo? Onde estamos nele?
- **Manchete:** "O ano tem um ritmo: julho e fevereiro foram os meses de mais sobra; abril, o
  mais apertado."
- **Protagonista:** SVG de 680 × 680. Doze fatias, janeiro no alto, sentido horário. Barra
  radial da sobra em `--data-1` com vão de superfície de 2 px; grade hairline em 1, 2 e 3 mil;
  anel interno de horas de leitura e jogo em `--heat-verde-1..5`; aro das estações em
  `--border-strong` com rótulo; marcos como pontos; o sol de hoje no aro com linha pontilhada até
  o centro. Cada mês é um `<g tabindex="0">` com dica no centro (hover e foco; o "2026" do centro
  some enquanto a dica aparece). Tabela com sobra, leitura, jogo e livros.
- **Próximo passo:** o mesmo do A.
- **O que funciona:** é a visão mais "imagem" das cinco e a que mais parece capa; o sol no aro diz
  "faltam 68 dias" sem número.
- **O que ainda falha:** barra radial exagera as fatias de fora e encolhe as de dentro; julho
  parece maior do que é. Rótulos diretos só em três meses, o resto na dica. No celular o texto
  fica no limite (12 px). É por isso que não é o padrão.
- **Iteração registrada:** 1 → 2: os rótulos da grade ("2 mil", "3 mil") invadiam a barra de
  janeiro; foram para a esquerda do topo.

### D. `ano-rio.html`: para onde foi o dinheiro

- **Pergunta:** para onde foi o dinheiro, e o que mudou?
- **Manchete:** "Moradia é um terço de tudo; Restaurantes quase dobrou desde janeiro e passou do
  limite em outubro."
- **Protagonista:** área empilhada de 1000 × 400, 10 categorias × 10 meses, maior embaixo.
  Preenchimento `var(--cat-<alias>)` com traço de 2 px na cor da superfície entre as faixas (o vão,
  não uma borda). Legenda com amostra, ícone (`categoria-*.svg`) e nome, da maior para a menor.
  Rótulos diretos só nas quatro faixas maiores, no fim de outubro, com linha-guia. Um `<g>`
  focável por mês com dica (total e as três maiores). Tabela 10 × 10 com total.
- **Próximo passo:** "Restaurantes passou do limite: R$ 812,40 de R$ 600,00 (R$ 212,40 a
  mais)." → [Ver lançamentos de Restaurantes].
- **Apoio:** 2026 × 2025 de janeiro a outubro (2025 inteiro ajustado para dez meses), um
  dumbbell por categoria: círculo vazado é 2025, cheio é 2026, diferença em texto com sinal.
- **O que funciona:** a cor categórica da C3 aguenta 10 faixas vizinhas (pares adjacentes
  passam no Dia); o crescimento de Restaurantes aparece a olho nu; a comparação com 2025 não
  precisa de segunda cor.
- **O que ainda falha:** área empilhada mente um pouco nas faixas do meio (a largura é lida em
  diagonal); por isso os rótulos e a dica. No celular o SVG rola na horizontal (640 px mínimos).
  Dez faixas é o teto: a 11ª categoria vira "Outras".
- **Iteração registrada:** 1 → 2: "Casa e manutenção" cortava na borda direita (margem passou de
  70 para 150 px); o dumbbell em SVG ficava minúsculo (viewBox com proporção fixa) e virou HTML
  com `--a`/`--b` em porcentagem. 2 → 3: no celular a diferença caía para a linha de baixo;
  fixada na primeira linha.

### E. `ano-marcos.html`: a prateleira do ano

- **Pergunta:** o que terminei este ano?
- **Manchete:** "2026 em 29 marcos: 19 livros, 2 RPGs zerados, 4 filmes do Kurosawa, uma viagem
  e a última parcela do sofá."
- **Protagonista:** doze prateleiras (lista ordenada), uma por mês, com os itens em pé sobre a
  linha da prateleira, em ordem de data. Capas em CSS, sem imagem: lombada (altura por páginas,
  título vertical, ponto `--room-reading`), capa de jogo (placa `--room-plate` com ponto
  `--room-gaming-on-plate`), cartaz de filme, cartão-postal (céu `--aurora-wash`, meio sol),
  ícones de parcela, marco e pausa. Legenda por extenso embaixo; `title` em cada item com data e
  origem ("41 h medidas pelo Gaming Room"). A prateleira muda de 12 para 6 e 3 colunas.
- **Próximo passo:** "Grande Sertão: Veredas está em 62%, e Silksong em 18 h." → [Abrir o Reading
  Room] (o que terminar entra sozinho, pelas salas).
- **Apoio:** contagem do ano (6 números) e Metas e Hábitos.
- **O que funciona:** é a tela que mais "conta a narrativa" com imagem e menos texto, como o dono
  pediu; o conteúdo dá a cor; as regras de sala (cor só no ponto, nome escrito) continuam valendo.
- **O que ainda falha:** com capas reais a prateleira fica melhor e mais pesada; precisa do
  fallback de placa (invariante 15). Os títulos verticais cortam com reticências em 16 px de
  largura; a dica carrega o nome inteiro. Filme não tem ícone próprio (seção 5).
- **Iteração registrada:** 1 → 2: os itens flutuavam no alto da célula quando quebravam linha
  (`align-content` faltando); capas e marcas encolheram (38 × 50 e 24 px) e o vão foi a 2 px.

---

## 3. Modos situacionais

Um modo é uma visão que não é padrão: aparece quando o contexto manda (gatilho) ou quando o dono
escolhe, e some sozinho. Regra: o modo **muda a manchete, o protagonista e o próximo passo**; a
casca, o ritual e os dados são os mesmos. Nunca bloqueia a tela normal (R5 1.3, 6.5: cartão
opcional, não etapa obrigatória).

| Modo | Ritual | Gatilho (sugerido pelo contexto) | O que muda | Como sai | Ícone (I2) |
|---|---|---|---|---|---|
| **Volta depois de dias sem abrir** | Hoje | último uso há mais de N dias (N em Ajustes; padrão 5) | manchete é a data; protagonista é "Enquanto o app ficou fechado" com a ilustração 05; próximo passo com duas saídas: [Começar só com hoje] [Revisar as 6]; nunca diz quantos dias | ao escolher uma saída | falta: "volta" (janela aberta) |
| **Fim de ano** | Ano | de 1º a 31 de dezembro, ou quando o dono abre "Fechar o ano" | protagonista: "Doze coisas de 2026" (editável); próximo passo: "as metas de 2027 pedem R$ X e Y h: cabe"; apoio: o que continua, vira novo ou fica | em 1º de janeiro, ou ao planejar o ano | falta: "fim de ano" (volume fechando) |
| **Mês pesado** | Mês | uma categoria passou do limite, ou a fatura prevista passa de 40% das entradas, ou parcelas futuras somam mais que um mês de sobra | protagonista: "Onde o mês pesa" (barras por categoria contra o limite); próximo passo: ver lançamentos / ajustar o limite; apoio: o que ainda vem, parcelas até março, para aliviar | ao fechar o mês, ou quando a condição deixa de valer | `modo-mes-pesado.svg` |
| Modo viagem (X-10) | Hoje e Mês | o dono informa as datas | pausa hábitos e ritmo sem perder força; cria a categoria "Viagem: Salvador" ligada à meta; o Hoje mostra o orçamento do dia da viagem e a agenda fica livre; o Mês separa "a viagem" do resto | na data de volta | `modo-viagem.svg` |
| Domingo de revisão | Semana | domingo (ou o dia escolhido) e revisão da semana ainda não feita | três passos de Semana viram a tela inteira: rever → levar o que ficou → planejar; versão curta de 5 min como primeira opção (R5 4.1–4.3) | ao terminar ou pular a revisão | `modo-revisao-domingo.svg` |
| Meta perto do prazo | Metas e Hoje | faltam menos de 15% do prazo, ou o ritmo pede mais de 2× a média | protagonista: o percurso da meta com "para chegar em dezembro, seriam cerca de 6 h por semana"; três saídas honestas: [Manter] [Mudar a meta] [Tirar o prazo] (texto fixado em `02-voz-e-tom.md`) | na data, ou ao escolher | falta: "prazo perto" |
| Fatura fecha em 3 dias | Mês e Hoje | 3 dias antes da data de fechamento do cartão | o que já está na fatura, parcelas antigas, o que ainda cai; "ver se cabe" para a próxima compra | ao importar a fatura | `calendario-fatura-fecha.svg` |
| Noite livre | Hoje (encerramento) | depois das 19h, sem compromisso até dormir, sobra acima de 1 h 30 | puxa o que está aberto nas salas (o livro em 62%, Silksong) e os filmes da lista; nada de tarefa | ao encerrar o dia | `encerramento-do-dia.svg` |
| Semana de pausa | Semana e Hoje | o dono liga ("preciso de uma semana") | hábitos e ritmos pausados de uma vez, com data de volta; o Hoje só mostra agenda e o essencial; sem força caindo | na data de volta | `pausar.svg` |

### Os três prototipados

**`modo-volta.html`** (Hoje). Manchete: "Hoje, sábado, 24 de outubro." Linha: "Ficaram 6 tarefas
de dias anteriores e uma fatura para importar. Nada se perdeu, e a força dos hábitos não caiu."
Protagonista: a ilustração 05 com quatro fatos neutros (tarefas abertas, fatura fecha em 4 dias,
caminhada a 72% "os dias sem registro não contam contra", o livro no Reading Room). Dois botões,
um primário: [Começar só com hoje] [Revisar as 6], com a explicação do que o primeiro faz
("leva as 6 para Deixadas de lado, com a data"). Apoio: os três números do dia e a agenda; o
dinheiro com a fatura de setembro "Para importar". Não há contagem de dias em lugar nenhum
(R5 6.3, 6.4, 6.7; voz §2 "Volta depois de dias sem abrir").

**`modo-fim-de-ano.html`** (Ano, cenário de 18 de dezembro de 2026). Manchete: "2026 fecha em 13
dias: doze coisas para guardar, e um plano para 2027 que cabe." Protagonista: doze cartões, um
por mês, com céu da estação, colina da sobra e meio sol; cada um com a coisa do mês e um fato, e
um botão "Trocar" (A-10). Próximo passo: "As metas de 2027 pedem R$ 16.800 e cerca de 310 h.
Cabe." → [Planejar 2027] [Exportar o almanaque]. Apoio: "O que continua, o que vira novo, o que
fica" com as três ações por meta (A-07) e os números finais do ano. Novembro e dezembro são
inventados para o cenário (seção 6).

**`modo-mes-pesado.html`** (Mês). Manchete: "Outubro está pesado: Restaurantes passou do limite,
a fatura fecha em 4 dias e ainda vêm R$ 2.940 de parcelas." Protagonista: dez barras horizontais
na cor da categoria (ícone + nome), com marcador de limite em tinta e o que passou do limite em
hachura de superfície com contorno de tinta, além de ícone de atenção e a palavra "passou"
(nunca só cor). Próximo passo: o texto fixado da voz ("Restaurantes passou do limite: R$ 812,40
de R$ 600,00 (R$ 212,40 a mais).") → [Ver lançamentos de Restaurantes] [Ajustar o limite]. Apoio:
"O que ainda vem" (fatura fecha, IPVA, vencimento, salário, com os ícones `calendario-*`),
"Parcelas até março" (cinco colunas de série única) e "Para aliviar" (três frases com número, sem
culpa).

---

## 4. Convergir: o que vira o quê

| Decisão | Recomendação | Por quê |
|---|---|---|
| **Ano padrão** | **A, o caminho do ano** (`ano-almanaque.html`) | única que junta marca, narrativa (manchete → protagonista → próximo passo) e dado honesto; funciona de janeiro a dezembro (tracejado e cartões vazios dão forma ao futuro); substitui o almanaque da D1c sem perder os números |
| **Visões alternativas do Ano** (segmentado acima do protagonista: Caminho · Dias · Dinheiro · Prateleira) | **B** (Dias), **D** (Dinheiro), **E** (Prateleira) | cada uma responde a uma pergunta diferente; nenhuma substitui as outras; o segmentado já existe no kit (`.segmented`) e a troca não mexe na manchete da tela, só no bloco protagonista e na legenda |
| **Relógio (C)** | visão do **modo fim de ano** e arte da **capa do almanaque** impresso (A-01) | é a mais bonita e a menos precisa; em dezembro o círculo fecha e a imprecisão importa menos que a memória |
| **Mês a mês em miniatura** | fica no A como apoio; em dezembro vira "Doze coisas" | o mesmo cartão com mais uma linha editável |
| **Modos** | os três prototipados entram no MVP (volta e mês pesado) e na V1 (fim de ano); viagem e domingo de revisão na V1; os outros depois | volta e mês pesado dependem só de dados que o MVP já guarda; fim de ano precisa do ano inteiro registrado |
| **Gatilho × escolha** | todo modo tem os dois: o contexto sugere (um cartão discreto, "Outubro está pesado; ver por quê"), o dono liga e desliga; nunca entra sozinho sem aviso | R5 6.5: caminho opinativo sem etapa obrigatória; invariante do MASTER: o chrome fica quieto |
| **O que fica para o dono** | (1) a altura da colina é sobra, saídas ou horas livres? (2) o Relógio continua? (3) "Doze coisas" é editável ou só gerado? (4) N dias para o modo volta | mudam o que se constrói |

Responsivo (larguras de referência da decisão §10), para o Ano padrão e as visões:

| Largura | Caminho (A) | Dias (B) | Relógio (C) | Dinheiro (D) | Prateleira (E) |
|---|---|---|---|---|---|
| 390 | manchete; SVG rola na horizontal (760 px); números em 2 colunas; cartões em 2 colunas; metas e hábitos empilhados; barra inferior | grade de meses, 7 px; segmentado quebra em duas linhas; legenda em duas linhas; barras por dia da semana em largura cheia | SVG em 358 px; legenda abaixo; tabela | legenda em duas colunas; SVG rola (640 px); dumbbell: rótulo e diferença na primeira linha, trilha na segunda | 3 colunas × 4 linhas; capas menores; contagem em 2 colunas |
| 768 | sem barra lateral (até 719) → com barra lateral a partir de 720; SVG inteiro em 536 px de largura útil, texto no limite; cartões em 3 colunas | grade de meses, 16 px (fica em 619 px) | SVG em 536 px; legenda abaixo | SVG em 536 px, texto no limite; dumbbell inteiro | 6 colunas × 2 linhas |
| 1024 | SVG em 760 px; cartões em 3 colunas; números em 4 colunas | grade de meses, 16 px | legenda ao lado some (uma coluna); SVG em 680 px | SVG em 760 px | 6 colunas × 2 linhas |
| 1440 | tudo em 1144 px: cartões em 6 colunas, números em 6 | grade de semanas, 14 px (935 px) | SVG 680 px + legenda ao lado | SVG 1144 px + rótulos diretos | 12 colunas |
| 1920 | conteúdo limitado a 1440 px e centrado; nada estica além disso | idem | idem | idem | idem |

---

## 5. O que a C3 (cor) e a I2 (ícones) precisam prover

### C3

Rodei o validador do `dataviz` na paleta publicada no `tokens.css` em 24/10/2026, na ordem
`--cat-1..10`, contra `--surface`:

| Teste | Dia (`#ffffff`) | Noite (`#18221f`) |
|---|---|---|
| Faixa de luminosidade | passa | **reprova**: `--musgo-400` 0,674, `--ceu-400` 0,719, `--siena-400` 0,677, `--lavanda-400` 0,697, `--mostarda-400` 0,698 (teto 0,67) |
| Croma mínimo 0,10 | passa | **reprova**: `--ceu-400` 0,086 (lê como cinza) |
| Daltonismo, pares vizinhos (meta ΔE ≥ 8) | passa, pior 15,9 (oliva × ameixa) | passa, pior 14,1 (céu × musgo) |
| Visão normal, pares vizinhos (piso 15) | passa, pior 17,2 | passa, pior 15,6 (céu × musgo, no limite) |
| Contraste ≥ 3:1 | passa | passa |
| Todos os pares, 3 primeiras | **reprova** (ameixa × ardósia ΔE 5,6 protan) | não rodado |

Pedidos:

1. **Noite:** descer um passo as cinco tintas acima da faixa (um 450 ou 500 em vez de 400) e dar
   croma ao céu. A ordem pode ficar; só os passos mudam. Reconferir céu × musgo, que fica no piso.
2. **Todos os pares:** registrar no MASTER que a paleta categórica serve para pilhas, barras e
   linhas (pares vizinhos), e que dispersão e mapa ficam com no máximo 2 categorias (nem as três
   primeiras passam).
3. **Intensidade:** o passo 1 das duas escalas fica a 1,2:1 do fundo nos dois temas e empata com
   "sem registro" em `--surface-2` (1,1:1). Ou o passo 1 sobe para ≥ 1,5:1, ou o design system
   define o estado "sem registro" como ponto ou contorno (o que fiz) e documenta.
4. **Céu das estações:** quatro tokens `--sky-verao|outono|inverno|primavera` (Dia e Noite). Usei
   provisoriamente `--aurora-wash`, `--surface-2`, `--surface-3` e `--accent-wash`; na Noite,
   inverno e primavera quase não se distinguem.
5. **Aurora:** `--aurora-soft` sobre `--surface` no Dia dá 2,3:1; como marca decorativa está
   dentro da regra da C3, mas o sol de "hoje" precisa do anel de superfície para ter borda
   (fiz). `--aurora` (linha de hoje) dá 4,7:1 no Dia e 7,1:1 na Noite: serve para linha.
6. **Passou do limite sobre cor de categoria:** `--status-attention` sobre `--cat-restaurantes` dá
   1,4:1; regra proposta: o trecho que passou usa hachura na cor da superfície com contorno de
   `--fg` de 2 px, e o ícone + texto carregam o significado.

Antes de a C3 publicar, eu tinha gerado uma paleta própria de 10 matizes com o mesmo
validador (ordem comum nos dois temas; pior ΔE vizinho 16,0 Dia e 13,1 Noite, tudo passando);
ficou só como registro de que dez cores em ordem fixa passam nos dois temas com passos entre
L 0,45–0,65 (Dia) e 0,52–0,67 (Noite) e croma 0,10–0,145.

### I2

| Ícone | Para quê | Hoje |
|---|---|---|
| filme / cartaz | lista de filmes (Kurosawa) na prateleira e nas metas | não existe |
| livro terminado (volume fechado com visto) | distinguir "terminado" de "lendo" (livro aberto do Reading Room) | não existe |
| exportar (almanaque em HTML/Markdown) | modo fim de ano | não existe; Lucide serve |
| caminho · dias · relógio · prateleira | as quatro visões do Ano no segmentado | só `ano.svg` |
| volta (janela aberta), fim de ano, prazo perto | os três modos sem ícone | não existem (viagem, mês pesado e domingo já existem) |
| sem registro (ponto) e ainda não chegou (contorno) | legenda do mapa de calor | feitos em CSS; documentar no 07 |

Os ícones de categoria (`categoria-*`), de camada (`calendario-*`) e de modo (`modo-*`) da I2
foram usados como estão, inline, a 16 e 18 px, sobre o chip com a amostra da cor.

---

## 6. Dados usados (o que é do apêndice e o que inventei)

| Dado | Origem |
|---|---|
| Data (24/10/2026), fatura fecha 28 e vence 05/11, agenda e números do dia, outubro por categoria (soma exata R$ 9.870,35), lançamentos para revisar, metas, hábitos, livro e jogo em andamento | apêndice do brief |
| Entradas, saídas e livros de janeiro a setembro | draft `ano.html` da D1c (mantidos para as telas concordarem): entradas R$ 12.400 (julho R$ 14.150); saídas 10.980,40 · 9.215,10 · 9.640,75 · 11.302,00 · 9.488,30 · 10.125,60 · 10.760,20 · 9.904,15 · 9.731,90; livros 2 por mês (setembro 1) |
| Gasto por categoria, janeiro a setembro | inventado: Moradia 3.200 fixa; Restaurantes sobe de 430 para 758; julho tem Salvador (Lazer 3.800); abril tem IPVA/seguro (Transporte 1.620) e dentista (Saúde 1.180); Mercado absorve a diferença para fechar o total do mês |
| Horas lidas (estimadas) e jogadas (medidas) por mês | inventado: 170 h e 146 h no ano, como no draft |
| 19 livros, 2 jogos, 4 filmes com datas e páginas | inventado (títulos reais, datas plausíveis); páginas somam 6.672 |
| Marcos: última parcela do sofá 05/03, reserva concluída 28/03, Salvador 10–15/07, violão pausado 02/10 | banco de ideias (A-05, A-12) e draft da D1c |
| 2025 por categoria | inventado, ano inteiro; nas comparações, × 10/12 |
| Dias (gasto, compromissos, feitos, hábitos) | gerados com semente fixa: fim de semana pesa mais no gasto, dia 10 é o aluguel, assinaturas nos dias 1–7, 22% dos dias úteis sem gasto; terças de março e sábados reforçados para a manchete do mapa ser verdadeira; o total de cada mês fecha com as saídas |
| Cenário de dezembro (modo fim de ano) | inventado: 22 livros, novembro sobra R$ 2.610, violão retomado 09/11, 11 meses fechados, 41 de 50 revisões |
| Parcelas até março (modo mês pesado) | apêndice dá o total (R$ 2.940); a divisão por mês (980 · 980 · 490 · 245 · 245) é inventada |

---

## 7. Contraste medido (pares novos)

Método: o mesmo da `03-identidade-visual.md` §3.8 (WCAG 2.x, `contrast()` do validador do
`dataviz`), com os tons translúcidos compostos sobre `--surface`. Mínimos: 4,5 texto; 3 não
texto.

| Uso | Dia | Noite | Mínimo |
|---|---|---|---|
| Rótulo da estação (`--fg-muted`) sobre o céu de verão (`--aurora-wash`) | 5,32 | 5,86 | 4,5 |
| Rótulo da estação sobre o céu de primavera (`--accent-wash`) | 5,16 | 6,00 | 4,5 |
| Rótulo da estação sobre o céu de inverno (`--surface-3`) | 4,72 | 6,29 | 4,5 |
| Valor direto e caminho feito (`--fg`) sobre a colina (`--surface-3`) | 8,84 | 10,91 | 4,5 / 3 |
| Caminho à frente (`--path-ahead`) sobre a colina | 3,36 | 3,09 | 3 |
| Linha de hoje (`--aurora`) sobre `--surface` | 4,72 | 7,07 | 3 |
| Linha de hoje sobre o céu de inverno | 3,64 | 5,70 | 3 |
| Sol de hoje (`--aurora-soft`, decorativo, com anel) sobre `--surface` | 2,31 | 7,07 | — |
| Barra radial e colunas (`--data-1`) sobre `--surface` | 5,40 | 4,56 | 3 |
| Marcador de limite (`--fg`) sobre a trilha (`--surface-2`) | 10,62 | 12,32 | 3 |
| Título da capa de jogo (`--noite-100`) sobre a placa (`--room-plate`) | 9,50 | 14,82 | 4,5 |
| Dumbbell 2025 (contorno `--fg-muted`) sobre `--surface` | 6,12 | 7,80 | 3 |
| Texto do cartão-postal (`--fg`) sobre `--aurora-wash` | 9,97 | 10,16 | 4,5 |
| Intensidade passo 1 (`--heat-verde-1` / `--heat-aurora-1`) sobre `--surface` | 1,23 / 1,21 | 1,33 / 1,19 | sequencial; ver C3 item 3 |
| Intensidade passo 2 | 1,57 / 1,53 | 2,07 / 1,86 | sequencial |
| "Sem registro" (`--surface-2`) sobre `--surface` | 1,08 | 1,10 | virou ponto |
| Hachura de limite em `--status-attention` sobre `--cat-restaurantes` (descartada) | 1,38 | 1,67 | virou hachura de superfície com contorno `--fg` |

Pares já na tabela do 03 e reutilizados: `--fg` e `--fg-muted` sobre `--surface` e `--surface-2`,
`--border-strong` sobre `--surface`, `--data-1` sobre `--surface`, `--status-*` sobre `--surface`,
`--accent` como anel de foco. As cores `--cat-*` sobre `--surface` são da C3 (todas ≥ 3:1 no
validador).

---

## 8. Como foi feito e como conferir

- Os oito HTML foram gerados por um script em Python a partir de um modelo de dados único (para
  os oito concordarem) e de uma casca copiada do `ui-kit.html`; o script e a pasta `tmp/` foram
  apagados no fim, como manda o contexto comum. Os HTML são estáticos e completos.
- Capturas pelo Chromium do cache do Playwright via DevTools Protocol (sem instalar nada), com
  fontes carregadas, página inteira, em 1440 e 390, Dia e Noite. Zero erros de console nas 32
  capturas; nenhuma requisição externa.
- Overflow horizontal medido em 390, 768, 1024, 1440 e 1920 para os oito arquivos: nenhum.
- Paletas e escalas validadas com `validate_palette.js` do `dataviz` (seção 5).
- Checklist do MASTER §9 passada em cada tela: casca do kit, `aria-current` certo, nenhum
  `href="#"`, um primário por tela (o fim de ano e o mês pesado têm um primário e um secundário no
  mesmo bloco), status com ícone e texto, dinheiro sem verde/vermelho, cor de sala só no ponto,
  foco visível nos grupos de mês, movimento só no `prefers-reduced-motion: no-preference`.

## 9. Pendências e riscos

- A paisagem e o rio rolam na horizontal no celular; a implementação precisa da variante vertical
  do caminho (mesma marcação, posições trocadas, como fiz no mapa de calor).
- As células do mapa de calor não recebem foco; se o leitor de tela precisar do dia a dia, a tabela
  passa a ter uma linha por dia (365) atrás de `<details>`, ou um campo "ir para o dia".
- Os botões dos modos (Começar só com hoje, Planejar 2027, Ajustar o limite) são inertes: a
  tela mostra o que acontece em texto; o fluxo fica para o plano de implementação.
- Os dados de janeiro a setembro e de 2025 são inventados; antes de qualquer teste com o dono,
  trocar pelos dados reais dele (próximo teste barato 1 de `00-sessao.md`).
- Dez categorias é o teto da paleta categórica; o modelo precisa de "Outras" desde o MVP.
