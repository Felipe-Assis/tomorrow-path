# Crítica H1c v3: Semana, Metas e detalhe da meta

Worker H1c, iteração 3, 24/10/2026. Brief `docs/orquestracao/briefs/h1-telas-v3.md`, parte H1c.
Base: `docs/design/dados-do-dia.md`, decisão de direção §11, MASTER e ui-kit v3 (§5.1 casca,
§5.3 interação, invariante 22 pastel), `docs/brainstorm/03-interacoes.md` e o protótipo X1
`docs/design/interacoes/03-portal-semana.html`.

## Resumo

1. **Semana: portais v3.** Cada portal é um `<button>` com a % do dia sempre visível no céu e, por
   dentro, uma paisagem: uma colina por classe, em pastel com a crista na cor cheia (`.cat-hill`),
   na ordem fixa das vizinhas. Entram se enchendo com o `.week--reveal` do kit (só com movimento
   permitido). Hover e foco abrem a dica com a % e as horas por classe; clique, Enter e toque abrem a
   folha do dia.
2. **Legenda ↔ portais**: chips viram botões com o total da semana; passar ou focar destaca a
   classe nos sete portais; clique fixa (`aria-pressed`), Esc solta.
3. **Metas**: a barra de horas virou a `.class-bar` do kit (pastel + filete), com dica por meta e na
   hachura dos +2 h, destaque cruzado barra ↔ linhas da lista, prévia ao vivo no foco ou hover de
   "Ajustar 2 h" e, no clique, retorno no lugar + aviso com **Desfazer** (também `Ctrl+Z`). Os
   percursos de cada meta viraram gatilhos de dica e folha.
4. **Detalhe da meta**: marcos, "aqui" e o sol do horizonte são botões com dica e folha, andando
   pelas setas.
5. **Casca v3** nas três telas: barra completa, trilho ou oculta, à esquerda ou à direita, atalho
   `[`, escolha lembrada; Ajustes aponta para `ajustes.html` (S1).
6. Conferido nas 5 larguras e nos 2 temas, mais trilho, oculta e lado direito: nenhum erro de
   console, nenhuma requisição externa, sem rolagem horizontal. 26 PNG.

## 1. O que mudou em cada tela

### 1.1 `semana.html`

| Peça | v2 | v3 |
|---|---|---|
| Portal | `<span role="img">` com faixas empilhadas em cor cheia | `<button class="week__window tip-trigger">` com nome completo no `aria-label` ("Sábado, 24, hoje: 47 % do dia, 4 h 40 planejadas. Família 1 h, …") |
| Número | só as horas embaixo | a **% do dia** no céu de cada portal, sempre visível (de 720 px para cima em Newsreader step-2; a 390 em Inter step--1, sem o "%" pequeno); as horas continuam embaixo (somem a 390, estão na dica, na folha e na tabela) |
| Por dentro | faixas retas por classe | paisagem: uma colina por classe (`<g class="cat-hill" data-cat>`), pastel com crista de 2 px na cor cheia e 2 px de `--surface` entre vizinhas; a amplitude de cada crista é no máximo 35 % da faixa dela e da de cima, então nenhuma classe some atrás da vizinha |
| Hoje | meio sol sobre o chão | meio sol pousado no pico da colina mais alta (`--sun-x`, `--sun-y` vindos do desenho) |
| Domingo | janela tracejada e faixa esmaecida | janela e crista tracejadas (o "à frente" do percurso das metas), sem esmaecer o pastel |
| Entrada | `translateY` local | `.week--reveal` do kit: keyframes `encher` (`scaleY`), `--motion-reveal`, cascata de `--motion-stagger`; começa 200 ms depois da contagem da manchete; a % e o sol aparecem quando o chão parou (`03-interacoes` §6.5) |
| Dica (hover e foco) | — | título, "% do dia planejado · h de 10 h" (e a noite fora da janela), horas por classe com ícone, feitos e saídas |
| Folha (clique, Enter, toque) | — | título, contexto, `<dl>`, lista (domingo), uma primária ("Ver no calendário"; no sábado "Abrir o Hoje") e "Fechar" |
| Marcas Freela e Limite | pílulas estáticas | botões com dica (valor e origem; gasto, limite e quanto passou); a 390 só o ícone, com área de toque de 44 px |
| Legenda | `<li>` decorativo | `button.cat-chip` com o total (`__num`), destaque cruzado e texto do total em `[data-dim-out]` |
| Teclado | Tab pulava o palco | um ponto de Tab no palco (`data-roving`), ← → entre dias, Home/End, Enter abre a folha, Esc fecha |
| Manchete | número estático | "25 h 40" conta uma vez na abertura (`.count`) e tem dica com as horas por classe |
| Apoio | estático | hábitos com dica da força (o que é, sem número novo); "Tempo: não cabe por 2 h" com dica das horas por meta |
| Tabela | 5 colunas | + coluna "Do dia" com a % |

Escolha de leitura: a paisagem é o tempo por classe. Nos dias que já passaram é o que foi feito;
hoje e domingo é o planejado. Mantive a mesma forma para os dois (só domingo tracejado) porque a
tabela única dá os feitos de sábado (2) como já contados na semana.

### 1.2 `metas.html`

| Peça | v2 | v3 |
|---|---|---|
| Barra "cabe no tempo" | `role="img"`, segmentos em cor cheia | `.class-bar` do kit: segmentos-botão em pastel com filete de 3 px na cor da área, dica por meta (horas, parte do pedido, progresso) e folha no toque; resumo em texto antes |
| Hachura +2 h | sem explicação | botão com dica: metas pedem 12 h, livres 10 h, passa 2 h |
| Destaque cruzado | — | segmento ↔ etiqueta acima ↔ linha da lista (filete de 2 px em `--fg` na linha); só a forma esmaece; total em `[data-dim-out]`, numa linha própria para não empurrar o pé |
| "Ajustar 2 h" | ação cega | **prévia** no hover e no foco: a barra mostra o RPG com 4 h e a linha das livres vai à ponta, com "Prévia: …" em `aria-live`. **Clique**: a tela responde no lugar (manchete "Cabem no dinheiro e no tempo.", cartão "Tudo cabe", ação "Ver a semana") e o aviso "RPG com 4 h por semana. As metas cabem." traz **Desfazer** (também `Ctrl+Z`); o foco vai para "Ver a semana" e volta para "Ajustar 2 h" ao desfazer |
| "Manter assim" | sem retorno | responde no lugar: "Mantido. A conta volta na revisão da semana." |
| Percursos | `aria-hidden` | `button.mini` acima do link da linha, dica (feito, esperado hoje, folga, prazo) e folha; alvo de 44 px no celular sem mudar o desenho |
| Manchete | — | "12 h" com dica das horas por meta |

### 1.3 `metas-detalhe.html`

| Peça | v2 | v3 |
|---|---|---|
| Cena | `role="img"` | `role="group"` com resumo em texto (`aria-describedby`), um ponto de Tab e setas |
| Marcos 6, 12, 18 | pedra e capa decorativas | botões com dica (data e o esperado na data) e folha com "Ver na Reading Room" |
| "19, aqui" | ponto decorativo | botão com dica (esperado 19,5, folga, faltam 5 em 10 semanas) e folha |
| Sol do horizonte | decorativo | botão com dica (31/12, 5 livros em 68 dias, 1 a cada 2 semanas) |
| Foco na cena | — | o anel do kit sobre um halo de `--surface`, porque a cena não muda com o tema e o chão é escuro |

O "esperado na data" é a reta de 0 a 24 no ano (dia do ano × 24 / 365): 4,8 em 14/03, 11,3 em
21/06, 18,1 em 03/10, 19,5 em 24/10 (este último já estava na tela).

## 2. Achados durante o trabalho

| Tela | Achado | Gravidade | O que fiz |
|---|---|---|---|
| Semana | colinas paralelas liam como faixas, não paisagem | moderada | pico de cada colina em 32, 50 ou 68 % da largura, alternando por dia e classe, com amplitude limitada pela faixa |
| Semana | crista de Família sobre o céu do portal na Noite: 2,74:1 | importante | o vão de 2 px passou a ser `--surface` (como manda a invariante 22): 3,01:1. Medido no navegador nos dois temas; Dia: todas as cristas de 3,69 a 7,67:1 sobre `--surface` |
| Semana | `.week__window` do kit desenha um chão liso (`::after`) | menor | `content: none` local; pedido de kit abaixo |
| Semana | "sáb 24 hoje" quebrava entre "sáb" e "24" a 1024 | menor | nome em flex: "sáb 24" não quebra, o "hoje" desce inteiro |
| Semana | % do dia contra `--horizon-sky` | — | `--fg` 10,62:1 (Dia), 12,32:1 (Noite) |
| Metas | a linha "Jogos de RPG: …" ao aparecer empurrava o pé do palco | menor | `[data-dim-out]` com linha própria |
| Metas | depois de desfazer, o foco volta a "Ajustar 2 h" e a prévia reaparece | — | é o comportamento da prévia (foco no botão = prévia); o texto "Prévia: …" deixa claro que não está aplicado |
| Detalhe | `role="img"` na cena escondia os novos botões do leitor de tela | importante | virou `role="group"` com o resumo como descrição |

## 3. Medições

`chrome-headless-shell` 1243 via `playwright-core` 1.63 do cache do npx; servidor
`python -m http.server 8871 --bind 127.0.0.1`; capturas com `prefers-reduced-motion: reduce`.

| Tela | Base do primário: 390 · 768 · 1024 · 1440 · 1920 | Rolagem horizontal | Console / externas |
|---|---|---|---|
| Semana | 833 · 783 · 849 · 836 · 892 | nenhuma | 0 / 0 |
| Metas | 820 · 728 · 689 · 679 · 652 | nenhuma | 0 / 0 |
| Detalhe | 754 · 703 · 725 · 765 · 907 | nenhuma | 0 / 0 |

Também a 1440 com `?nav=rail`, `?nav=hidden&side=right` e `?side=right&theme=dark`: sem rolagem
horizontal, sem erro.

Interações conferidas por script (mouse, teclado e toque), todas sem erro de console:

| Tela | Conferido |
|---|---|
| Semana | hover abre e sair fecha a dica; Tab entra no palco no primeiro dia, ← → andam com a dica junto; Esc fecha a dica; Enter abre a folha com o foco no título, Esc fecha e o foco volta ao portal; clique abre a folha; chip fixo (`aria-pressed="true"`, 14 formas esmaecidas, total escrito); dica da marca Limite; a 390 o toque abre a folha e não a dica; com movimento: 7 `encher` e a contagem termina em "25 h 40"; com movimento reduzido: nenhuma animação |
| Metas | dica do segmento e da hachura; segmento ↔ linha nos dois sentidos; prévia no foco; Enter aplica (manchete, cartão, aviso) e `Ctrl+Z` desfaz; "Manter assim" responde no lugar; setas na faixa, Enter abre a folha e o foco volta; a 390 o toque no percurso abre a folha |
| Detalhe | dica do marco; setas do marco 6 até "aqui", End vai ao horizonte; clique abre a folha e o foco volta; a 390 o toque no "aqui" abre a folha |

## 4. PNG

Base, nas 6 variantes: `semana.png`, `-noite`, `-1920`, `-1024`, `-768`, `-390`; idem `metas` e
`metas-detalhe`. Estados de interação:

| Arquivo | Estado |
|---|---|
| `semana-detalhe.png` | dica do sábado aberta no hover (a % e as horas por classe) |
| `semana-folha-390.png` | folha do sábado aberta pelo toque a 390 |
| `semana-entrada.png` | quadro da entrada aos 520 ms (portais enchendo, % ainda escondida) |
| `metas-dica.png` | dica do segmento RPG com a linha da lista em evidência e o total escrito (o nome `metas-detalhe.png` já é a tela do detalhe) |
| `metas-aviso.png` | depois de "Ajustar 2 h": barra ajustada, "Tudo cabe" e o aviso com Desfazer |
| `metas-folha-390.png` | folha da meta de livros aberta pelo toque no percurso |
| `metas-detalhe-detalhe.png` | dica do marco de 12 livros |
| `metas-detalhe-folha-390.png` | folha do "aqui" aberta pelo toque |

## 5. Para o coordenador

- **Dados novos a levar para `dados-do-dia.md`** (não editei, fora da minha parte): Freela de
  R$ 1.750,00 entrou em 20/10, pelo extrato (vem do protótipo X1); horas por classe na semana de
  19 a 25/10: Trabalho 16 h 45 (5 dias), Casa 3 h 10 (4), Saúde 2 h 15 (3), Pessoal 1 h 40 (2),
  Família 1 h 30 (2), Dinheiro 20 min (1), total 25 h 40. O protótipo X1 tinha domingo com
  "Família 1 h 30" e 26 h 45; segui a tabela única (domingo 25 min de Casa).
- **Pedidos de kit**:
  1. `.week--reveal` anima só o `::after` liso do `.week__window`. Os portais pintados precisam
     de um filho animado: proposta `.week__fill` (ou o seletor `.week--reveal .week__window > *`
     com `transform-origin: bottom`), mais `--week-window-max` para o tamanho. Hoje a Semana
     reaproveita a classe, os keyframes e os tokens e anula o `::after` localmente.
  2. `[data-dim-for][data-dim-state="on"]` desenha uma caixa; numa linha de lista fica pesado.
     Proposta: variante de linha com filete à esquerda (o que Metas usa localmente).
  3. A prévia com `data-when="now|adj"` (troca de texto e de estado no lugar, com aviso e desfazer)
     apareceu em Metas; se Hoje ("Encaixar as 2 tarefas") usar o mesmo, vira bloco.
  4. O percurso pequeno das metas (`.mini`) é um gatilho de dica em duas telas possíveis (Metas e
     Hoje): candidato a bloco.
- **Não fiz**: dica nos mini-portais de "Semana que vem" (a tabela única não tem horas da semana
  seguinte; ficam decorativos, `aria-hidden`); dica nas pílulas de status (E-41, baixa prioridade,
  e somaria seis paradas de Tab); a tabela de Metas e a pílula do RPG não mudam ao ajustar (o
  protótipo troca manchete, barra e cartão).
- Temporários em `docs/design/drafts/tmp-h1c/` (scripts de montagem e captura): removidos ao
  terminar, junto com o servidor local.

## 6. Correções da revisão B6 (F3b, 24/10/2026)

Worker F3b. Brief `docs/orquestracao/briefs/f3-correcoes-finais.md`, revisão
`docs/brand/09-revisao-final-b.md`, com a "Regra do tempo" de `dados-do-dia.md`. Só as três telas
desta crítica; o kit não foi tocado.

### O que mudou

| Achado | Tela | Antes → depois |
|---|---|---|
| I4 (Regra do tempo) | Semana | sábado na dica, na folha e na tabela: "Feitos 2 · Saídas R$ 909,00" → "Feitos 0 até agora · Previsto R$ 909,00 (conserto e almoço)"; manchete "15 feitos" → "13 feitos até agora"; Em números "Feitos 15" → "Feitos até agora 13" e "Saídas R$ 1.751,23" → "Saídas até agora R$ 842,23" (soma de segunda a sexta) |
| I4 | Semana | "Feitos, 7 deles hábitos" → "Feitos até agora": o 7 não estava na tabela do dia |
| I6 | Semana, Metas | folha genérica `s-item` (`data-sheet-fill` do kit) para Freela, Limite, os hábitos, "Tempo: não cabe por 2 h" e o total da manchete (Semana), a hachura "+2 h" e o "Pedem 12 h" (Metas). Conferido por script: nenhum gatilho de dica sem folha nas três telas |
| I7 | Semana | chip "Sono na janela 5 de 6" (celular: "Sono 5 de 6"), com dica e folha: acordar na janela em 5 de 6 dias, dormir em 4 de 6 noites, folga de ± 30 min (a mesma do Hoje), "hábito com folga, sem nota" |
| I7 | Metas | Metas não tem bloco de hábitos; ficou uma frase no rodapé: "O sono é hábito, não meta: fica na Semana e no Ano." |
| I8 | Semana | legenda de classes numa linha que rola até 1023 px, com a borda direita esmaecida |
| I8 | Metas | no celular, "Dinheiro: cabe" e "Ver em tabela" na mesma linha, a frase do dinheiro embaixo, e a prévia de "Ajustar 2 h" sem linha reservada (no toque o botão já aplica) |
| M3 | Detalhe | na Noite, o céu da cena usa `--horizon-sky` (nos dois blocos de tema); chão e estrada não mudam |
| M5 | Detalhe | marco, "aqui" e sol com área de toque de pelo menos 44 px (`::before` com `max(44px, …)`); as etiquetas da cena não pegam o toque |
| M5 | Metas, Semana | percurso `.mini` com 24 px de alvo no mouse (44 no celular, como antes); "Ver em Metas" com 24 px; chips de hábito com 44 px no celular |
| M6 | Semana | a 390, a % do portal mostra o sinal, menor ("47 %") |
| M8 | Semana | "Fatura fecha" → `mes-calendario.html#d-2026-10-28`, "Fatura vence" → `#d-2026-11-05`, folhas de segunda a domingo → o dia (o calendário já lê o hash) |
| M9 | Semana, Detalhe | "Gasto no mês" → "Saídas no mês"; "sem compromisso" → "Agenda vazia"; "Trabalho com hora" → "Trabalho na agenda"; "caminho" → "percurso" no título, no resumo e na legenda do detalhe |
| M10 | Detalhe | "19, aqui ritmo 19,5" → "19, aqui · ritmo 19,5" |
| M11 | Semana | hábitos viraram `<li><button class="habit-chip …">`; "Violão pausado" ficou `<span>`; a pílula "não cabe" virou `<button>` |

### Medições

Chromium headless 1243, servidor local na porta 8871, movimento reduzido. 3 telas × 6 tamanhos (320,
390, 768, 1024×768, 1440, 1920) × Dia e Noite: nenhum erro de console, nenhuma requisição externa,
nenhuma rolagem horizontal, nenhum `<use>` sem símbolo, nenhum id repetido. Roteiro de toque e teclado
das correções: ok (folha de cada gatilho novo no toque e volta do foco; % a 390; 44 px nos pontos do
detalhe).

| Topo do primário (px) | 390 (barra inferior em 779) | 1024 × 768 | 1440 × 900 |
|---|---|---|---|
| Semana | 817 → 719 | 817 (fora) | 804 |
| Metas | 776 → 725 | 657 | 647 |
| Detalhe | 710 | 693 | 733 |

Palavras visíveis no `<main>` a 1440 (sem texto só para leitor de tela): Semana 206 → 215 (chip do
sono e "até agora"), Metas 211 → 223 (frase do sono), detalhe 127.

PNG recapturados: as 6 variantes das três telas, `semana-detalhe`, `semana-folha-390`,
`metas-folha-390`, `metas-detalhe-detalhe` e `metas-detalhe-folha-390`. `semana-entrada`, `metas-dica`
e `metas-aviso` não mudaram.

### Fica para o dono e para o coordenador

- **Decisões do dono, sem mexer:** sono também como meta (§5, item 2: ficou só hábito, como a §11) e a
  hora da Semana (item 4: segui a Regra do tempo, que já fixa 08:40).
- **Para `dados-do-dia.md`** (não é arquivo meu): a linha "Semana de 19 a 25/10" diz 15 feitos e
  R$ 1.751,23, que é o fim do sábado; às 08:40 são **13 feitos e R$ 842,23**, com R$ 909,00 previstos
  no sábado. A meta de livros diz "esperado 20"; as telas usam **19,5** (folga de 18,5 a 20,5), que é a
  conta de 24 × 297/365.
- **Não resolvido:** a Semana a 1024 × 768 continua com o primário em 817 px; a manchete ocupa três
  linhas e os portais 216 px, e só caberia com portais menores em telas baixas. M4 (placas com tom de
  material) não foi feito: o MASTER manda "nada de capa pintada" e a placa é do kit.
- Temporários em `docs/design/drafts/tmp-f3b/`, removidos ao fim; servidor parado.
