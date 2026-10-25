# 09 — Revisão final das telas v3, parte B (Semana, Metas, Ano, Salas, modo Volta)

Worker B6b, 24/10/2026. Revisor independente, só leitura. Brief:
`docs/orquestracao/briefs/b6-revisao-final.md`. Skills: `marketing:brand-review`,
`design:design-critique`, `design:accessibility-review`.

## Resumo

1. **O padrão está pronto; sete detalhes ainda não estão.** Casca (barra completa, trilho, oculta,
   à direita, `[` lembrado entre telas), manchete → palco → próximo passo, dica no hover e no foco,
   folha no Enter e no toque, aviso com desfazer e `Ctrl+Z` funcionam nas sete telas. Em 98
   combinações: zero erro de console, zero requisição externa, zero rolagem horizontal, contraste de
   texto sem falha real.
2. **Nenhum crítico. 8 importantes**, quase todos pequenos de corrigir. Os três mais visíveis:
   - no Volta, os números do palco ficam **cortados** de 720 a 1024 px;
   - no Volta, o foco **cai no `<body>`** depois de "Começar só com hoje";
   - no Ano, "R$ 24.731" **transborda** a célula e encosta no número vizinho de 1024 a 1440 px.
3. **Pedidos do dono que ainda não aparecem nesta parte:** o sono (nem hábito na Semana, nem em
   Metas, nem no Ano) e o céu vivo no modo Volta, que é o Hoje. "Menos texto" piorou no Ano e na
   Prateleira.
4. **Veredito:** serve de referência para a implementação depois de corrigir os 8 importantes. O dono
   ainda precisa decidir 6 pontos (§5).

## Como revisei

| Item | Como |
|---|---|
| Telas | `semana.html`, `metas.html`, `metas-detalhe.html`, `ano.html`, `ano-prateleira.html`, `salas.html`, `modo-volta.html` (em `docs/design/drafts/`, estado de 24/10 depois da K4) |
| Navegador | `chrome-headless-shell` 1243 do cache do Playwright, por `playwright-core` 1.63 do cache do npx; nada instalado |
| Servidor | `python -m http.server 8863 --bind 127.0.0.1`, parado no fim |
| Combinações | 7 telas × (390×844, 768×1024, 1024×768, 1440×900, 1920×1080) × Dia e Noite, mais trilho, oculta, completa à direita (Noite) e trilho à direita a 1024: **98** |
| Por script | `scrollWidth`, console, requisições, `<use>` sem símbolo, ids repetidos, `h1`, primários e posição, palavras visíveis no `<main>`, alvos pequenos, texto cortado por `overflow`, contraste de todo nó de texto sobre fundo sólido |
| Roteiro de interação | 66 passos (65 ok, 1 falha: I2) com mouse, teclado e toque: dica no hover e no foco, setas, Enter, Esc, volta do foco, chips fixos, prévia, desfazer, `Ctrl+Z`, `[`, movimento reduzido e não reduzido, área de toque por `elementFromPoint` |
| Leitor de tela | árvore de acessibilidade do Chromium (`ariaSnapshot`) da Semana, Ano e detalhe da meta. Sem NVDA real |
| Base | decisão de direção §10 e §11, `dados-do-dia.md`, MASTER (invariantes, §5.3, §9, §10), críticas H1c e H1d v3, revisão B5 parte B, `02-voz-e-tom.md` (glossário) |

A contagem de palavras inclui rótulos de dado, como na B5. Ela serve para comparar telas, não
para medir o orçamento da N1, que conta só texto corrido.

---

## 1. Pedidos do dono, tela a tela

Legenda: ✅ atende · ◐ atende em parte · ✗ não atende · — não se aplica.

| Pedido | Semana | Metas | Detalhe | Ano | Prateleira | Salas | Volta |
|---|---|---|---|---|---|---|---|
| Céu pela hora e clima | — | — | — | — | — | — | ✗ |
| Portais: números, animação, % do dia, paisagem pastel | ✅ | — | — | — | — | — | — |
| Ajustes ligado | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Barra recolhível e à direita | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ | ✅ |
| Interação e retorno | ◐ | ✅ | ✅ | ✅ | ✅ | ✅ | ◐ |
| Sono | ✗ | ✗ | — | ✗ | — | — | — |
| Calendário | ◐ | — | — | ◐ | — | — | — |
| Visões anuais | — | — | — | ◐ | ✅ | — | — |
| Cor por categoria (pastel nas formas) | ✅ | ✅ | ✅ | ◐ | ◐ | ◐ | ✅ |
| Responsivo | ◐ | ◐ | ✅ | ◐ | ◐ | ✅ | ✗ |
| Menos texto, olho guiado | ✅ | ✅ | ✅ | ◐ | ◐ | ✅ | ◐ |

### Por quê, tela a tela

**Semana.**
- **Atende:**
  - Os portais são o melhor palco do conjunto. A % do dia fica no céu de cada portal e as colinas
    pastel têm crista na cor cheia.
  - O sol de hoje pousa na colina mais alta e o domingo aparece tracejado.
  - Com movimento, a entrada enche os portais (18 animações). Com movimento reduzido, nenhuma
    animação roda.
  - A dica tem a % e as horas por classe. A folha abre no Enter e no toque.
  - Os chips da legenda destacam a classe nos sete portais e anunciam o total ("Trabalho: 16 h 45
    na semana, 65 %, em 5 dias.").
- **Em parte:**
  - Interação: as marcas Freela e Limite, os chips de hábito e "Tempo: não cabe por 2 h" só têm
    dica. No toque não abrem nada (I6).
  - Calendário: "Fatura fecha 28/10" leva ao calendário, mas não ao dia (M8).
  - Responsivo: a 390 e a 1024×768 o primário fica fora do primeiro quadro (I8).
- **Não atende:**
  - Sono: o dado existe ("5 de 6 dias na semana; dormir dentro da janela em 4 de 6 noites") e o
    bloco Hábitos não mostra (I7).

**Metas.**
- **Atende:**
  - A barra "cabe no tempo" em pastel, com filete por área e a hachura dos +2 h.
  - A prévia de "Ajustar 2 h" no foco e no hover ("Prévia: com 4 h para o RPG…"). No Enter, a
    manchete vira "Cabem no dinheiro e no tempo.", o aviso traz Desfazer e o foco vai para "Ver a
    semana". `Ctrl+Z` volta tudo e devolve o foco a "Ajustar 2 h".
- **Não atende:**
  - Sono: o dono pediu "metas de sono", e a decisão §11 diz que o sono entra como hábito com folga.
    Nenhuma das duas formas aparece (I7).
- **Responsivo em parte:**
  - A 390, "Ajustar 2 h" (topo em 776 px) fica atrás da barra inferior, que começa por volta de
    780 px.

**Metas, detalhe.**
- **Atende:**
  - O percurso com marcos, "aqui" e horizonte como botões. As setas andam entre eles, o Enter abre
    a folha e o Esc devolve o foco ao marco.
  - O primário agora é "Ajustar 2 h", coerente com a lista (B5 I3 resolvido).
- **Ressalvas:**
  - Na Noite, o céu da cena continua quase branco: é a maior área clara da tela escura (M3).
  - A 390, o marco de 6 livros e o "aqui" têm cerca de 35 px de área de toque (M5).

**Ano.**
- **Atende:**
  - Os marcos não se cruzam mais. A dica do FF VI mostra "16 de agosto · Gaming Room · 41 h · 2 de
    5 RPGs".
  - As colinas têm dica e folha por mês.
  - A ordem das metas por atenção traz o japonês primeiro (B5 I4 resolvido).
  - O segmentado no celular cabe em uma linha (B5 I7 resolvido).
- **Em parte:**
  - Visões anuais: "Dias" e "Dinheiro" continuam protótipos fora da casca, com o selo
    "protótipo".
  - Cor: a colina continua neutra. É uma decisão em aberto (§5).
  - Calendário: os 12 nomes de mês levam a `mes-calendario.html`, que só mostra outubro. "Janeiro"
    abre outubro (M8).
  - Responsivo: o número da sobra transborda (I5) e o primário fica fora do quadro a 390 e a
    1024×768 (I8).
  - Texto: 542 palavras visíveis no `<main>` a 1440, contra 442 na B5. Doze cartões de mês, seis
    números com nota, metas e hábitos (M14).

**Prateleira.**
- **Atende:**
  - É a melhor resposta a "visões anuais": 29 marcos contados certo (19 livros, 4 filmes, 2 jogos e
    4 marcos).
  - Um ponto de Tab e setas pelos 29 itens. A folha usa a ação certa por tipo.
  - As lombadas perderam os títulos ilegíveis (B5 I12 resolvido).
- **Em parte:**
  - Cor: a prateleira é monocromática. Os 19 livros são a mesma lombada cinza-esverdeada e os
    jogos, a mesma placa escura (M4).
  - Responsivo: a 1440×900, "Ver as salas" fica com o topo em 884 px e é cortado pela dobra (I8).
    As lombadas têm 18 px de largura no toque, limitação já registrada pela H1d.
  - Texto: 602 palavras (532 na B5).

**Salas.**
- **Atende:**
  - A manchete é a melhor do conjunto ("Lendo Grande Sertão; jogando Silksong.").
  - Progresso com dica e folha.
  - "Tentar de novo" responde no botão ("Tentando…", `aria-busy`) e no aviso, e o foco fica no
    botão.
- **Em parte:**
  - Cor: as duas capas são a mesma placa verde-escura de 140 × 210 px. O conteúdo ainda não dá cor
    à tela (M4; era o B5 M15).
  - As listas cortam o quinto cartão no meio da palavra, sem pista de que rolam (M7).

**Modo Volta.**
- **Não atende:**
  - Céu vivo: é o Hoje das 08:40, mas não usa o céu calculado nem o selo de clima. A janela aberta
    é uma ilustração fixa (M2).
  - Responsivo: os três números do palco ("4 dias", "72%", "62%") são cortados pelo
    `.stage__frame` a 720 e a 768 px, e "62% Grande Sertão" também a 1024 (I1).
- **Em parte:**
  - Interação: o foco cai no `<body>` depois de "Começar só com hoje", e o cartão passa a oferecer
    "Revisar as 0" (I2).
  - Narrativa: a manchete é só a data (M1).
  - Dados: as 6 tarefas "de dias anteriores" incluem as 3 de hoje (I3).
- **Atende:**
  - A agenda do dia em blocos pastel com filete.
  - "Deixar de lado" dá aviso com desfazer e leva o foco para a tarefa vizinha. `Ctrl+Z` traz a
    tarefa de volta.

---

## 2. Interações: mouse, teclado, toque, foco, movimento, leitor de tela

### 2.1 O que passou

| Tela | Conferido |
|---|---|
| Semana | hover abre e sair fecha a dica; 13 Tabs até o palco; foco mostra a dica; → anda e a dica acompanha; Enter abre a folha com foco no título; Esc fecha e o foco volta ao portal; chip fixa (`aria-pressed="true"`, 5 formas esmaecidas) e Esc solta; a 390, o toque abre a folha (não a dica), que sobe de baixo em largura cheia |
| Metas | dica no segmento; setas na barra; folha e volta do foco; prévia no foco; Enter aplica; `Ctrl+Z` desfaz |
| Detalhe | roving dos 5 pontos; folha; volta do foco |
| Ano | dois grupos de setas (12 colinas e 5 marcos), dica, folha e volta do foco nos dois; hover no marco |
| Prateleira | roving nos 29 itens; folha preenchida com o título; volta do foco |
| Salas | dica no progresso; "Tentar de novo" com estado ocupado e aviso |
| Volta | dica no Tab; folha; "Deixar de lado" com aviso, foco na vizinha e recontagem; `Ctrl+Z` |
| Casca | `[` passa a barra para trilho e grava `tp.nav`; a tela seguinte abre em trilho; à direita a 1440 e a 1024 sem sobreposição |
| Movimento | com `reduce`, nenhuma animação rodando; sem `reduce`, a entrada da Semana roda uma vez e a contagem termina em "25 h 40" |
| Leitor de tela | portais com nome completo ("Sábado, 24, hoje: 47 % do dia, 4 h 40 planejadas. Família 1 h, casa 1 h 55, saúde 45 min, pessoal 40 min, dinheiro 20 min."); palcos com resumo antes ("Sete dias; o mais cheio é quarta, 66 % do dia. As setas passam…"); `role="group"` com resumo no Ano e no detalhe; contagem com o valor final num `.visually-hidden` |

### 2.2 O que falhou

| # | Problema | Critério | Severidade | Achado |
|---|---|---|---|---|
| A1 | Foco no `<body>` depois de "Começar só com hoje" (Volta) | WCAG 2.4.3; MASTER inv. 17 | importante | I2 |
| A2 | Gatilhos só de dica não fazem nada no toque: Freela e Limite (só ícone a 390), 3 chips de hábito, "Tempo: não cabe por 2 h" (Semana) e a hachura "+2 h" (Metas). O kit só abre folha no toque quando há `data-tip-sheet` | MASTER §5.3 regra 1; 1.3.1 (o ícone sozinho não diz nada a quem toca) | importante | I6 |
| A3 | Números do palco cortados pelo contêiner de 720 a 1024 px (Volta) | 1.4.10 (refluxo) | importante | I1 |
| A4 | Área de toque abaixo de 44 px a 390: marco de 6 livros e "aqui" (cerca de 35 × 35) no detalhe | MASTER inv. 16; WCAG 2.5.5 | menor | M5 |
| A5 | Alvos baixos no desktop: migalha "Metas" 38 × 15, "Ver a conta" e "Ver em Metas" 19 px, percursos `.mini` de Metas 14 px de altura | WCAG 2.5.8 (2.2, 24 px); MASTER §9 | menor | M5 |
| A6 | `id="i-tempo"` duplicado no sprite (Ano, Prateleira, Salas, Volta); `li.habit-chip tabindex="0"` sem papel de botão (Semana) | 4.1.1 / 4.1.2 | menor | M11 |

O contraste não teve falha real. A varredura das 7 telas a 1440 e 390, nos dois temas, só acusou
1,00:1 nos rótulos das bandeiras do Ano. É o mesmo falso positivo da B5: o fundo resolvido é o mastro,
e na captura os rótulos leem bem sobre o céu da estação.

---

## 3. Consistência entre telas e com os dados do dia

### 3.1 O que está igual em toda parte (resolvido desde a B5)

- **Metas:** RPG "Sem prazo" em Metas, Ano e Prateleira; japonês "Atrás do ritmo por 3 aulas".
- **Meses:** setembro "Mês fechado"; outubro "Importado, 4 para revisar" no Ano, no Volta e nos
  cartões de mês.
- **Ano:** sobra do ano R$ 24.731 (R$ 22.201 + R$ 2.530) na manchete, na dica e em "O ano em números".
- **Salas e fatura:**
  - salas abertas e fechadas, Silksong com 18 h e 41%;
  - Grande Sertão em 62%, página 372;
  - 170 h e 146 h;
  - fatura que fecha em 28/10 e vence em 05/11.
- **Hábitos:** "Leitura antes de dormir" com o mesmo nome em todas as telas (B5 M3); força de 72% e
  58%.
- **Vocabulário:** nenhum "largada" nem "sobrou" (B5 I9).

### 3.2 O que ainda diverge

| Dado | Onde | Problema | Achado |
|---|---|---|---|
| Sábado às 08:40 | Semana: dica e folha de sábado "Feitos 2" e "Saídas R$ 909,00" | caminhada (09:00), IPVA (10:02), almoço (11:00) e conserto (15:00) ainda não aconteceram às 08:40. O próprio Volta, no mesmo horário, mostra "Pagar IPVA" aberto | I4 |
| Tarefas do Volta | Volta: "6 tarefas de dias anteriores" | a tabela diz 3 acumuladas (dentista, proposta, tia). As outras 3 são as tarefas de 24/10 no Hoje | I3 |
| Livros esperados hoje | detalhe: "ritmo 19,5"; tabela: "esperado 20" | as duas contas são defensáveis. Fica uma só, e a tabela é atualizada | M10 |
| Feitos da semana | Semana: "Feitos, 7 deles hábitos" | o "7 deles hábitos" não está na tabela | registrar |

### 3.3 Voz e vocabulário (`02-voz-e-tom.md`)

Não há exclamação, emoji, culpa ou "nós". Os números vêm antes dos adjetivos. As pílulas concordam com
o objeto ("Pausada desde 02/10" para meta, "Sala fechada"). Desvios, todos menores (M9):

| Onde | Texto | Glossário | Depois |
|---|---|---|---|
| Semana, dica da marca Limite | "Gasto no mês R$ 812,40" | "gasto" não vai em rótulo | "Saídas no mês R$ 812,40" |
| Ano, folha de julho | "Gasto na viagem R$ 3.800" | idem | "Saídas na viagem R$ 3.800" |
| Detalhe, região e resumo | "O caminho até 24 livros", "O caminho termina no horizonte" | "caminho" só na marca; na meta é "percurso" | "O percurso até 24 livros", "O percurso termina no horizonte" |
| Semana, "Em números" | "Trabalho com hora" | rótulo opaco | "Trabalho na agenda" |
| Semana, folha de domingo | "Agenda sem compromisso" | "compromisso" está em "evitar" | "Agenda vazia" (a tabela do dia também diz "sem compromisso") |

Nenhuma afirmação de terceiro, preço ou promessa que precise de fonte ou aviso legal. O rodapé
"Dados de exemplo (tabela única do dia)" marca o protótipo.

---

## 4. Achados por severidade

### Importantes

#### I1. Volta: os números do palco ficam cortados de 720 a 1024 px

- **Onde:** `modo-volta.html`, palco ("Enquanto o app ficou fechado").
- **Problema:** a etiqueta com chips e números é mais alta que o `.stage__frame`, que corta o que
  passa.
  - A 768: "4 dias" e "72%" aparecem pela metade e "62%" some. Bordas medidas: 502 e 562 px contra o
    limite de 492.
  - A 1024: "62% Grande Sertão" some.
  - Essas são as larguras de tablet que o dono pediu.
- **Correção:**

| Antes | Depois |
|---|---|
| frame com altura fixa e `overflow: hidden`; a etiqueta sobre a ilustração | frame com `min-block-size` em vez de altura fixa (a ilustração continua `object-fit: contain`) ou, de 720 a 1100 px, a etiqueta abaixo da ilustração (como a 390). Conferir com o mesmo teste de corte a 720, 768, 900 e 1024 |

#### I2. Volta: o foco cai no `<body>` e o cartão oferece "Revisar as 0"

- **Onde:** `modo-volta.html`, próximo passo.
- **Problema:** depois de "Começar só com hoje", com teclado ou clique:
  - `document.activeElement` é o `<body>`, o que quebra a invariante 17;
  - o cartão diz "Pronto: o dia começa só com hoje.", mas continua com os botões "Começar só com
    hoje" e "Revisar as 0".
- **Correção:**

| Antes | Depois |
|---|---|
| foco: `<body>` | foco no título do cartão (`tabindex="-1"`), como as folhas fazem |
| botões "Começar só com hoje" · "Revisar as 0" | um botão "Abrir o Hoje" (o modo acabou); o desfazer fica no aviso e no `Ctrl+Z` |

#### I3. Volta: "tarefas de dias anteriores" inclui as de hoje

- **Onde:** `modo-volta.html`; `dados-do-dia.md` ("Modo Volta: 3 tarefas que se acumularam").
- **Problema:** os 6 chips misturam as 3 tarefas acumuladas com as 3 tarefas de 24/10 do Hoje (IPVA,
  eletricista, livros).
  - "Começar só com hoje" tiraria do dia justamente as tarefas de hoje, inclusive o IPVA, que vence
    em 30/10.
  - A ação diz o contrário do que faz.
- **Correção:**

| Antes | Depois |
|---|---|
| "6 tarefas de dias anteriores" · 6 chips · "Começar só com hoje ou revisar as 6?" | "3 tarefas de dias anteriores" (dentista, proposta, tia); as 3 de hoje vão para "O dia de hoje", como no Hoje; "Começar só com hoje ou revisar as 3?" |

#### I4. Semana: às 08:40, o sábado já conta o que ainda vai acontecer

- **Onde:** `semana.html`, dica e folha de sábado e os totais da semana.
- **Problema:** a tela é das 08:40, mas o sábado mostra "Feitos 2" e "Saídas R$ 909,00".
  - Nada disso aconteceu às 08:40 (caminhada às 09:00, conserto às 15:00).
  - O Volta, no mesmo horário, mostra o IPVA aberto.
  - A origem é a tabela do dia, que guarda os fatos de 24/10 inteiro sem a hora.
- **Correção:**

| Antes | Depois |
|---|---|
| sábado: "Feitos 2 · Saídas R$ 909,00" | "Feitos 0 · Previsto R$ 909,00 (conserto e almoço)"; os 15 feitos e R$ 1.751,23 da semana sem a parte de sábado, ou com "até agora" |
| `dados-do-dia.md`: "Feito em 24/10" e "Gastos de 24/10" sem hora | coluna "às 08:40" × "às 22:10" nas duas linhas |

#### I5. Ano: "R$ 24.731" transborda a célula de 1024 a 1440 px

- **Onde:** `ano.html`, "O ano em números".
- **Problema:** o número em step-6 passa da célula.
  - Medidas: 29 px a 1024, 15 px a 1280 e 28 px a 1440.
  - Na captura de 1440 ele encosta no "2" de "Jogos de RPG zerados" e se lê "24.7312".
  - A 1024, "R$ 7.200" passa 1 px.
  - A 1920 está ok.
- **Correção:**

| Antes | Depois |
|---|---|
| 6 colunas iguais com o número em step-6 | `font-size: clamp(var(--step-4), 4cqi, var(--step-6))` com `container-type: inline-size` na célula, ou 3 colunas × 2 linhas abaixo de 1600 px; "R$" já está menor e fica |

#### I6. Semana e Metas: dicas que não abrem nada no toque

- **Onde:** `semana.html` (marcas Freela e Limite, 3 chips de hábito, "Tempo: não cabe por 2 h");
  `metas.html` (hachura "+2 h").
- **Problema:**
  - Esses gatilhos têm `data-tip`, mas não têm `data-tip-sheet`. O kit só abre folha no toque
    quando ela existe.
  - A 390, as marcas viram só o ícone (⊕ e ⊢|). Quem toca não tem como saber que "⊢|" é
    "Restaurantes passou do limite".
  - A crítica H1c registra "toque de 44 px", mas o toque não produz nada. Conferido: sem folha e
    sem dica.
- **Correção:**

| Antes | Depois |
|---|---|
| `<button class="sj__mark tip-trigger" data-tip="t-limite">` | o mesmo com `data-tip-sheet="s-item"` numa folha genérica (`data-sheet-fill` da K4), para os 6 gatilhos |
| teste do kit: "todo `.tip-trigger` tem folha" | acrescentar à conferência do §9: nenhum `.tip-trigger` sem `data-tip-sheet` ou `data-sheet` |

#### I7. Sono: o pedido 6 do dono não aparece nesta parte

- **Onde:** Hábitos da Semana, Metas e Hábitos do Ano e da Prateleira.
- **Problema:**
  - A decisão §11 e a R9 dizem que o sono entra "como hábito com folga, nunca como nota", e a
    tabela do dia já tem o dado.
  - O sono aparece no Hoje (pontas da linha do horizonte) e em Ajustes. Nas telas que mostram
    hábitos e metas, não aparece.
- **Correção:**

| Antes | Depois |
|---|---|
| Semana, Hábitos: Caminhada 72% · Leitura 58% · Violão pausado | + chip "Sono na janela 5 de 6", com dica: "Acordar dentro da janela em 5 de 6 dias; dormir em 4 de 6 noites. Folga de 30 min." |
| Ano, Hábitos: 3 linhas | + "Sono na janela" com a força, sem nota nem pontuação |
| Metas: nenhuma menção | nada novo em Metas (sono é hábito, não meta), mas uma linha no rodapé de Hábitos: "O sono é hábito; a janela fica em Ajustes › Rituais." Se o dono quiser **meta** de sono, decidir (§5) |

#### I8. O próximo passo fica fora do primeiro quadro no celular e no tablet deitado

- **Onde:** medido pelo topo do primário. A 390, a barra inferior começa por volta de 780 px.

| Tela | 390 | 1024 × 768 | 1440 × 900 |
|---|---|---|---|
| Semana | 817 (fora) | 817 (fora) | 804 (dentro) |
| Metas | 776 (atrás da barra inferior) | 657 | 647 |
| Detalhe | 710 | 693 | 733 |
| Ano | 880 (fora) | 864 (fora) | 852 (no limite) |
| Prateleira | 805 (fora) | 761 (cortado) | 884 (cortado) |
| Volta | 927 (fora) | 589 | 607 |

- **Problema:** a narrativa da N1 pede "uma imagem e **um** próximo passo" no primeiro quadro. No
  celular, só o detalhe da meta cumpre.
- **Correção (a 390):**

| Antes | Depois |
|---|---|
| Semana: legenda de 6 chips em 3 linhas (cerca de 150 px) entre palco e cartão | legenda em uma linha que rola (`overflow-x: auto`) ou em 2 colunas compactas; o cartão sobe cerca de 100 px |
| Ano: linha de marcos (56 px) e "2026" com ilustração | marcos só em "Ver em tabela" no celular (alternativa que a própria H1d deixou registrada) e ilustração ao lado de "2026", não acima |
| Prateleira a 1440: palco de 2 × 6 meses + legenda | legenda dentro do palco (abaixo de "Marcos em lista") |
| Volta: 6 chips de 44 px antes do cartão | com I3, ficam 3 chips; o cartão sobe cerca de 110 px |

### Menores

| # | Onde | Problema | Antes → depois |
|---|---|---|---|
| M1 | Volta, `h1` | a manchete é só a data e repete o rótulo; não responde à pergunta do ritual | "Hoje, sábado, 24 de outubro." → "3 tarefas esperaram; nada se perdeu." (a data fica no rótulo) |
| M2 | Volta, palco | é o Hoje das 08:40 sem o céu vivo nem o selo de clima; a mesma hora parece outro app | dentro da janela aberta, o céu calculado pelo `ceu.js` (08:40, céu limpo, 24°) no lugar da paisagem fixa |
| M3 | Detalhe da meta e capa do Ano, Noite | o céu da cena fica quase branco e vira a maior área clara da tela escura | céu da cena pelos tokens da Noite (`--sky-*` do tema), mantendo o chão escuro |
| M4 | Prateleira, Salas, Metas | lombadas iguais e placas verde-escuras iguais; a regra-mãe é "o conteúdo é a cor da tela" | no protótipo, placa com o tom de material da obra (a D2c fez isso em Metas na v2); lombadas em 3 ou 4 tons por sala; no produto, a capa real |
| M5 | Detalhe 390; Metas e Semana desktop | alvos de A4 e A5 | marco e "aqui" com `::before` de 44 px (os vizinhos estão a mais de 50 px); migalha e links soltos com `min-block-size: 24px` no desktop e 44 px no celular |
| M6 | Semana 390 | a % do dia aparece sem o sinal ("38") e pode ser lida como horas | "38%" com o sinal em `--step--2` |
| M7 | Salas, listas | o 5º cartão do Kurosawa é cortado no meio da palavra ("Tro / Ma / de"), sem pista de rolagem; o título aparece dentro e fora da capa | máscara de esmaecimento na borda direita (`mask-image`) e título só fora da capa |
| M8 | Semana, Ano | "Fatura fecha 28/10" e os 12 meses do Ano abrem o calendário de outubro sem o dia; "Janeiro" abre outubro | `mes-calendario.html#d-2026-10-28` (o calendário lê `location.hash`); meses sem calendário ficam como texto até existirem |
| M9 | Semana, Ano, Detalhe | vocabulário (§3.3) | ver tabela §3.3 |
| M10 | Detalhe | "19, aqui ritmo 19,5" sem separador; tabela diz "esperado 20" | "19, aqui · ritmo 19,5" e a tabela do dia com 19,5 |
| M11 | Ano, Prateleira, Salas, Volta; Semana | `id="i-tempo"` duplicado no sprite; `li.habit-chip` focável sem papel | um `<symbol>` só; `<li><button class="habit-chip tip-trigger" …>` |
| M12 | Ano 1440 | "R$ 2.530 até agora" cruzado pela linha de hoje; Metas e Hábitos ocupam 2/3 da largura e quebram "Terminar o curso de japonês" em 3 linhas | rótulo à esquerda da linha de hoje; Metas e Hábitos em `1fr 1fr` na largura toda |
| M13 | Prateleira | "Sugerido porque · Ensaio sobre a Cegueira · terminou em 18/10." com vãos de flex no meio da frase; o rótulo "Jogos zerados" fica 2 px acima dos vizinhos | frase num `<p>` normal com `<b>` no título; rótulos alinhados pela base |
| M14 | Ano, Prateleira | mais texto que na v2: 542 e 602 palavras visíveis no `<main>` a 1440 (B5: 442 e 532) | cartões de mês com nome e sobra só (o estado fica na cor do céu + ícone); notas dos 6 números na dica, não embaixo |
| M15 | Salas | "19" e "2" menores que "170 h" e "146 h" e fora da linha de base | mesma escala e `align-items: baseline` nos dois pares |

### O que está bom e deve ficar

- **Portais da Semana.**
  - Mostram a % sempre visível, a paisagem pastel com crista cheia e o sol de hoje.
  - Entram enchendo uma vez só, com movimento permitido.
  - O leitor de tela ouve o nome completo de cada portal.
  - É a peça que mais responde ao dono e vira referência para o calendário e o Ano.
- **A barra "cabe no tempo" de Metas com prévia e desfazer.** É o melhor exemplo do padrão "o que
  fica na tela responde no lugar; o aviso traz desfazer". O foco vai e volta para o lugar certo.
- **Marcos do Ano sem cruzar e a sobra com dica.** Com rótulo curto no gráfico e nome inteiro na
  dica, na folha e no `aria-label`, resolveu o B5 I6 sem perder informação.
- **A Prateleira como modo situacional.** Gatilho explicado ("Sugerido porque … terminou em
  18/10"), contagem certa e um ponto de Tab para 29 itens.
- **A casca.**
  - Três estados, dois lados e `[` lembrado entre telas.
  - Ajustes ligado no desktop e no celular, e "Dinheiro" e "Tempo" desabilitados.
  - Nenhuma regressão em 98 combinações.
- **Os dados batem mais:** os 4 problemas de consistência da B5 (RPG, setembro, sobra do ano,
  nome do hábito) estão resolvidos.
- **A voz.** Sem culpa ("nada se perdeu", "dias sem registro não contam contra", "força, não
  sequência"), sem exclamação, números antes de adjetivos.

---

## 5. Veredito para o dono

**Pronto para servir de referência, com uma condição: corrigir antes os 8 importantes.** Eles não
mudam a direção. São um ajuste de CSS (I1, I5), um de foco (I2), um atributo por gatilho (I6), dados
na tabela do dia (I3, I4), um chip de sono (I7) e o encolhimento do celular (I8). A direção visual,
a casca, a narrativa e os padrões de interação já servem de contrato para o frontend. As
implementações devem copiar a Semana, Metas e o detalhe da meta como estão.

**O que ainda falta decidir (do dono):**

| # | Decisão | Minha recomendação |
|---|---|---|
| 1 | A colina do Ano fica neutra (uma série, a sobra) ou ganha cor por classe? | neutra. A cor por classe já está na Semana e no calendário, e o Ano mistura dinheiro e tempo. Pintar a colina exigiria um dado que não existe (classe por mês) |
| 2 | Sono: só hábito (força, com folga) ou também meta? | só hábito, como diz a §11. Aparece na Semana e no Ano (I7) e define as pontas do horizonte no Hoje |
| 3 | O modo Volta usa o céu vivo do Hoje? | sim (M2). É o Hoje, e a hora tem de parecer a mesma |
| 4 | A hora das telas: a Semana é das 08:40 ou do fim do dia? | 08:40, com "até agora" (I4). A revisão da semana acontece de manhã, e domingo está "pela frente" |
| 5 | "Dias" e "Dinheiro" do Ano: refazer na casca ou tirar do segmentado? | tirar até haver tela. Dois protótipos fora da casca no meio de uma tela pronta confundem quem implementa |
| 6 | Salas sem primário (decisão N1) | manter. As duas portas são o próximo passo |

Também ficam com o coordenador, como a K4 já listou: registrar em `dados-do-dia.md` os números que
as telas inventaram e as horas do sábado (I4), e decidir os atalhos `1`–`4`.

<!-- Temporários desta revisão: docs/brand/tmp-b6b/ (scripts e capturas), removidos ao fim; servidor na porta 8863 parado. -->
