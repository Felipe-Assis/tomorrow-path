# Narrativa, hierarquia, imagem e responsivo

Worker N1, iteração 2, 24/10/2026. Responde ao feedback do dono em `docs/brand/01-decisao-de-direcao.md`
§10: "muito texto", "a UI não guia o olho", "não é claro por onde começar" e "responsivo de verdade".
Skills usadas: `frontend-design:frontend-design`, `ui-ux-pro-max:ui-ux-pro-max` (domínios `ux` e
`landing`), `design:design-critique`. Wireframes em `docs/design/wireframes/`.

## Resumo

1. **O problema medido:** as telas atuais têm de 150 a 250 palavras visíveis e, na primeira tela do
   desktop, 3 a 4 números do mesmo tamanho competindo. O olho cai no nome do ritual ("Hoje", "Outubro
   2026"), que não responde nada.
2. **A regra:** toda tela tem quatro camadas, nesta ordem e com pesos bem diferentes: **manchete**
   (a resposta, com número), **protagonista** (uma imagem ou visualização), **próximo passo** (um
   cartão, o único botão primário) e **apoio** (sem caixa, menor). O resto vai para **recolhido**.
3. **Orçamento de texto:** manchete com até 9 palavras; até 45 palavras na primeira tela do desktop e
   35 no celular; até 100 na tela inteira. Nos wireframes, Metas/detalhe cai de 246 para 73 palavras.
4. **Responsivo:** cinco faixas (390, 768, 1024, 1440, 1920). Proposta nova: **trilho de ícones entre
   720 e 1023 px** no lugar da barra lateral de 232 px. Na tela larga o texto não estica: quem ganha
   espaço é o protagonista e uma coluna de conteúdo (fila de revisão, marcos, capas).
5. **Movimento:** uma entrada curta só nas zonas 1 a 3 (opacidade, 0/90/180 ms), só na primeira
   abertura do ritual na sessão e só com `prefers-reduced-motion: no-preference`.
6. **Decisão pendente para a B4:** no Hoje, o sol da ilustração e o meio sol do "agora" brigam. A
   ilustração do protagonista do Hoje precisa vir sem sol (§6).

## Como ler

- §1 diagnóstico das telas atuais; §2 princípios; §3 ficha de cada tela; §4 responsivo; §5
  movimento; §6 o que outros workers e o MASTER precisam fazer; §7 riscos e perguntas.
- "Atual" = os PNG de `docs/design/drafts/` (onda 3). Os números de palavras foram medidos por script
  no Chromium do Playwright em 24/10/2026: texto visível dentro do `<main>`, sem navegação, sem texto
  só para leitor de tela; "primeira tela" = o que está acima de 900 px (desktop, janela de 1440) ou
  844 px (celular, 390). Nos wireframes, as anotações (números de zona, rótulos de placeholder,
  linhas "recolhido") não entram na conta.
- As recomendações de UX do `ui-ux-pro-max` vêm da base local da skill (`ux-guidelines.csv`,
  `landing.csv`, versão 2.13.0), não de uma URL; estão marcadas como **skill**.

---

## 1. Diagnóstico das telas atuais

### 1.1 Quanto texto há

| Tela (PNG atual) | Palavras visíveis | Na primeira tela | Wireframe N1 (total / primeira tela) |
|---|---:|---:|---|
| Hoje, desktop | 155 | 107 | 84 / 42 |
| Hoje, celular | 92 | 60 | 85 / 37 |
| Encerramento, desktop | 158 | 101 | — |
| Semana, desktop | 171 | 171 | — |
| Mês/fechamento, desktop | 189 | 189 | 70 / 45 |
| Mês/fechamento, celular | 66 | 66 | 70 / 34 |
| Importação, desktop | 208 | 208 | — |
| Metas lista, desktop | 204 | 143 | — |
| Metas detalhe, desktop | 246 | 134 | 73 / 29 |
| Metas detalhe, celular | 246 | 56 | 72 / 25 |
| Ano, desktop | 231 | 145 | — |
| Salas, desktop | 174 | 110 | — |

No celular o total dos wireframes do Hoje e do Mês fica parecido com o atual porque o rascunho atual
de celular já escondia partes; o ganho está na primeira tela, que passa a ter só a resposta, a
imagem e o próximo passo.

### 1.2 O que o olho pega em 2 segundos (`design:design-critique`)

| Tela | Primeiro elemento que o olho pega | Está certo? | O que atrapalha |
|---|---|---|---|
| Hoje | a palavra "Hoje" e três números do mesmo tamanho (3 h 18, 4 h 43, 1 h 25) | não: a resposta é só "sobram 3 h 18" | cinco blocos de apoio com o mesmo título e peso; os arcos das Salas, com borda colorida, puxam o olho para o pé da página |
| Hoje, celular | o botão cheio "Anotar" | não: a ação secundária pesa mais que a resposta | frase de 20 palavras explicando o Livre; o horizonte vertical ocupa a tela e empurra o resto |
| Encerramento | o título "Encerramento do dia" | não | três números pequenos e um horizonte inteiro antes da única decisão real (o que fazer com 2 tarefas) |
| Semana | as sete janelas | sim | coluna direita com números grandes em Newsreader (28, 30, 05) disputa com as janelas; texto "Sete dias, vistos de perto." não informa |
| Mês/fechamento | "Outubro 2026" e quatro valores grandes iguais | não: não há uma resposta | tabela com selects na primeira tela; o primário "Concluir revisão" fica no canto inferior, longe do passo atual |
| Importação | o campo com borda de erro | sim, é o problema | 208 palavras; a coluna "Qual arquivo usar?" é ajuda de quem ainda não escolheu o arquivo |
| Metas lista | o aviso "Tempo: não cabe por 2 h" | sim, mas vem num parágrafo de 40 palavras | linhas de meta todas iguais, sem imagem; o motivo do "não cabe" só existe em texto |
| Metas detalhe | o título e o percurso | sim | depois do percurso, um bloco de parágrafos ("Sozinha, cabe: 4 h de 10 h livres…"); quatro botões iguais no rodapé |
| Ano | "2026" e seis números iguais | em parte | a tabela de 10 linhas e 5 colunas domina a rolagem; a ilustração é pequena e solta |
| Salas | os dois arcos | sim | parágrafo de abertura que repete o óbvio; listas densas sem capa |
| Captura (celular) | a folha "Anotar tarefa" | sim | aviso de conexão em 25 palavras; fila de envio aberta por padrão |

**O que funciona e fica:** a voz (sem culpa, número antes de adjetivo), o horizonte do Hoje, o
percurso da meta, as sete janelas, os arcos das Salas, status sempre com ícone e texto. O problema não
é o conteúdo, é que tudo tem o mesmo peso.

---

## 2. Princípios

### P1. Manchete: a tela responde antes de perguntar

Cada ritual tem uma pergunta (§3). A primeira coisa da tela é a resposta, numa frase com número ou
nome, em Newsreader grande. O nome do ritual ("Hoje", "Mês") sai do título e fica na navegação
(`aria-current`) e numa linha pequena acima da manchete com data e contexto.

- A manchete é o `<h1>` da tela. `<title>` continua "Hoje — TomorrowPath".
- Até 9 palavras. Cabe em uma linha a 1440 quando é curta ("Hoje sobram 3 h 18.") e em até duas
  quando é frase ("Outubro está dentro do previsto, menos restaurantes.").
- Diz o que o número diz e nada além (regra da `02-voz-e-tom.md`, exemplo 1). Se o número piora, a
  manchete muda junto: "Hoje não cabe por 30 min."
- Uma linha de apoio opcional logo abaixo, só com números rotulados ("Livre 4 h 43 · Planejado 1 h 25").

### P2. Um protagonista visual

Logo abaixo da manchete, **uma** área com imagem ou visualização, a maior da tela: o
elemento-assinatura do ritual (decisão §7) desenhado sobre a ilustração protagonista da B4, ou a capa
das salas. É a única área com cor de marca além do primário: o céu, a Aurora no sol, as cores de
categoria.

- Altura por faixa: 260 (celular), 320 (768 e 1024), 360 (1440), 420 (1920).
- Ocupa a largura do conteúdo; no celular sangra até a borda (sem margem lateral).
- Tem equivalente em texto, recolhido logo abaixo ("Agenda em lista", "Percurso em tabela").

### P3. Um próximo passo

Depois do protagonista, um cartão com **uma** ação: o único `.button--primary` da tela. Título curto
(o que vem agora), uma linha de contexto (por que agora) e o botão com verbo e objeto ("Encaixar as 2
tarefas", "Revisar 4 lançamentos", "Ver se cabe"). O cartão tem filete esquerdo de 4 px em `--fg`,
para o olho achar onde agir sem precisar de cor.

- O próximo passo muda com o estado: no Mês, "Revisar 4 lançamentos" vira "Fechar outubro".
- Quando não há nada a fazer, o cartão diz isso e oferece a saída ("Nada para revisar. Ver o mês").

### P4. Apoio quieto

Todo o resto é apoio: título `h2` em step-1, corpo em step-0, linhas com filete, **sem cartão e sem
sombra**. Cada bloco cabe em até 4 linhas. O apoio não tem botão primário; usa link ou botão fantasma.
Ícone e capa entram no apoio; ilustração não.

### P5. Orçamento de texto

| Onde | Orçamento |
|---|---|
| Manchete | 1 frase, até 9 palavras, com número ou nome |
| Linha de apoio da manchete | até 8 palavras, só números com rótulo |
| Protagonista | rótulos diretos de até 3 palavras; nenhum parágrafo |
| Próximo passo | título até 8 palavras, contexto até 16, botão até 4 |
| Bloco de apoio | título de 1 a 3 palavras, até 4 linhas, cada uma com até 6 palavras e um valor |
| Primeira tela | até **45 palavras** no desktop, até **35** no celular (sem navegação) |
| Tela inteira | até **100 palavras** visíveis; o resto fica recolhido |
| Explicação ("porque", "como calculamos") | só em `<details>` ou no primeiro uso, até 2 frases |

Proposta para o checklist do MASTER §9: "primeira tela dentro do orçamento de palavras".

### P6. Quando um número, uma imagem ou um ícone substitui uma frase

| Use | Quando | Exemplo |
|---|---|---|
| **Número** grande com rótulo curto | a pergunta é "quanto" ou "quando" | "Hoje sobram 3 h 18." |
| **Ilustração** | dizer que momento é (hora do dia, estação, ritual concluído) e no vazio; nunca para dado | céu da manhã no Hoje, primavera na capa do Ano |
| **Capa** | o objeto tem capa (livro, jogo, filme): no protagonista e no próximo passo, a capa vem antes do título | "Lendo agora" com a capa de Grande Sertão |
| **Ícone + 1 ou 2 palavras** | categoria, estado, camada, tipo de lançamento | ícone de parcela + "2 de 3" |
| **Frase** | causa, consequência ou decisão; até 16 palavras | "Depois, 1 h 15 livre até o almoço: cabem Pagar IPVA e o orçamento." |

Trocas concretas nas telas atuais:

| Tela | Hoje está assim | Passa a ser |
|---|---|---|
| Hoje, celular | "4 h 43 livres na janela de 08:00 às 18:00, já com a folga de 30%, menos 1 h 25 em tarefas." | "Livre 4 h 43 · Planejado 1 h 25"; a folga vai para o recolhido "Como calculamos" |
| Hoje | nome e horário escritos embaixo de cada bloco do horizonte | blocos na faixa com rótulo curto; lista completa recolhida |
| Encerramento | "Leva uns 2 minutos. Nada aqui é obrigatório." | botão fantasma "Deixar para depois" ao lado do primário |
| Semana | "Força dos hábitos. Não é uma sequência que zera." | ícone `forca-do-habito` + porcentagem; explicação só no primeiro uso |
| Mês | "Pagamento da fatura é transferência. Os R$ 4.312,80 não entram outra vez nas saídas." | ícone de transferência na linha + "Como calculamos" recolhido |
| Mês | "Restaurantes passou do limite: R$ 812,40 de R$ 600,00." | faixa hachurada na barra de categorias + "passou R$ 212,40" |
| Importação | "A prévia não altera seus dados. Confirme o lote depois de conferir." | "Nada é gravado antes de confirmar.", junto do botão |
| Metas detalhe | parágrafo de cerca de 45 palavras sobre "Sozinha, cabe… Não cabe por 2 h por semana." | pílula "Tempo: não cabe por 2 h" + uma linha "Somada às outras metas, pede 12 h; livres são 10 h." |
| Metas detalhe | "Reading Room · Livros, resumo do ano. Última consulta hoje às 08:12." | ponto ouro + "Reading Room"; o horário vai para a dica |
| Salas | "Reading Room e Gaming Room continuam sendo apps próprios. Aqui aparece o resumo…" | sai; os arcos e "Abrir o Reading Room" com ícone de link externo dizem isso |
| Ano | tabela mês a mês de 10 linhas × 5 colunas | 12 meses em miniatura (V1b escolhe a forma) + "Ver em tabela" |
| Captura | aviso de conexão em 25 palavras | ícone sem conexão + "Guardado no celular; envia quando o PC responder." |

### P7. Recolher, não apagar

Nada do que existe hoje some do produto: vai para `<details>` (uma linha de resumo em step--1) ou
para a tela de detalhe. Ficam recolhidos por padrão: o equivalente em texto do protagonista, "Como
calculamos", a tabela completa de lançamentos, a fila de envio do celular, a lista de marcos.

### P8. Ordem de leitura = ordem do DOM = ordem do foco

As zonas são numeradas na ordem em que o olho deve passar, e essa é a ordem no HTML e do Tab. Ao
empilhar no celular, a ordem não muda. Grade com `grid-template-areas` pode mover blocos na tela
larga, mas nunca coloca uma zona de número maior antes de uma menor na leitura em Z.

### Níveis de hierarquia (o que muda de peso)

| Nível | Tipo | Peso visual | Caixa |
|---|---|---|---|
| 1 Manchete | Newsreader regular, step-6 (curta) ou step-5 (frase); celular step-5 ou step-3 | o maior texto da tela | nenhuma |
| 2 Protagonista | rótulos step--1 | a maior área, a única com imagem e cor de marca | raio grande, sem sombra |
| 3 Próximo passo | título Newsreader step-1, contexto step--1 | o único primário | cartão com filete de 4 px |
| 4 Apoio | `h2` step-1, corpo step-0 | texto `--fg`, detalhes `--fg-muted` | nenhuma: só filetes entre linhas |
| 5 Recolhido | resumo step--1 | `--fg-muted` | `<details>` |

---

## 3. Ficha de cada tela

Formato: pergunta · manchete de exemplo · zonas em ordem de leitura · protagonista · imagem · o que
sai ou recolhe · o que muda em relação ao PNG atual. Dados do apêndice (outubro de 2026).

### 3.1 Hoje (manhã) — wireframe `wireframes/hoje-*.png`

| Item | Definição |
|---|---|
| Pergunta | Quanto do dia ainda está livre e o que faço agora? |
| Manchete | "Hoje sobram 3 h 18." (dia apertado: "Hoje não cabe por 30 min.") |
| Zonas | 1 manchete + "Livre 4 h 43 · Planejado 1 h 25" · 2 céu com o horizonte · 3 próximo passo: "Caminhada às 09:00, em 20 min" + "Encaixar as 2 tarefas" · 4 tarefas · 5 hábitos (chips) + meta em uma linha · 6 dinheiro em duas linhas · 7 salas (capas) |
| Protagonista | o horizonte do dia desenhado sobre a ilustração do céu, que muda com a hora (manhã, tarde, noite) |
| Imagem | céu da B4 (sem sol: ver §6), o meio sol do "agora" em Aurora; capas das salas no apoio |
| Sai ou recolhe | nomes e horários embaixo dos blocos → "Agenda em lista" recolhida; "Agenda do Google lida às 08:38…" → só aparece se a leitura estiver velha; força dos hábitos → detalhe do hábito; "Uma meta" vira barra de 24 + "19 de 24 · no ritmo" |
| Muda no PNG atual | três números do mesmo tamanho viram um na manchete; o título "Hoje" vira linha de data; o horizonte ganha o céu e fica maior; Salas perdem o arco grande no Hoje (o arco é assinatura da tela Salas) e ficam só as capas |

### 3.2 Encerramento do dia (noite)

| Item | Definição |
|---|---|
| Pergunta | O que fica para amanhã? |
| Manchete | "Ficaram 2 tarefas; amanhã está livre." (sem pendência: "Dia fechado. Nada ficou para trás.") |
| Zonas | 1 manchete · 2 céu da noite com o horizonte do dia já percorrido, blocos feitos com o ícone de feito · 3 próximo passo: as 2 tarefas com Amanhã / Outro dia / Largar e o primário "Encerrar o dia" · 4 hábitos de hoje (chips para marcar) · 5 "Uma linha sobre hoje" recolhida · 6 amanhã em uma linha |
| Protagonista | o dia como passou: horizonte sobre o céu da noite (B4, lua) |
| Imagem | céu Noite da B4, mesmo sem a tela estar no tema Noite |
| Sai ou recolhe | "Leva uns 2 minutos. Nada aqui é obrigatório." → botão "Deixar para depois"; Planejado / Feito / Hábitos (três números) → a manchete; aviso sobre a leitura de ontem → detalhe do hábito; campo da linha do dia → recolhido "Escrever uma linha" |
| Muda no PNG atual | a decisão sobe para a zona 3 (hoje está no meio); a tarefa feita sai da lista de decisões (já está no horizonte) |

### 3.3 Semana (revisão)

| Item | Definição |
|---|---|
| Pergunta | Como foi a semana e o que levo para a próxima? |
| Manchete | "A semana coube. Falta uma escolha: restaurantes." |
| Zonas | 1 manchete · 2 sete janelas sobre a ilustração da Semana · 3 próximo passo: a fase atual (1 Limpar, 2 Rever, 3 Planejar) com uma pergunta e o primário "Planejar a próxima semana" · 4 "Logo ali" (fatura fecha 28/10, IPVA 30/10, fatura vence 05/11) com ícone e data · 5 hábitos em chips |
| Protagonista | as sete janelas (assinatura), maiores e com o chão subindo pelo tempo planejado |
| Imagem | B4 Semana; o "hoje" marcado com o meio sol |
| Sai ou recolhe | "Sete dias, vistos de perto." e a legenda do céu → recolhido; "15–25 min · sem pressa" → texto pequeno junto do botão; "Uma versão menor / Hoje só cabem 5 minutos?" → link "Versão de 5 min" |
| Muda no PNG atual | a coluna direita deixa de ter números em Newsreader grande (eles competiam com as janelas) e vai para o apoio, abaixo |

### 3.4 Mês, fechamento — wireframe `wireframes/mes-fechamento-*.png`

| Item | Definição |
|---|---|
| Pergunta | Outubro cabe? O que falta para fechar? |
| Manchete | "Outubro está dentro do previsto, menos restaurantes." (mês fechado: "Outubro fechou com R$ 2.529,65 de sobra.") |
| Zonas | 1 manchete + "fatura fecha em 28/10" · 2 folha do mês: sobra do mês grande, entradas e saídas pequenas, barra de categorias · 3 próximo passo: Importado → **Revisado: faltam 4** → Fechado + "Revisar 4 lançamentos" · 4 fila de revisão (só na tela larga) · 5 limites que pedem atenção · 6 depois deste mês (parcelas futuras como sombra) · 7 fatura |
| Protagonista | a folha de almanaque com a ilustração do Mês na cabeça e **uma** visualização: a barra de categorias, com a categoria que passou do limite hachurada |
| Imagem | B4 Mês na cabeça da folha (faixa baixa, 96 a 112 px); cor e ícone de categoria (C3, I2) na barra e na legenda |
| Sai ou recolhe | tabela com selects → fila de revisão (folha no celular, coluna na tela larga, página própria entre 720 e 1799); parcelas antigas e "pagamento da fatura é transferência" → "Como calculamos"; quatro valores grandes → um (sobra) + dois pequenos |
| Muda no PNG atual | o primário sai do canto inferior e fica colado ao passo atual; "Limites do mês" deixa de ser coluna fixa e vira apoio; a folha ganha a paisagem |

### 3.5 Mês, calendário (tela nova; variantes na V1a)

| Item | Definição |
|---|---|
| Pergunta | Onde o mês pesou: em que dias gastei, tive compromisso ou fiz coisas? |
| Manchete | "A semana de 19/10 foi a mais cheia de outubro." (exemplo; a frase vem do dado da camada ligada) |
| Zonas | 1 manchete · 2 grade de 6 semanas com intensidade por dia e ícones de marco, seletor de camada (Gastos, Agenda, Feito, Tudo) colado acima · 3 próximo passo: o próximo marco ("Quinta, 30/10: IPVA vence") + "Ver o dia" · 4 legenda da camada (escala e ícones) · 5 totais da camada |
| Protagonista | a grade, com dias do mês anterior e do seguinte esmaecidos |
| Imagem | nenhuma ilustração dentro da grade (é densa); só a faixa do Mês na cabeça, a mesma da folha, para as duas vistas do Mês parecerem a mesma página |
| Sai ou recolhe | o detalhe do dia abre em painel (desktop) ou folha (celular), nunca embaixo da grade |
| Muda | tela nova; esta ficha define só narrativa e zonas, a forma da grade é da V1a |

### 3.6 Importação

| Item | Definição |
|---|---|
| Pergunta | O arquivo foi lido certo? |
| Manchete | "Li 4 lançamentos; 1 valor precisa de você." (tudo lido: "Li 38 lançamentos. Nada a corrigir.") |
| Zonas | 1 manchete + "fatura-outubro-2026.pdf → Cartão principal" (com "trocar") · 2 a prévia como lista com ícone de lido / para revisar, a linha com problema aberta e o campo em foco · 3 próximo passo: "Conferir correção", que depois vira "Importar 4 lançamentos" · 4 total lido (uma linha) |
| Protagonista | a lista lida, porque o que importa é a linha com problema; nenhuma ilustração enquanto se trabalha |
| Imagem | ícone do tipo de arquivo e ícones de leitura; a ilustração `02-dinheiro-sem-importacao` só no vazio |
| Sai ou recolhe | "Qual arquivo usar? OFX / CSV / PDF" → aparece só antes de escolher o arquivo; "A prévia não altera seus dados…" → uma linha junto do botão |
| Muda no PNG atual | a coluna "Arquivo" (300 px de altura) vira uma linha sob a manchete |

### 3.7 Metas, lista

| Item | Definição |
|---|---|
| Pergunta | Minhas metas cabem juntas? |
| Manchete | "As metas cabem no dinheiro, não no tempo: faltam 2 h por semana." |
| Zonas | 1 manchete · 2 barra de horas por semana empilhada por meta (12 h pedidas) com a linha das 10 h livres · 3 próximo passo: "Ajustar 2 h" (abre as sugestões: usar 4 h do RPG, pausar uma meta) · 4 metas por área, cada uma com capa ou ícone da área, mini percurso e status · 5 concluídas e encerradas recolhidas |
| Protagonista | a barra de capacidade: mostra **por que** não cabe sem parágrafo |
| Imagem | capas nas metas ligadas a salas (livros, jogos, filmes); ícone de área nas outras; ilustração `03-metas-sem-meta` no vazio |
| Sai ou recolhe | o parágrafo de 40 palavras do topo → manchete + barra; "Pausadas, concluídas e encerradas não entram nesta conta." → recolhido |
| Muda no PNG atual | linhas iguais viram linhas com imagem; as cores de área da vida (C3) entram na barra empilhada, sempre com nome |

### 3.8 Metas, detalhe — wireframe `wireframes/metas-detalhe-*.png`

| Item | Definição |
|---|---|
| Pergunta | Estou no ritmo? Cabe no resto da vida? |
| Manchete | nome da meta pequeno em cima, resposta grande: "No ritmo: faltam 5 livros em 10 semanas." (atrás: "Atrás do ritmo por 3 aulas.") |
| Zonas | 1 manchete · 2 o caminho até o horizonte com capas nos marcos · 3 próximo passo: capa do livro atual + "Para o 24º até 31/12: um livro a cada 2 semanas." + "Ver se cabe" · 4 quanto pede (4 h, R$ 90) e se cabe (duas pílulas, uma linha) · 5 de onde vem · 6 marcos em lista (só tela larga) · ações: "Mudar a meta" e "Mais ações" |
| Protagonista | o percurso (assinatura) desenhado sobre a ilustração de Metas, terminando no horizonte com o meio sol em Aurora |
| Imagem | capas dos livros nos marcos; a 1920, as 19 capas lidas numa fileira |
| Sai ou recolhe | parágrafos de "Quanto esta meta pede" → números + pílulas; a conta e a sugestão "Usar 4 h para o RPG" → recolhido "Ver a conta"; quatro botões iguais → um secundário + menu "Mais ações: tirar prazo, pausar, desistir" |
| Muda no PNG atual | a resposta vira manchete (hoje está em letra pequena: "Esperado para hoje: 19,5…"); o caminho sobe até o horizonte em vez de ser uma reta |

### 3.9 Ano (almanaque)

| Item | Definição |
|---|---|
| Pergunta | Como está sendo o ano? |
| Manchete | "2026 até 24 de outubro: 19 livros e R$ 7.200 para o Japão." |
| Zonas | 1 manchete · 2 capa do almanaque com a estação (primavera em outubro) e os fatos em números grandes · 3 próximo passo: "Outubro fecha depois da fatura do dia 28" + "Ir para o fechamento" (em dezembro vira "Planejar 2027") · 4 o ano em uma visualização (V1b escolhe) · 5 metas e hábitos do ano |
| Protagonista | a capa do almanaque: ilustração da estação + até 6 números grandes, um fato por número |
| Imagem | B4 Ano (quatro estações); capas de livros e jogos marcantes no apoio |
| Sai ou recolhe | tabela mês a mês → "Ver em tabela"; a frase de marca na capa só uma vez e pequena |
| Muda no PNG atual | a ilustração deixa de ser um ícone de 90 px e vira a capa; a tabela sai da primeira dobra |

### 3.10 Salas

| Item | Definição |
|---|---|
| Pergunta | O que estou lendo e jogando? |
| Manchete | "Lendo Grande Sertão; jogando Silksong." |
| Zonas | 1 manchete · 2 as duas portas em arco, cada uma com a capa grande dentro · 3 próximo passo: a porta é o link ("Abrir o Reading Room"); não há primário, as duas portas têm o mesmo peso · 4 dois números do ano por sala · 5 listas (Filmes, Séries, Cursos) como fileiras de capas |
| Protagonista | as capas dentro dos arcos: o conteúdo é a cor da tela, como nas salas |
| Imagem | capas; `04-salas-fechadas` quando as duas estão fora |
| Sai ou recolhe | parágrafo de abertura → sai; "estimadas pela sala" / "medidas pela sala" → dica; sala fechada: "Fechada desde ontem, 22:10" + "Tentar de novo" |
| Muda no PNG atual | a capa passa de 70 px a 120–180 px; as listas ganham capas em vez de linhas de texto |

### 3.11 Captura no celular

| Item | Definição |
|---|---|
| Pergunta | Anotei? |
| Manchete | o título da folha: "Anotar tarefa" (é uma ação, não um ritual) |
| Zonas | 1 título · 2 o campo (foco ao abrir) · 3 Para quando (Hoje, Amanhã, Sem data) e Quanto tempo · 4 "Guardar tarefa" em largura cheia · 5 estado da conexão em uma linha · 6 fila de envio recolhida ("2 itens esperando o PC") |
| Protagonista | o campo de texto; rapidez é a imagem desta tela |
| Imagem | nenhuma; só o ícone de sem conexão |
| Sai ou recolhe | aviso de conexão de 25 palavras → "Guardado no celular; envia quando o PC responder."; fila aberta → recolhida |
| Muda no PNG atual | pouco; é a tela mais perto do orçamento |

---

## 4. Responsivo

### 4.1 Faixas e casca

| Largura de referência | Faixa | Navegação | Margem | Conteúdo | Largura máxima | Protagonista (recorte B4) |
|---|---|---|---|---|---|---|
| **390** celular | até 719 | faixa de áreas no topo + barra inferior (MASTER §5.1) | 16 | 1 coluna | 100% | 390 × 260, sangra até a borda |
| **768** tablet em pé | 720–1023 | **trilho de ícones de 84 px** com nome curto (proposta) | 32 | 1 coluna + apoio em 2 | 100% | 768 × 320 |
| **1024** notebook pequeno | 1024–1399 | barra lateral de 232 px | 32 | 1 coluna + apoio em 2 | 100% | 768 × 320, esticado na largura |
| **1440** desktop | 1400–1799 | barra lateral | 32 | protagonista + próximo passo lado a lado onde couber; apoio em 3 | 1180 px | 1440 × 360 |
| **1920** tela larga | 1800 em diante | barra lateral | 32 | uma coluna a mais com conteúdo (fila, marcos, capas); apoio em 3 ou 4 | 1560 px; texto corrido nunca passa de `--measure` | 1920 × 420 (pedido à B4, §6) |

Por que o trilho: hoje a barra lateral aparece a partir de 720 px. A 768, ela deixa 536 px para o
conteúdo menos as margens, que é praticamente um celular com uma barra larga do lado. O trilho de 84
px devolve 152 px ao conteúdo e mantém os oito destinos à vista, com ícone e nome curto.

### 4.2 Regras gerais

1. **Empilhar na ordem das zonas.** No celular, 1 → 2 → 3 → apoio, sem exceção.
2. **O protagonista nunca some.** Ele muda de proporção (mais baixo no celular) e, se for largo
   demais (horizonte, percurso), simplifica: tira rótulos, mantém a forma, e o texto vai para a lista
   recolhida.
3. **Decisão longa vira folha no celular.** Fila de revisão, detalhe do dia, sugestões de "não cabe",
   escolha de categoria: folha de baixo para cima (`.sheet`, MASTER invariante 16).
4. **O que some no celular:** colunas de contexto (marcos em lista, fila inline), legendas longas,
   "Como calculamos" (fica só o link). Nunca some dado que a manchete usa.
5. **O que ganha espaço na tela larga:** o protagonista (mais alto, mais capas, horizonte com o dia
   inteiro) e uma coluna de trabalho que no 1440 está em outra tela (a fila de revisão no Mês). Texto
   corrido não estica.
6. **O botão primário no celular** fica em largura cheia dentro do cartão do próximo passo. Não fixa
   no rodapé (a barra inferior já está lá).

### 4.3 Tabela por tela

| Tela | 390 | 768 | 1024 | 1440 | 1920 |
|---|---|---|---|---|---|
| Hoje | manchete step-5 + "+ Anotar" na linha da data; horizonte compacto sem rótulos sobre o céu; próximo passo com botão cheio; apoio empilhado; capas lado a lado | trilho; céu 320; apoio em 2 colunas (tarefas, hábitos+meta; dinheiro; salas na largura) | barra lateral; igual ao 768 | apoio em 3 colunas (tarefas · hábitos+meta · dinheiro+salas) | céu 420 com o horizonte das 06 às 24; apoio em 4 colunas, salas com capas maiores |
| Encerramento | céu da noite baixo; decisões por tarefa em segmentado de largura cheia; hábitos em chips | trilho; decisões em 1 coluna; hábitos e amanhã em 2 | igual ao 768 | decisões à esquerda (2/3), hábitos e amanhã à direita (1/3) | igual ao 1440 com a linha do dia aberta à direita |
| Semana | sete janelas em grade de 7 estreitas (sem rótulo de horas; horas na lista recolhida); fase atual em folha | trilho; janelas com horas; fase atual abaixo | igual ao 768 | janelas largas; fase atual (2/3) + "Logo ali" (1/3) | janelas com mini horizonte por dia; as três fases visíveis lado a lado |
| Mês, fechamento | folha com sobra step-5, barra e legenda em 2 colunas; passos empilhados; "Revisar 4" abre a fila em folha | trilho; folha na largura; passos em linha + botão; apoio em 2 | igual ao 768 | folha (2/3) + próximo passo (1/3); apoio em 3; fila em tela própria | folha (7/12) + próximo passo com a **fila de revisão inline** (5/12); apoio em 3 |
| Mês, calendário | grade compacta com pontos por dia (sem número de valor); dia em folha | trilho; grade com intensidade e ícones; dia em folha | grade + dia em painel abaixo | grade (2/3) + painel do dia (1/3) | grade (7/12) + dia + resumo da camada lado a lado |
| Importação | lista lida em cartões; linha com problema aberta; botão no cartão | trilho; lista em tabela simples (data, descrição, valor) | tabela + leitura | tabela com coluna de leitura; arquivo numa linha | tabela + o arquivo original lado a lado (página do PDF ou linhas do CSV) para conferir |
| Metas, lista | barra de capacidade na largura; metas em lista com capa pequena e status | trilho; metas em 2 colunas | igual ao 768 | metas em linhas largas com mini percurso | metas em 2 colunas de linhas largas; capas maiores |
| Metas, detalhe | percurso 260 com 2 capas e rótulos mínimos; próximo passo com botão cheio; apoio empilhado | trilho; percurso 320 com 3 capas; apoio em 2 | igual ao 768 | percurso 360; apoio em 2 (quanto pede+cabe · de onde vem) | percurso 420 com as 19 capas lidas; apoio em 3 com marcos em lista |
| Ano | capa da estação baixa + 3 fatos (os outros 3 numa folha "Mais do ano"); visualização do ano simplificada (V1b) | trilho; capa + 6 fatos em 2 colunas | igual ao 768 | capa à esquerda com os 6 fatos à direita; visualização na largura | capa, fatos e visualização do ano numa faixa larga; metas e hábitos lado a lado |
| Salas | uma porta por linha, capa à esquerda dentro do arco; listas em fileira de capas com rolagem no próprio contêiner | trilho; duas portas lado a lado | igual ao 768 | duas portas; listas em 3 colunas | duas portas maiores com a capa em destaque e "lidos recentemente" em fileira |
| Captura | folha de baixo para cima, campo com foco, ações empilhadas | diálogo de 480 px centralizado | popover ancorado no botão "Anotar" | igual ao 1024 | igual ao 1024 |

### 4.4 Wireframes

Em `docs/design/wireframes/`, um HTML responsivo por tela (o mesmo arquivo nas cinco larguras) com
o CSS compartilhado `wireframe.css`. Tons neutros dos tokens; cor só no primário (acento) e no sol do
"agora" (Aurora). Números pretos = ordem de leitura; números com contorno = apoio. Funcionam com
`?theme=dark` (captura `hoje-1440-noite.png`).

| Tela | 390 | 768 | 1024 | 1440 | 1920 |
|---|---|---|---|---|---|
| Hoje | `hoje-390.png` | `hoje-768.png` | `hoje-1024.png` | `hoje-1440.png` | `hoje-1920.png` |
| Mês, fechamento | `mes-fechamento-390.png` | `mes-fechamento-768.png` | `mes-fechamento-1024.png` | `mes-fechamento-1440.png` | `mes-fechamento-1920.png` |
| Metas, detalhe | `metas-detalhe-390.png` | `metas-detalhe-768.png` | `metas-detalhe-1024.png` | `metas-detalhe-1440.png` | `metas-detalhe-1920.png` |

Conferido em todas as capturas: nenhuma rolagem horizontal (`scrollWidth` igual à largura da janela).
Os wireframes não copiam a casca do kit (`.app-nav`): usam uma casca simplificada para mostrar o
trilho proposto. Não são telas de produto.

---

## 5. Movimento

Base: MASTER invariante 10 e §8; `ui-ux-pro-max` (**skill**): "animate 1-2 key elements per view",
"respect prefers-reduced-motion", "no parallax or scroll-jacking", "deceleration when arriving".

| Regra | Detalhe |
|---|---|
| Só com `prefers-reduced-motion: no-preference` | fora disso, o estado final na hora, inclusive o sol e o percurso |
| Uma entrada por tela, nas zonas 1 a 3 | manchete em 0 ms, protagonista em 90 ms, próximo passo em 180 ms; só opacidade de 0 a 1, `--motion-slow` (320 ms), `--ease-out`; tudo pronto em menos de 500 ms |
| O apoio não anima | aparece pronto, para não disputar com a sequência |
| Só na primeira abertura do ritual na sessão | voltar para a tela, trocar de aba ou atualizar dados não repete a entrada |
| Um gesto próprio do protagonista, depois da entrada | Hoje: o meio sol do "agora" aparece (já no MASTER §8); Metas: o trecho percorrido do caminho se desenha até "aqui"; Semana: o chão das janelas sobe; Mês: a barra de categorias cresce da esquerda. Até 400 ms. **Precisa de decisão:** o MASTER hoje só permite opacidade e cor; estes gestos usam `transform` ou `stroke-dashoffset` |
| Número que muda | troca com opacidade em `--motion-fast`; nada de contagem animada (atrasa a leitura do número que é a manchete) |
| Folha e painel | sobem em `--motion-slow`, fecham em `--motion-base` (sair é mais rápido que entrar) |
| Nunca | loop fora do carregamento, parallax, rolagem sequestrada, animação no hover de cartão |

O `wireframe.css` implementa a entrada (classes `.wf-enter`, `--2`, `--3`) dentro da media query.

---

## 6. O que outros workers e o MASTER precisam fazer

| Para quem | Pedido | Por quê |
|---|---|---|
| **B4 (ilustrações)** | **versão do céu do Hoje sem sol** (manhã, tarde, noite com lua pode ficar), com os 40% de baixo calmos para o horizonte ser desenhado em cima | o meio sol do "agora" é o sol da tela; dois sóis contradizem a hora. A versão com sol serve para abertura e vazio |
| B4 | recorte de 1920 × 420, ou céu que se estende pelas bordas com área segura central de 1440 | a tela larga dá mais altura ao protagonista |
| B4 | Mês: faixa baixa (até 112 px) que funcione como cabeça de folha | a folha precisa mostrar a sobra logo abaixo |
| B4 | Metas: chão com espaço para o caminho subir da esquerda para a direita até o horizonte | o percurso é desenhado por cima, com marcos em posição de dado |
| C3 (cor) | ordem fixa de `--cat-*` na barra de categorias e um padrão não cromático (hachura) para "passou do limite" | a barra do Mês precisa ser legível sem cor |
| I2 (ícones) | ícone de transferência (pagamento da fatura), testado a 16 px; o de sem conexão já existe (`sem-conexao-com-pc.svg`) | substituem frases (§2, P6) |
| V1a / V1b | as fichas 3.5 e 3.9 definem pergunta, manchete e zonas; a forma da grade e do ano é deles | evitar duas decisões sobre a mesma tela |
| MASTER | (a) trilho de 84 px entre 720 e 1023; (b) `h1` = manchete, nome do ritual na linha de data; (c) blocos novos `.headline` e `.next-step`; (d) largura máxima 1180 / 1560; (e) orçamento de palavras no checklist §9; (f) invariante 10: permitir o gesto do protagonista (§5) | sem isso as telas da próxima onda repetem o padrão atual |

---

## 7. Riscos e perguntas

| Risco ou pergunta | O que eu faria |
|---|---|
| Manchete gerada a partir do dado pode soar robótica ou errar o tom | um catálogo fechado de frases por ritual e estado (no ritmo, atrás, passou do limite, vazio), escrito pela identidade verbal, nunca texto livre gerado |
| Telas com dois objetos de mesmo peso (Salas) não têm um próximo passo único | aceitar: as duas portas são o próximo passo; sem primário |
| O trilho a 768 é casca nova para manter | é só a barra lateral com rótulos curtos; mesma marcação, outro CSS |
| Wireframes em tons neutros podem parecer mais pobres que as telas atuais | é de propósito: mostram peso e ordem; cor e ilustração entram nas telas da próxima onda |
| Os números de palavras dos wireframes contam só o texto de exemplo | servem de teto; a tela real deve ficar dentro do orçamento de P5 |
