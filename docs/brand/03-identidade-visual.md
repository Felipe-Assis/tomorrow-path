# 03 — Identidade visual: TomorrowPath

Identidade visual, design system e logo (B2b), escritos em 2026-10-24 a partir da decisão de
direção (`01-decisao-de-direcao.md`, que manda), da exploração (`00-exploracao.md`) e dos MASTER
das duas salas. A identidade verbal está em `01-plataforma-de-marca.md` e `02-voz-e-tom.md` (B2a).

**Troca de nome (B2b-2, mesmo dia):** a primeira versão deste documento era do "Mirante". O dono
escolheu **TomorrowPath** (uma palavra, T e P maiúsculos) e o território ganhou o **caminho**.
Mudaram o símbolo, o logotipo, os nomes dos arquivos (`tomorrowpath-*`), o favicon, o ícone e o
banner. Paleta, tokens, tipografia, temas e as regras de dinheiro e das salas ficaram iguais.

**Frase de marca (V3, 25/10/2026):** "Trace your path.", escolhida pelo dono. Banner, aplicações,
ui-kit e telas foram atualizados; a grafia e as regras estão em `01-plataforma-de-marca.md` §5.

## Resumo

- **Símbolo:** janela em arco apoiada no horizonte; dentro dela, uma colina cheia com a estrada
  recortada subindo à esquerda e meio sol nascendo atrás da crista, à direita. Testei 30 variações
  em nove rodadas: 11 sem caminho (Mirante) e 19 com caminho (TomorrowPath).
- **Por que esta:** o caminho em traço ou em cunha, sob o sol, vira cogumelo, broto ou fio. A
  estrada só lê como estrada em negativo, recortada no chão, e longe do sol. Não lê "A" e não
  lembra pino de GPS nem ícone de rota.
- **Logotipo:** "TomorrowPath" em Newsreader 500 convertido em curvas, com +8 de espaçamento e o
  par w–P fechado em mais 30 unidades. O P não ganhou ajuste óptico.
- **Cor:** Dia (padrão) bruma `#E8EEEA`, tinta `#213F38`, acento único eucalipto `#35695B`; Noite
  completa. Os nomes dos tokens são os mesmos das salas. Os 44 pares medidos passam nos dois temas.
- **Dinheiro:** nunca verde ou vermelho; sinal, ícone e rótulo. **Salas:** cor só na borda do
  arco, no Dia com o acento claro da própria sala.
- **Frase de marca:** "Trace your path." (escolha do dono, V3), sempre abaixo ou ao lado do
  logotipo, em Newsreader 400 redonda (sem itálico) e `--fg-muted`, com `lang="en"` no HTML.
- **Celular (MVP):** só tokens mudam: alvo de 44 px, escala 1,2, margem de 16 px, navegação
  inferior com os quatro rituais, folha no lugar do modal (§9).
- **Tipografia:** Newsreader nos títulos; Inter na interface; woff2 locais.

---

## 1. Logo

### 1.1 Variações testadas

Todas desenhadas à mão na grade de 128, em uma cor. Renderizei cada uma a 16, 24, 32, 64 e 128 px
(a 512 px só a escolhida, no ícone do app) e rasterizei a 16 e 32 px num canvas ampliado sem
suavização, para ver os pixels. As rodadas 1–4 rodaram no Chromium do Playwright; as rodadas 5–9
no Edge em modo headless, porque o navegador do Playwright estava ocupado por outro worker. As
capturas estão em `assets/brand/estudos/` (`r5-comparacao.png`, `r6-r7-comparacao.png`,
`r8-r9-comparacao.png`, `final-marca.png`). É uma avaliação visual minha, não um teste com pessoas.

**Rodadas 1–4, ainda com o nome Mirante (sem caminho).** Elas definiram a base que continua valendo.

| Rodada | Arquivo | O que muda | A 16 px | Decisão |
|---|---|---|---|---|
| 1 | `r1-v1-horizonte-baixo.svg`, `r1-v2-colina.svg`, `r1-v2b-colina-massa.svg`, `r1-v3-sol.svg` | as três variações da decisão §4 | todas leem "A": as pernas passam por baixo do horizonte | descartadas |
| 2 | `r2-colina-larga.svg`, `r2-sol-no-chao.svg` | horizonte vira chão largo | lê chapéu | descartadas |
| 3 | `r3-arco-alto.svg`, `r3-arco-alto-sol.svg` | arco alto, beiral curto | porta; sol encostado vira toca de rato | descartadas |
| 4 | `r4-janela-sol-no-chao.svg`, `r4-janela-sol-disco.svg`, `r4-janela-sol-solto.svg` | arco de janela; sol no chão, em disco, solto | o sol solto funciona | **base**: janela apoiada no horizonte, beiral, meio sol à direita |

**Rodadas 5–9, TomorrowPath (com caminho).** Partem da base da rodada 4.

| Rodada | Arquivo | Como o caminho entra | Leitura | Decisão |
|---|---|---|---|---|
| 5 | `r5-c1-curva.svg` | traço curvo do peitoril até o sol | o traço vira caule e o sol vira chapéu de cogumelo | descartada |
| 5 | `r5-c2-cunha.svg`, `r5-c6-cunha-curva.svg` | cunha cheia (estrada em perspectiva) até o sol | rampa ou feixe de luz; também cogumelo | descartadas |
| 5 | `r5-c3-tracejado.svg` | pontos em curva até o sol | bola quicando; é o clichê de rota de mapa | descartada |
| 5 | `r5-c4-abaixo.svg` | caminho em S por baixo da janela | fio de luminária ou balão; a 16 px some | descartada |
| 5 | `r5-c5-entra.svg` | o horizonte vira caminho e sobe pela janela | volta a ler "A" e "fi" | descartada |
| 6 | `r6-a-estrada-s-sol.svg` … `r6-d-sem-sol.svg` | estrada cheia em S, com e sem horizonte interno | broto ou chama; com horizonte interno, mesa | descartadas |
| 7 | `r7-a-chao-estrada-reta.svg`, `r7-b-chao-colina-estrada.svg`, `r7-c-chao-baixo-estrada.svg` | **chão cheio com a estrada recortada em negativo** | primeira leitura clara de paisagem com estrada; quando a ponta encosta sob o sol, cogumelo de novo | direção certa |
| 8 | `r8-a-colina-estrada-curva.svg`, `r8-b-colina-estrada-reta.svg`, `r8-c-colina-estrada-curva-larga.svg` | colina com estrada curva ou reta até o topo, sol logo acima | a ponta clara sob o sol escuro ainda é cogumelo | descartadas |
| 9 | `r9-a-estrada-esquerda-sol-direita.svg`, `r9-b-estrada-reta-esquerda.svg` | estrada sobe à esquerda, sol à direita | lê bem; colina baixa deixa a estrada curta | quase |
| 9 | **`r9-c-colina-alta.svg`** | colina mais alta à esquerda, estrada curva subindo até a crista, meio sol nascendo atrás da colina à direita | janela com paisagem, caminho e amanhecer | **escolhida** |

**Por que esta.** O nome pede caminho; a tela pede uma forma que funcione a 16 px. Desenhado em
traço, o caminho disputa com o arco e, perto do sol, forma um cogumelo. Recortado no chão, ele é
lido como estrada sem precisar de mais linhas, do jeito que uma estrada aparece numa paisagem
vista de longe. Separar a ponta da estrada (à esquerda) do sol (à direita) desfaz o cogumelo e
cria uma diagonal de leitura: a estrada leva até a crista, e além dela nasce o amanhã. A janela
apoiada no horizonte continua impedindo o "A". Não há pino, ponto de partida ou linha tracejada,
então não lembra GPS nem rota de mapa. A 32 px lê-se janela, colina clara e entalhe. A 16 px
sobra a silhueta da janela com a metade de baixo cheia e um entalhe, e é a silhueta que carrega o
reconhecimento. Por isso o favicon tem desenho próprio (§10).

### 1.2 Construção

Grade de 128 × 128 (`tomorrowpath-simbolo.svg`):

| Parte | Geometria | Traço |
|---|---|---|
| Arco | pernas em x = 32 e x = 96, centro do semicírculo (64, 54), raio 32; pernas até y = 104 | 12, junção redonda |
| Horizonte (peitoril) | de x = 20 a x = 108 em y = 104 (6 além de cada perna) | 10, ponta redonda |
| Colina | crista de (36, 78) a (92, 86), mais alta à esquerda (curva `C50 72 70 76`); cheia até o peitoril | massa |
| Estrada | recorte (`fill-rule="evenodd"`): 24 de largura no peitoril (x 58–82), afina até 4 na crista (x 48–52, y 76), com uma curva só | negativo |
| Sol | meio disco de raio 11, centro (77, 78), pousado na crista à direita | massa |
| Caixa visual | x 15–113, y 16–109 | — |

A janela, o beiral e a proporção (vão interno 52 × 71) são os da rodada 4. A estrada se alarga
para baixo e para a direita, como uma estrada em perspectiva, e chega à crista no terço esquerdo.
O sol fica no terço direito.

### 1.3 Logotipo

Testes em `assets/brand/estudos/logotipo-comparacao.png` (a 64, 24 e 14 px de altura):

| Variante | Peso | Espaçamento | w–P | Leitura |
|---|---|---|---|---|
| a | 500 | do arquivo | kerning do arquivo (−50) | o "wP" abre um vão visível no meio da palavra |
| b | 500 | 0 | −50 −30 | fecha o vão; a 14 px aperta |
| c | 500 | +12 | −50 −20 | arejado, mas a palavra fica longa |
| d | 500 | 0 | −50 −30, P a 95% | diferença mínima; o P reduzido afina o traço da haste |
| e | 560 | +8 | −50 −30 | forte demais ao lado do símbolo de traço 12 |
| f | 420 | +8 | −50 −30 | elegante grande, fraca a 14 px |

**Escolhido:** Newsreader **500**, tamanho óptico 36, espaçamento **+8** unidades (de 2000 por eme)
entre todas as letras, par **w–P com −30 além do kerning do arquivo** (−72 no total, já com os +8).
Os demais pares vêm do GPOS da fonte (por exemplo, "To" −204, "Pa" −48). O **P não leva ajuste
óptico**: na altura de maiúscula ele marca o começo de "Path", que é o sentido do nome. Reduzido,
fica mais fino que o T. Convertido em curvas com `fontTools` a partir de `Newsreader[opsz,wght].ttf`
(google/fonts), instanciado em wght 500 / opsz 36. A OFL permite usar a fonte para fazer logos;
essa leitura vem da FAQ da OFL e **não foi reconferida na fonte nesta sessão**.

Grafia: sempre `TomorrowPath`, uma palavra (decisão §1). Nunca "Tomorrow Path", "tomorrowpath"
ou "TP" na interface; os nomes técnicos seguem `tomorrow-path` e os arquivos `tomorrowpath-*`.

### 1.4 Assinaturas, área de proteção e tamanho mínimo

- **Horizontal:** maiúscula do logotipo com 50/93 da altura do símbolo; a linha de base encosta
  na base do horizonte do símbolo (a palavra pisa no mesmo chão); 26 unidades entre símbolo e
  palavra. Proporção 634,8 × 117 (≈ 5,4 : 1).
- **Vertical:** símbolo centrado sobre a palavra, maiúscula de 34, 26 de espaço. Proporção
  355 × 179.
- **Área de proteção:** 1 traço do arco (12/128 da altura do símbolo) em volta da caixa visual,
  já embutida no `viewBox`.
- **Tamanho mínimo:** assinatura horizontal a partir de 28 px de altura (≈ 152 px de largura,
  maiúscula de ≈ 12 px); vertical a partir de 72 px de altura; símbolo de 128 a partir de 24 px.
  Abaixo de 24 px, só o favicon.

### 1.5 Versões

Todos em `assets/brand/`, com `viewBox` justo, `<title>` acessível e sem fonte, script ou imagem
externa.

| Peça | Cor (tinta `#213F38`) | Monocromática (`currentColor`) | Invertida (bruma `#E8EEEA`) |
|---|---|---|---|
| Símbolo | `tomorrowpath-simbolo.svg` | `tomorrowpath-simbolo-mono.svg` | `tomorrowpath-simbolo-invertida.svg` |
| Logotipo | `tomorrowpath-logotipo.svg` | `tomorrowpath-logotipo-mono.svg` | `tomorrowpath-logotipo-invertida.svg` |
| Assinatura horizontal | `tomorrowpath-assinatura-horizontal.svg` | `…-horizontal-mono.svg` | `…-horizontal-invertida.svg` |
| Assinatura vertical | `tomorrowpath-assinatura-vertical.svg` | `…-vertical-mono.svg` | `…-vertical-invertida.svg` |
| Ícone do app | `app-icon.svg` (placa floresta, símbolo bruma) | — | — |
| Favicon | `favicon.svg` (desenho próprio de 16 px) | — | — |
| Banner do README | `readme-banner.svg` | — | — |

A estrada é um recorte, não uma segunda cor: em qualquer versão ela mostra o fundo. A versão mono
herda a cor do texto quando entra inline; aberta direto no navegador, aparece preta. A invertida
tem fundo transparente.

### 1.6 Usos proibidos

- Pintar a estrada ou o sol de outra cor, ou preencher a estrada. Ela é sempre recorte.
- Pôr a ponta da estrada embaixo do sol (cogumelo, rodadas 5 e 8), tracejar a estrada ou marcar
  o começo com ponto ou pino (vira rota de mapa).
- Estender as pernas abaixo do horizonte: volta o "A".
- Esticar, inclinar, contornar ou pôr sombra; gradiente; raios no sol.
- Trocar a fonte do logotipo, separar "Tomorrow Path" ou compor o nome em texto vivo no lugar do
  arquivo.
- Usar o símbolo como ícone de navegação ou de status (o "agora" do horizonte do dia usa só o
  meio sol, não o símbolo inteiro).
- Pôr o logo em cima de fotografia ou de capa.
- "by TomorrowPath" ou o símbolo nos logos do Reading Room e do Gaming Room (decisão §1).
- Usar ouro ou plasma no logo.

---

## 2. Elementos-assinatura por ritual

Um por tela, como nas salas (decisão §7). Cada um tem esboço funcional no `ui-kit.html`.

| Ritual | Elemento | Como funciona no kit | Classe de referência |
|---|---|---|---|
| Hoje | **linha do horizonte do dia** | faixa das 7h às 23h; compromissos são blocos com borda de 3:1; tempo livre é céu; o "agora" é o meio sol da marca no horizonte, com linha vertical. A capacidade vem em texto, em números Newsreader, com os números do apêndice do brief: "Livre 4 h 43" (já sem a folga de 30%), "Planejado 1 h 25" e "Sobra 3 h 18". O rótulo do bloco corta com reticências dentro dele. O passado ganha hachura leve. Embaixo, a lista em texto com todos os blocos (equivalente acessível) | `.horizon` |
| Hoje (iteração 3) | **céu vivo** | o palco do Hoje deixa de ser ilustração fixa: céu calculado pela altura do sol na cidade configurada, colinas e caminho tingidos pela hora, clima opcional (nublado, chuva, neblina, parados), sol na altura real como o "agora" e lua com fase real; por cima, a linha do dia com os blocos em pastel e a tinta de maior contraste com o chão (§3.16; MASTER §5.4) | `.live-sky` |
| Semana | **sete janelas** | uma janela em arco por dia; o "chão" sobe com o tempo planejado e o céu que sobra é o livre. Hoje leva borda do acento, a palavra "hoje" e `aria-current="date"` | `.week` |
| Mês | **folha do mês** | "Outubro" em Newsreader 49 px, ano ao lado, filete de tinta, os passos do fechamento (importado → revisado → fechado; o passo atual diz "Revisado: faltam 4 para revisar"), cada um com o ícone do seu estado e texto; a ação final é o botão "Fechar outubro" e os quatro números do mês | `.month-sheet`, `.closing` |
| Metas | **percurso com marcos e ritmo** | linha cheia até onde estou, tracejada até o fim; marcos a cada quarto da meta; linha de ritmo pontilhada no ponto esperado para hoje; faixa de folga antes dela. Dentro da faixa ainda é "no ritmo" | `.goal` |
| Ano | **almanaque** | página em duas colunas: o ano em Newsreader 61 px de um lado e números grandes, cada um com filete de tinta acima, do outro. Sem gráfico | `.almanac` |
| Salas | **um arco por sala** | cartão com topo em arco elíptico; a cor da sala só na borda e num ponto; a capa (placa escura) leva a cor original da sala num ponto | `.room-door` |

A marca entra no produto em dois lugares: o "agora" do horizonte do dia é o meio sol do
símbolo, e o percurso das Metas é o caminho do nome (a estrada do símbolo vira o percurso com
marcos). O resto da tela fica quieto.

---

## 3. Cor

### 3.1 Princípio

Igual às salas: **o conteúdo dá a cor, o chrome fica quieto, um acento só**. No TomorrowPath o
conteúdo colorido são as capas que vêm das salas e as séries dos gráficos. O resto é bruma,
tinta e pedra. As áreas do TomorrowPath (Dinheiro, Tempo, Metas) não têm cor; são identificadas por
ícone e nome (decisão §5).

### 3.2 Primitivos

Valores em `design-system/tomorrow-path/tokens.css`. O arquivo manda.

| Família | Tons | Para quê |
|---|---|---|
| Bruma | `#F4F7F5` 50 · `#E8EEEA` 100 · `#DCE4DF` 200 · `#C9D4CE` 300 | fundo, faixas, hover, divisória do Dia |
| Pedra | `#8A9C95` 400 · `#6B7D76` 500 · `#53665F` 600 | contorno de controle, texto secundário |
| Floresta | `#213F38` 900 | a tinta: texto, símbolo, filetes |
| Eucalipto | `#2A5649` 700 · `#35695B` 600 · `#7DBBA6` 300 · `#9ACDBB` 200 | acento (Dia 600/700; Noite 300/200) |
| Noite | `#111917` 950 · `#18221F` 900 · `#1E2A26` 850 · `#26332F` 800 · `#2E3C37` 700 · `#6B7F77` 500 · `#A7B7B0` 300 · `#E3ECE7` 100 | superfícies e texto da Noite (floresta à noite, não preto) |
| Ocre | `#8C5A0F` 600 · `#E2A64C` 300 | atenção: atrás do ritmo, para revisar |
| Tijolo | `#A63D33` 600 · `#EE8A7E` 300 | só ação destrutiva (desfazer importação, excluir) |
| Salas | ouro `#C8A45C` / `#9A7B32`; plasma `#4CC2FF` / `#0B78C2` | identificador de sala (§3.5) |
| Dados | ardósia `#2F6DAA`/`#4E8AD0` · barro `#B8652F`/`#C7713A` · ameixa `#954D90`/`#A964A6` · oliva `#6B7F22`/`#7F9530` | séries de gráfico (Dia/Noite) |

A base da decisão foi mantida sem mudança: bruma `#E8EEEA`, superfície `#FFFFFF`, tinta
`#213F38`, pedra `#53665F`, eucalipto `#35695B`. O resto é derivado.

### 3.3 Semânticos (os nomes das salas)

| Token | Dia | Noite | Uso |
|---|---|---|---|
| `--bg` | `#E8EEEA` | `#111917` | fundo da página |
| `--surface` | `#FFFFFF` | `#18221F` | cartão, painel |
| `--surface-2` | `#F4F7F5` | `#1E2A26` | faixa de tabela, céu do horizonte |
| `--surface-3` | `#DCE4DF` | `#26332F` | hover, bloco ocupado |
| `--border` | `#C9D4CE` | `#2E3C37` | divisória decorativa |
| `--border-strong` | `#6B7D76` | `#6B7F77` | contorno de campo e chip (3:1) |
| `--fg` / `--fg-muted` | `#213F38` / `#53665F` | `#E3ECE7` / `#A7B7B0` | texto |
| `--accent` / `-strong` / `-text` | `#35695B` / `#2A5649` / `#35695B` | `#7DBBA6` / `#9ACDBB` / `#7DBBA6` | link, seleção, foco, botão primário, "agora" |
| `--accent-wash` | eucalipto 12% | eucalipto 14% | chip ativo, linha selecionada |
| `--on-accent` | `#FFFFFF` | `#111917` | texto sobre o acento |
| `--danger` / `--on-danger` | `#A63D33` / `#FFFFFF` | `#EE8A7E` / `#111917` | destrutivo |
| `--status-neutral` · `-progress` · `-attention` · `-done` | pedra · acento · ocre · tinta | idem, versões da Noite | ícone, borda e wash da pílula |

Iguais aos irmãos: `--bg`, `--surface`, `--surface-2`, `--surface-3`, `--border`,
`--border-strong`, `--fg`, `--fg-muted`, `--accent`, `--accent-strong`, `--accent-wash`,
`--accent-text`, `--on-accent`, `--danger`, `--on-danger`, a escala `--step-*`, `--space-*`,
`--radius-*`, `--shadow-*`, `--focus-*`, `--target-min`, `--motion-*`, `--ease-out` e
`--opacity-disabled`. Os valores do Gaming Room foram lidos em
`gaming-room/frontend/src/styles/tokens.css` e os do Reading Room em
`stacks/librarian/webapp/frontend/src/styles/tokens.css` e `theme.css` (**verificado**, leitura
local em 24/10/2026, só leitura).

**Diferença de família, de propósito:** nas salas o tema escuro é o padrão e o claro segue a
preferência do sistema. No TomorrowPath o Dia é o padrão: a decisão §5 diz que o TomorrowPath "abre de manhã". Ajustes >
Aparência oferece Dia, Noite e **Automático (seguir o sistema)**, para quem usa o modo escuro por
sensibilidade à luz (revisão B3a, M10). No Automático, o bloco `[data-theme="dark"]` vale também
dentro de `@media (prefers-color-scheme: dark)`, como fazem as salas. O bloco entra no
`tokens.css` junto com a tela de Ajustes; até lá o kit mostra só Dia e Noite.

### 3.4 O acento

Eucalipto é o único acento de interface: link, foco, seleção, botão primário e passo atual do
fechamento. Ele **não** é cor de dinheiro, não é série de gráfico e não é cor de área. Desde a
cor v2 (§3.9), o "agora" do horizonte é da Aurora, que é cor de marca, não de interface. "No ritmo" usa o acento só no ícone e na borda da pílula, como o "Jogando"
do Gaming Room.

### 3.5 Áreas e salas

- **Áreas:** `[data-area="dinheiro|tempo|metas|salas"]` existe e resolve tudo para `--fg`. O
  componente não precisa saber de área; se um dia a decisão mudar, muda em um lugar.
- **Salas:** `[data-room="reading-room|gaming-room"]` define `--room` (borda do arco, ponto) e
  `--room-on-plate` (ponto sobre a placa escura).
  - **Dia:** `--room` usa o acento claro da própria sala: ouro papel `#9A7B32` (3,40:1 no fundo,
    4,00:1 na superfície) e plasma claro `#0B78C2` (3,98:1 e 4,69:1). Ajustei a decisão aqui: o
    ouro e o plasma originais reprovam no fundo claro (2,00:1 e 1,71:1, medidos na exploração), e
    as próprias salas já usam essas versões escuras no tema claro delas. A sala continua
    reconhecível e a borda passa 3:1.
  - **Noite e placa:** ouro `#C8A45C` e plasma `#4CC2FF` originais, sobre `--room-plate`
    (floresta no Dia, noite-950 na Noite): 4,87:1 e 5,71:1 no Dia.
  - Nunca texto, nunca segundo acento, nunca preenchimento grande. O nome da sala vem sempre
    escrito.

### 3.6 Dinheiro

- Entrada e saída **não** usam verde e vermelho, nem eucalipto e tijolo.
- Na lista, o valor leva **sinal** (+ ou −, o sinal de menos tipográfico U+2212), **ícone**
  (círculo com + ou −) e **texto** escondido para leitor de tela ("Saída de"). O valor fica
  sempre na cor do texto.
- Total com rótulo não leva sinal: "Saídas R$ 9.870,35" (regra da B2a, `02-voz-e-tom.md`).
- No gráfico, entradas são ardósia lisa e saídas são barro hachurado a 45°. São duas diferenças
  além da cor, e nenhuma das duas é verde ou vermelha.
- "Passou do limite" é texto com o valor. A pílula de atenção usa ocre; não existe pílula
  vermelha.

### 3.7 Cores de dados

Validadas com o script do skill `dataviz` (`validate_palette.js`, simulação de daltonismo
Machado 2009, OKLab), em 24/10/2026:

| Teste | Dia (sobre `#FFFFFF`) | Noite (sobre `#18221F`) |
|---|---|---|
| Faixa de luminosidade | passa | passa |
| Croma mínimo 0,10 | passa | passa |
| Separação para daltonismo, pares vizinhos (meta ΔE ≥ 8) | passa, pior 15,9 | passa, pior 16,7 |
| Visão normal, pares vizinhos (piso 15) | passa, pior 17,7 | passa, pior 17,0 |
| Contraste ≥ 3:1 | passa (4,25–5,61) | passa (3,93–4,85) |
| Todos os pares, 4 séries | **reprova** (oliva × barro, ΔE 3,4 protan) | **reprova** (ΔE 0,8 deutan) |
| Entradas × saídas (as duas primeiras) | passa, ΔE 19,1 | passa |

Regras que saem disso:

- **Ordem fixa:** 1 ardósia, 2 barro, 3 ameixa, 4 oliva. Nunca reordenar nem gerar quinta cor:
  da quinta categoria em diante, agrupar em "Outros".
- **Barras, linhas e pilhas** (pares vizinhos): até 4 séries.
- **Dispersão, mapas e qualquer leitura de todos contra todos:** no máximo 3 séries (1–3), e
  com rótulo direto. A ameixa contra a ardósia fica na faixa de aviso (ΔE 5,6 Dia, 6,9 Noite).
- **Uma série só:** `--data-1` (ardósia), não o acento. As salas pintam a série única com o
  acento; o TomorrowPath não pode, porque o verde não pode "significar dinheiro".
- Texto do gráfico nunca na cor da série: valores e rótulos ficam em `--fg`/`--fg-muted`.

### 3.8 Contraste medido

Método: WCAG 2.x, luminância relativa sRGB, razão `(L1 + 0,05) / (L2 + 0,05)`. Os valores foram
calculados por script a partir do `tokens.css` real, resolvendo `var()`, e os tons
translúcidos (`--accent-wash`) foram compostos sobre `--surface`. Critérios: 4,5:1 para texto
normal, 3:1 para texto grande e elementos não textuais (fontes W3C citadas na exploração,
acesso em 24/10/2026; não reabri as páginas). O ui-kit refaz parte desta conta no próprio
navegador, para o tema aberto (seção "Cor").

| Uso | Par de tokens | Dia | Noite | Mínimo |
|---|---|---|---|---|
| Texto principal | `--fg` sobre `--bg` | 9,74:1 | 14,82:1 | 4,5 (texto) |
| Texto principal em cartão | `--fg` sobre `--surface` | 11,46:1 | 13,53:1 | 4,5 (texto) |
| Texto em faixa, campo e céu do horizonte | `--fg` sobre `--surface-2` | 10,62:1 | 12,32:1 | 4,5 (texto) |
| Texto em hover e bloco ocupado | `--fg` sobre `--surface-3` | 8,84:1 | 10,91:1 | 4,5 (texto) |
| Texto em linha selecionada | `--fg` sobre `--accent-wash@--surface` | 9,66:1 | 10,35:1 | 4,5 (texto) |
| Texto secundário | `--fg-muted` sobre `--bg` | 5,20:1 | 8,55:1 | 4,5 (texto) |
| Texto secundário em cartão | `--fg-muted` sobre `--surface` | 6,12:1 | 7,80:1 | 4,5 (texto) |
| Texto secundário em faixa | `--fg-muted` sobre `--surface-2` | 5,67:1 | 7,10:1 | 4,5 (texto) |
| Texto secundário em bloco ocupado | `--fg-muted` sobre `--surface-3` | 4,72:1 | 6,29:1 | 4,5 (texto) |
| Link | `--accent-text` sobre `--bg` | 5,37:1 | 8,11:1 | 4,5 (texto) |
| Link em cartão | `--accent-text` sobre `--surface` | 6,32:1 | 7,40:1 | 4,5 (texto) |
| Botão primário | `--on-accent` sobre `--accent` | 6,32:1 | 8,11:1 | 4,5 (texto) |
| Botão primário em hover | `--on-accent` sobre `--accent-strong` | 8,31:1 | 10,06:1 | 4,5 (texto) |
| Botão destrutivo | `--on-danger` sobre `--danger` | 6,29:1 | 7,29:1 | 4,5 (texto) |
| Texto de erro (título do alerta) | `--danger` sobre `--surface` | 6,29:1 | 6,66:1 | 4,5 (texto) |
| Anel de foco | `--accent` sobre `--bg` | 5,37:1 | 8,11:1 | 3 (não texto / texto grande) |
| Anel de foco em cartão | `--accent` sobre `--surface` | 6,32:1 | 7,40:1 | 3 (não texto / texto grande) |
| Contorno de campo e chip | `--border-strong` sobre `--surface` | 4,36:1 | 3,83:1 | 3 (não texto / texto grande) |
| Contorno de campo sobre o fundo | `--border-strong` sobre `--bg` | 3,70:1 | 4,19:1 | 3 (não texto / texto grande) |
| Borda do bloco ocupado sobre o céu | `--horizon-busy-edge` sobre `--horizon-sky` | 4,04:1 | 3,48:1 | 3 (não texto / texto grande) |
| Marcador de agora sobre o céu (Aurora, cor v2) | `--horizon-now` (`--aurora`) sobre `--horizon-sky` | 4,38:1 | 6,44:1 | 3 (não texto / texto grande) |
| Linha do horizonte sobre o céu | `--horizon-line` sobre `--horizon-sky` | 10,62:1 | 12,32:1 | 3 (não texto / texto grande) |
| Ícone de status neutro | `--status-neutral` sobre `--surface` | 4,36:1 | 7,80:1 | 3 (não texto / texto grande) |
| Ícone de status em andamento | `--status-progress` sobre `--surface` | 6,32:1 | 7,40:1 | 3 (não texto / texto grande) |
| Ícone de status de atenção | `--status-attention` sobre `--surface` | 5,86:1 | 7,61:1 | 3 (não texto / texto grande) |
| Ícone de status concluído | `--status-done` sobre `--surface` | 11,46:1 | 13,53:1 | 3 (não texto / texto grande) |
| Percurso à frente (tracejado) | `--path-ahead` sobre `--surface` | 4,36:1 | 3,83:1 | 3 (não texto / texto grande) |
| Linha de ritmo | `--path-pace` sobre `--surface` | 6,12:1 | 7,80:1 | 3 (não texto / texto grande) |
| Borda do arco: Reading Room | `--room-reading` sobre `--surface` | 4,00:1 | 6,93:1 | 3 (não texto / texto grande) |
| Borda do arco: Gaming Room | `--room-gaming` sobre `--surface` | 4,69:1 | 8,13:1 | 3 (não texto / texto grande) |
| Borda do arco: Reading Room sobre o fundo | `--room-reading` sobre `--bg` | 3,40:1 | 7,59:1 | 3 (não texto / texto grande) |
| Borda do arco: Gaming Room sobre o fundo | `--room-gaming` sobre `--bg` | 3,98:1 | 8,91:1 | 3 (não texto / texto grande) |
| Ponto de sala na placa: Reading Room | `--room-reading-on-plate` sobre `--room-plate` | 4,87:1 | 7,59:1 | 3 (não texto / texto grande) |
| Ponto de sala na placa: Gaming Room | `--room-gaming-on-plate` sobre `--room-plate` | 5,71:1 | 8,91:1 | 3 (não texto / texto grande) |
| Série 1 / entradas | `--data-1` sobre `--surface` | 5,40:1 | 4,56:1 | 3 (não texto / texto grande) |
| Série 2 / saídas | `--data-2` sobre `--surface` | 4,25:1 | 4,55:1 | 3 (não texto / texto grande) |
| Série 3 | `--data-3` sobre `--surface` | 5,61:1 | 3,93:1 | 3 (não texto / texto grande) |
| Série 4 | `--data-4` sobre `--surface` | 4,48:1 | 4,85:1 | 3 (não texto / texto grande) |
| Linha do zero no gráfico | `--data-zero` sobre `--surface` | 4,36:1 | 3,83:1 | 3 (não texto / texto grande) |
| Símbolo da marca | `--fg` sobre `--bg` | 9,74:1 | 14,82:1 | 3 (não texto / texto grande) |
| Texto secundário em hábito marcado e opção escolhida | `--fg-muted` sobre `--accent-wash@--surface` | 5,16:1 | 5,97:1 | 4,5 (texto) |
| Item da navegação inferior | `--fg-muted` sobre `--surface` | 6,12:1 | 7,80:1 | 4,5 (texto) |
| Contorno de hábito, opção e campo no celular | `--border-strong` sobre `--surface` | 4,36:1 | 3,83:1 | 3 (não texto / texto grande) |
| Alça da folha | `--border-strong` sobre `--surface` | 4,36:1 | 3,83:1 | 3 (não texto / texto grande) |

**Texto da pílula sobre o wash** (10% da cor do status sobre `--surface`, conta à parte porque o
wash é `color-mix`): `--fg` fica entre 9,97:1 e 10,20:1 no Dia e entre 11,24:1 e 11,29:1 na Noite.

**Pares que não carregam informação e por isso ficam fora:** `--border` (divisória decorativa,
1,29:1 no Dia) e a hachura do passado na linha do horizonte.

### 3.9 Aurora (cor v2)

Pedido do dono na iteração 2: a paleta lia monocromática. A decisão §10 criou a **Aurora**, o sol
nascente, a partir de `#E59A5C`, como contraponto quente do verde. É cor de **marca**: o eucalipto
continua sendo o único acento de interface.

| Primitivo | 50 | 100 | 200 | 300 | **400** | 500 | 600 | 700 | 800 |
|---|---|---|---|---|---|---|---|---|---|
| `--aurora-*` | `#FDF3EA` | `#F9E2CD` | `#F3C8A1` | `#ECB17E` | **`#E59A5C`** | `#C97D40` | `#A8622B` | `#874C1F` | `#5F3515` |

| Token | Dia | Noite | Uso |
|---|---|---|---|
| `--aurora` | 600 | 400 | marca gráfica que carrega informação: a linha do "agora", traço de destaque (3:1) |
| `--aurora-soft` | 400 | 400 | sol das ilustrações e do "agora", preenchimento decorativo; sem contraste exigido |
| `--aurora-text` | 700 | 300 | texto em Aurora (raro: número da manchete, rótulo editorial), 4,5:1 |
| `--aurora-wash` | 400 a 18% sobre `--surface` | 400 a 16% | faixa da manchete e do destaque editorial; texto em `--fg` |
| `--horizon-now` / `--horizon-sun` | `--aurora` / `--aurora-soft` | idem | linha e meio sol do "agora" no Hoje |

Regras: nunca em botão, link, foco, seleção, status ou entrada/saída; nunca como texto pequeno fora
de `--aurora-text`; um uso de destaque por tela (a manchete ou o "agora"), para não virar segundo
acento. Distância do acento: ΔE 17,5 (Dia) e 16,0 (Noite), OKLab ×100.

**Risco registrado:** no Dia, `--aurora` (`#A8622B`) e `--data-2` barro (`#B8652F`, saídas) quase
coincidem (ΔE 3,2). Eles não dividem componente: a Aurora não entra em gráfico de dinheiro. Se um dia
precisarem conviver, muda a série de saídas, não a Aurora.

### 3.10 Paleta categórica

Dez tintas terrosas para **categorias de gasto** e **áreas da vida / classes de tarefa**. A ordem é
fixa e foi escolhida para que vizinhas se separem bem (legenda, barras empilhadas). A Noite não é
inversão: cada cor tem tom próprio dentro da faixa de luminosidade do tema escuro.

| Token | Tinta | Dia | Noite | Gasto | Área da vida |
|---|---|---|---|---|---|
| `--cat-1` | ardósia | `#2F6DAA` | `#2E75CE` | Moradia | Trabalho |
| `--cat-2` | vinho | `#8E3255` | `#A94875` | Presentes | Família |
| `--cat-3` | oliva | `#6B7F22` | `#949C0B` | Mercado | — |
| `--cat-4` | rosa | `#BF658A` | `#D26CA0` | Lazer | Hobbies |
| `--cat-5` | mostarda | `#726203` | `#9D7600` | Casa e manutenção | Casa |
| `--cat-6` | ameixa | `#954D90` | `#7C5BA2` | Educação | Estudo |
| `--cat-7` | folha | `#2E975C` | `#33AD69` | Saúde | Saúde |
| `--cat-8` | lavanda | `#8175C9` | `#8387E8` | Assinaturas | Pessoal |
| `--cat-9` | castanho | `#803E19` | `#A0563A` | Restaurantes | — |
| `--cat-10` | petróleo | `#218FAA` | `#00A0BC` | Transporte | Dinheiro |

Quando o sentido é o mesmo, a cor é a mesma (Saúde; Educação e Estudo; Casa e manutenção e Casa;
Lazer e Hobbies; Presentes e Família). Gasto e área da vida não aparecem na mesma vista, então
Moradia e Trabalho podem dividir a ardósia. Ícones: `assets/icons/categoria-*.svg` e
`classe-*.svg` (worker de iconografia).

Como foi escolhida: candidatas geradas em OKLCH (L, C, h), descartadas as que ficavam a menos de
ΔE 5–8 das cores reservadas (eucalipto, tijolo, ocre, Aurora, ouro, plasma) ou abaixo de 3:1;
seleção por máximo-mínimo com a simulação Machado 2009 do validador; ajuste fino por subida de
encosta; ordem comum aos dois temas por busca. Ferramentas temporárias, removidas no fim.

**Validação** (`dataviz/scripts/validate_palette.js`, 24/10/2026):

| Teste | Dia (`#FFFFFF`; também `#E8EEEA`) | Noite (`#18221F`; também `#111917`) |
|---|---|---|
| Faixa de luminosidade | passa (0,43–0,77) | passa (0,48–0,67) |
| Croma mínimo 0,10 | passa | passa |
| Daltonismo, vizinhas (meta ΔE ≥ 8) | passa, pior 11,5 (oliva × rosa) | passa, pior 14,4 (oliva × rosa) |
| Visão normal, vizinhas (piso 15) | passa, pior 21,0 | passa, pior 20,9 |
| Contraste ≥ 3:1 | passa: 3,69–8,01 sobre `--surface`, 3,13–6,81 sobre `--bg` | passa: 3,01–5,69 sobre `--surface`, 3,29–6,23 sobre `--bg` |
| Daltonismo, todos os pares | **reprova**: petróleo × lavanda ΔE 4,9 | **aviso**: petróleo × rosa ΔE 6,8 |
| Visão normal, todos os pares | **reprova**: mostarda × oliva ΔE 8,0 | **reprova**: castanho × mostarda ΔE 10,2 |

Dez cores não passam em todos os pares; isso é esperado e foi o que levou à regra: **cor
categórica sempre com ícone e nome** (MASTER, invariante 20), a cor só ajuda a achar. Gráfico por
categoria mostra no máximo 6 e agrupa o resto em "Outros". Dispersão e mapa, onde qualquer par
encosta, ficam com no máximo 2 categorias com cor (§3.14).

**Chip (`.cat-chip`).** Fundo `-wash` (14% da cor sobre `--surface`, nos dois temas), borda de
1 px na cor (2 px à esquerda), ícone e nome em `--fg`. Medido:

| Par | Dia | Noite | Mínimo |
|---|---|---|---|
| `--fg` sobre `--cat-N-wash` | 9,11–9,79:1 | 10,95–12,16:1 | 4,5 |
| `--fg-muted` sobre `--cat-N-wash` | 4,86–5,23:1 | 6,31–7,01:1 | 4,5 |
| `--cat-N` (borda) sobre `--surface` | 3,69–8,01:1 | 3,01–5,69:1 | 3 |
| `--cat-N` sobre o próprio wash | 3,14–6,40:1 | 2,66–4,60:1 | 3 |

A última linha é o motivo de o ícone ficar em `--fg`: na Noite, vinho, ameixa e castanho ficam em
2,7:1 sobre o próprio wash. A borda, que fica contra a superfície, passa.

### 3.11 Intensidade (calendário e mapa de calor)

Duas escalas de 5 passos, um matiz cada, validadas com `--ordinal`:

| Token | 1 | 2 | 3 | 4 | 5 | Uso |
|---|---|---|---|---|---|---|
| `--heat-verde-*` Dia | `#82C2AA` | `#68A78F` | `#4E8D76` | `#34745E` | `#185B46` | eventos, feitos, hábitos |
| `--heat-verde-*` Noite | `#21624D` | `#3B7A63` | `#53927B` | `#6BAB92` | `#84C4AB` | idem (mais = mais claro) |
| `--heat-aurora-*` Dia | `#EAA76B` | `#DC8F4D` | `#CB792E` | `#B76413` | `#A05201` | gasto do dia (C3b; antes `#EDA369` `#D28A50` `#B77237` `#9E5A1B` `#814506`) |
| `--heat-aurora-*` Noite | `#804303` | `#9F5B1D` | `#BC763C` | `#DA9258` | `#F9AE74` | idem |

Validação: luminosidade monótona, ΔL ≥ 0,06 entre passos e matiz único (1–6°) nas quatro. O passo
1 passa o piso de 2:1 sobre `--surface` (2,05 verde e 2,05 Aurora no Dia; 2,27 e 2,11 na Noite),
mas **não** sobre o `--bg` do Dia (1,74 nas duas): a escala só vai sobre `--surface`. O verde da
escala é dado, não acento: não aparece em controle. Nunca texto sobre a cor. A Aurora mais clara
do Dia, a borda dos passos 1 e 2 e os pontos das camadas são da C3b (§3.13).

### 3.12 Contraste da cor v2 (resumo)

| Par | Dia | Noite | Mínimo |
|---|---|---|---|
| `--aurora` sobre `--bg` | 4,01:1 | 7,75:1 | 3 |
| `--aurora` sobre `--surface` | 4,72:1 | 7,07:1 | 3 |
| `--aurora` sobre `--surface-2` (céu) | 4,38:1 | 6,44:1 | 3 |
| `--aurora-text` sobre `--bg` | 5,79:1 | 9,49:1 | 4,5 |
| `--aurora-text` sobre `--surface` | 6,81:1 | 8,67:1 | 4,5 |
| `--aurora-text` sobre `--aurora-wash` | 5,93:1 | 6,50:1 | 4,5 |
| `--fg` sobre `--aurora-wash` | 9,97:1 | 10,16:1 | 4,5 |
| `--aurora-soft` (sol) sobre o céu | 2,14:1 | 6,44:1 | decorativo |
| `--cat-1..10` sobre `--surface` | 3,69–8,01:1 | 3,01–5,69:1 | 3 |
| `--fg` sobre `--cat-1..10-wash` | 9,11–9,79:1 | 10,95–12,16:1 | 4,5 |
| `--heat-*-1` sobre `--surface` | 2,05:1 | 2,11–2,27:1 | 2 (piso da escala) |
| `--heat-aurora-edge` / `--heat-verde-edge` sobre `--surface` | 4,33 / 5,52:1 | 6,40 / 6,11:1 | 3 |
| `--layer-gasto` / `-agenda` / `-feito` sobre `--surface` | 4,33 / 5,40 / 7,35:1 | 4,50 / 4,56 / 4,72:1 | 3 |
| `--layer-*` sobre `--surface-2` | 4,02 / 5,01 / 6,81:1 | 4,10 / 4,15 / 4,30:1 | 3 |
| `--fg-muted` sobre `--sky-verao` / `-outono` / `-inverno` / `-primavera` | 5,15 / 4,71 / 5,20 / 4,86:1 | 5,16 / 6,35 / 5,99 / 5,86:1 | 4,5 |
| `--aurora` (linha de hoje) sobre `--sky-*` | 3,64–4,01:1 | 4,68–5,76:1 | 3 |
| `--border-strong` (ponto "sem registro") sobre `--surface` | 4,36:1 | 3,83:1 | 3 |
| `--surface` (hachura do limite) sobre `--cat-restaurantes` | 8,01:1 | 3,02:1 | 3 |

Contas: WCAG 2.x por script a partir dos hex do `tokens.css`, washes compostos em sRGB como o
`color-mix` faz. O ui-kit refaz 69 pares no navegador para o tema aberto (51 da C3, 8 da C3b e 10
da C3c); todos passam nos dois temas (Edge headless por CDP, 24/10/2026).

### 3.13 Pedidos do calendário (C3b, 24/10/2026)

Resposta aos pedidos da V1a (`docs/brainstorm/02a-visualizacoes-mes-e-semana.md` §6). Nenhum
token mudou de nome: mudaram os valores de `--heat-aurora-1..5` do Dia e entraram tokens novos.
Validação com `dataviz/scripts/validate_palette.js` (`--ordinal` nas escalas, `--pairs all` nos
pontos); contraste com o `contrast()` do mesmo script.

| # | Pedido | Decisão | Token |
|---|---|---|---|
| 1 | Passo 1 do calor mais visível, ou borda | Borda interna de 1 px nos passos 1 e 2 quando a célula não tem número (celular, legenda). O passo 1 continua no piso de 2:1: escurecê-lo comprimiria a escala e brigaria com o pedido 3 | `--heat-verde-edge`, `--heat-aurora-edge` (= passo 4 do tema); classe `.heat-low` |
| 2 | Tinta que funcione sobre todo passo, ou regra | Regra "nunca texto sobre o calor" no MASTER (invariante 21). Nenhuma tinta serve (tabela abaixo) | — |
| 3 | Aurora 4 e 5 mais leves no Dia | Escala nova, mais clara e mais saturada: o passo 5 fica onde estava o 4 (L 0,52 contra 0,46) e o passo 3 é quase o `--aurora-500`. E o passo 5 passa a ser o topo raro (cortes nos percentis 40/65/85/95) | `--heat-aurora-1..5` (valores) |
| 4 | Cor de ponto por camada | Três pontos validados juntos; a proposta da V1a (Aurora, ardósia, acento) reprova | `--layer-gasto`, `--layer-agenda`, `--layer-feito`; primitivos `--musgo-dia`, `--musgo-noite` |
| 5 | `--cat-vida-*` como cor de bloco de agenda | Confirmado, com ícone e nome em `--fg` e o contorno 3:1 de `--horizon-busy-edge` no céu | — |
| 6 | `--pairs all` para os quadradinhos da variante B | Reprova nos dois temas (já estava em §3.10); a B saiu, e quadradinho de categoria sem nome não identifica nada | — |
| — | `--cal-agenda-ink` (provisório da V1a) | Vira alias de `--layer-agenda` | `--cal-agenda-ink` |

**1. Passo 1.** Medi 2,05:1 (verde) e 2,05:1 (Aurora nova; a antiga dava 2,09:1) contra o branco
do `--surface`. O "1,21:1" do 02a não se reproduz com os hex do `tokens.css`. O problema de fundo
continua: 2:1 é o piso de uma escala ordinal, não os 3:1 de um objeto gráfico. A borda resolve:

| Borda sobre `--surface` | Dia | Noite |
|---|---|---|
| `--heat-aurora-edge` | 4,33:1 | 6,40:1 |
| `--heat-verde-edge` | 5,52:1 | 6,11:1 |

Só nos passos 1 e 2 (os que ficam abaixo de 3:1 no Dia: Aurora 2,05 e 2,60; verde 2,05 e 2,80),
para "contorno" querer dizer "pouco". No mapa do ano, com células menores que 24 px, a borda
ocuparia um terço da célula e escureceria o passo 1; lá fica sem borda, com o valor na dica e na
tabela.

**2. Texto sobre o calor.** Contraste de cada tinta, por passo (1 → 5):

| Escala | `--fg` sobre o passo | tinta oposta sobre o passo |
|---|---|---|
| Aurora Dia (nova) | 5,59 · 4,41 · 3,44 · 2,64 · 2,02 | branco: 2,05 · 2,60 · 3,33 · 4,33 · 5,67 |
| Verde Dia | 5,59 · 4,10 · 2,94 · 2,08 · 1,43 | branco: 2,05 · 2,80 · 3,89 · 5,52 · 8,00 |
| Aurora Noite | 6,40 · 4,37 · 3,01 · 2,12 · 1,54 | `--noite-950`: 2,32 · 3,39 · 4,93 · 7,01 · 9,64 |
| Verde Noite | 5,97 · 4,20 · 3,02 · 2,21 · 1,66 | `--noite-950`: 2,48 · 3,53 · 4,91 · 6,69 · 8,90 |

Os passos 2 a 4 não aceitam texto pequeno em nenhuma das duas tintas. Daí a regra: número do dia
num círculo de `--surface`, valor ao lado ou num rótulo da superfície, como a V1a já fez.

**3. Aurora do Dia mais leve.** Mesmo matiz (56–62°), croma mais alto (0,11–0,14 contra 0,11) para
o laranja não virar marrom, e luminosidade deslocada para cima:

| Passo | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Antes (C3), L | 0,78 | 0,70 | 0,62 | 0,54 | 0,46 |
| Depois (C3b), L | 0,78 | 0,72 | 0,65 | 0,59 | 0,52 |
| Depois, contraste com `--surface` | 2,05 | 2,60 | 3,33 | 4,33 | 5,67 |

`validate_palette.js --ordinal --mode light --surface "#FFFFFF"`: passa (monótona, ΔL ≥ 0,06, passo
1 a 2,05:1, 6° de espalhamento de matiz). Terminar no `--aurora-500` (L 0,66), como sugeriu a V1a,
não cabe: cinco passos com ΔL de 0,06 a partir de um passo 1 com 2:1 descem até L 0,54. Para o mês
ficar leve de verdade, o passo 5 passa a ser raro: os cortes vêm dos percentis 40, 65, 85 e 95 do
gasto variável diário dos últimos 3 meses (antes, quintis), arredondados e escritos na legenda. No
mês de exemplo, os 22 dias de gasto ficam 9 · 6 · 4 · 2 · 1 por passo, contra 5 · 4 · 5 · 4 · 4
com quintis. Comparação lado a lado: `design-system/tomorrow-path/heat-aurora-antes-depois.png`.
A Noite não mudou: a escala invertida já é calma.

**4. Pontos das camadas.** A proposta da V1a (Aurora `#A8622B`, ardósia `#2F6DAA`, acento
`#35695B`) **reprova** no Dia: croma do acento abaixo de 0,10, daltonismo 6,6 (protan, verde ×
Aurora) e visão normal 13,0 (verde × ardósia). Na Noite (`#E59A5C`, `#2E75CE`, `#6BAB92`) reprovam a
faixa de luminosidade e o croma. Como os três pontos podem encostar em qualquer combinação quando
um falta, validei com `--pairs all`:

| Token | Dia | Noite | De onde vem |
|---|---|---|---|
| `--layer-gasto` | `#B76413` | `#BC763C` | `--heat-aurora-4` (Dia) / `--heat-aurora-3` (Noite) |
| `--layer-agenda` | `#2F6DAA` | `#4E8AD0` | ardósia (`--cat-ardosia-dia`, `--ardosia-400`) |
| `--layer-feito` | `#15632F` | `#2A9B7C` | `--musgo-dia` / `--musgo-noite` (novos) |

| Teste (`--pairs all`) | Dia (`#FFFFFF`) | Noite (`#18221F`) |
|---|---|---|
| Faixa de luminosidade e croma ≥ 0,10 | passa | passa |
| Daltonismo, pior par | passa, 8,2 (feito × gasto, protan) | passa, 9,0 (feito × gasto, protan) |
| Visão normal, pior par | passa, 19,4 (feito × agenda) | passa, 15,6 (feito × agenda) |
| Contraste ≥ 3:1 sobre `--surface` / `--surface-2` | 4,33–7,35 / 4,02–6,81 | 4,50–4,72 / 4,10–4,30 |

O verde do "feito" se separa da Aurora pela luminosidade (mais escuro no Dia, mais claro na
Noite), porque com daltonismo laranja e verde viram o mesmo amarelo-marrom. Não uso o acento: ele
é de interação e reprova no teste. O musgo do Dia fica a ΔE 5 do acento, mas o ponto é redondo e
pequeno e o acento aparece como anel, sublinhado e botão. Os pontos também passam 3:1 sobre
`--aurora-wash` e `--accent-wash` (hoje e dia selecionado): 3,65–6,40:1 no Dia e 3,38–3,63:1 na
Noite. Foi por isso que o gasto ficou no passo 4 e não no `--aurora-500`, que caía para 2,7:1
nesses fundos. Marcos (fatura, vencimento, salário) seguem como ícone em `--fg`, sem ponto.

**5. Bloco de agenda na cor da classe.** Confirmado. O bloco usa o `-wash` da classe e a borda na
cor; ícone e nome em `--fg` (9,11–9,79:1 no Dia e 10,95–12,16:1 na Noite). O ícone na cor da classe
sobre o próprio wash fica entre 2,66 e 4,60:1 na Noite, por isso não. No céu do horizonte
(`--surface-2`), vinho, ameixa e castanho da Noite ficam a 2,74–2,75:1, então quem dá os 3:1 é o
contorno `--horizon-busy-edge`, como no Hoje. No chão empilhado da Semana A as faixas ficam sobre
`--surface` (3,01–8,01:1) com 2 px de céu entre elas.

**6. `--pairs all` das categorias.** Dia: daltonismo 4,9 (petróleo × lavanda) e visão normal 8,0
(mostarda × oliva), reprova. Noite: daltonismo 6,8 (petróleo × rosa), aviso; visão normal 10,2
(castanho × mostarda), reprova. Dez cores não ficam distintas duas a duas, então quadradinho de
categoria sem nome não serve. A variante B saiu (02a §3); nada muda.

**Pares da V1a conferidos** (mesmo método): número de hoje (`--floresta-900` sobre
`--aurora-soft`) 4,97:1 no Dia. Na Noite esse par, com `--fg`, dá 1,91:1: o número de hoje na
Noite precisa de `--noite-950` sobre o sol (7,75:1). `--aurora-text` sobre `--aurora-wash` 5,93:1
(Dia) e 6,50:1 (Noite). O passo 5 da Aurora sobre `--surface` agora dá 5,67:1 (a V1a mediu 6,82;
o passo 5 antigo dava 7,53) e continua acima de 3:1 como marca.

**Para quem desenha as telas.** Os protótipos `docs/design/visualizacoes/mes-*` ligam o
`tokens.css` ao vivo e já pegam a Aurora nova. Falta trocar `--accent` pelos `--layer-*` nos pontos
do celular, aplicar `.heat-low` nas células de passo 1 e 2 sem número e, no Mês, usar os cortes
por percentil.

### 3.14 Revalidação pedida pela V1b (C3c, 24/10/2026)

Resposta a `docs/brainstorm/02b-visualizacoes-ano-e-situacionais.md` §5 (C3). Resumo: **a paleta
publicada passa nos dois temas; os valores da Noite não mudaram.** Entraram quatro tokens de céu e
três regras.

**1. Noite da paleta categórica.** A tabela da V1b cita `--musgo-400`, `--ceu-400`,
`--siena-400`, `--lavanda-400` e `--mostarda-400`. Esses nomes não existem no `tokens.css` (nem
em outro arquivo do repositório): parecem ser da paleta própria que a V1b gerou antes de a C3
publicar (02b §5, último parágrafo). Rodei de novo o validador nos valores publicados, na ordem
`--cat-1..10`:

| Teste (vizinhas) | Dia (`#FFFFFF`) | Noite (`#18221F`) |
|---|---|---|
| Faixa de luminosidade | passa (0,43–0,77) | passa: todas entre 0,48 e 0,67 |
| Croma ≥ 0,10 | passa | passa: todas ≥ 0,10 |
| Daltonismo, pior vizinho | passa, 11,5 (rosa × oliva) | passa, 14,4 (rosa × oliva) |
| Visão normal, pior vizinho | passa, 21,0 (vinho × ardósia) | passa, 20,9 (mostarda × rosa) |
| Contraste ≥ 3:1 sobre `--surface` | passa | passa |

Não há céu nem musgo na paleta categórica, então "céu × musgo" não se aplica. Mudar a Noite para
corrigir um problema que ela não tem quebraria uma ordem validada, por isso nada mudou. Os washes
seguem como estão (§3.10).

**2. Todos os pares.** Com os valores publicados, as três primeiras (`--cat-1..3`) passam em todos
os pares nos dois temas (pior daltonismo 13,3 Dia e 14,9 Noite); a quarta já reprova na Noite
(rosa × vinho, visão normal 12,3). O problema real é outro: a cor segue a categoria, então numa
dispersão as categorias não são "as três primeiras". Contei os pares que não passam (daltonismo
abaixo de 8 ou visão normal abaixo de 15):

| Tema | Pares fracos (de 45) | Trios que passam (de 120) |
|---|---|---|
| Dia | 17: ardósia × rosa, ameixa, lavanda, petróleo; vinho × ameixa, castanho; oliva × mostarda, folha; rosa × ameixa, folha, lavanda, petróleo; mostarda × castanho; ameixa × lavanda, petróleo; folha × petróleo; lavanda × petróleo | 33 |
| Noite | 14: ardósia × ameixa, lavanda, petróleo; vinho × rosa, ameixa, castanho; oliva × mostarda, folha; rosa × folha, petróleo; mostarda × castanho; ameixa × lavanda; folha × petróleo; lavanda × petróleo | 41 |

Regra no MASTER (invariante 20): pilha, barra, linha e legenda usam a ordem fixa (vizinhas);
dispersão, mapa e marcas soltas ficam com no máximo 2 categorias com cor e rótulo direto, o resto
em "Outros"; se o par estiver na lista acima, a segunda leva forma ou hachura.

**3. Passo 1 × "sem registro".** O 1,2:1 da V1b não se reproduz: o passo 1 dá 2,05:1 (verde e
Aurora) no Dia e 2,27:1 / 2,11:1 na Noite contra `--surface`; o passo 2, 2,80 / 2,60 e 3,22 /
3,10. Contra `--surface-2` o passo 1 dá 1,90:1 no Dia. Mesmo assim, num mapa de células de 14 px
a diferença entre "pouco" e "nada" fica fraca, e a solução da V1b vira regra (invariante 21):
"sem registro" é célula sem cor com ponto central de 3 px em `--border-strong` (4,36:1 Dia,
3,83:1 Noite). O passo 1 continua no piso de 2:1, que é o que a escala ordinal pede.

**4. Céu das estações.** Quatro tokens novos, tinta da estação misturada à superfície:

| Token | Tinta | Dia | Noite |
|---|---|---|---|
| `--sky-verao` | `--aurora-400` | 22% | 22% |
| `--sky-outono` | vinho (`--cat-vinho-*`) | 16% | 24% |
| `--sky-inverno` | ardósia (`--cat-ardosia-*`) | 12% | 24% |
| `--sky-primavera` | folha (`--cat-folha-*`) | 20% | 18% |

As porcentagens foram buscadas para maximizar a menor distância entre os quatro com o
`--fg-muted` ≥ 4,6:1 e a linha de hoje ≥ 3,2:1 em todos. Menor distância entre dois céus (outono × inverno): ΔE 3,8
no Dia e 5,9 na Noite (antes, com os fundos provisórios, inverno e primavera da Noite quase
empatavam). É pouco para identificar sozinho, e não precisa: a faixa é larga e o nome da estação
fica escrito. Contraste na tabela de §3.12.

**5. Aurora.** Confirmado: `--aurora-soft` sobre `--surface` no Dia dá 2,31:1, decorativo. Virou
regra (invariante 19): o sol leva anel de 2 px de `--surface` e a posição é dada pela linha
`--aurora` (4,72:1 Dia, 7,07:1 Noite).

**6. Passou do limite sobre cor de categoria.** Confirmado: `--status-attention` sobre
`--cat-restaurantes` dá 1,38:1 (Dia) e 1,67:1 (Noite). Regra (invariante 21): o trecho que passou
leva hachura de `--surface` sobre a cor da categoria (8,01:1 Dia e 3,02:1 Noite em Restaurantes;
como toda `--cat-N` fica a 3,01:1 ou mais do `--surface`, a hachura passa 3:1 em qualquer
categoria) e contorno de 2 px em `--fg`; ícone de atenção e texto carregam o sentido. Exemplo no ui-kit (`.limit-bar`).

### 3.15 Pastel das categorias (K3, iteração 3; valores refeitos na F3a, 24/10/2026)

Pedido do dono (decisão de direção §11): formas preenchidas (portais, áreas, faixas de calendário,
colinas pintadas) usam a versão **pastel** de cada cor categórica; a cor cheia fica para marcas
pequenas (ponto, ícone, borda do chip). Regra no MASTER, invariante 22.

**Como foi escolhido.** A primeira tentativa foi a da X1: a cor misturada com a superfície (35 a 55%
em OKLab). Reprovou: misturar com o branco encolhe todas as distâncias juntas, e a pior vizinha
caiu para ΔE 7,3 (visão normal) e 4,1 (daltonismo) no Dia. A solução foi tratar cada pastel como
tom próprio: mesmo matiz da cor cheia (com até alguns graus de folga), luz e croma escolhidos por
busca (subida de encosta, 24 partidas) para maximizar a pior vizinha nas **duas** ordens em uso,
com três travas: `--fg` sobre o pastel ≥ 4,8:1, luz de pastel (Dia OKLCH L 0,77–0,93; Noite
0,33–0,50) e croma ≤ 0,10. As ordens: gastos (`--cat-1..10`) e classes de vida (1, 2, 4, 5, 6, 7, 8,
10; sem oliva e castanho, então vinho encosta em rosa e lavanda em petróleo). Também pedi que
nenhum par, mesmo não vizinho, ficasse quase igual (a primeira busca, só com a ordem dos gastos,
deu vinho e rosa idênticos na Noite). Ferramentas temporárias, removidas no fim.

**Revisão B6 (F3a, 24/10/2026).** A revisão `docs/brand/09-revisao-final-a.md` (I5) achou três
pastéis saturados demais. Os dez foram refeitos no `tokens.css` (bloco "cor v3: pastel") com outras
travas: luz quase igual entre eles (Dia OKLCH L 0,875–0,925; Noite 0,395–0,445, alternando entre
vizinhas nas duas ordens), croma baixo (Dia ≤ 0,06; Noite ≤ 0,09) e o matiz da cor cheia; vinho e rosa
foram afastados pelo matiz (+25° e −18°), porque as cores cheias deles só diferem na luz. Os valores
abaixo são os de agora (MASTER §11); os da K3 ficam no fim desta seção, para histórico.

| Token | Tinta | Dia | Noite | `--fg` sobre, Dia | `--fg` sobre, Noite |
|---|---|---|---|---|---|
| `--cat-1-pastel` | ardósia | `#B9DAFD` | `#234776` | 7,92:1 | 7,80:1 |
| `--cat-2-pastel` | vinho | `#FFDDDA` | `#7E3D40` | 9,06:1 | 6,63:1 |
| `--cat-3-pastel` | oliva | `#D8E5B9` | `#4D5207` | 8,64:1 | 6,90:1 |
| `--cat-4-pastel` | rosa | `#F1C7E4` | `#643157` | 7,65:1 | 8,22:1 |
| `--cat-5-pastel` | mostarda | `#F6E5B9` | `#6A4F03` | 9,18:1 | 6,37:1 |
| `--cat-6-pastel` | ameixa | `#E3D6FF` | `#583F75` | 8,36:1 | 7,31:1 |
| `--cat-7-pastel` | folha | `#C8F3D5` | `#22623D` | 9,40:1 | 6,04:1 |
| `--cat-8-pastel` | lavanda | `#CFD2FD` | `#384176` | 7,80:1 | 7,97:1 |
| `--cat-9-pastel` | castanho | `#FFD4BF` | `#753A23` | 8,41:1 | 7,30:1 |
| `--cat-10-pastel` | petróleo | `#BFF0FF` | `#045E6F` | 9,34:1 | 6,14:1 |

Contraste com `--fg` = `#213F38` no Dia e `#E3ECE7` na Noite.

**O que se perdeu, de propósito.** Com a luz nivelada e o croma baixo, as vizinhas ficam mais perto
(ΔE OKLab × 100, nas ordens dos gastos e das classes; daltonismo pela simulação de Machado 2009, a
pior das três, por isso o número antigo da Noite difere do da validação da K3 logo abaixo):

| Medida | Antes (K3) | Agora (F3a) |
|---|---|---|
| Vizinhas, visão normal | Dia 17,0 · Noite 17,0 | Dia 6,7 (vinho × rosa) · Noite 8,1 (vinho × rosa) |
| Vizinhas, daltonismo | Dia 9,2 · Noite 7,3 | Dia 3,9 (vinho × oliva) · Noite 5,2 (vinho × oliva) |
| Pior par, qualquer | Dia 8,0 · Noite 8,0 | Dia 3,0 (ameixa × lavanda) · Noite 2,9 (ardósia × lavanda) |

É o preço de "tons pastéis" (pedido do dono). A separação entre formas vizinhas fica com o que a
invariante 22 já obriga e as regras abaixo repetem: filete ou borda na cor cheia (que não mudou), vão
de 2 px, ícone e nome. Por isso a validação da K3, a seguir, vale só como histórico: os números de
vizinhas que ela aprovou não valem mais.

Primitivos `--cat-<tinta>-pastel-dia|noite`; semânticos `--cat-N-pastel` (o tema troca); aliases
`--cat-<categoria>-pastel` e `--cat-vida-<classe>-pastel`; `[data-cat]` dá `--cat-pastel`. A Noite
não é inversão: o pastel da Noite é mais escuro que a cor cheia, para o texto claro passar por cima.
Contrastes medidos no navegador com as cores resolvidas (a seção Cor do `ui-kit.html` mostra o hex
e o contraste de cada um no tema aberto).

**Validação da K3** (`dataviz/scripts/validate_palette.js`, 24/10/2026; histórico, com os pastéis da K3):

| Teste | Dia (`#FFFFFF`; também `#E8EEEA`) | Noite (`#18221F`; também `#111917`) |
|---|---|---|
| Daltonismo, vizinhas, ordem dos gastos (meta ΔE ≥ 8) | passa, pior 9,2 (rosa × oliva) | passa, pior 11,0 (folha × ameixa) |
| Visão normal, vizinhas, ordem dos gastos (piso 15) | passa, pior 17,0 (vinho × ardósia) | passa, pior 17,1 (ameixa × mostarda) |
| Daltonismo, vizinhas, ordem das classes | passa, pior 11,3 | passa, pior 11,0 |
| Visão normal, vizinhas, ordem das classes | passa, pior 17,0 | passa, pior 17,0 (petróleo × lavanda) |
| Faixa de luminosidade e croma mínimo | **não se aplica**: o pastel é claro (Dia) ou escuro (Noite) e pouco saturado de propósito; o validador reprova esses dois testes por construção | idem |
| Contraste ≥ 3:1 sobre a superfície | **reprova de propósito**: 1,21–2,18:1 (Dia), 1,28–2,81:1 (Noite) | idem |
| Todos os pares | **reprova** (pior visão normal 8,0 nos dois temas; nenhum par idêntico) | idem |

O que os reprovados obrigam, e já está na invariante 22:

- **Quem desenha a forma é a cor cheia.** Todo preenchimento pastel leva o filete (2 a 3 px) ou a
  borda na cor cheia, que passa 3:1 contra a superfície (3,69–8,01:1 Dia; 3,01–5,69:1 Noite). O
  pastel é o "corpo"; a cor cheia é o contorno.
- **Vão de 2 px de `--surface` entre preenchimentos vizinhos** e texto (nome, número) só em `--fg`.
  `--fg-muted` sobre pastel dá 3,48 a 5,02:1 com os pastéis da F3a (2,8:1 no pior caso da K3): não usar.
- **Só sobre `--surface` ou `--surface-2`.** Sobre `--bg` o pastel do Dia chega a 1,03:1 (some).
- **Vizinhas novas.** Quando uma classe falta (a semana de exemplo não tem Hobbies nem Estudo),
  surgem vizinhas que a validação não cobriu: na semana de exemplo, com os pastéis da K3, Casa × Saúde
  ficava com ΔE 9,3 no Dia e 11,1 na Noite (visão normal, abaixo de 15); com os da F3a todas as
  vizinhas ficam mais perto (tabela acima). As cores cheias têm o mesmo limite (Pessoal ×
  Dinheiro, 13,1). Vale o que já vale para a cor cheia (invariante 20): ícone e nome na legenda,
  nome inteiro na dica, vão e filete. Dez cores pastel não passam em todos os pares, como as dez
  cheias não passam.

**O que fica com cada versão:**

| Versão | Onde | Exemplo no kit |
|---|---|---|
| cheia `--cat-N` | ponto, borda de chip, filete de 2 a 3 px, crista de colina, linha, marca de dado pequena | `.cat-chip`, filete do `.class-bar__seg`, crista do `.cat-hill` |
| wash `--cat-N-wash` (14%) | fundo de chip e de linha selecionada | `.cat-chip` |
| pastel `--cat-N-pastel` | portal, área, faixa de calendário, bloco do horizonte, colina pintada, segmento de barra | `.cat-fill`, `.cat-fill--side`, `.class-bar`, `.cat-hill`, `.live-sky__block` |

**Pastéis da K3, substituídos na F3a** (só histórico; não use):

| Token | Dia | Noite | `--fg` sobre, Dia | `--fg` sobre, Noite |
|---|---|---|---|---|
| `--cat-1-pastel` | `#8FC2E6` | `#25364D` | 6,02:1 | 10,17:1 |
| `--cat-2-pastel` | `#FFDDE6` | `#8C4B67` | 9,13:1 | 5,25:1 |
| `--cat-3-pastel` | `#B6CA80` | `#4D5100` | 6,41:1 | 6,99:1 |
| `--cat-4-pastel` | `#E799B7` | `#53213B` | 5,26:1 | 10,57:1 |
| `--cat-5-pastel` | `#F8E99D` | `#795C11` | 9,35:1 | 5,20:1 |
| `--cat-6-pastel` | `#D1B9CE` | `#614A7C` | 6,30:1 | 6,27:1 |
| `--cat-7-pastel` | `#B0FAC8` | `#256F44` | 9,47:1 | 5,07:1 |
| `--cat-8-pastel` | `#B3A9F0` | `#3E3774` | 5,37:1 | 8,69:1 |
| `--cat-9-pastel` | `#FEBFA1` | `#622205` | 7,19:1 | 9,95:1 |
| `--cat-10-pastel` | `#83EAFE` | `#0D707B` | 8,27:1 | 4,81:1 |

### 3.16 Céu vivo (K3, a partir da W1)

Os tokens da W1 (`docs/research/10-ceu-vivo.md` §2) entraram no `tokens.css` como bloco próprio da
camada de componente, sem mudar valor. Três ajustes: quatro valores que repetiam primitivos viraram
referência (`--ceu-dourada-veu` = `--aurora-400`, `--nevoa` = `--bruma-100`, `--chao-tinta-clara` =
`--bruma-50`, `--chao-tinta-escura` = `--floresta-900`); as cores soltas do protótipo viraram token
(`--ceu-sol-baixo` = `--aurora-400`, `--ceu-sol-alto` `#F8DCA6`, `--ceu-lua` `#E9EEF0`,
`--ceu-estrela` = `--bruma-50`, `--ceu-nuvem-clara` `#FFFFFF`, `--ceu-nuvem-chuva` `#5B6670`); e a
lua passou a ter altura e fase reais (`ceu.js`, baixa precisão).

O céu não muda com o tema da interface: são as mesmas paradas no Dia e na Noite; a Noite só
escurece a janela em 0,1 de luz (`--ceu-tema-escurece`). Paradas pela altura do sol: noite −14°,
hora azul −7°, aurora/ocaso −2°, dourada 3°, dia 14°; manhã e tarde têm paradas próprias perto do
horizonte (a tarde mais quente e mais rosada).

| Par | Dia | Noite | Mínimo | Como |
|---|---|---|---|---|
| tinta da linha × chão, pior caso do dia, 4 climas | 5,67:1 (neblina, 17:50) | 6,92:1 (neblina, 17:50) | 3 | medido no navegador de 5 em 5 min, 05:00–23:00, São Paulo, 24/10/2026; pior do céu limpo 6,08 / 7,43 |
| rótulo de nascer e pôr na tinta | aparece só se ≥ 4,5:1 | idem | 4,5 | o script confere a cada atualização |
| `--fg` sobre o bloco pastel | 7,65–9,40:1 | 6,04–8,22:1 | 4,5 | §3.15 (pastéis da F3a) |
| contorno do bloco (`--sky-ink`) × chão | igual à linha | igual à linha | 3 | |
| "agora" (`--aurora-text` sobre `--surface`, `.stage__tag`) | 6,81:1 | 8,67:1 | 4,5 | |
| `.weather-chip` (borda `--border-strong` × `--surface`) | 4,36:1 | 3,83:1 | 3 | texto em `--fg` |
| aviso (`--bg` sobre `--fg`, texto e anel do botão) | 9,74:1 | 14,82:1 | 4,5 | §5.3 do MASTER |

---

## 4. Tipografia

| Família | Papel | Arquivo local | Licença |
|---|---|---|---|
| **Newsreader** (Production Type) | títulos, números do almanaque e do horizonte, logotipo | `fonts/newsreader-latin-standard-normal.woff2` (variável: wght 200–800, opsz 6–72; 132 KB) | OFL 1.1, `fonts/OFL-Newsreader.txt` |
| **Inter** (Rasmus Andersson) | toda a interface, valores, tabelas | `fonts/inter-latin-wght-normal.woff2` (variável: wght 100–900; 48 KB) | OFL 1.1, `fonts/OFL-Inter.txt` |
| mono do sistema | caminhos de arquivo e logs de importação | nenhum (`ui-monospace, Consolas`) | — |

Fontes (verificado, 24/10/2026): woff2 do subconjunto latin da Fontsource 5.3.0
(`https://cdn.jsdelivr.net/npm/@fontsource-variable/newsreader@5.3.0/files/` e `…/inter@5.3.0/files/`),
licenças em `https://raw.githubusercontent.com/google/fonts/main/ofl/newsreader/OFL.txt` e
`…/ofl/inter/OFL.txt` (os dois começam com "licensed under the SIL Open Font License, Version
1.1"). O subconjunto latin cobre os acentos do pt-BR. Baixados uma vez, servidos do disco; nada
de CDN em tempo de execução (`fonts.css`).

**Regra da família:** Inter é a voz da casa; cada lugar tem a sua fonte de título (Fraunces no
Reading Room, Outfit no Gaming Room, Newsreader no TomorrowPath).

**Escala** (igual às salas, 1,25 a partir de 16 px): `--step--1` 12,8 · `--step-0` 16 ·
`--step-1` 20 · `--step-2` 25 · `--step-3` 31 · `--step-4` 39 · `--step-5` 49 · `--step-6` 61.
`h1` = step-4, `h2` = step-2, `h3` = step-1. Step-5 para o título da folha do mês e os números
do almanaque; step-6 só para o ano.

| Uso | Família e peso | Detalhe |
|---|---|---|
| Títulos h1–h3 | Newsreader 500 | `font-optical-sizing: auto`, entrelinha 1,1 |
| Número grande (almanaque, capacidade do dia, folha do mês) | Newsreader 400/500 | algarismos tabulares e de caixa alta |
| Corpo | Inter 400, 16 px | entrelinha 1,5, linha até 68 caracteres |
| Rótulo, botão, valor | Inter 500/600 | — |
| Legenda, eixo, pílula | Inter 400/500, 12,8 px | — |
| Dinheiro | Inter 600 | `font-variant-numeric: tabular-nums` sempre |

Sem caixa alta espaçada nos rótulos de seção (diferente do Gaming Room): o TomorrowPath é editorial,
e a hierarquia vem do tamanho e da Newsreader.

---

## 5. Iconografia

- Grade de 24 px, traço de 2 px, pontas e junções redondas, sem preenchimento (exceto o meio
  disco de "em andamento"). É o mesmo desenho do **Lucide**, que o Gaming Room usa via
  `lucide-react`. Ao implementar, use Lucide e só desenhe à mão o que não existir.
- Ícone sempre com nome visível na navegação; `aria-hidden="true" focusable="false"`.
- **Ícones próprios: `assets/icons/` e `07-iconografia.md` (fonte).** O ui-kit usa esses
  desenhos desde a revisão B3a: Hoje, Semana, Mês, Ano, Dinheiro, Tempo, Metas, Salas, Parcela,
  Estorno, Compra internacional, Importar arquivo, Importado, Revisado, Fechado, Pausar e Sem
  conexão com o PC. Ano é o volume fechado; o livro aberto é só do Reading Room. Metas é um
  percurso que sobe até a bandeira, sem forma de "S"; Compra internacional é a moeda com duas
  setas, não o globo.
- Ficam como espécime no kit, para trocar pelo Lucide: Entrada (círculo com +), Saída (círculo
  com −), Em andamento, Concluído, Atenção, Erro.
- O ícone de Salas é uma porta, não o símbolo da marca.

## 6. Ilustração e imagem

- Recortes planos de janela e horizonte, na tinta ou em `--fg-muted`, sem textura, sem
  fotografia, sem folhagem (decisão §2 e §7a).
- Só na tela de abertura, nos estados vazios e na capa do almanaque.
- **Estados vazios usam as ilustrações de `assets/brand/ilustracoes/`** (160–240 px, `alt=""`
  quando o texto explica), conforme `05-ilustracoes.md`; o kit usa
  `02-dinheiro-sem-importacao.png` a 200 px no "Nenhum lançamento em outubro". O símbolo fica só
  na abertura e na capa (MASTER, invariante 18).
- Na tela de trabalho, a cor vem das capas de livros e jogos das salas. Capa sem imagem vira
  placa escura com o ponto da sala, nunca imagem quebrada.

## 7. Movimento

- Tudo dentro de `@media (prefers-reduced-motion: no-preference)`. Sem essa preferência, o
  elemento aparece no estado final.
- Durações: `--motion-fast` 150 ms (hover), `--motion-base` 200 ms, `--motion-slow` 320 ms
  (abrir painel, trocar de mês), `--motion-shimmer` 1400 ms (esqueleto); curva `--ease-out`.
- Um movimento por tela, só `opacity` ou cor. No Hoje é o sol do "agora" aparecendo ao abrir.
  O marcador anda sozinho uma vez por minuto, sem animação. Nada em loop além do esqueleto de
  carregamento.

## 8. Gráficos

- O gráfico só entra quando o número sozinho não basta: o fluxo de caixa de seis meses entra; o
  almanaque não tem gráfico.
- Um eixo só. Grade em `--border`, linha do zero em `--border-strong` (3:1), rótulos de eixo em
  `--fg-muted` com algarismos tabulares.
- Colunas finas com topo arredondado de 4 px e base reta no zero, 2 px de vão entre as colunas do
  mesmo mês.
- Legenda sempre presente para duas séries ou mais, com ícone e sinal ("Entradas (+)",
  "Saídas (−)"). Rótulo direto só no mês mais recente.
- Hover e foco por teclado em cada mês mostram dica com os três valores; cada mês é um `<g>`
  focável com `aria-label` completo.
- Toda série tem equivalente em tabela ("Ver em tabela", `<details>`).
- Abaixo de 704 px de largura o gráfico rola no próprio contêiner, para o texto do SVG não ficar
  menor que 80% do tamanho.

## 9. Responsivo e celular

O celular faz parte do MVP (brief de produto, princípio 8 e F-02 a F-05). A regra é a mesma do
modo Sala do Gaming Room: **a tela pequena só troca tokens**. Nenhum componente tem uma segunda
implementação para o celular.

| Faixa | Referência | O que muda |
|---|---|---|
| Desktop | 1440 px (kit a 1280) | escala 1,25; margem `--gutter` 32 px; navegação em trilho lateral (a desenhar nas telas); alvo de 32 px com mouse |
| Tablet | 720–1023 px | igual ao desktop; com toque (`pointer: coarse`) o alvo sobe para 44 px |
| Celular | **390 px** (até 719 px) | escala 1,2 (títulos menores, corpo continua 16 px); legenda mínima de 13 px; margem de 16 px; alvo de 44 px; navegação inferior com os quatro rituais; horizonte com 48 px de altura |

**Tokens** (`tokens.css`, bloco "Celular e toque"): `--target-min` 44 px em
`@media (pointer: coarse)` e até 719 px; `--step--1 … --step-6` em razão 1,2 (13 · 16 · 19 · 23 ·
28 · 33 · 40 · 48 px); `--gutter` 16 px; `--bottom-nav-height` 64 px; `--safe-bottom` com
`env(safe-area-inset-bottom)` para o iPhone; `--sheet-radius` e `--sheet-max-height` para a folha.

**Componentes novos no kit** (`ui-kit.css`, seção "Celular"):

| Bloco | O que faz | Regra |
|---|---|---|
| `.bottom-nav` | barra fixa no pé da tela com Hoje, Semana, Mês e Ano | ícone + nome sempre; o ritual atual leva `aria-current="page"`, filete de 2 px no acento e nome em semibold. Dinheiro, Tempo, Metas e Salas ficam dentro dos rituais, não na barra |
| `.sheet` | folha que sobe de baixo, no lugar do modal largo | alça decorativa, título, conteúdo e ações empilhadas em largura cheia; em produção é um `<dialog>` nativo; no desktop o mesmo bloco vira diálogo estreito |
| `.choice-list` / `.choice` | escolha em lista (categoria, destino da tarefa) | um botão `aria-pressed` por opção, alvo cheio, escolhido com borda de 2 px, wash e ícone de concluído |
| `.habit` | marcar hábito com um toque | feito = ícone de concluído + a palavra "feito", nunca só cor |
| `.capture` | anotar tarefa: campo + botão na mesma linha | `<label>` visível |
| `.connection-note` | aviso "sem conexão com o PC" (F-05) | texto e ícone, borda neutra; não é cor de erro |

**Responsivo por contêiner.** A linha do horizonte e a lista de lançamentos usam
`container-type: inline-size` e `@container (max-width: 560px)`. O mesmo componente se ajusta à
largura que recebe: na coluna do desktop, na moldura de celular do kit ou no celular de verdade.
Acima de 560 px, o rótulo de um bloco estreito corta com reticências dentro do bloco
(`overflow: hidden; text-overflow: ellipsis`) e nunca invade o céu. Abaixo de 560 px, os blocos do
horizonte perdem o rótulo (os nomes ficam na lista logo abaixo, que já é o equivalente em texto e
tem todos os blocos da faixa) e a escala mostra uma hora a cada quatro. A tabela de lançamentos
vira lista empilhada: data e valor na primeira linha, descrição e detalhes, depois a situação. Os
cabeçalhos continuam no DOM para o leitor de tela.

**O que se faz na rua** (kit, seção "Celular", molduras de 390 × 844):

- Hoje: consultar o dia e a capacidade, anotar tarefa, marcar hábito, enviar o PDF da fatura;
  aviso de sem conexão quando o PC não responde.
- Mês: revisar lançamentos em lista; a categoria abre numa folha com opções de toque.

**O que fica de propósito como no desktop:** o gráfico de fluxo de caixa e o percurso da meta
rolam no próprio contêiner abaixo de 704 px, para o texto do SVG não encolher; a tabela "Ver em
tabela" é a leitura recomendada no celular. As sete janelas da semana ficam justas a 390 px:
cabem, mas "sáb 24, hoje" quebra em duas linhas.

Captura: `design-system/tomorrow-path/specimen-mobile.png` (página inteira a 390 px, tema Dia).

## 10. Aplicações

| Peça | Arquivo | Decisões |
|---|---|---|
| Ícone do app | `assets/brand/app-icon.svg` (512) | placa floresta com raio de 112 (22%), símbolo bruma ocupando 50% da largura; legível a 32 px |
| Favicon | `assets/brand/favicon.svg` (16) | desenho próprio na grade de 16: arco e beiral de 2 px alinhados ao pixel, colina como massa, estrada como entalhe de ~1,5 px, sol de 3,5 px; placa floresta para funcionar em aba clara e escura. A 16 px a estrada vira um entalhe e quem identifica é a silhueta da janela com a metade de baixo cheia |
| Banner do README | `assets/brand/readme-banner.svg` (1280 × 320) | assinatura horizontal na bruma; a linha do horizonte do símbolo continua de ponta a ponta em pedra; abaixo do logotipo, alinhada à esquerda dele, a frase "Trace your path." em Newsreader 400 (opsz 24, kerning da fonte) convertida em curvas, em pedra `#53665F` (5,20:1 na bruma); `<title lang="en">` "TomorrowPath. Trace your path." |
| Tela de abertura | esboço no ui-kit (`.kit-splash`) | fundo `--bg`, símbolo de 72 px, "TomorrowPath" em Newsreader 39 px, "Trace your path." logo abaixo (`lang="en"`), a data de hoje em `--fg-muted`; sem animação além do fade padrão |
| Aplicações rasterizadas | `assets/brand/aplicacoes/` (banner, abertura e capa do almanaque, Dia e Noite, e a prancha `conferencia.png`) | recompostas na V3 só na linha da frase: Newsreader opsz 72, peso 400, mesma linha de base e alinhamento da frase anterior; o resto da peça não mudou. Tamanhos e cores em `06-aplicacoes.md` |

Conferência: os SVGs de `assets/brand/` abrem no navegador (Edge). O ícone do app e o favicon
foram renderizados a 16, 32, 64 e 512 px e rasterizados num canvas de 16 e 32 px para conferir
os pixels (`assets/brand/estudos/final-marca.png`).

## 11. Avaliação da sugestão automática do ui-ux-pro-max

Registro bruto em `referencias/ui-ux-pro-max-sugestao.md` (consulta de 24/10/2026).

| Item sugerido | Avaliação | Fica? |
|---|---|---|
| Padrão "Product Demo + Features" (hero, vídeo, CTA) | é estrutura de landing page; o TomorrowPath é um app pessoal sem venda | não |
| Glassmorphism, blur 10–20 px, camadas | lê como SaaS financeiro; blur custa desempenho e atrapalha o contraste medido | não |
| Primária `#1E40AF` + secundária `#3B82F6` ("azul de confiança") | segundo e terceiro acentos; contraria a regra de um acento só | não |
| Acento `#059669` ("verde de lucro") | verde = dinheiro entrando, que a decisão §5 proíbe | não |
| Fundo `#0F172A` escuro como padrão | o TomorrowPath abre de dia | não |
| Caveat + Quicksand, via Google Fonts | manuscrita infantiliza números; CDN é proibido | não |
| "Evitar fundo branco puro" | coincide em parte: o fundo é bruma; a superfície branca fica só nos cartões | em parte |
| Checklist de pré-entrega (sem emoji como ícone, foco visível, movimento reduzido, contraste 4,5:1, larguras 375–1440) | vale e está no checklist do MASTER | sim |
| Buscas por domínio de gráfico (fluxo de caixa, calendário, heatmap) | úteis como lista de formas; aplicadas com a paleta validada (§3.7) | sim, como referência |

Mesmo destino que o Gaming Room deu à sugestão dele: fica o checklist, sai a estética.

---

## 12. O que foi entregue e como conferir

| Caminho | O quê |
|---|---|
| `assets/brand/tomorrowpath-*.svg` | 12 peças de marca (4 × 3 versões) |
| `assets/brand/app-icon.svg`, `favicon.svg`, `readme-banner.svg` | aplicações |
| `assets/brand/estudos/*.svg` e `*.png` | as 30 variações do símbolo, os testes do logotipo e as capturas de comparação |
| `design-system/tomorrow-path/MASTER.md` | contrato de reuso |
| `design-system/tomorrow-path/tokens.css` | tokens em três camadas, Dia e Noite, `data-area`/`data-room` |
| `design-system/tomorrow-path/fonts.css` + `fonts/` | `@font-face` locais, dois woff2, duas licenças OFL |
| `design-system/tomorrow-path/ui-kit.html` + `ui-kit.css` | espécime nos dois temas |
| `design-system/tomorrow-path/specimen-light.png`, `specimen-dark.png` | capturas de página inteira a 1280 px (Edge headless, refeitas com a marca TomorrowPath) |
| `design-system/tomorrow-path/specimen-mobile.png` | página inteira a 390 px, tema Dia (iframe de 390 px no Edge headless, porque a janela headless não fica tão estreita) |
| `.superdesign/design-system.md` | restrição curta em inglês para o Superdesign |

Conferido em 24/10/2026, servindo a raiz do repositório com `python -m http.server`:

- `ui-kit.html` e `ui-kit.html?theme=dark`: na primeira versão, zero erro e zero aviso no
  console do Playwright. Depois da troca de nome conferi pelo Edge headless com
  `--enable-logging`, que registra o console da página (testei com um `console.error` de prova):
  nenhuma mensagem nos dois temas. O log do servidor só tem respostas 200 e 304, e o HTML não tem
  URL externa (HTML, três CSS, dois woff2, SVGs de `assets/brand/`).
- A 390 px, a página não rola na horizontal (conferido na captura do celular); gráfico e
  percurso rolam no próprio contêiner; horizonte e lançamentos se ajustam por contêiner.
- A abertura direta do disco (`file://`) **não foi testada**: o Playwright desta sessão bloqueia
  `file:`. O kit não depende de servidor (caminhos relativos, sem `fetch`). No Chromium, carregar
  `@font-face` de `file://` costuma funcionar; no Firefox pode cair na fonte de reserva.

## 13. Pendências e riscos

1. **Teste com o dono:** a leitura de "janela com estrada até o amanhecer" é minha. Vale mostrar
   o símbolo a 16, 32 e 128 px para o Felipe sem contexto e perguntar o que ele vê.
2. **A 16 px a estrada vira entalhe** e o sol, 2–3 pixels. O favicon se apoia na silhueta da
   janela. Se o caminho tiver de aparecer a 16 px, a saída é um favicon só com janela e estrada,
   sem o sol.
3. **Mais peso visual:** a colina cheia deixa o símbolo mais denso que a versão só de traço. Ao
   lado do logotipo funciona; em tamanhos médios (24–48 px) ele pesa mais que os ícones de
   interface, o que é esperado de uma marca.
4. **Celular:** a barra inferior e as folhas estão no kit, mas o trilho lateral do desktop e o
   comportamento de tablet em pé ficam para as telas (D1). A semana a 390 px fica justa.
5. **Paleta de dados com 4 séries** não serve para dispersão nem mapa (§3.7).
6. **"Automático (seguir o sistema)"** está decidido (§3.3), mas o bloco de CSS só entra com a
   tela de Ajustes.
7. **Lucide** fica para as ações comuns e para os estados genéricos do kit; os conceitos próprios
   usam `assets/icons/` (§5).

## 14. Correções da revisão B3a

Parte C1b (visual, ícones e design system), aplicada em 24/10/2026 a partir de
`04-revisao-de-marca-identidade.md`. O vocabulário segue a seção "Vocabulário fixado" de
`02-voz-e-tom.md` (C1a), conferida no fim do trabalho: os textos do kit batem com ela.

| Achado | O que mudou | Onde |
|---|---|---|
| I1 (no kit e no MASTER) | passo "Revisando: 4 para revisar" virou "Revisado: faltam 4 para revisar"; MASTER §5 e §2 deste documento dizem importado → revisado → fechado | `ui-kit.html` (Mês), `MASTER.md` §5, §2 |
| I2 (no kit e no MASTER) | botão "Concluir fechamento" virou "Fechar outubro"; regra do botão no MASTER com verbo e objeto | `ui-kit.html` (Botões), `MASTER.md` §5 |
| I3 (números no kit) | Hoje mostra "Livre 4 h 43 · Planejado 1 h 25 · Sobra 3 h 18" com a nota da folga, no desktop e no celular; a Semana mostra "sáb 24, hoje · 1 h 25" | `ui-kit.html` (Hoje, Semana, Celular), §2, MASTER `.horizon` |
| I5 | Metas e Desistir da meta redesenhados numa curva só, sem forma de "S"; conferidos a 16–32 px nos dois temas | `assets/icons/metas.svg`, `desistir-sem-culpa.svg`, `catalogo.html`, `catalogo.png`, `07` §4 e §6 |
| I6 | `assets/icons/` virou a fonte; o kit trocou 14 desenhos pelos de lá (Ano = volume fechado, Metas = percurso com bandeira, Compra internacional = moeda com setas) e ganhou Importado, Revisado e Fechado; o livro aberto ficou só para o Reading Room | `ui-kit.html` (símbolos e Iconografia), §5, `07` §7, `MASTER.md` (Onde está, §2, invariante 14) |
| I7 | invariante 17: foco nunca cai no `<body>`; folha e diálogo devolvem o foco a quem abriu ou ao próximo item; item novo no checklist | `MASTER.md` §3, §5 (`.sheet`), §9 |
| I8 | rótulo do bloco do horizonte corta com reticências dentro do bloco; a lista do celular ganhou "09:00 Caminhada (feito)" | `ui-kit.css` (`.horizon__block-label`), `ui-kit.html`, §9 |
| I9 | estado vazio usa ilustração (`02-dinheiro-sem-importacao.png` a 200 px, `alt=""`); o símbolo fica só na abertura, na capa e no logo | `ui-kit.html`, `ui-kit.css`, §6, `MASTER.md` invariante 18 |
| I10 | câmbio "US$ 19,99 → R$ 109,15 (cotação R$ 5,46)"; estorno com ícone de estorno e nome acessível "Estorno de R$ 64,90" | `ui-kit.html` (Mês e Celular), `MASTER.md` `.ledger` |
| Sinal do valor (§5 da revisão) | "− R$ 157,90" virou "−R$ 157,90"; "+ R$" virou "+R$", inclusive no espécime de tipo | `ui-kit.html` |
| M4 | fora da lista da C1b; já corrigido por outro worker: conferi que os `<title>` das versões invertida e mono dizem só "TomorrowPath", com a variante num comentário | `assets/brand/*-invertida.svg`, `*-mono.svg` |
| M5 | nada a mudar no visual: o kit já usa "Hoje · TomorrowPath"; a correção do exemplo é da C1a | — |
| M6, M8 | pílula concorda com o objeto e leva o objeto quando a palavra se repete na tela | `MASTER.md` invariante 5 |
| M9 | "Revisado" com o ícone de revisado; "Fechado" com o de fechado; "Parcela antiga" saiu da coluna Situação e foi para a linha de detalhe | `ui-kit.html` (pílulas, passos, lançamentos) |
| M10 | Dia continua padrão; Ajustes > Aparência oferece "Automático (seguir o sistema)". O bloco de CSS entra com a tela de Ajustes | §3.3, §13, `MASTER.md` invariante 6 |
| M11 | fora da lista da C1b; já registrado por outro worker como exceção à regra do acento | `05-ilustracoes.md`, "Nota da revisão de marca" |
| M12 (visual) | "Sobrou" virou "Sobra do mês" (folha, tabela e dica do gráfico); aviso sem conexão com o texto fixado; "Enviar PDF da fatura" mantido, como o glossário fixou | `ui-kit.html` |
| M15 | o segundo `<h1>` (frase de marca no espécime de tipo) virou `<p>` no tamanho de h1 | `ui-kit.html` |
| Capturas | `specimen-light.png` e `specimen-dark.png` (1280 px de janela), `specimen-mobile.png` (390 px de janela) e `catalogo.png` (1440 px), página inteira, Chromium do Playwright servido por HTTP local; a largura útil é a da janela menos a barra de rolagem | `design-system/tomorrow-path/`, `assets/icons/` |

Conferido no navegador depois das mudanças: um `<h1>` só; nenhum bloco do horizonte com conteúdo
além da borda (1280 e 390 px); nenhuma rolagem horizontal a 390 px; todos os `<use>` com símbolo
existente; ilustração carregada; zero erro ou aviso no console nos dois temas e no catálogo.

Fora da lista da C1b e conferido no fim: `.superdesign/design-system.md` já diz "revisado →
fechado" com "Revisado: faltam 4 para revisar". Nenhum achado visual ficou sem destino.
