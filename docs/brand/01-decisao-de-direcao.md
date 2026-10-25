# Decisão de direção de marca

Decisão do coordenador em 2026-10-24, depois da exploração `00-exploracao.md` (B1). Esta é a
direção que os documentos de marca, o design system e as telas seguem. O dono do produto pode
reabrir qualquer item; o nome está na lista de perguntas do brief.

> **Atualização (2026-10-24, decisão do dono):** o produto se chama **TomorrowPath**, numa
> palavra, com T e P maiúsculos. A primeira versão desta decisão adotava "Mirante", proposta pela
> exploração B1; o dono preferiu o nome original porque "Path" é caminho, e a ideia é conectar
> todas as coisas num caminho para o futuro. Onde um documento anterior disser Mirante, vale
> TomorrowPath. O território visual (janela, horizonte, paleta verde, Newsreader + Inter)
> continua, e o **caminho** passa a ser parte do conceito, não só um empréstimo (§2 e §4).

## 1. Nome e arquitetura

- **Produto: TomorrowPath.** O caminho que liga dinheiro, tempo, metas e salas até o amanhã.
  Em inglês, como Reading Room e Gaming Room; a interface continua em pt-BR.
- **Grafia:** sempre `TomorrowPath`, uma palavra. Nunca "Tomorrow Path", "tomorrowpath" ou "TP"
  na interface. O repositório e os nomes técnicos seguem `tomorrow-path`.
- **Uso pessoal.** Existe um banco chamado Tomorrow (finanças, Europa;
  https://www.tomorrow.one/en-EU/banking/, acesso em 24/10/2026, citado em `00-exploracao.md`).
  Para um app pessoal isso não pesa; se um dia o produto for público, a busca de marca é refeita.
- **Arquitetura: apps independentes com endosso leve.** Reading Room e Gaming Room mantêm nomes
  e identidades. No TomorrowPath, a área **Salas** lista as duas pelo nome próprio, com "Livros"
  e "Jogos" como descrição. "Conectado ao TomorrowPath" só aparece onde a conexão existir de
  fato. Nada de "by TomorrowPath" nos logos das salas.

## 2. Território: janela, horizonte e caminho

O território é a **janela, o horizonte e o caminho até ele**: ver de longe (clareza, pausa) e
saber o próximo passo (direção). A janela vem da exploração Mirante; o caminho vem da Trilha e
agora é central. Das explorações, levar só o que serve a um ritual:

| De onde | O que levar | Onde usar |
|---|---|---|
| Trilha | o percurso tracejado com marcos | visualização de uma meta (Metas): começo, marcos, onde estou, linha de ritmo |
| Almanaque | a página editorial do ano e do mês | ritual do Ano (almanaque) e cabeçalho do fechamento do Mês |
| Mirante 02 (duas janelas) | arcos como portas | cartões da área Salas, um arco por sala; uso discreto |

Descartar: fotografia grande na interface (o esboço exagerou), folhagens decorativas, barras de
progresso sem escala, frases extras inventadas pelo gerador, estética de imobiliária ou hotel.

## 3. Ideia que liga marca e produto: "cabe"

O núcleo do produto é saber se o plano **cabe**: no dia (agenda e capacidade), no mês (orçamento
e fatura), no ano (metas com custo em horas e reais). "Caber" é a palavra da marca. A linha de
apoio que apareceu nos três painéis, "Hoje cabe aqui.", foi avaliada pela identidade verbal e
**descartada**: na tela Hoje quem diz se cabe é o número, e a frase podia ser desmentida por ele
(`02-voz-e-tom.md`, exemplo 1).

A frase de posicionamento interna passa a ser: "ver o caminho até o amanhã e decidir o próximo passo" (antes, com Mirante: "ver a vida de cima…"). A frase de marca é **"Trace your path."**, escolhida pelo dono em 25/10/2026: curta e em inglês, como o nome, sempre junto do logotipo e nunca traduzida na tela (`01-plataforma-de-marca.md` §5). Substitui "Um caminho que cabe." e a proposta "Você traça o caminho." da iteração 4. Na
interface, palavras concretas: Hoje, Semana, Mês, Ano; Dinheiro, Tempo, Metas, Salas.

## 4. Símbolo

> **Atualização:** a B2b testou 11 variações e escolheu a janela apoiada no horizonte com meio
> sol solto à direita (as pernas do arco passando abaixo do horizonte liam "A"). Com o nome
> TomorrowPath, o símbolo precisa carregar também o **caminho**: por exemplo, um caminho que sobe
> até o horizonte dentro ou abaixo da janela, mantendo o meio sol como "amanhã". Critérios: legível
> a 16 px, não lê "A", não parece ícone genérico de rota de mapa nem pino de GPS. O logotipo passa
> a ser "TomorrowPath" em Newsreader.

Base original: **conceito 01, a janela em arco com a linha do horizonte** (`mirante-logo-01.png`,
`mirante-simbolo.svg`). Problema conhecido: o arco com travessa pode ser lido como letra "A",
porta ou cadeado. A versão final deve testar pelo menos três variações e escolher a mais legível
a 16 px que não pareça "A":

1. arco + horizonte reto mais baixo (terço inferior), sem travessa no meio;
2. arco + horizonte em curva suave (colina), como no raster 01;
3. arco + horizonte + um pequeno sol nascente descentralizado (o amanhã).

Regras: funciona em uma cor; traço ou massa espessos o bastante para 16 px; cantos levemente
arredondados, coerentes com a tipografia; o logotipo "TomorrowPath" composto em Newsreader.

## 5. Cor

- **Tema padrão: claro ("Dia").** As salas abrem no escuro; o TomorrowPath abre de manhã, com luz. É
  parte da personalidade e não quebra a família, porque todas as salas têm os dois temas.
- **Tema escuro ("Noite") completo**, com o mesmo cuidado de contraste.
- Base da exploração, a refinar em escala completa: fundo `#E8EEEA` (bruma), superfície
  `#FFFFFF`, tinta `#213F38` (floresta), texto secundário `#53665F` (pedra), acento `#35695B`
  (eucalipto). Um só acento de UI.
- **Dinheiro não usa verde e vermelho para entrada e saída.** Sinal (+/−), ícone e texto. O verde
  da marca não pode significar "dinheiro entrando".
- **Cores das salas** (ouro `#C8A45C` do Reading Room, plasma `#4CC2FF` do Gaming Room) são só
  identificadores pequenos: ponto na capa, borda do arco da sala, ou sobre uma placa escura medida
  à parte. Sobre o fundo claro elas reprovam no contraste (2,00:1 e 1,71:1), então nunca carregam
  informação sozinhas. As áreas do próprio TomorrowPath (Dinheiro, Tempo, Metas) não ganham cor: são
  identificadas por ícone e nome.

## 6. Tipografia

- **Display: Newsreader** (OFL), para títulos, números grandes do almanaque e a marca.
- **Interface: Inter** (OFL), em vez da Source Sans 3 proposta na exploração. Motivo: o Reading
  Room e o Gaming Room já usam Inter no corpo. Fica a regra da família: **Inter é a voz da casa;
  cada sala tem a própria fonte de título** (Fraunces no Reading Room, Outfit no Gaming Room,
  Newsreader no TomorrowPath).
- Valores em dinheiro com algarismos tabulares (`font-variant-numeric: tabular-nums`).
- Fontes locais em `woff2`, nada de CDN.

## 7. Elemento-assinatura por ritual

Um por tela, como nas salas. O resto fica quieto.

| Ritual | Elemento-assinatura |
|---|---|
| Hoje | **a linha do horizonte do dia**: uma faixa horizontal do acordar ao dormir, reuniões como blocos, tempo livre como céu aberto, um marcador de "agora". Mostra Livre, Planejado e Sobra ("Livre 4 h 43 · Planejado 1 h 25 · Sobra 3 h 18") sem gráfico extra |
| Mês | a folha do mês, no estilo de página de almanaque, com o passo do fechamento (Importado → Revisado → Fechado) e o botão "Fechar outubro" |
| Metas | o percurso com marcos e a linha de ritmo com folga |
| Semana | a semana como sete janelas pequenas lado a lado |
| Ano | o almanaque do ano, editorial, com números grandes em Newsreader |
| Salas | um arco por sala, com a cor da sala só na borda |

## 7a. Ilustração e imagem

Recortes planos de janela e horizonte, poucas cores, sem textura pesada. Só em abertura, estados
vazios e na capa do almanaque. Na tela de trabalho, quem dá cor são as capas de livros e jogos que
vêm das salas.

## 8. O que avaliar da sugestão automática do ui-ux-pro-max

A sugestão (`referencias/ui-ux-pro-max-sugestao.md`) propõe glassmorphism, Caveat + Quicksand e
"azul de confiança + verde de lucro" sobre fundo escuro. **Descartada** pelos mesmos motivos que o
Gaming Room descartou a dele: lê como landing page de SaaS financeiro, as fontes manuscritas
infantilizam números e o verde de lucro contradiz a regra do dinheiro. Ficam o checklist de
pré-entrega (foco visível, movimento reduzido, contraste) e os domínios de gráficos.

## 9. Voz (orientação para a B2a)

Calma, concreta, em pt-BR, sem culpa. Fala como um amigo organizado, não como coach nem como
banco. Sentence case, sem exclamação, sem emoji. Números e datas no padrão brasileiro. Diz o que
aconteceu e o que dá para fazer, nunca "você falhou".

## 10. Iteração 2 (feedback do dono, 2026-10-24)

O dono revisou a primeira rodada e pediu: (1) uma visão de **calendário do mês** com os dias do mês
anterior e do seguinte, mostrando em quais dias houve mais eventos, gastos e coisas feitas, com
iconografia; (2) um **brainstorm de visualizações**, inclusive alternativas situacionais e,
principalmente, **visões anuais melhores**; (3) a paleta parece **monocromática demais**:
codificar por cor as classes de tarefa e de gasto e melhorar a iconografia; (4) **responsivo** de
verdade, em vários tamanhos; (5) **mais imagens e ilustrações, menos texto**, e uma UI que **guie
o olho e conte uma narrativa**: deve ser óbvio por onde começar.

Decisões do coordenador para a iteração 2 (valem para todos os workers e substituem o que
conflitar nas seções anteriores):

| Tema | Decisão |
|---|---|
| Acento de interação | continua **um só**: o verde eucalipto, só em controles, links, foco e seleção |
| Contraponto quente | nova cor de marca **Aurora** (sol nascente), base `#E59A5C`, com escala clara e escura definida pela C3. Usada no sol do símbolo nas ilustrações, no marcador de "agora", em destaques editoriais e nas ilustrações. Nunca em controles nem como texto pequeno sem contraste medido |
| Paleta categórica | 8 a 10 cores terrosas e harmônicas com o verde e a Aurora para **categorias de gasto** e **classes de tarefa/área da vida**, com versões Dia e Noite, validadas para daltonismo. Toda cor categórica vem com **ícone e nome**; a cor ajuda a achar, nunca é a única pista |
| Dinheiro | continua sem verde/vermelho para entrada/saída; categorias podem ter cor |
| Salas | ouro e plasma continuam só como identificador das salas |
| Iconografia | ícones próprios para cada categoria de gasto, classe de tarefa e camada do calendário (gasto, evento, feito, hábito, vencimento, salário/entrada) |
| Narrativa | toda tela abre com uma **manchete**: uma frase que responde a pergunta do ritual ("Hoje sobram 3 h 18", "Outubro está dentro do previsto, menos restaurantes"), seguida de **uma** imagem ou visualização protagonista e de **um** próximo passo. O resto é apoio, mais quieto. Menos texto corrido; números e imagens carregam a leitura |
| Imagem | ilustração protagonista por ritual (o céu do Hoje muda com a hora do dia; o Ano tem estações), ilustrações pequenas nos estados e nas categorias. O conteúdo das salas (capas) continua dando cor |
| Responsivo | larguras de referência: **390** (celular), **768** (tablet em pé), **1024** (tablet deitado/notebook pequeno), **1440** (desktop) e **1920** (tela larga); cada tela define como se reorganiza em cada uma |
| Calendário do mês | tela nova no ritual Mês: grade de 6 semanas com dias do mês anterior e seguinte esmaecidos, camadas ligáveis (Gastos, Agenda, Feito, Tudo), intensidade por dia e ícones de marcos (fatura fecha, vencimento, salário); no celular, grade compacta com pontos e detalhe do dia numa folha |
| Visões alternativas | podem existir como **modos situacionais** (não padrão), escolhidos pelo usuário ou sugeridos pelo contexto; o brainstorm V1 propõe e prototipa |

### 10.1 Pendências da N1 decididas (2026-10-24)

| Pendência | Decisão |
|---|---|
| Navegação entre 720 e 1023 px | trilho de 84 px com ícone e rótulo curto; abaixo de 720, `.bottom-nav` + `.area-strip`; a partir de 1024, `.app-nav` |
| Manchete | a manchete é o `h1` da tela; o nome do ritual vira um rótulo acima dela |
| Movimento do protagonista | entrada com `transform`/`opacity` permitida só em `prefers-reduced-motion: no-preference`, curta e uma vez |
| Sol do Hoje | o céu ilustrado do Hoje não tem sol nem lua: o marcador "agora" na linha do horizonte é o sol (ou a lua, à noite) da tela. Variantes sem astro: `assets/brand/ilustracoes/v2/hoje-ceu-{manha,tarde,noite}-{1440x360,768x320,390x260}.png` |

## 11. Iteração 3 (feedback do dono sobre as telas v2, 2026-10-24)

Pedidos: (1) o horizonte do Hoje mudar com o horário, numa escala de cor do nascer ao pôr do sol,
e com o clima; (2) os portais da Semana com números e animação de preenchimento ao entrar, hover
com a porcentagem do dia, e um horizonte visto pelo portal, pintado com as cores das classes do que
foi feito, em tons pastéis quando a cor preenche formas; (3) uma página de Ajustes com integrações;
(4) ocultar a barra lateral ou mudar a posição dela; (5) mais interação: detalhes no hover,
descrição completa, feedback; (6) metas de sono e integração futura com smart band.

| Tema | Decisão do coordenador |
|---|---|
| Céu vivo | o céu do Hoje é calculado, não escolhido entre três imagens: gradiente pela altura do sol, que o app calcula localmente a partir da cidade configurada (sem API); aurora, hora dourada, hora azul e noite. Clima opcional por uma API gratuita sem chave (a pesquisa W1 confirma qual), com cache e só a cidade como localização. Sem clima ou sem rede, o céu fica só com a hora. A W1 desenha e prototipa |
| Pastel | formas preenchidas (portais, áreas, faixas de calendário, colinas pintadas) usam a versão **pastel** de cada cor categórica; a cor cheia fica para marcas pequenas (ponto, ícone, borda do chip). Tokens `--cat-*-pastel` |
| Portais da Semana | entram se enchendo (só com `prefers-reduced-motion: no-preference`), mostram números, e no hover e no foco dizem a porcentagem do dia e as horas por classe; por dentro, uma paisagem pintada com as classes do que foi feito, em pastel |
| Ajustes | tela nova: Aparência (tema, barra lateral, densidade), Rituais (janela do dia, folga, dia da revisão), Integrações (Google Agenda, Meu Pluggy, salas, celular pela tailnet, Claude/MCP, clima, sono), Categorias e regras, Dados e backup, Privacidade, Sobre |
| Barra lateral | três estados (completa, trilho, oculta) com atalho de teclado e a escolha lembrada; posição à esquerda ou à direita em Ajustes › Aparência |
| Interação | todo número agregado, rótulo cortado e marca de gráfico tem detalhe no hover **e** no foco do teclado; toque abre o detalhe numa folha; ações dão retorno curto com desfazer. A X1 faz o brainstorm e o padrão |
| Sono | a R9 pesquisa; hipótese: a meta de sono define as pontas da linha do horizonte (acordar e dormir) e entra como hábito com folga, nunca como nota |

**Sono (depois da R9):** janela de sono manual entra no MVP, fase 2 (F-25): define as pontas da linha do
horizonte; meta de regularidade com folga. Pulseira só depois do MVP (Garmin Personal API ou
Gadgetbridge), em Ajustes › Integrações como "em breve".

**Céu vivo (depois da W1):** sol calculado localmente (SunCalc, BSD-2); clima pela Open-Meteo (sem
chave, horária, CC BY 4.0, uso não comercial), MET Norway de reserva, só com a cidade; selo de clima
pequeno ao lado da data. O chão das colinas acompanha o céu: claro de dia, escuro no crepúsculo e à
noite, sempre com a faixa da linha do dia garantindo o contraste (pior caso medido 5,6:1). A lua usa
a posição real.
