# 08 — Revisão das telas v2, parte B (Semana, Metas, Ano, Salas, modo Volta)

Worker B5b, iteração 2, 24/10/2026. Revisor independente, só leitura. Brief:
`docs/orquestracao/briefs/b5-revisao-telas-v2.md`. Skills: `marketing:brand-review`,
`design:design-critique`, `design:accessibility-review`.

## Resumo

1. **As sete telas melhoraram muito em relação à v1.** Todas abrem com manchete (`h1`), têm um
   protagonista visual e, menos Salas (decisão N1 §7), um único primário. Nenhuma rola na horizontal
   nas 5 larguras e nos 2 temas, sem erro de console nem requisição externa (70 combinações).
2. **Um achado crítico:** dados do mesmo dia se contradizem entre telas. A meta do RPG aparece como
   "Sem prazo" em Metas e "Atrás do ritmo" no Ano. Setembro está "Mês fechado" no Ano, mas a fatura
   de setembro está "Para importar" no modo Volta.
3. **Os melhores pontos do dono:** a cor por classe e área (3) e o responsivo (4). Semana, Metas e
   Metas/detalhe passam no teste dos 3 segundos.
4. **Os pontos mais fracos:** o Ano e a Prateleira estouram o texto (442 e 532 palavras) e deixam o
   próximo passo fora do primeiro quadro. O calendário do mês (ponto 1) não tem link a partir de
   nenhuma tela desta parte.
5. **Durante a revisão, o kit mudou embaixo das telas.** A K2 adicionou os blocos de narrativa
   (`.page`, `.headline__kicker`, `.stage`, `.cover`) ao `ui-kit.css`. Às 20:01 isso quebrou o
   cabeçalho do Ano, da Prateleira, de Salas e do modo Volta. Às 20:05 a K2 renomeou `.cover`
   para `.room-cover` e a quebra visível sumiu. O risco continua: as telas redefinem classes
   que agora são do kit (achado I1).
6. Resultado: 1 crítico, 13 importantes e 15 menores, todos com correção (§5).

## Como revisei

| Item | Como |
|---|---|
| Telas | `semana.html`, `metas.html`, `metas-detalhe.html`, `ano.html`, `ano-prateleira.html`, `salas.html`, `modo-volta.html` (em `docs/design/drafts/`) |
| Navegador | `chrome-headless-shell` 1243, já instalado no cache do Playwright, controlado por script Node via `playwright-core` do cache do npx, sem instalar nada. O navegador do Playwright MCP estava preso por outra sessão |
| Servidor | `python -m http.server 8851 --bind 127.0.0.1` na raiz do repositório, parado no fim |
| Larguras e temas | 390 × 844, 768, 1024, 1440 e 1920 × 900, Dia e `?theme=dark`, `prefers-reduced-motion: reduce` (estado final). Captura de página inteira e do primeiro quadro em cada combinação |
| Medidas por script | `scrollWidth`, erros de console, respostas ≥ 400, requisições fora de `127.0.0.1`, `<use>` sem símbolo, posição do `h1` e do próximo passo, primários visíveis, `aria-current`, alvos pequenos, palavras visíveis no `<main>` (total e no primeiro quadro), contraste de todo nó de texto sobre fundo sólido, ordem de Tab com anel de foco, `summary` e `a.button` |
| Duas rodadas | 20:01 e 20:05, porque o `ui-kit.css` mudou no meio (achado I1). Os números das seções 1 a 4 são da rodada de 20:05 |
| Comparação | v1 em `docs/design/v1/`, PNG dos workers D2c e D2d, críticas `critica-d2c-v2.md` e `critica-d2d-v2.md` |
| Referências | decisão de direção §10 e §10.1, N1 (`docs/design/narrativa-e-hierarquia.md`), `02-voz-e-tom.md` (vocabulário fixado), MASTER §3, §5.1 e §9 |

Limites: não usei leitor de tela real (NVDA). A ordem de foco e os nomes acessíveis foram conferidos
por script e lendo o HTML. A contagem de palavras inclui rótulos de dado. Por isso, cada tabela
separa o total do primeiro quadro e diz o que é prosa.

---

## 1. Os 5 pontos do dono, tela a tela

Legenda: ✅ atende · ◐ atende em parte · ✗ não atende · — não se aplica a esta tela.

| Tela | (1) Calendário do mês | (2) Visualizações novas | (3) Cor e iconografia | (4) Responsivo | (5) Imagem, olho guiado, 3 s |
|---|---|---|---|---|---|
| Semana | ✗ | ✅ | ✅ | ✅ | ◐ |
| Metas | — | ✅ | ◐ | ✅ | ✅ |
| Metas, detalhe | — | ✅ | ✅ | ✅ | ◐ |
| Ano | ◐ | ◐ | ◐ | ◐ | ◐ |
| Ano, Prateleira | — | ✅ | ✅ | ◐ | ◐ |
| Salas | — | — | ◐ | ✅ | ✅ |
| Modo Volta | — | — | ✅ | ✅ | ◐ |

### Semana

| Ponto | Nota | Por quê |
|---|---|---|
| 1 | ✗ | "Logo ali" lista fatura fecha 28/10, IPVA 30/10 e fatura vence 05/11, que são os marcos do calendário, mas nenhum leva a `mes-calendario.html`. Nenhuma das sete telas tem esse link (I8) |
| 2 | ✅ | As sete janelas com o chão empilhado por classe são a visualização nova da semana (V1a, ideia A). A 1920, as três fases ficam lado a lado |
| 3 | ✅ | Seis classes com cor, ícone e nome na legenda, marcos com ícone (Freela, Limite), meio sol em Aurora no sábado. O azul de Trabalho domina de segunda a sexta. É dado real, não defeito |
| 4 | ✅ | 390: janelas estreitas sem horas, marcos só com ícone. 768: trilho de 84 px. 1440: próximo passo (2/3) + Logo ali (1/3). 1920: 1560 px, fases lado a lado. O primário fica fora do primeiro quadro só a 1920 (M14) |
| 5 | ◐ | Em 3 s o olho vai da manchete para as janelas e daí para o cartão. Mas a manchete fala de **restaurantes** (dinheiro) e o protagonista mostra **tempo por classe**. Nada nas janelas mostra restaurantes (I2). Sem ilustração: a D2c deixou a B4 Semana de fora de propósito, decisão que eu mantenho |

### Metas (lista)

| Ponto | Nota | Por quê |
|---|---|---|
| 2 | ✅ | A barra de capacidade com a linha das 10 h e a hachura do que passa explica o "não cabe" sem parágrafo. É a melhor troca de texto por imagem desta parte |
| 3 | ◐ | Cor de área na barra e no filete da seção. Mas o nome escrito na barra é o da meta, não o da área (M8). A hachura não tem ícone nem texto a 390 (M7). As capas são placas lisas |
| 4 | ✅ | 390: uma coluna compacta. 768/1024: duas colunas. 1440: linhas largas com mini percurso. 1920: duas colunas largas |
| 5 | ✅ | A manchete, a barra e "Ajustar 2 h" cabem no primeiro quadro a 1440 (cartão em 572 px) e a 390 (624 px). Fica óbvio por onde começar |

### Metas, detalhe

| Ponto | Nota | Por quê |
|---|---|---|
| 2 | ✅ | O caminho sobe até o horizonte, com o sol no 24 em 31/12, capas nos marcos e "19, aqui" com o ritmo. É a assinatura das Metas bem resolvida |
| 3 | ✅ | Tintas das ilustrações v2, marcos em Aurora com anel, ponto ouro do Reading Room |
| 4 | ✅ | 390: cena de 260 px com 2 capas. 768/1024: 320 px. 1440: 360 px. 1920: 420 px com a fileira das 19 capas |
| 5 | ◐ | A leitura em 3 s funciona. Mas o próximo passo "Ver se cabe" pede uma resposta que a própria tela já dá logo abaixo ("Tempo: não cabe por 2 h"), e a lista de Metas propõe "Ajustar 2 h" para o mesmo problema (I3) |

### Ano (caminho)

| Ponto | Nota | Por quê |
|---|---|---|
| 1 | ◐ | O segmentado tem "Dias", mas ele leva ao protótipo antigo `../visualizacoes/ano-calor.html`, fora da casca v2 (M6). Os cartões mensais não levam ao calendário daquele mês |
| 2 | ◐ | O caminho do ano (colinas pela sobra, estações, bandeiras, sol de hoje) é a visão anual nova que o dono pediu. Defeitos: a 1440 os rótulos se sobrepõem ("Última parcela do sofá" × "Reserva de R$ 10.000"; "Violão pausado" × "Final Fantasy VI zerado"), e a 390 o gráfico fica com 150 px de altura (I6) |
| 3 | ◐ | A cor está quase toda na ilustração. O gráfico é neutro (correto para dinheiro). Na Noite, as quatro estações ficam quase iguais e o céu dos cartões mensais some (M9). As bandeiras têm ícone e nome |
| 4 | ◐ | Não rola na horizontal. Mas o segmentado quebra em duas linhas a 390, com "Prateleira" sozinha embaixo. De 768 a 1920 "O ano em números" mostra 3 números e "Mais 3 números do ano" recolhido, enquanto a N1 4.3 pede os 6 a partir de 768 (I5) |
| 5 | ◐ | A manchete e a capa do almanaque guiam o olho. O próximo passo começa em 885 px (1440), 889 (768), 939 (1024), 955 (1920) e 853 (390): o botão não aparece no primeiro quadro em nenhuma largura. São 442 palavras na tela (I5). A manchete diz "no ritmo" e o apoio mostra metas atrás do ritmo (I4) |

### Ano, Prateleira (modo situacional)

| Ponto | Nota | Por quê |
|---|---|---|
| 2 | ✅ | A prateleira com lombadas pela altura das páginas, capas de jogo, cartaz de filme e cartão-postal da viagem é a visão com mais imagem e menos frase. Faz o que o dono pediu no ponto 5 |
| 3 | ✅ | Ponto ouro e plasma como identificador das salas, ícone por tipo e legenda com miniaturas. Na Noite, a miniatura "jogo zerado" da legenda some no fundo (M9) |
| 4 | ◐ | 2 andares de 6 a partir de 1024, 3 de 4 no trilho e 4 de 3 no celular. Mas o próximo passo começa em 1565 px a 390 e em 1318 a 768: o celular rola quase duas telas para achar a ação (I12) |
| 5 | ◐ | A imagem conta a história, mas o primeiro quadro a 1440 tem 385 palavras visíveis. A maior parte são títulos de lombada em 9–10 px, ilegíveis e que competem como ruído (I12) |

### Salas

| Ponto | Nota | Por quê |
|---|---|---|
| 3 | ◐ | Ouro e plasma só na borda do arco e no ponto (invariante 4), "Sala fechada" com borda tracejada, ícone e texto. Mas as duas capas são a mesma placa verde-escura. A promessa "o conteúdo é a cor da tela" não aparece no protótipo (M15) |
| 4 | ✅ | 390: uma porta por linha e "A sala abre no PC." no lugar do link. 768 em diante: duas portas lado a lado. 1920: capa de 180 |
| 5 | ✅ | A manchete "Lendo Grande Sertão; jogando Silksong." e as duas portas com capa contam a tela em 3 s. Sem primário, por decisão da N1 §7, e os dois botões aparecem no primeiro quadro a 1440 |

### Modo Volta

| Ponto | Nota | Por quê |
|---|---|---|
| 3 | ✅ | As 6 tarefas viram chips com cor, ícone e nome da classe, no lugar de uma frase com "e mais 3" |
| 4 | ✅ | 390: ilustração centrada e botões em largura cheia. 768 em diante: ilustração à esquerda. 1440: apoio em 2 colunas. A 390 o cartão começa em 840 px e o botão fica logo abaixo do primeiro quadro (menor) |
| 5 | ◐ | A manchete (a data, texto fixado na voz) e o próximo passo estão claros. O protagonista, porém, é uma lista de três frases ao lado de uma ilustração de 220 px: 197 palavras no primeiro quadro a 1440 (I13) |

---

## 2. Narrativa da N1

Primeiro quadro = 900 px no desktop e 844 px a 390. "Palavras" conta todo texto visível do
`<main>`, incluindo rótulos de dado, e serve de teto. A coluna "prosa" é a minha estimativa do que é
frase corrida (o coordenador esclareceu à D2b que o orçamento vale para prosa).

| Tela | Manchete (palavras) | Protagonista | Próximo passo (topo a 1440 · 390) | Apoio quieto? | Palavras: total / 1º quadro a 1440 · a 390 | Prosa estimada no 1º quadro a 1440 |
|---|---|---|---|---|---|---|
| Semana | "A semana coube. Falta uma escolha: restaurantes." (7) | sete janelas com classes | "Rever restaurantes", 649 · 554 | sim, filetes e sem caixa | 185 / 126 · 87 | ~35: rótulos de dia e hora dominam |
| Metas | "As metas cabem no dinheiro. No tempo, faltam 2 h." (10, contando "2 h" como 2) | barra de capacidade | "Ajustar 2 h", 572 · 624 | sim | 206 / 121 · 88 | ~30 |
| Metas, detalhe | "No ritmo: faltam 5 livros em 10 semanas." (8) | caminho até o horizonte | "Ver se cabe", 688 · 554 | sim | 138 / 78 · 62 | ~25 |
| Ano | "Faltam 68 dias, e 2026 está no ritmo." (8) | capa do almanaque + caminho do ano | "Revisar os 4 de outubro", 885 · 853 (fora) | em parte: 12 cartões mensais com 6 linhas cada pesam como bloco principal | 442 / 105 · 76 | ~25 no 1º quadro, ~120 na tela |
| Prateleira | "2026 em 29 marcos: 19 livros, 4 filmes, 2 jogos." (10) | prateleira do ano | "Ver as salas", 880 · 1565 (fora) | sim | 532 / 385 · 222 | ~35; o resto são títulos de lombada |
| Salas | "Lendo Grande Sertão; jogando Silksong." (5) | duas portas com capa | as portas (sem primário) | sim | 256 / 124 · 84 | ~50: o texto da sala fechada e os rótulos das portas |
| Modo Volta | "Hoje, sábado, 24 de outubro." (5) | "Enquanto o app ficou fechado" | "Começar só com hoje", 523 · 840 | sim | 199 / 197 · 90 | ~70 |

O que a tabela mostra:

- **Manchete:** todas são `h1`, com o ritual numa linha pequena acima (decisão §10.1). Metas e
  Prateleira passam de 9 palavras por pouco (menor, M10). Duas manchetes dizem algo que a tela não
  sustenta: Semana (I2) e Ano (I4).
- **Protagonista:** um por tela, sempre a maior área, sempre com equivalente em texto recolhido
  ("Ver em tabela", "Percurso em tabela", "Marcos em lista") ou nome acessível no SVG.
- **Próximo passo:** um primário por tela (Salas, zero, por decisão). Fica no primeiro quadro em
  Semana, Metas, detalhe e Volta. Fica fora no Ano (todas as larguras) e na Prateleira (abaixo de
  1440).
- **Orçamento:** em prosa, Semana, Metas e detalhe ficam perto do teto de 45. Ano, Prateleira,
  Salas e Volta passam dele. O excesso não está na manchete: está no apoio de baixo (cartões
  mensais do Ano, contagem da Prateleira, frases dos fatos no Volta).

---

## 3. Consistência entre telas (D2c × D2d e com a parte A)

### 3.1 Casca e blocos

| Item | Situação |
|---|---|
| Barra lateral, trilho, faixa de áreas, barra inferior | iguais nas 7 telas e nas 5 larguras (232 px a partir de 1024, 84 px de 720 a 1023, faixa + barra abaixo de 720). `aria-current` certo: Semana, Metas (área), Ano, Salas (área), Hoje no Volta. Nenhum `href="#"` |
| Cabeçalho da manchete | D2c usa `.headline` + `.headline-sub` próprios. D2d usa `.headline__kicker` e `.headline__lead`. O kit agora tem `.headline__kicker`, `.headline__title` e `.headline__sub` (I1). Em duas telas do mesmo app, o rótulo é "Semana · 19 a 25 de outubro" sem negrito numa e "**Ano** · 1º de janeiro…" com negrito na outra (M2) |
| Próximo passo | todas usam `.next` local com filete de 4 px. O kit já tem `.next-step` (I1). Botão-link: sem sublinhado na D2c e sublinhado na D2d ("Revisar os 4 de outubro", "Ver as salas", "Abrir o Reading Room") (M1) |
| Recolhidos | D2c: `summary` com o triângulo nativo. D2d: `summary` com `display: flex`, que esconde o triângulo; "Como calculamos" e "Mais 3 números do ano" parecem texto solto (I11) |
| Linha de apoio da manchete | D2c separa os itens com "·" no texto. D2d separa com espaço de CSS: o leitor de tela recebe "1 viagem1 meta concluída…" (M11) |

### 3.2 Dados do mesmo dia (sábado, 24/10/2026)

| Dado | Onde bate | Onde não bate |
|---|---|---|
| Livre 4 h 43 · Planejado 1 h 25 · Sobra 3 h 18 | Volta; sábado da Semana = 4 h 40 (1 h 25 de tarefas + 3 h 15 de agenda) | — |
| Fatura fecha 28/10, IPVA 30/10, fatura vence 05/11 | Semana, Volta | — |
| Metas pedem 12 h, livres 10 h, faltam 2 h | Semana, Metas, detalhe | — |
| Leitura 19 de 24, Grande Sertão 62%, Silksong 18 h | todas | — |
| Outubro: importado, 4 para revisar, sobra até agora R$ 2.529,65 | Ano (R$ 2.530), Metas, Volta | — |
| **Meta do RPG** | — | Metas: "Sem prazo". Ano e Prateleira: "Atrás do ritmo" (**C1**) |
| **Setembro** | Ano: "Mês fechado", "Meses fechados 9 de 10" | Volta: "a fatura de setembro ainda não foi importada", pílula "Para importar", "Outubro só fecha depois dela" (**C1**) |
| Horas de jogo | Ano (números) e Salas: 146 h jogadas em 2026 | Prateleira: "Jogos zerados 2 · 69 h medidas pela sala", sem dizer que as 69 h são só dos 2 zerados (M4) |
| Sobra do ano | manchete e números: R$ 24.731 | "Ver em tabela": R$ 24.732, soma dos meses arredondados (M5) |
| Hábito de leitura | — | "Leitura" (Semana), "Leitura, força 58%" (detalhe), "Leitura antes de dormir" (Ano) (M3) |
| Meta de japonês | Metas: "Atrás do ritmo por 3 aulas" | Ano e Prateleira listam 4 metas e deixam justamente essa de fora (entra em I4) |

### 3.3 Vocabulário fixado (`02-voz-e-tom.md`)

| Onde | Texto | Regra | Achado |
|---|---|---|---|
| Semana, fase 1 a 1920 | "2 tarefas para amanhã, 1 largada" | "Deixada de lado"; "largada" está na coluna "não usar" | I9 |
| Ano, rótulos do gráfico | "sobrou R$ 1.098", "sobrou R$ 3.390" | "sobra do mês", nunca "Sobrou" | I9 |
| Volta, Metas, Ano, Salas | "Mês fechado", "Sala fechada", "Pausada desde 02/10" (meta), "Pausado desde 02/10" (hábito), "Importado, 4 para revisar", "Deixadas de lado" | pílula com objeto e gênero certo | ok |
| Semana e Metas | área da vida "Dinheiro" na legenda e item "Dinheiro" na navegação | dois sentidos para a mesma palavra | M13 (já registrado pela D2c) |

Sem exclamação, sem emoji, sem culpa ("dias sem registro não contam contra", "nada se perdeu"),
números antes de adjetivos. Nenhuma afirmação de terceiro, preço ou promessa que precise de fonte ou
aviso legal. Os rodapés "Dados de exemplo (apêndice do brief)" deixam claro que é protótipo.

---

## 4. Acessibilidade (WCAG 2.1 AA)

### 4.1 O que passou

| Item | Resultado |
|---|---|
| Contraste de texto | varredura de todo nó de texto sobre fundo sólido, nas 7 telas, a 1440 e 390, nos dois temas: nenhum par abaixo de 4,5:1 (ou 3:1 em texto grande). A ferramenta acusou 1:1 nos rótulos das bandeiras do Ano, mas é falso positivo (o fundo resolvido é o mastro); na captura eles leem bem sobre o céu |
| Status | sempre ícone + texto + cor (No ritmo, Atrás do ritmo, Sem prazo, Pausada, Sala fechada, Mês fechado, Para importar) |
| Categoria | cor sempre com ícone e nome (legenda das classes na Semana, chips no Volta, nomes sobre a barra em Metas) |
| Foco | Tab percorre só elementos com anel visível em todas as telas. Na ordem de Tab, a Semana pula o protagonista (decorativo, com nome por dia) e vai para "Ver em tabela" e depois para o primário |
| Semântica | um `h1` por tela, `lang="pt-BR"`, `aria-current="date"` no sábado da Semana e `aria-current="step"` na fase 2. Ilustrações com `alt=""` (o texto ao lado explica). SVGs grandes com `aria-hidden` e o equivalente em texto ou `role="img"` com descrição longa (o caminho do Ano) |
| Movimento | capturas com `reduce` mostram o estado final. A entrada e o gesto do protagonista ficam dentro de `prefers-reduced-motion: no-preference` (conferido no CSS das telas D2c e D2d) |
| Rolagem horizontal | nenhuma, nas 70 combinações |

### 4.2 Pares não textuais medidos nesta revisão (cores resolvidas no navegador, 20:05)

| Par | Dia | Noite | Uso | Passa? |
|---|---|---|---|---|
| `--cat-vida-hobbies` / `--surface` | 3,86 | 4,97 | faixa da barra de Metas | sim |
| `--cat-vida-estudo` / `--surface` | 5,61 | 3,01 | faixa da barra de Metas | sim, no limite na Noite |
| `--cat-vida-hobbies` / `--cat-vida-estudo` | 1,45 | 1,65 | faixas vizinhas na barra | não sozinho; passa porque há 2 px de superfície entre as faixas e o nome sobre cada uma (invariante 20) |
| `--cat-vida-trabalho` / `--surface` | 5,40 | 3,54 | chão das janelas | sim |
| `--cat-vida-familia` / `--surface` | 7,67 | 3,01 | chão das janelas, chip | sim, no limite na Noite |
| `--cat-vida-pessoal` / `--surface` | 3,95 | 5,12 | chão das janelas | sim |
| `--cat-vida-dinheiro` / `--surface` | 3,77 | 5,25 | chip | sim |
| `--surface-3` / `--surface` (céu do inverno, cartão mensal do Ano) | 1,30 | 1,24 | faixa de estação | decorativo, mas some na Noite (M9) |

### 4.3 O que falhou

| # | Problema | Critério | Severidade | Achado |
|---|---|---|---|---|
| A1 | Alvos de 16 a 24 px de altura no celular: "Ver em tabela" (20), "Ver em Metas" (16), migalha "Metas" (20), "Ver a conta" (20), "Mais ações" e "Concluídas e encerradas" (24), link "Ler 24 livros em 2026" (19), "Clássicos do Kurosawa" (19) | MASTER invariante 16 (44 px até 719); WCAG 2.5.5 | importante | I10 |
| A2 | `summary` sem marcador visível (D2d): o controle não parece controle | 1.3.1 / 3.2.4 (consistência) | importante | I11 |
| A3 | Títulos de lombada da Prateleira em 9–10 px e das listas de Salas em 11 px | 1.4.4 (legibilidade), MASTER: corpo mínimo | importante (Prateleira), menor (Salas) | I12, M15 |
| A4 | Itens da linha de apoio sem separador no texto: "1 viagem1 meta concluída" | 1.3.1 | menor | M11 |
| A5 | Visões do Ano como `<button aria-pressed>` que navegam para outra página (`data-href` + JS) | 4.1.2 (papel não bate com o comportamento) | menor | M6 |

Contraste de foco e leitura com NVDA não foram testados com tecnologia assistiva real. Isso fica para
quando houver frontend.

---

## 5. Achados por severidade

### Crítico

#### C1 — O mesmo dia mostra dados contraditórios em telas diferentes

- **Onde:** `metas.html` × `ano.html` / `ano-prateleira.html` (meta do RPG); `ano.html` ×
  `modo-volta.html` (setembro).
- **Problema:** o TomorrowPath promete números confiáveis, e a C2 fixou "um só dia" para todas as
  telas. Aqui a mesma meta tem dois estados e o mesmo mês está fechado numa tela e com a fatura por
  importar em outra. Quem passa de uma tela para a outra deixa de confiar nas duas.
- **Correção:**

| Dado | Antes | Depois |
|---|---|---|
| RPG no Ano e na Prateleira | `Zerar 5 jogos do backlog de RPG` · pílula **Atrás do ritmo** · "2 de 5; cerca de 60 h restantes" | pílula **Sem prazo** (como em Metas), "2 de 5 jogos". Se a meta tiver prazo, mudar em Metas e nas três telas juntas |
| Fatura de setembro no Volta | "Fatura fecha em 4 dias, 28/10; a de setembro ainda não foi importada." · "Fatura de setembro — Para importar — Outubro só fecha depois dela." | "Fatura fecha em 4 dias, 28/10." · linha única "Outubro — Importado, 4 para revisar" (o mesmo estado do Ano e do Mês). Se o cenário do Volta precisar de uma pendência de dinheiro, usar a de outubro, que já existe |

Recomendo que o coordenador mantenha uma tabela única de dados do dia (apêndice) e que cada
tela cite dela. As telas D2d já são geradas por script a partir de um modelo de dados; as D2c, não.

### Importantes

#### I1 — As telas redefinem classes que agora são do kit

- **Onde:** `ano.html`, `ano-prateleira.html`, `salas.html`, `modo-volta.html` (`.page`,
  `.headline__kicker`, `.cover` no Ano); `semana.html`, `metas.html`, `metas-detalhe.html`
  (`.stage`, `.stage__foot`, `.cover`).
- **Problema:** às 20:01, com o `ui-kit.css` novo da K2, o rótulo do Ano ficou em três pedaços
  espalhados (ícone à esquerda, "Ano" no meio, a data à direita, por causa do
  `justify-content: space-between` do kit). A ilustração da capa ganhou uma faixa verde-escura (o
  `.cover` do kit é a placa de capa de livro). Às 20:05 a K2 renomeou `.cover` para `.room-cover` e
  o resto se acomodou. Ainda assim, o `.stage__foot` do kit moveu "Ver em tabela" da direita para o
  meio da linha em Metas, e qualquer ajuste futuro no kit volta a mexer nessas telas.
- **Correção:** o kit manda (MASTER §5: copiar, não recriar). Quem for corrigir as telas troca os
  blocos locais pelos do kit.

| Antes (tela D2d) | Depois |
|---|---|
| `<header class="headline enter"><p class="headline__kicker">… <b>Ano</b> · 1º de janeiro…</p><h1>Faltam 68 dias…</h1><p class="headline__lead">…</p>` + regras `.headline*` no `<style>` | `<header class="headline"><p class="headline__kicker"><span>… <b>Ano</b> · 1º de janeiro…</span></p><h1 class="headline__title headline__title--long">…</h1><p class="headline__sub">…</p>` sem regras locais de `.headline*` |
| `.next` local (as 7 telas) | `.next-step` do kit, com `__kicker`, `__title`, `__meta`, `__actions` |
| `.stage` local com `.stage__foot` próprio (D2c) | `.stage` + `.stage__frame` + `.stage__foot` do kit; o que for só da tela ganha prefixo da tela (`.sj-foot`) |

Enquanto isso não acontece, a K2 pode evitar quebras escolhendo nomes que nenhuma tela usa ou
conferindo `grep -l 'class="[^"]*\bheadline__kicker' docs/design/drafts/*.html` antes de mudar uma
regra.

#### I2 — Semana: a manchete fala de dinheiro, o protagonista mostra tempo

- **Onde:** `semana.html`, zona 1 e 2.
- **Problema:** "Falta uma escolha: restaurantes." é sobre o limite de gasto. As janelas mostram
  horas planejadas por classe, e restaurantes não aparece nelas. O olho lê a manchete, procura
  restaurantes no protagonista e não acha. Só o cartão de baixo explica.
- **Correção:** a manchete responde o que o protagonista mostra, e a escolha fica no próximo passo,
  que já diz isso.

| Antes | Depois |
|---|---|
| h1 "A semana **coube**. Falta uma escolha: restaurantes." | h1 "A semana **coube**: 26 h 45 planejadas, 15 feitos." · linha de apoio "Falta uma escolha: restaurantes passou do limite." |

Alternativa, se o dono preferir manter a escolha na manchete: pôr no chão de quarta, onde já está a
etiqueta "Limite", uma etiqueta com o ícone de restaurantes ("Restaurantes R$ 212 a mais"), para a
manchete ter onde pousar.

#### I3 — Metas/detalhe: "Ver se cabe" depois de a tela já dizer que não cabe

- **Onde:** `metas-detalhe.html`, zona 3 e 4.
- **Problema:** o apoio mostra "Tempo: não cabe por 2 h" e "Somada às outras metas, pede 12 h;
  livres são 10 h". O primário pergunta de novo. A lista de Metas resolve o mesmo problema com
  "Ajustar 2 h". Duas ações diferentes para a mesma decisão.
- **Correção:**

| Antes | Depois |
|---|---|
| capa · "Reading Room · lendo agora" · "Grande Sertão: Veredas, 62%" · "Para o 24º até 31/12: um livro a cada 2 semanas." · [Ver se cabe] | capa · "Reading Room · lendo agora" · "Grande Sertão: Veredas, 62%" · "Somada às outras, esta meta passa 2 h por semana." · [Ajustar 2 h] (abre as mesmas sugestões da lista) |

Quando tudo couber, o cartão volta ao ritmo: "Para o 24º até 31/12: um livro a cada 2 semanas."
com [Ver o livro atual].

#### I4 — Ano: a manchete diz "no ritmo" e o apoio mostra metas atrás

- **Onde:** `ano.html`, h1 e bloco Metas; `ano-prateleira.html`, bloco Metas.
- **Problema:** "2026 está no ritmo" não tem definição para o ano inteiro. Na mesma tela, o RPG
  aparece "Atrás do ritmo" (e, pelo C1, nem deveria), e o curso de japonês, que está atrás, não
  aparece. A manchete promete mais do que o dado mostra (regra da voz: diz o que o número diz).
- **Correção:**

| Antes | Depois |
|---|---|
| "Faltam 68 dias, e 2026 está no ritmo." | "Faltam 68 dias: 19 livros e R$ 7.200 guardados." (7 palavras com números) ou, com o estado das metas: "Faltam 68 dias; 1 meta atrás do ritmo." |
| Metas do Ano: Livros, Japão, RPG, Kurosawa | as 5 ativas na ordem de atenção: Japonês (Atrás do ritmo por 3 aulas), Livros, Japão, RPG (Sem prazo), Kurosawa (Sem prazo) |

#### I5 — Ano: o próximo passo nunca aparece no primeiro quadro, e os 6 números viram 3

- **Onde:** `ano.html`.
- **Problema:** o cartão começa em 853 px (390), 889 (768), 939 (1024), 885 (1440) e 955 (1920).
  O botão fica abaixo da dobra em todas as larguras. De 768 a 1920, "O ano em números" mostra 3
  números e o resumo "Mais 3 números do ano". O `details` com `display: contents` continua
  escondendo o conteúdo quando fechado, e a N1 4.3 pede os 6 a partir de 768. Os 12 cartões mensais
  (6 linhas cada, cerca de 200 palavras) repetem o que o gráfico e a tabela já dizem.
- **Correção:**

| Antes | Depois |
|---|---|
| capa com "2026" em step-6 + a frase + ilustração de 160 px + gráfico de 220 px, empilhados | "2026" e a frase na mesma linha da ilustração (ilustração à direita, 120 px de altura a 1440); gráfico de 220 px logo abaixo; o cartão sobe cerca de 120 px e o botão entra no quadro a 1440 |
| `<details class="more-numbers">` em todas as larguras, aberto só por CSS | os 6 números como `<div>` normais a partir de 768; o `<details>` só abaixo de 720 (como a N1 pede) |
| cartão mensal: estado, sobra, livros + horas, horas de jogo, marco | estado e sobra; livros, jogo e marco só em "Ver em tabela" e no gráfico |

#### I6 — Ano: rótulos do gráfico se sobrepõem a 1440

- **Onde:** `ano.html`, `.land__flags` entre 1200 e cerca de 1500 px.
- **Problema:** "Última parcela do sofá" e "Reserva de R$ 10.000" se cruzam (17,5% e 23,8% do eixo).
  "Violão pausado" e "Final Fantasy VI zerado" também se tocam. Isso já aparece no PNG da própria
  D2d (`ano.png`).
- **Correção:** alternar a altura por vizinhança, não por índice: quando duas bandeiras ficam a
  menos de 160 px uma da outra, a segunda desce uma linha (`--flag-row: 2`) ou mostra só o ícone,
  com o nome na dica e em "Mês a mês". Antes: duas bandeiras `--high` e `--low` coladas. Depois:
  mesma linha só se a distância for de 160 px ou mais.

#### I7 — Ano a 390: segmentado em duas linhas e gráfico pequeno

- **Onde:** `ano.html` e `ano-prateleira.html`, até 719 px.
- **Problema:** "Caminho · Dias · Dinheiro" numa linha e "Prateleira" sozinha embaixo. O
  segmentado ocupa 100 px antes do protagonista. O gráfico fica com 150 px e só ícones.
- **Correção:** no celular, segmentado só com ícone + nome curto em uma linha de 4 (44 px cada) ou
  um `<select>` "Visão: Caminho". O espaço ganho vai para o gráfico (150 → 200 px).

#### I8 — O calendário do mês não tem link a partir desta parte

- **Onde:** casca de todas as telas (Mês → `mes-fechamento.html`), Semana "Logo ali", cartões
  mensais do Ano, segmentado do Ano ("Dias" → protótipo antigo).
- **Problema:** o ponto 1 do dono é o calendário. Ele existe (`mes-calendario.html`, parte A), mas
  só o grupo do Mês leva até ele. Da Semana e do Ano, que são exatamente as telas que falam de dias e
  marcos, não há caminho.
- **Correção:**

| Antes | Depois |
|---|---|
| Logo ali: "Fatura fecha 28/10" (texto) | link para `mes-calendario.html#d-2026-10-28` (ou o dia aberto na folha) |
| Cartão mensal "Outubro" no Ano: sem link | o nome do mês é link para o calendário daquele mês |
| Segmentado do Ano "Dias" → `../visualizacoes/ano-calor.html` | manter o protótipo, mas abrir dentro da casca v2 ou marcar "protótipo da V1b" (M6) |

#### I9 — Vocabulário fixado quebrado em dois pontos

- **Onde:** `semana.html` (fase 1 a 1920); `ano.html` (rótulos do gráfico).

| Antes | Depois |
|---|---|
| "2 tarefas para amanhã, 1 largada" | "2 tarefas para amanhã, 1 deixada de lado" |
| "sobrou R$ 1.098", "sobrou R$ 3.390" | "sobra do mês R$ 1.098" ou só "R$ 1.098" (a legenda já diz "altura da colina: sobra do mês") |

#### I10 — Alvos pequenos no celular

- **Onde:** ver A1 (§4.3).
- **Problema:** a invariante 16 pede 44 px até 719 px. Os recolhidos e os links de linha têm de 16 a
  24 px de altura.
- **Correção:** no celular, `summary` e links soltos ganham
  `min-block-size: 44px; display: flex; align-items: center` (no kit, uma vez só, em `.fold > summary`
  e `.support__more`). O título da meta vira link que cobre a linha inteira (`::after` com
  `inset: 0`). Antes: "Ver em tabela" com 98 × 20 px. Depois: 98 × 44 px, o mesmo texto.

#### I11 — Recolhidos sem marcador (telas D2d)

- **Onde:** "Como calculamos" (Volta), "Mais 3 números do ano" (Ano), "Ver em tabela" (Ano) e
  "Marcos em lista" (Prateleira), estes dois com ícone de assunto, mas sem seta.
- **Problema:** `summary { display: flex }` tira o triângulo nativo. "Como calculamos" parece uma
  legenda e o conteúdo recolhido (P7 da N1) fica escondido de quem não sabe que é clicável. Nas
  telas D2c o triângulo existe: o mesmo controle tem duas aparências.
- **Correção:** um marcador do kit para todo `summary`, nas duas famílias de tela.

| Antes | Depois |
|---|---|
| `Como calculamos` (texto cinza, sem seta) | `▸ Como calculamos` com chevron `i-chevron` de 16 px que gira 90° quando aberto (dentro de `prefers-reduced-motion: no-preference`) |

#### I12 — Prateleira: ação longe no celular e lombadas ilegíveis

- **Onde:** `ano-prateleira.html`.
- **Problema:** a 390 o próximo passo começa em 1565 px (quatro andares de prateleira antes dele) e a
  768 em 1318. Os títulos verticais das lombadas têm 9–10 px e são cortados ("Dom Cas…"). Não servem
  para ler e somam cerca de 300 palavras de ruído no primeiro quadro a 1440.
- **Correção:**

| Antes | Depois |
|---|---|
| 390: 4 andares (12 meses) e depois o cartão | 390 e 768: os últimos 3 meses (ago, set, out) + "Ver o ano inteiro"; o cartão logo depois (a própria D2d sugeriu isso) |
| título na lombada em 9–10 px, lido pelo leitor de tela | lombada só com cor, altura e ponto da sala, `aria-hidden`; o título fica na lista "Marcos em lista" e na dica; nas capas de jogo e filme, título só a partir de 1440 e com no mínimo 11 px |

#### I13 — Modo Volta: protagonista em frases

- **Onde:** `modo-volta.html`, zona 2.
- **Problema:** depois dos chips, três frases ("Fatura fecha em 4 dias, 28/10; a de setembro ainda
  não foi importada.", "Caminhada: força 72%; dias sem registro não contam contra.", "Grande Sertão:
  Veredas, 62%, no Reading Room."). São 197 palavras no primeiro quadro a 1440. A ilustração da
  janela aberta tem 220 px e fica de lado.
- **Correção:**

| Antes | Depois |
|---|---|
| 3 linhas de frase com ícone | 3 números com ícone e rótulo de até 3 palavras: "**4 dias** · fatura fecha" · "**72%** · força da caminhada" · "**62%** · Grande Sertão"; a frase "dias sem registro não contam contra" vai para a dica do hábito |
| ilustração de 220 px à esquerda | ilustração como fundo da zona 2 a 1440 (como o céu do Hoje), com os chips e os números numa etiqueta de `--surface` por cima |

### Menores

| # | Onde | Problema | Antes → depois |
|---|---|---|---|
| M1 | Ano, Prateleira, Salas | botão-link sublinhado ("Revisar os 4 de outubro", "Ver as salas", "Abrir o Reading Room"); na D2c, não | `a.button` herda `text-decoration: underline` → regra `a.button { text-decoration: none }` no kit, que vale para todas as telas |
| M2 | rótulo acima da manchete | "Semana · 19 a 25 de outubro" (sem negrito) × "**Ano** · 1º de janeiro…" | adotar o `.headline__kicker` do kit em todas, com o nome do ritual em `<b>` |
| M3 | Semana, detalhe, Ano | o mesmo hábito com três nomes | "Leitura" / "Leitura, força 58%" / "Leitura antes de dormir" → o nome dado pela pessoa em todas ("Leitura antes de dormir"); chip curto só a 390 |
| M4 | Prateleira, "Contagem do ano" | "Jogos zerados 2 · 69 h medidas pela sala" ao lado de 146 h no Ano e em Salas | → "2 · 69 h nos dois, medidas pela sala" |
| M5 | Ano, "Ver em tabela" | total da sobra R$ 24.732 × R$ 24.731 na manchete | somar centavos, não meses arredondados → R$ 24.731,25 na tabela, R$ 24.731 no resto |
| M6 | Ano, segmentado | "Dias" e "Dinheiro" levam aos protótipos da V1b, fora da casca; botões `aria-pressed` que navegam | → links com `aria-current="page"` na visão atual; "Dias" e "Dinheiro" com o selo "protótipo" até serem refeitos |
| M7 | Metas a 390 | o trecho que passa das 10 h é só hachura; o "+2 h" some | invariante 21: contorno de 2 px em `--fg`, ícone de atenção e texto → manter "+2 h" com o ícone `limite` abaixo da hachura também no celular |
| M8 | Metas, barra | a cor é da área, mas o nome escrito é da meta | "4 h · Ler 24 livros" → "4 h · Ler 24 livros", com o ícone da área (Hobbies) antes do nome |
| M9 | Ano e Prateleira, Noite | estações quase iguais (1,24:1 entre céu e superfície), céu dos cartões mensais invisível, miniatura "jogo zerado" da legenda some | usar os `--sky-*` que o MASTER já lista (invariante 21) no lugar de `--surface-3` / `--accent-wash`; contorno `--border-strong` na miniatura de jogo |
| M10 | Metas, Prateleira | manchete com 10 palavras (teto 9) | "As metas cabem no dinheiro. No tempo, faltam 2 h." → "Cabem no dinheiro; no tempo, faltam 2 h." · "2026 em 29 marcos: 19 livros, 4 filmes, 2 jogos." → "29 marcos: 19 livros, 4 filmes, 2 jogos." |
| M11 | Ano, Prateleira, Salas, Volta | itens da linha de apoio sem separador no texto | `<span>1 viagem</span><span>1 meta concluída</span>` → `<span>1 viagem</span><span aria-hidden="true"> · </span><span>1 meta concluída</span>` ou `<ul>` |
| M12 | Ano e Prateleira, listas Metas e Hábitos | ícone colado no texto ("⟦ícone⟧Ler 24 livros") | → `gap: var(--space-2)` na linha |
| M13 | Semana, Metas | "Dinheiro" é área da vida e área do app | se o dono aceitar, a área da vida vira "Finanças" ou "Reserva"; senão, documentar no glossário que a cor indica a área da vida |
| M14 | Semana a 1920 | o primário fica abaixo do quadro (cartão em 705 px, botão em cerca de 930) | as três fases lado a lado pesam mais que o cartão → a 1920, fases em uma linha compacta (ícone + nome) e o detalhe da fase atual no cartão |
| M15 | Salas | as duas capas são a mesma placa verde-escura; títulos das listas em 11 px | placa com o tom de material da obra (como a D2c fez em Metas) para o conteúdo dar cor; títulos de capa com no mínimo 12 px |

---

## O que está bom e deve ficar

- **Manchete como `h1` e ritual no rótulo.** As sete telas respondem antes de perguntar. Salas
  ("Lendo Grande Sertão; jogando Silksong.") e Metas/detalhe ("No ritmo: faltam 5 livros em 10
  semanas.") são o modelo.
- **A barra de capacidade de Metas.** Mostra por que não cabe, onde estão as 2 h que sobram e qual é a
  saída, sem parágrafo. É a melhor troca de texto por imagem desta rodada.
- **O caminho até o horizonte no detalhe da meta.** x = data, y = livros, o horizonte é o 24 em
  31/12, o sol é o fim. Metáfora e dado são a mesma coisa.
- **As janelas da Semana com o chão por classe.** Cor categórica com ícone e nome, sábado com o meio
  sol, domingo tracejado, nomes acessíveis por dia.
- **A história que atravessa Semana → Metas → detalhe.** "Metas pedem 12 h; livres 10 h" é o mesmo
  número nas três telas, com a saída no mesmo lugar (as horas do RPG).
- **A Prateleira como modo, não como padrão.** O cartão diz por que foi sugerida e "Voltar ao
  caminho" sai do modo. Respeita a decisão §10 (o contexto sugere, o dono escolhe).
- **Sala fechada com forma, não só cor.** Borda tracejada, pílula com objeto, texto fixado da voz e o
  último dado com a data, nunca zero. "A sala abre no PC." no celular.
- **O modo Volta sem culpa.** A data como manchete, "nada se perdeu", "dias sem registro não contam
  contra" e "Começar só com hoje" com o que acontece às 6 tarefas. É a voz no seu melhor.
- **Casca única e responsivo de verdade.** Barra lateral, trilho de 84 px e barra inferior iguais nas
  sete telas. Nada rola na horizontal em 70 combinações. Cada tela muda de forma (não só de largura)
  nas cinco faixas.
- **Disciplina de acessibilidade.** Nenhum texto abaixo de 4,5:1, status sempre com ícone e texto,
  equivalente em texto para todo protagonista e toda animação atrás de `prefers-reduced-motion`.
