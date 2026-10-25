# Crítica H1a v3 — Hoje, Encerramento do dia e Captura rápida

Worker H1a, iteração 3, 24/10/2026. Base: `briefs/h1-telas-v3.md` (parte H1a), `dados-do-dia.md`
(com a janela de sono e o clima acrescentados pelo coordenador durante a tarefa), decisão de direção
§11, MASTER e ui-kit v3 (K3: casca com três estados e dois lados, `.live-sky`, `.tip`, `.sheet-dialog`,
`.toast`, `.count`, `[data-dim-group]`, `[data-roving]`), `03-interacoes.md` (as 12 escolhas e o
inventário E-01 a E-16), `10-ceu-vivo.md` e o protótipo W1, `11-sono-e-smart-band.md` (R9), a crítica
D2a v2 com as correções F1a e as revisões B5. Só os três HTML desta parte, os PNG deles e este
arquivo mudaram.

## Resumo

1. As três telas trocaram o céu ilustrado pelo **céu vivo do kit** (`.live-sky`, `ceu.js`): gradiente
   pela altura do sol às 08:40 (Hoje e Captura) e às 22:10 (Encerramento, com lua real), clima
   opcional e um **modo de demonstração** recolhido no pé do palco (hora, clima, "passar o dia").
2. **Casca v3** copiada do kit: barra completa, em trilho ou oculta, à esquerda ou à direita, com o
   botão "Menu", o botão da barra, o atalho `[` e a escolha lembrada no `<head>`.
3. **Interação** com os blocos do kit: dica no hover **e** no foco em 4 blocos, 2 pontas de sono,
   selo de clima, sobra, fatura, Restaurantes, meta, pílula e hábitos (20 gatilhos); no toque e com
   Enter, **uma folha genérica** com título, contexto, números e uma ação; setas entre os itens da
   linha do dia; lista da agenda ↔ blocos em destaque cruzado; prévia do encaixe; contagem da sobra;
   aviso com **Desfazer** ao encerrar o dia (e `Ctrl+Z`); respostas no lugar para tarefa, hábito,
   destino da tarefa, linha do diário e tarefa guardada.
4. **Sono (R9):** a linha do dia vai do acordar ao dormir (sábado 07:30–00:30, dados do dia): a
   escala do palco passou para 05–01, a linha começa em "acordou 07:30" e termina em "dormir 00:30",
   com traço pontilhado fora disso; as pontas são botões com dica e folha.
5. Conferido por script (CDP no Chromium do Playwright): 28 capturas em 1920, 1440 (Dia e Noite),
   1024, 768 e 390 e nos estados de interação, **0 erro de console, 0 requisição externa, `scrollWidth`
   = janela em todas**, 1 `h1` e 1 primário por tela. Interações conferidas também por script (§6).
6. Quatro achados corrigidos durante a captura (§7) e **cinco pendências para o kit** (§8), entre elas
   um defeito do `ui-kit.js`: ao mover o foco com as setas a dica fecha em vez de acompanhar.

## 1. Arquivos

| Tela | HTML | PNG |
|---|---|---|
| Hoje (08:40) | `hoje.html` | `hoje.png` (1440 Dia, inteira), `-noite`, `-1920`, `-1024`, `-768`, `-390` (primeiro quadro), **`-detalhe`** (dica do bloco "Conserto do carro" no hover, 1440); extras: `-previa` (hover em "Encaixar as 2 tarefas"), `-390-folha` (toque no bloco abre a folha), `-teclado` (foco por setas com a dica), `-demo-1825` (modo de demonstração às 18:25, hora dourada), `-demo-1200-chuva` (meio-dia com chuva), `-barra-direita-oculta` (`?nav=hidden&side=right`) |
| Encerramento do dia (22:10) | `hoje-encerramento.html` | o mesmo conjunto; **`-detalhe`** = dia encerrado (`?toast=1`) com o aviso "Desfazer" e a dica do bloco "Jogo"; extra `-390-aviso` |
| Captura rápida | `hoje-captura-celular.html` | o mesmo conjunto; 768 e 390 só o primeiro quadro (a folha é fixa); **`-detalhe`** = 390 depois de "Guardar tarefa" (`?guardada=1`): folha fechada, tarefa na lista, sobra recontada e o aviso da fila |

Parâmetros de captura e demonstração (não ficam guardados): `?theme=dark`, `?nav=full|rail|hidden`,
`?side=right`, `?h=HH:MM`, `?clima=limpo|nublado|chuva|neblina|nenhum`, `?demo=1` (abre o modo de
demonstração), `?encaixe=1` (Hoje), `?toast=1` (Encerramento), `?aberta=0` e `?guardada=1` (Captura),
`?open=sheet-item` (kit). Como abrir: na raiz, `python -m http.server 8000 --bind 127.0.0.1` e
`/docs/design/drafts/hoje.html`.

## 2. O que mudou nas três telas (tabela do brief)

| Pedido do brief | Como ficou |
|---|---|
| Céu vivo em camadas (gradiente pela hora, astro = agora, clima opcional) | `<section class="stage" style="--h0:5;--hours:20">` com o `.stage__frame--art.live-sky` do kit, `data-lat/lng/utc-offset/date/time/clima/city` de São Paulo; o sol sobe pela altura real e é o "agora"; às 22:10 a lua tem altura e fase reais (crescente, 96%); o selo `.weather-chip` fica ao lado da data ("Céu limpo · 24°", leitura das 08:00 da tabela). Sem clima ("Sem previsão") o céu fica só com a hora |
| Controle de hora e clima escondido num modo de demonstração | `<details class="table-view demo">` "Modo de demonstração" no `.stage__foot`, junto de "Agenda em lista" e "Céu de hoje": régua de hora (05:00–01:00), clima em grupo segmentado (4 climas + "Sem previsão"), "Passar o dia" (18 h em 12 s, uma vez; some com movimento reduzido) e "Voltar para 08:40". Muda só o céu, o "agora" e o selo; a sobra e a agenda não mudam, e a nota diz isso |
| Blocos do horizonte com detalhe no hover/foco e nome completo | cada bloco é `<button class="live-sky__block tip-trigger">` com `aria-label` inteiro ("Caminhada, 9h às 9h45, Saúde, dentro da janela"), `data-tip` para um `<template>` (horário, duração, classe, começa em, agenda; "Dentro/Fora da janela das 8h às 18h"; "Enter abre o detalhe"), `data-tip-sheet` para a folha, `data-roving-item` para as setas e `data-dim-key` para o destaque com a lista. O nome visível corta com reticências e o nome inteiro está no rótulo, na dica, na folha e em "Agenda em lista" |
| Metas de sono (pontas da linha = acordar e dormir) | `--wake:7.5` e `--bed:24.5` no bloco: a linha cheia vai de 07:30 a 00:30 e fica pontilhada antes e depois (`.live-sky__asleep`); duas pontas `.live-sky__end` (ícone `i-acordar` e `i-lua`, rótulo "acordou 07:30" / "dormir 00:30" a partir de 1400 px, só o tique e o ícone abaixo), botões com dica (janela 07:30 ± 30 min, dentro da janela, 5 de 6 dias, noite de 7 h) e folha. A janela de capacidade 08:00–18:00 continua separada (hachura) |

**Hoje**, além disso: a sobra "3 h 18" é `.count` (conta de 0 em 600 ms, uma vez; dinheiro não
conta) e gatilho da dica "Como calculamos" (E-01/E-02; o `<details>` saiu porque a dica e a folha
cobrem); o sol aparece depois da contagem (420 ms, só é o gesto do protagonista); marcar uma tarefa
risca no lugar e a sobra reconta em 320 ms do valor antigo ao novo (E-06, I-23), com o resultado em
`aria-live`; "Encaixar as 2 tarefas" mostra os dois blocos tracejados no horizonte com o ponteiro ou
o foco e o clique confirma (viram blocos de verdade, com dica e setas; o botão vira "Desfazer o
encaixe" e a linha das tarefas ganha o horário) (I-29); hábitos respondem no lugar com a força (I-26)
e têm dica com a força explicada (I-12); fatura, Restaurantes, "19 de 24" e "No ritmo" têm dica
(E-07, E-09, E-10, I-10); "Agenda em lista" ↔ blocos em destaque cruzado (I-17).

**Encerramento:** "Encerrar o dia" dispara o aviso "Dia encerrado. 1 tarefa para amanhã, 1 para
31/10." com **Desfazer** (8 s, pausa no hover e no foco, `Ctrl+Z` depois); a manchete vira "Dia
encerrado às 22:10.", o cartão vira o resumo do que foi para onde, com "Ver a semana" (primário) e
"Desfazer: encerrar o dia" (o menu do ritual, que fica enquanto o `Ctrl+Z` puder desfazer); o foco
vai para o título do cartão e volta para "Encerrar o dia" ao desfazer, com o aviso "Dia reaberto." por
3 s (I-25, I-31, E-13). O segmentado Amanhã · Outro dia · Deixar de lado reflete na hora em "Amanhã,
domingo 25/10" ("1 tarefa" → "2 tarefas" → "nenhuma tarefa") e o campo "Em que dia" só aparece em
"Outro dia" (E-15). A linha do diário diz "guardada às 22:10" ao sair do campo (E-16). Os blocos levam
o ícone de feito e as dicas dizem "Feito: sim" e o gasto do dia (almoço R$ 129,00, carro R$ 780,00); o
IPVA, feito de manhã, aparece como bloco encaixado (10:02–10:22, ver §9). "Feito 1 de 3" e "Hábitos 1
de 2" têm dica.

**Captura:** a mesma tela do Hoje com a folha ancorada no "Anotar" (folha a 390, diálogo de 480 px
a 768, popover de 440 px a partir de 1024, como a v2). Novo: o botão abre e fecha (`aria-expanded`), o
fundo fica inerte só abaixo de 1024 e só com a folha aberta; **"Guardar tarefa"** fecha a folha, põe
"Comprar lâmpada da varanda · Casa · 30 min" na lista de tarefas, reconta a sobra (3 h 18 → 2 h 48,
Planejado 1 h 55) e devolve o foco ao "Anotar"; no celular a tarefa entra na fila ("3 itens esperando
o PC") e um aviso de 5 s sem desfazer diz isso (I-41; a fila é visível na própria folha, então não há
o que desfazer). "Encaixar as 2 tarefas" volta a primário quando a folha fecha (B5 M9).

## 3. Casca v3

Copiada do `ui-kit.html` (linhas 8–21 e 98–132): o `<script>` do `<head>` lê `?theme`, `?nav`, `?side`
e as chaves `tp.nav`, `tp.navSide`, `tp.keys` com `try/catch`; `<button class="nav-reveal">` "Menu"
antes da barra; `<nav class="app-nav" id="app-nav">` com o botão `.app-nav__collapse` (Recolher →
Ocultar, `[` escrito no `<kbd>`), Ajustes e Noite no pé. Conferido por script: `[` leva de completa a
trilho, oculta e de volta; com a barra oculta o "Menu" aparece (`hoje-barra-direita-oculta.png`, com
a barra à direita). O aviso lê `--nav-start` e fica no canto da área de conteúdo. **Ajustes agora é
link** para `ajustes.html` (tela da S1 nesta mesma onda); se a S1 mudar o nome do arquivo, é só o
`href` nas três telas.

## 4. Céu vivo e dados do dia

| Dado | Valor usado | Origem |
|---|---|---|
| Cidade | São Paulo, −23,5505; −46,6333, UTC−3 | W1 / kit |
| Nascer e pôr em 24/10 | 05:26 e 18:16 (calculados pelo `ceu.js`); hora dourada 17:45; escurece 18:39 | cálculo |
| Lua às 22:10 | crescente, 96% iluminada, acima do horizonte | `Ceu.moon` |
| Clima | Céu limpo · 24°, leitura das 08:00 | `dados-do-dia.md` (acrescentado pelo coordenador) |
| Janela de sono (sábado) | acordar 07:30, dormir 00:30 | `dados-do-dia.md` (idem) |
| Janela do dia | 08:00–18:00 (hachura fora dela) | `dados-do-dia.md` |

Dados que as telas usam e **não estão na tabela** (para o coordenador acrescentar, já que a H1a não
edita o arquivo): acordou às 07:30 com registro de um toque às 07:32, "dentro da janela", 5 de 6 dias
na semana, noite de 7 h; dormir dentro da janela em 4 de 6 noites; força dos hábitos nas últimas 4
semanas (Caminhada 20 de 28, Leitura 16 de 28); fatura = compras do mês R$ 3.132,80 + parcelas antigas
R$ 1.180,00; meta de livros: esperado hoje 20, faltam 5 em 68 dias; **Pagar IPVA feita às 10:02** (no
Encerramento aparece como bloco de 20 min às 10:02–10:22, encaixada depois da caminhada); o clima do
Encerramento usa a mesma leitura das 08:00 (ver §9).

A escala do palco passou de 05–23 (kit) para **05–01** (`--hours:20`) para caber o dormir às 00:30.
Com 20 h a hora mede 55,6 px a 1440 e 16,7 px a 390: os blocos de 45 min e 20 min mostram só o ícone
ou nada a partir de 1024 (o kit esconde o texto abaixo de 48 px e o ícone abaixo de 14 px). Nada de
novo em relação à v2, mas é o custo de mostrar a noite inteira; se o dono preferir, a alternativa é
cortar a escala no dormir e deixar a ponta direita no fim do palco.

## 5. Interação: cobertura do inventário da X1

| Item | Onde | Como |
|---|---|---|
| E-01, E-02 | sobra | dica "Sobra de hoje" (janela, sem compromisso, folga, livre, planejado) no hover e no foco; Enter abre a folha |
| E-03 | 4 blocos (+2 encaixados) | dica + folha + setas + nome inteiro |
| E-04 | selo de clima | dica "Céu de hoje" com nasce, põe, hora dourada, escurece e lua (do `tp:sky`) |
| E-05 | hachura | explicada na dica de cada bloco ("Dentro/Fora da janela das 8h às 18h") |
| E-06 | tarefa | risca no lugar; sobra reconta; `aria-live` |
| E-07 | chips de classe | não ganharam dica: é decorativo nas tarefas (a dica do chip entra na Semana, onde há totais) |
| E-08, E-21 | hábitos | dica com força explicada; marcar responde no lugar e a força sobe 1 ponto |
| E-09 | "19 de 24", "No ritmo" | dica com lidos, esperado hoje, faltam, ritmo; dica com a regra do estado |
| E-10 | fatura, Restaurantes | dica (composição; gasto, limite, passou); folha com "Ver a fatura" / "Mudar o limite" |
| E-11 | "Encaixar as 2 tarefas" | prévia no hover e no foco; clique confirma; desfaz no mesmo botão |
| E-12 | sincronização | não entrou (a D2a tirou a linha de sincronização; sem estado de erro nesta tela) |
| E-13 | "Encerrar o dia" | aviso com Desfazer, `Ctrl+Z`, "Desfazer: encerrar o dia" no cartão |
| E-14 | blocos com ✓ | dica com "Feito: sim" e a hora |
| E-15 | segmentado | reflete em "Amanhã" na hora; "Em que dia" só em "Outro dia" |
| E-16 | linha do diário | "guardada às 22:10" ao sair do campo |
| sono (R9) | pontas | dica e folha; setas passam por elas |

Teclado (6.8 da X1): Tab → selo de clima → sobra → bloco da linha (um só ponto de Tab; ← → Home End
entre acordou, blocos e dormir, a dica acompanha) → "Agenda em lista" → … ; Enter ou Espaço abre a
folha (foco no título, Esc fecha e devolve o foco ao gatilho, conferido); Esc fecha a dica sem mover
o foco; `Ctrl+Z` desfaz o encerramento; `[` alterna a barra. Toque (390, emulado): a dica não abre; o
toque abre a folha de baixo com alça, "Abrir na agenda" cheio e "Fechar".

Leitor de tela: o palco tem resumo ("Linha do dia, das 5h à 1h; acordou às 7h30, dormir às 0h30;
janela pessoal das 8h às 18h: 4 compromissos, 1 fora da janela. Use as setas."), o nome do céu é
escrito pelo kit na cena (`role="img"`), cada gatilho tem o nome inteiro e a dica é só
`aria-describedby`; a contagem é invisível (valor final num `.visually-hidden`); recontagem,
encaixe e tarefa guardada anunciam em `aria-live`; o aviso é `role="status"`.

## 6. Conferência

Script Node com CDP sobre o Chromium do Playwright (`chromium-1243`, porta 9418) e
`python -m http.server 8953` na raiz, com `prefers-reduced-motion: reduce` (estado final nas
capturas). Nas 28 combinações: `scrollWidth` = largura da janela; 0 `Runtime.exceptionThrown`, 0
erro ou aviso de console; só requisições para `127.0.0.1:8953`; 1 `h1`; 1 primário visível (2 só com
a folha aberta a 390, que é modal). Interações conferidas pelo mesmo script, com o estado lido do
DOM depois de cada ação: dica abre no hover e no foco (Tab e setas) e fecha no Esc; Enter abre a
folha com o conteúdo do gatilho e o foco no título, Esc devolve o foco ao bloco; toque a 390 abre a
folha; marcar o IPVA leva a sobra a 3 h 38 e Planejado a 1 h 05; encaixar troca os blocos tracejados
por blocos de verdade (6 itens nas setas); "Deixar de lado" zera "Amanhã" e esconde "Em que dia";
encerrar escreve o aviso certo e põe o foco no título; "Desfazer" devolve a manchete e o foco;
guardar a tarefa fecha a folha, acrescenta a 4ª tarefa e leva a sobra a 2 h 48; `[` percorre trilho →
oculta → completa.

Contraste: nenhum par novo de texto e fundo. Os blocos usam o pastel e o `--fg` do kit (4,81 a
10,57:1, MASTER §5.4); as pontas de sono, "nasce" e "põe" usam `--sky-ink` sobre o chão (pior caso
5,67:1 Dia, 6,92:1 Noite, medido pela W1); o sublinhado pontilhado dos gatilhos é `--border-strong`
(decorativo, o texto fica em `--fg`). Alvos: blocos de 36 × 14–37 px a 390 (ver §8).

## 7. Crítica própria (achados nas capturas e o que mudou)

| # | Achado | Gravidade | O que fiz |
|---|---|---|---|
| 1 | A 1024 e 768 a ponta "acordou" caía em cima do rótulo "nasce 05:26" (a hora mede 39 px e 33 px) | moderada | o rótulo escrito das pontas só aparece a partir de 1400; abaixo fica o tique com o ícone. E, em qualquer largura, quando a ponta e o rótulo do sol se tocam, o texto do sol some e fica só o tique (a hora está em "Céu de hoje" e na dica) |
| 2 | A 390 o selo "Céu limpo · 24°" empurrava "Anotar" para uma segunda linha do rótulo | menor | o selo tem `headline__long` / `headline__short`: no celular mostra só "24°" |
| 3 | A folha da captura saiu com duas colunas sobrepostas (título sob o campo, "Para quando" sob "Quanto tempo") | importante | a classe local `.capture` colidiu com o bloco `.capture` que o kit ganhou na K3 (campo + botão em grade). Renomeada para `.capture-sheet` |
| 4 | A 390 no Encerramento o rótulo "agora 22:10" saía pela borda direita do palco | moderada | o kit vira o rótulo para a esquerda só pelas horas (`h0 + hours − 2,5`); a tela mede o rótulo e vira quando ele não cabe |
| 5 | Com as setas, a dica fechava em vez de acompanhar o foco | importante | defeito do kit (§8.1): a tela reenvia o `focusin` no quadro seguinte. Conferido: Tab abre, → mantém aberta no bloco seguinte |
| 6 | "Modo de demonstração" aumenta em 1 linha o pé do palco a 390 | menor | aceito: é um `<details>` recolhido e a captura mostra que cabe no primeiro quadro |
| 7 | Ao clicar num gatilho de dica com o mouse (sem folha), o kit fecha a dica que o hover abriu e ela só volta quando o ponteiro sai e entra | menor | não corrigido na tela (comportamento do `focusin` do kit); registrado em §8 |

## 8. Pendências para o kit e para os tokens

1. **`ui-kit.js`, dica + setas:** no `focusin` disparado pelo `focus()` do `[data-roving]`, o Chromium
   ainda não marcou `:focus-visible`; o kit cai no `else` e chama `hideTip()`. Correção sugerida:
   decidir no quadro seguinte (`requestAnimationFrame`) ou guardar a última tecla (`keydown` →
   `lastInputWasKeyboard`) em vez de ler `:focus-visible` na hora. As três telas carregam o
   contorno descrito em §7.5 até isso entrar.
2. **`.live-sky__now-label`:** virar para a esquerda quando não cabe (medida em px), não só quando a
   hora passa de `h0 + hours − 2,5`. A tela faz isso localmente.
3. **Pontas de sono (`.live-sky__end`, `.live-sky__asleep`, `--wake`, `--bed`):** propostas como parte
   do bloco `.live-sky` (a linha começa no `--wake` e termina no `--bed`; pontilhado fora disso; ponta
   como botão com dica e folha; rótulo escrito só a partir de 1400). Ícones novos: `i-acordar`
   (despertador) e `i-clima-sem` (círculo tracejado, "Sem previsão"); entram em `assets/icons/` e no
   catálogo se a direção aceitar.
4. **Folha genérica (`#sheet-item`):** uma só `<dialog>` cuja folha se preenche com o `<template>` da
   dica do gatilho (`.tip__title` → título, `.tip__ctx` → contexto, `<dl>` → números,
   `data-sheet-action` → a ação primária). Evita um `<dialog>` por item; vale para o kit.
5. **Alvo de toque dos blocos a 390** (14–37 px de largura, 36 de altura): o kit usa `overflow:
   hidden` no bloco, então um `::before` de 44 px não ajuda. Sugestão: mover o `overflow` para o
   `<span>` interno e dar ao botão uma área de toque de 44 px por `::before`. Hoje a lista "Agenda em
   lista" e as setas são o caminho equivalente.
6. **Nome da classe `.capture`:** o kit a usa para "campo + botão" e a tela v2 da captura usava o mesmo
   nome para a folha. Renomeei na tela; vale avisar quem ler a v2 em `v1/`.

## 9. Decisões que ficam com o dono ou o coordenador

1. **Clima no Encerramento:** a tabela só tem a leitura das 08:00 (céu limpo, 24°); por instrução do
   coordenador o Encerramento mostra a mesma leitura, com a dica dizendo "leitura das 08:00". O certo
   no app é a leitura mais recente (22:00); falta o valor na tabela.
2. **IPVA no horizonte do Encerramento:** a tabela diz que foi feita em 24/10, sem hora. Inventei
   10:02–10:22 (o encaixe de manhã) e pus na agenda em lista; acrescentar à tabela ou tirar do palco.
3. **Escala 05–01** para caber o dormir às 00:30 (§4): manter, ou cortar a escala no dormir.
4. **Modo de demonstração no pé do palco** (recolhido): é visível para o dono mostrar o céu; no app
   real sai, ou vive em Ajustes › Sobre. Mudou-se só o céu e o "agora": se o dono quiser que a sobra
   e o próximo passo também sigam a hora da demonstração, é trabalho de modelo, não de tela.
5. **PNG extras** (`-previa`, `-390-folha`, `-teclado`, `-demo-*`, `-barra-direita-oculta`,
   `-390-aviso`): documentam os estados; se o coordenador preferir só o conjunto do brief, é só
   apagar.
6. O "Anotar" do Hoje continua link para a Captura; o `href` de Ajustes aponta para `ajustes.html`
   (S1). Dinheiro e Tempo seguem `aria-disabled`.

## 10. Fontes e limites

- Céu, sol e lua: `design-system/tomorrow-path/ceu.js` (NOAA, Meeus; W1 §1.3, verificado pela W1).
  Os horários de 24/10 em São Paulo (05:26 e 18:16) saem desse cálculo; a W1 mediu ±11 s contra a
  SunCalc.
- Sono: R9 §1.3 (pontas da linha, hábito com folga de 30 min, "acordou dentro da janela"); os números
  da semana (5 de 6, 4 de 6) são exemplo meu, não dado.
- Interação: `03-interacoes.md` §6 (P-01 a P-05, 6.8, 6.9) e MASTER §5.3; os tempos vêm dos tokens
  (`--motion-fast/base/slow/reveal`, `--toast-life`).
- O que não foi medido: contraste do anel de foco das pontas de sono (`--sky-ink` sobre o chão, a
  mesma exceção registrada dos blocos); alvo de toque nas pontas a 390 (≈ 24 × 20 px, ver §8.5).

## Correções da revisão B6 (F3a, 24/10/2026)

Brief `docs/orquestracao/briefs/f3-correcoes-finais.md`, parte F3a; revisão
`docs/brand/09-revisao-final-a.md`; Regra do tempo de `docs/design/dados-do-dia.md`. As mudanças de
kit estão no MASTER §11.

**Resumo.** As setas e o leitor de tela seguem a hora; os blocos estreitos mostram o nome numa
faixa acima deles a partir de 1024 px; os pastéis ficaram pastéis; as três telas não rolam mais a
320 px; o "Desfazer" do Encerramento chega pelo Tab. As telas das 08:40 já seguiam a Regra do tempo
(caminhada e IPVA planejados, IPVA como prévia do encaixe); nada mudou nos dados delas.

| Achado | O que mudou | Onde |
|---|---|---|
| I2, setas fora da ordem do tempo | DOM em acordar → blocos → dormir nas três telas; o kit também ordena as setas pela hora (vale para a prévia do encaixe, que põe IPVA e orçamento no meio). Conferido: Home vai para "Acordou", → percorre Caminhada, Almoço, Conserto, Jogo, Dormir; depois de "Encaixar", IPVA e orçamento entram entre Caminhada e Almoço | as três telas e `ui-kit.js` |
| I3, blocos sem nome a 1440 | nome de fora a partir de 1024 px (kit). A 1440 e 1920 os quatro nomes aparecem inteiros; a 1024, Caminhada e Almoço cortados com reticências e o Jogo cortado na borda. No Encerramento, o nome do IPVA (bloco de 20 min) cede para o da Caminhada | kit; telas sem mudança de marcação |
| I5, pastéis saturados | os dez pastéis do kit nivelados; Hobbies `#F1C7E4`, Saúde `#C8F3D5`, Dinheiro `#BFF0FF` | `tokens.css` |
| I6, rolagem a 320 px | Hoje e Captura: `.salas-grid` em `repeat(auto-fit, minmax(min(100%, 160px), 1fr))` (uma capa por linha abaixo de ~340 px úteis). Encerramento: a causa era o cartão da decisão (`.day-end` em `1fr`, que não encolhe, e o `<fieldset>` do segmentado); `.day-end > * { min-width: 0 }` e o `.segmented` do kit encolhe. `scrollWidth` = 320 nas três | `hoje.html`, `hoje-captura-celular.html`, `hoje-encerramento.html`, kit |
| M6, desfazer por Tab | o kit põe o aviso no DOM logo depois de quem tem o foco: no Encerramento, Enter em "Encerrar o dia" leva o foco ao título e o próximo Tab é "Desfazer" | kit |
| achado das capturas: o destaque esmaecia o nome do bloco | o bloco esmaece fundo, contorno e ícone, o nome fica inteiro | kit |

**Ficou como está (decisão do dono, 09-a §5):** escala 05–01 do horizonte; clima do Encerramento
(leitura das 22:00 e ícone de noite, que também resolve o m2); modo de demonstração no app ou em
Ajustes › Sobre; próximo passo no segundo quadro a 390 (M4, Encerramento a 1 131 px).

**Não feito:** M7 (alvo de toque dos blocos a 390; segue na 10.3 do MASTER) e m3 (o ✓ de feito que
some nos blocos estreitos do Encerramento; o ✓ está na dica e na folha).

**PNG recapturados** (mesmo nome, largura e recorte; Chromium, movimento reduzido): `hoje`,
`-noite`, `-1920`, `-1024`, `-768`, `-390`, `-detalhe`, `-previa`, `-teclado`, `-390-folha`,
`-demo-1825`, `-demo-1200-chuva`, `-barra-direita-oculta`; `hoje-encerramento` (6 variantes,
`-detalhe`, `-390-aviso`); `hoje-captura-celular` (6 variantes, `-detalhe`). Conferido: 0 erro de
console, 0 requisição externa e nenhuma rolagem horizontal de 320 a 1920, nos dois temas.
