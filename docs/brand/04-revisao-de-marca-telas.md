# 04 — Revisão de marca, parte telas (B3b)

Revisão independente, somente leitura, feita em 24/10/2026 com as skills
`marketing:brand-review` (método principal), `design:accessibility-review` e
`design:design-critique`. Objeto: os 19 HTML e 38 PNG de `docs/design/drafts/` (grupos D1a, D1b e
D1c) e as três críticas `critica-d1*.md`. Régua: `01-plataforma-de-marca.md`, `02-voz-e-tom.md`,
`MASTER.md`, `tokens.css` e `ui-kit.html`. A parte de identidade (documentos, kit, logos) é da B3a,
em `04-revisao-de-marca-identidade.md`; quando um achado nasce lá, cito o número dela.

Como revisei: li o código-fonte de cada HTML, extraí o texto visível e os nomes acessíveis por
script, olhei os PNG (Dia, Noite e celular) e recalculei os contrastes a partir do `tokens.css`. Não
abri as telas num navegador nem usei leitor de tela; os dados de console, rede e teclado das
críticas não foram verificados de novo por mim.

## 1. Resumo

**Aprovado com ressalvas.** Cada tela, sozinha, segue bem a voz: sem culpa, sem exclamação, com
número e próximo passo, dinheiro sem verde e vermelho, status com ícone e texto. O problema está
**entre** as telas: três workers fizeram três cascas, duas barras inferiores e nomes diferentes
para a mesma coisa. 2 achados críticos, 7 importantes e 20 menores. As três correções mais
importantes:

1. **Uma casca e uma barra inferior para o app todo** (C1): no celular, Hoje, Semana, Mês, **Ano**
   (como no kit), com as áreas numa faixa no topo; no desktop, uma só barra lateral.
2. **A frase de marca certa na capa do almanaque** (C2): "Planos que cabem." → "Um caminho que cabe."
3. **Um conjunto de dados e um nome por coisa entre as telas** (I1 a I3): curso "Encerrada" num
   lugar e "Desisti" no outro; "Amanhã" e "Para amanhã"; Gaming Room aberto no Hoje e fechado em
   Salas; sábado com 1 h 25 planejada no Hoje e 5 h 15 na Semana.

### As fontes da verdade servem de guia para telas?

Sim. Plataforma e voz são claras, têm exemplo certo e errado e regras que dá para conferir na tela
(a B3a chegou à mesma conclusão). As telas mostraram cinco lacunas, que viram regra no glossário:
estados dos itens de lista (filme, série, curso), rótulos do destino de tarefa aberta, "sobra" do
dia (B3a, I3), a conexão com o PC no celular ("PC respondeu às…") e a ação "Reabrir fechamento".
Falta também, no MASTER, dizer como as áreas aparecem no celular.

---

## 2. Achados por severidade

### Crítico

#### C1. Três cascas no desktop e duas barras inferiores no celular

**Onde**

| | D1a (Hoje, Encerramento, Captura) | D1b (Mês, Importação, Semana) | D1c (Metas, Ano, Salas) |
|---|---|---|---|
| Desktop | barra lateral; rituais, filete, áreas; tema no pé (`<button aria-pressed>` "Noite"); sem Ajustes; sem link de pular | cabeçalho com logo grande sobre placa clara, data e tema (link que mostra o destino: "Noite"/"Dia"); barra lateral de 158 px com títulos "Rituais" e "Áreas"; migalha "Mês / Fechamento"; link de pular | barra lateral como a da D1a, com Ajustes no pé; sem botão de tema; Dinheiro, Tempo e Ajustes com `href="#"`; sem link de pular |
| Celular | `.bottom-nav` do kit: **Hoje, Semana, Mês, Ano**; sem logo; sem acesso às áreas | `.mobile-nav` própria (56 px, `env()` cru, `outline` redefinido): **Hoje, Semana, Mês, Metas**; cabeçalho com logo e botão "Noite"; "Metas" aponta para `metas-detalhe.html` (desktop) | `.bottom-nav` do kit com **Ano** + faixa de áreas no topo (Dinheiro, Tempo, Metas, Salas) |
| Para onde vão Dinheiro e Tempo | `mes-fechamento.html` e `semana.html` | idem | `#` |

**O que está errado:** o app parece três produtos. Quem vai do Hoje (D1a) para o Mês (D1b) no
celular vê o item "Ano" virar "Metas" e a barra mudar de altura e de desenho. A D1b recriou a barra
em vez de usar a do kit, contra o MASTER §3, invariante 16 ("a navegação é a barra inferior com os
quatro rituais (`.bottom-nav`)"; "nenhum componente tem versão separada para celular") e a
invariante 9 (componente não redefine `outline`). A D1c já tinha pedido essa decisão
(`critica-d1c.md` §7).

**Por que importa:** a plataforma (§10) faz dos rituais a navegação principal e das áreas a
secundária. Navegação que muda de tela para tela é o erro de consistência que o usuário sente
primeiro, e cada implementação futura vai copiar uma das três.

**Correção.** Minha recomendação:

1. **Celular: barra do kit, sem mudança: Hoje, Semana, Mês, Ano.** Segue a plataforma, o MASTER, o
   ui-kit e duas das três entregas. Ano pouco usado no celular é um custo real, mas "Metas" na
   barra quebra a regra "rituais na barra, áreas fora dela". Se o dono quiser Metas na barra, a troca
   é no kit e no MASTER primeiro, nunca tela a tela.
2. **Áreas no celular: a faixa da D1c vira bloco do kit** (`.area-strip`) e entra em toda tela de
   celular, inclusive no Hoje. No desktop, Dinheiro e Tempo levam para o lugar certo assim que a
   tela existir; até lá, link desabilitado com `aria-disabled="true"`, nunca `href="#"` nem um
   ritual no lugar.
3. **Desktop: uma barra lateral** (`.app-nav`, novo bloco do kit) feita da base D1a/D1c, com o que a
   D1b tem de melhor: títulos "Rituais" e "Áreas" (ajudam leitor de tela e olho), link "Pular para
   o conteúdo" e migalha. Ajustes no pé, como na D1c (plataforma §10). Tema num só padrão: o
   `<button aria-pressed>` "Noite" da D1a, no pé da barra; no celular, só em Ajustes › Aparência.

| Antes | Depois |
|---|---|
| D1b celular: `<nav class="mobile-nav" aria-label="Rituais no celular">` Hoje · Semana · Mês · Metas | `<nav class="bottom-nav" aria-label="Rituais">` Hoje · Semana · Mês · Ano (marcação do `ui-kit.html`, linhas 656–661) |
| D1a celular: sem caminho para Dinheiro, Metas e Salas | faixa de áreas no topo, igual à da D1c |
| D1c desktop: `<a class="nav__link" href="#">Dinheiro</a>` | `<a class="nav__link" aria-disabled="true">Dinheiro</a>` até a tela existir |
| três rótulos: "Navegação principal", "Principal", "Rituais no celular" | "Navegação principal" (desktop) e "Rituais" (celular) |

#### C2. Frase de marca errada na capa do almanaque

**Onde:** `ano.html` e `ano-celular.html`, abaixo da ilustração da capa; PNG `ano.png`,
`ano-noite.png`, `ano-celular*.png`. A justificativa está em `critica-d1c.md` §4: "a frase de
marca 'Planos que cabem.', que a B2a liberou para a capa do almanaque".

**O que está errado:** a capa do almanaque é um dos três lugares onde a frase de marca aparece
(plataforma §5, "Onde usar"), e a frase escolhida é "Um caminho que cabe.". A B2a não liberou
"Planos que cabem." para a capa: ela fica só no pitch e no brief, como descrição do trabalho, e
como alternativa se o dono preferir uma frase sem imagem (`02-voz-e-tom.md` §6, "O que fica em
aberto", item 1). A afirmação da crítica é falsa.

**Por que importa:** é a única vez que a frase de marca aparece nas telas, e aparece errada. Em
pt-BR, a frase é o único lugar onde "Path" vira "caminho" (plataforma §5, motivo 1).

**Correção**

| Antes | Depois |
|---|---|
| *Planos que cabem.* | *Um caminho que cabe.* |
| `critica-d1c.md`: "a frase de marca 'Planos que cabem.', que a B2a liberou para a capa do almanaque" | "a frase de marca 'Um caminho que cabe.', que a plataforma (§5) põe na capa do almanaque" |

### Importante

#### I1. O mesmo curso com dois estados, e um estado na primeira pessoa

- **Onde:** `metas.html`: "Curso de fotografia · 8 de 20 aulas feitas · **Encerrada** em 15/08".
  `salas.html`, lista "Cursos de 2026": "Fotografia básica · **Desisti**, 8 de 20 aulas"; resumo
  "1 de 3 concluído, 33%. **Desisti de 1.**"; Séries: "Mad Men · **Desisti** na 3ª temporada".
- **O que está errado:** o mesmo objeto tem dois nomes em duas telas. "Desisti" põe o app falando
  pela pessoa, na primeira pessoa; a voz nunca faz isso e já tem o estado "Encerrada" para depois
  de "Desistir da meta" (plataforma §10). Os estados das listas não estão no glossário (a D1c avisou).
- **Por que importa:** "a mesma coisa tem sempre o mesmo nome, em todas as telas" (voz §3). E o
  pilar 3 (sem culpa) pede descrever o estado, não a confissão.
- **Correção:** estados das listas no glossário: **Quero ver, Vendo, Visto/Vista, Concluído,
  Encerrado/Encerrada**. A ação continua "Desistir".

| Antes | Depois |
|---|---|
| Mad Men · Desisti na 3ª temporada | Mad Men · encerrada na 3ª temporada |
| Fotografia básica · Desisti, 8 de 20 aulas | Fotografia básica · encerrado com 8 de 20 aulas |
| 1 de 4 vista, 25%. Desisti de 1. | 1 de 4 vista, 25%. 1 encerrada. |

#### I2. Destino da tarefa aberta: rótulos, ordem e componente diferentes

- **Onde:** Encerramento (D1a, desktop e celular): grupo segmentado "**Amanhã** · Outro dia ·
  Largar". Semana (D1b, desktop e celular): `<select>` com "**Para amanhã** · Outro dia · Largar"
  na primeira tarefa e "**Outro dia · Para amanhã** · Largar" na segunda (`semana.html`).
- **O que está errado:** a mesma decisão tem dois rótulos, duas ordens e dois componentes. No
  `<select>`, as opções ficam escondidas, e a voz pede que as três saídas apareçam ("Para cada uma:
  amanhã, outro dia ou largar").
- **Por que importa:** é o gesto mais repetido dos rituais (todo dia e toda semana). A regra "a
  mesma ação tem o mesmo nome" (voz §4) vale aqui primeiro.
- **Correção:** o `.segmented` da D1a em todo lugar, com a ordem fixa e o rótulo da ação; o estado
  que resulta continua "Para amanhã" (plataforma §10).

| Antes (Semana) | Depois |
|---|---|
| `<select>` Destino de separar livros para doar: Outro dia / Para amanhã / Largar | `<fieldset class="segmented">` com legenda oculta "Destino de “Separar livros para doar”": Amanhã · Outro dia · Largar |

#### I3. Dados que se contradizem no mesmo dia

- **Onde e o quê:**
  - **Gaming Room:** `hoje.html` (08:38) diz "Reading Room e Gaming Room abertas" e mostra a porta
    do Gaming Room como aberta; `salas.html` mostra o Gaming Room fechado ("última consulta, ontem
    às 22:10").
  - **Horas do sábado:** o Hoje tem 1 h 25 em tarefas e 3 h 15 de agenda; a Semana diz "sáb 24 ·
    hoje 5 h 15" planejadas (número do kit, que a B3a já apontou em I3).
  - **Fechar o mês:** o Ano diz "outubro fecha depois da fatura do dia 28"; o Mês deixa "Fechar
    outubro" em 24/10 com a fatura aberta ("Fechar outubro com os valores até 24/10? A fatura ainda
    está aberta.").
- **Por que importa:** as telas vão para uma galeria e para o dono como um app só. Número que não
  bate num mockup vira dúvida de regra ("o mês depende da fatura?") e vai parar no código. O último
  caso mistura "fechar o mês" com "a fatura fechar no banco", confusão que a própria D1b previu.
- **Correção:** um apêndice de dados para todas as telas (o do brief, com a fórmula da B3a I3) e
  uma regra escrita para o fechamento.

| Antes | Depois |
|---|---|
| Hoje: "Agenda do Google lida às 08:38 · Reading Room e Gaming Room abertas" | "Google Agenda: última sincronização às 08:38 · Reading Room aberto · Gaming Room fechado" (e a porta do Gaming Room no Hoje com o estado de sala fechada) |
| Semana: "sáb 24 · hoje 5 h 15" | "sáb 24 · hoje 4 h 40" (1 h 25 de tarefas + 3 h 15 de agenda), ou o número que a fórmula da B3a der |
| Ano: "9 de 10; outubro fecha depois da fatura do dia 28" | "9 de 10; outubro está importado, com 4 lançamentos para revisar" |

#### I4. "Agenda do Google" e "lida às" no lugar dos termos da marca

- **Onde:** `hoje.html` e `hoje-encerramento.html`, cabeçalho: "Agenda do Google lida às 08:38".
- **O que está errado:** a plataforma (§9, regra 5) manda citar o produto pelo nome exato em pt-BR,
  "Google Agenda" (verificado pela B2a). O glossário usa "última sincronização às…", "rótulo igual
  ao do Gaming Room".
- **Por que importa:** é o pedido de confiança do pilar 4: a pessoa tem que reconhecer o nome que o
  Google mostra e o mesmo rótulo que vê no Gaming Room.
- **Correção:** "Agenda do Google lida às 08:38" → "Google Agenda: última sincronização às 08:38".

#### I5. Logo na Noite: placa clara com primitivo em vez da versão invertida

- **Onde:** as seis telas da D1b: `.brand img{background:var(--bruma-100)}`; ver
  `mes-fechamento-noite.png` (quadrado claro no cabeçalho escuro). D1a e D1c trocam para
  `tomorrowpath-simbolo-invertida.svg` na Noite.
- **O que está errado:** componente usando primitivo direto (MASTER, invariante 7), logo com
  tamanho e moldura diferentes das outras telas, e uma versão do símbolo que o sistema não prevê:
  já existe a invertida para fundo escuro.
- **Por que importa:** o logo é a única marca constante em todas as telas; na Noite, o quadrado
  claro é o elemento mais brilhante da tela e quebra o "chrome quieto".
- **Correção:**

| Antes | Depois |
|---|---|
| `<img src=".../tomorrowpath-simbolo.svg">` sobre `background: var(--bruma-100)` nos dois temas | o par de `<img>` da D1a/D1c (`-simbolo.svg` no Dia, `-simbolo-invertida.svg` na Noite), sem placa, no tamanho do `.app-nav` de C1 |

#### I6. Nome acessível quebrado na Semana

- **Onde:** `semana.html`: `<section class="panel review-flow" aria-label="Revis?o guiada da semana">`
  (byte `?` literal; o resto do arquivo tem "Revisão" certo).
- **O que está errado:** o leitor de tela anuncia "Revis interrogação o guiada da semana" (WCAG
  4.1.2, nome). É também sinal de que o gerador da D1b passou por uma conversão de encoding.
- **Correção:** `aria-label="Revis?o guiada da semana"` → `aria-label="Revisão guiada da semana"`, e
  procurar `?` entre letras nos outros arquivos da D1b (nesta revisão só achei esse).

#### I7. "Abrir o Reading Room" no celular aponta para o próprio celular

- **Onde:** `salas-celular.html`: `<a class="room-door" href="http://127.0.0.1:8788/">` … "Abrir o
  Reading Room".
- **O que está errado:** no celular, `127.0.0.1` é o celular. O brief serve só o TomorrowPath pela
  tailnet (F-03); nada nele expõe as salas ao celular (**inferido** do brief e do ADR-10). O link
  promete o que o produto não faz.
- **Por que importa:** traço "honesta" e teste 4 da voz ("O produto faz exatamente isso? Se não,
  corte").
- **Correção:** no celular, a porta mostra o resumo sem link.

| Antes (celular) | Depois (celular) |
|---|---|
| [Abrir o Reading Room ↗] | "Para abrir o Reading Room, use o PC." (texto, sem link) |

### Menor

| # | Onde | O que está errado | Correção (antes → depois) |
|---|---|---|---|
| M1 | `semana.html`, painel das janelas | metáfora no lugar do dado; a voz deixa a imagem nos visuais | "Sete dias, vistos de perto." → "Planejado por dia"; "O céu que sobra é tempo livre." → "A parte clara de cada janela é tempo livre." |
| M2 | Hoje, Mês (desktop e celular), Semana | "passou do limite" escrito de quatro jeitos | padrão da voz em todos: "Restaurantes passou do limite: R$ 812,40 de R$ 600,00 (R$ 212,40 a mais)." |
| M3 | `hoje*.html` | "Sobra para hoje" usa "sobra", que no glossário é só do mês | aceitar se o glossário adotar "sobra (do dia)" como a B3a propõe (I3); se não, "Livre hoje" |
| M4 | botões de hábito (D1a) | o estado aparece como verbo: "marcar · força 72%" | "sem registro hoje · força 72%" (estados do hábito: Feito, Pulado, sem registro) |
| M5 | `semana.html`, "Logo ali"; `semana-celular.html` | "28 out", "05 nov", "30 out"; "Cinco minutos" por extenso | "28/10", "05/11", "30/10"; "5 min" (voz §4: data em lista dd/mm; número em algarismo) |
| M6 | títulos | Encerramento: "Encerramento do dia" (desktop) e "Encerramento" (celular), plataforma diz "Encerrar o dia"; Mês: "Outubro 2026", plataforma diz "Outubro de 2026"; Importação: h1 "Conferir antes de importar." (com ponto) e, no celular, "Enviar a fatura" | escolher um nome por tela e alinhar plataforma e telas: "Encerramento do dia" nas duas larguras (e corrigir a plataforma); "Outubro de 2026"; "Importar fatura" como h1 e "Confira a prévia antes de importar." como texto |
| M7 | importação (D1b) | "Pré-visualização" e "Prévia" na mesma tela | um termo: "Prévia" (mais curto no celular), atualizando o estado na plataforma §10 |
| M8 | `mes-importacao.html` | "Confirme o lote depois de conferir." ("lote" é termo interno) | "Importe depois de conferir. Dá para desfazer a importação." |
| M9 | `ano.html`, `metas-detalhe.html` | "aporte" é jargão de investimento, fora do glossário | "faltam 12 aportes de R$ 1.400" → "faltam 12 meses de R$ 1.400"; "Depois do aporte da viagem" → "Depois dos R$ 1.400,00 da viagem" |
| M10 | `metas-detalhe.html`, "Dinheiro: cabe" | "Em outubro sobraram R$ 2.529,65" trata como fechado um mês com 4 lançamentos para revisar | "Em outubro, até agora, sobram R$ 2.529,65." |
| M11 | `semana.html`, fase Planejar | "Ao planejar cada dia, guarde 30% do tempo livre como folga." manda a pessoa fazer o que o app já faz (F-22) | "O plano de cada dia já guarda 30% de folga." |
| M12 | `metas.html`, "Juntar R$ 10.000 de reserva · área Dinheiro" | área da vida com o nome de uma área do app | área da vida "Reserva" (ou outra que o dono use) |
| M13 | telas da D1b | avisos de estudo dentro da interface: "Dados de exemplo · …", "Demonstração; nada foi gravado", "Este estudo mostra uma prévia fixa" | tirar da tela e pôr numa nota de rodapé da galeria; na implementação, nenhum deles existe |
| M14 | tema | três padrões (botão `aria-pressed` "Noite"; link que mostra o destino "Noite"/"Dia"; nenhum) | coberto em C1: botão "Noite" com `aria-pressed`, no pé da barra; no celular, em Ajustes |
| M15 | D1a e D1c | sem "Pular para o conteúdo" (a D1b tem). A 2.4.1 passa pelos landmarks, mas o padrão deve ser um | link de pular em toda tela, no `.app-nav` |
| M16 | `hoje.html`, `salas.html` | a porta inteira é link: o nome acessível é o cartão todo | `aria-labelledby` com o nome da sala e "Abrir o Reading Room" (a D1c já sugere) |
| M17 | `hoje.html` × `salas.html` | `.room-door` desenhado de dois jeitos: nome em Inter negrito no Hoje, em Newsreader grande em Salas | o bloco do kit nas duas telas; tamanho por modificador, não por CSS de página |
| M18 | Hoje e Encerramento × Metas e Ano | "Violão 3× por semana" e "Violão 3×/semana" | "Violão 3× por semana" em todo lugar (nome dado pela pessoa não muda de forma) |
| M19 | `mes-fechamento*.html` | ação nova "Reabrir fechamento", fora da plataforma e do glossário | decidir com o dono; se ficar, entra em §10 (estado volta a "Revisado") e no glossário |
| M20 | `semana-celular.html`, fase Rever | junta hábito e meta: "Manter a leitura antes de dormir" com "19 de 24 livros · no ritmo" embaixo | separar: "Leitura antes de dormir · força 58%" e, à parte, "Ler 24 livros em 2026 · no ritmo" |

---

## 3. Acessibilidade

### Contraste recalculado

Valores do `tokens.css` atual, fórmula WCAG 2.x, wash composto sobre o fundo real. Batem com as
tabelas das três críticas onde os pares coincidem.

| Par | Uso nas telas | Dia | Noite | Mínimo | Passa |
|---|---|---|---|---|---|
| `--fg` / `--bg` | texto da página | 9,74 | 14,82 | 4,5 | sim |
| `--fg` / `--surface` | texto em cartão | 11,46 | 13,53 | 4,5 | sim |
| `--fg-muted` / `--bg` | datas, legendas fora de cartão | 5,20 | 8,55 | 4,5 | sim |
| `--fg-muted` / `--surface-2` | notas, céu do horizonte | 5,67 | 7,10 | 4,5 | sim |
| `--fg-muted` / `--surface-3` | apoio sobre hover | 4,72 | 6,29 | 4,5 | sim (folga curta no Dia) |
| `--accent` / `--bg` | links, "agora", item ativo | 5,37 | 8,11 | 4,5 | sim |
| `--on-accent` / `--accent` | botão primário | 6,32 | 8,11 | 4,5 | sim |
| `--fg` / wash do acento sobre `--bg` | item ativo da navegação | 8,30 | 11,50 | 4,5 | sim |
| `--status-attention` / `--surface-2` | ícone e borda de atenção | 5,43 | 6,92 | 3 | sim |
| `--danger` / `--surface` | contorno de erro (importação) | 6,29 | 6,66 | 3 | sim |
| `--border-strong` / `--bg` | contorno de controle fora de cartão | 3,70 | 4,19 | 3 | sim |
| `--border-strong` / `--surface` | contorno de campo e de capa | 4,36 | 3,83 | 3 | sim |
| `--room-reading` / `--surface` | borda da porta do Reading Room | 4,00 | 6,93 | 3 | sim |
| `--room-reading` / `--bg` | ponto da sala fora de cartão | 3,40 | 7,59 | 3 | sim, com pouca folga no Dia |
| `--room-gaming` / `--surface-2` | borda tracejada da sala fechada | 4,35 | 7,40 | 3 | sim |
| `--room-plate` / `--surface` | capa em placa contra o cartão | 11,46 | **1,10** | 3 | só com o contorno que D1a e D1c puseram |
| `--border` / `--surface` | filete decorativo | 1,52 | 1,41 | — | não identifica controle em nenhuma tela |
| primário desabilitado (`--opacity-disabled`) | — | 3,33 | 4,60 | isento | a WCAG isenta controle desabilitado |

Nenhum par de texto reprova. O único par que reprova sozinho (placa da capa na Noite) já está
corrigido nas telas com contorno `--border-strong`; vale levar esse contorno para o `.room-door` do
kit, para a próxima tela não esquecer.

### Status só por cor

Nenhum caso encontrado. Pílulas com ícone e texto em todas as telas; passos do fechamento com ícone
e borda tracejada nos passos futuros; janela de hoje na Semana com borda mais grossa e a palavra
"hoje"; listas da Salas com casa cheia, meia e hachurada, mais a contagem em texto; dinheiro com
rótulo ("Entradas", "Saídas") e sem verde ou vermelho. Os estados das salas diferem pela forma
(borda contínua × tracejada), não só pela cor.

### Alvo

Desktop com alvos de 32 px ou mais e celular com 44 px ou mais, segundo as três críticas e o CSS
(`--target-min`). A barra própria da D1b tem 86 × 56 px por item, acima do mínimo, mas diferente
dos 64 px do kit (C1). Os checkboxes de 20–22 px estão dentro de `<label>` de 48 px.

### Foco visível

D1a e D1c usam o anel do kit. A D1b redefine `outline` nos seis arquivos, inclusive com
`outline-offset` negativo na barra própria (MASTER, invariante 9). Some com a correção de C1. As
folhas de captura (D1a) usam `inert` no fundo, como deve ser.

### Movimento

Nenhuma transição ou animação nos 19 arquivos; nada a conter em `prefers-reduced-motion`.

### Leitor de tela

- Nome quebrado na Semana (I6).
- Portas de sala inteiras como link (M16).
- "TomorrowPath" sem `lang="en"`: a plataforma (§7) pede testar no Narrador antes. Nenhum worker
  testou; fica como pendência da implementação.
- Nenhuma tela foi testada com leitor de tela real, nem por mim nem pelos workers.

---

## 4. Terminologia

| Conceito | Formas encontradas (tela) | Forma recomendada |
|---|---|---|
| quarto ritual na barra do celular | "Ano" (D1a, D1c), "Metas" (D1b) | **Ano** (C1) |
| destino da tarefa aberta | "Amanhã" (D1a), "Para amanhã" (D1b) | botão **Amanhã**; estado **Para amanhã** (I2) |
| item de lista que a pessoa largou | "Desisti", "Desisti de 1" (Salas); a mesma coisa como "Encerrada" (Metas) | **encerrado/encerrada** (I1) |
| leitura da agenda | "Agenda do Google lida às" | **Google Agenda: última sincronização às** (I4) |
| tempo do dia | "Sobra para hoje", "Livre na janela", "O céu que sobra" | **Livre**, **Planejado**, **Sobra** com a fórmula da B3a (I3); nada de "céu" em texto (M1) |
| passou do limite | quatro frases diferentes | "**X passou do limite: R$ a de R$ b (R$ c a mais).**" (M2) |
| arquivo antes de gravar | "Pré-visualização", "Prévia" | **Prévia** (M7) |
| conjunto importado | "lote" | **importação** (M8) |
| dinheiro guardado por mês para a meta | "aporte" | **R$ X por mês** (M9) |
| título do encerramento | "Encerramento do dia", "Encerramento", plataforma "Encerrar o dia" | **Encerramento do dia** (M6) |
| título do mês | "Outubro 2026" | **Outubro de 2026** (M6) |
| fechamento do mês | "Concluir revisão" → "Fechar outubro" → "Fechamento concluído" (D1b); "Concluir fechamento" (MASTER) | o que as telas fazem está certo e segue a voz (exemplo 13); o MASTER é que muda (B3a, I2) |
| hábito sem marca no dia | "marcar" | **sem registro hoje** (M4) |
| conexão do celular | "PC respondeu às 08:38", "Sem conexão com o PC desde 08:38" | manter; entrar no glossário com "Última vez que o PC respondeu: hoje às 08:38" |

Conferido sem problema: "TomorrowPath" sempre numa palavra e nunca em caixa alta; nenhum "by
TomorrowPath"; "Reading Room · Livros" e "Gaming Room · Jogos"; "Listas" fora da palavra "sala";
"atrás do ritmo por 3 aulas"; "lançamento", "fatura", "extrato", "parcela 2 de 3", "estorno",
"importar", "desfazer importação", "força" em vez de sequência; sem "transação", "despesa",
"saldo", "orçamento" (como limite), "atrasado", "estourou", "jornada", "Configurações",
exclamação ou emoji.

---

## 5. Afirmações sem sustentação e promessas

| Onde | Afirmação | Situação | O que fazer |
|---|---|---|---|
| `salas-celular.html` | "Abrir o Reading Room" (link para `127.0.0.1:8788`) | promete o que o celular não faz (I7) | texto "use o PC", sem link |
| `ano.html` | "outubro fecha depois da fatura do dia 28" | contradiz o Mês, que fecha em 24/10 (I3) | trocar pelo estado real |
| `metas-detalhe.html` | "Em outubro sobraram R$ 2.529,65" | mês ainda não fechado (M10) | "até agora, sobram" |
| `semana.html` | "guarde 30% do tempo livre como folga" | o app já faz (M11) | dizer que o plano já guarda |
| `hoje.html` | "Reading Room e Gaming Room abertas" | contradiz Salas (I3) | um estado só |
| `critica-d1c.md` §4 | "a B2a liberou ['Planos que cabem.'] para a capa do almanaque" | falsa (C2) | corrigir a crítica |
| `hoje-captura-celular.html` | "Guardado no celular, envia quando o PC responder" | sustentada: F-05 do brief (fila offline para tarefa e hábito) e ADR-10 revisto | manter |
| `mes-importacao.html` | "nenhuma conexão com o banco", "Nada foi gravado", "Se preferir, tente o CSV da fatura" | sustentadas: dinheiro entra por arquivo no MVP (plataforma §3) | manter, sem a parte de "estudo" (M13) |
| `metas-detalhe.html` | "Conta feita hoje às 08:40 com a agenda, as tarefas e outubro como referência." | honesta e com a origem | manter; é o melhor exemplo de "de onde vem o dado" nas telas |

Nenhuma tela diz "sincroniza com seu banco", "automático", "controle total" ou "nada sai do seu
PC".

---

## 6. O que está bom e deve ser preservado

- **A voz, tela a tela.** "2 tarefas ficaram abertas. Para cada uma: amanhã, outro dia ou largar.";
  "Leva uns 2 minutos. Nada aqui é obrigatório."; "Ontem ficou sem registro; se der hoje, a força
  volta a subir."; "Hoje só cabem 5 minutos?"; "Mudar a data também é uma escolha válida." São a
  voz da B2a funcionando, inclusive o "cabe" no lugar certo.
- **Dinheiro sem verde e vermelho**, com rótulo, ícone e a regra da fatura como transferência
  escrita na tela ("Os R$ 4.312,80 não entram outra vez nas saídas."). Parcelas antigas separadas
  de compras novas e IOF ligado à compra.
- **Erro de importação** no formato da voz: o que houve, o que já foi salvo ("Nada foi gravado") e
  o que tentar ("tente o CSV da fatura"), junto do campo.
- **"Ver se cabe"** dizendo que não cabe, com a medida, a origem da conta e duas saídas, uma delas
  "Manter como está". Pausar, mudar, tirar o prazo e desistir visíveis no pé da meta.
- **Elementos-assinatura do kit** reaproveitados: horizonte (com a janela do dia, que resolve a
  conta da D0), sete janelas, folha do mês, percurso, almanaque e portas em arco. A sala fechada
  diferente pela forma, com o último dado e a hora, nunca zero.
- **Celular pensado para a rua:** um lançamento por vez no fechamento, folha de captura com fila
  visível e aviso de "sem conexão com o PC" sem cor de erro, `inert` no fundo.
- **Horas estimadas e medidas nunca somadas sem dizer** ("estimadas pelo Reading Room", "medidas
  pelo Gaming Room").
- **Críticas honestas:** as três registram iteração, contraste medido e limites. A D1c pediu a
  decisão da barra inferior antes de alguém escolher por conta própria; isso deve virar regra para
  a próxima rodada de telas.
