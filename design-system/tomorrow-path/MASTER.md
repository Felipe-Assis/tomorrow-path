# MASTER — TomorrowPath

Fonte de verdade **de reuso** para qualquer UI do TomorrowPath. Escrito em 2026-10-24 (B2b), antes de
existir código de produto: o "código" de referência hoje é `tokens.css`, `fonts.css`,
`ui-kit.css`, `ui-kit.html`, `ui-kit.js` (comportamento: barra lateral, dica, folha, aviso,
contagem, destaque, céu) e `ceu.js` (sol, lua e cor do céu) desta pasta. Quando o frontend existir, estes arquivos vão para
`frontend/src/styles/` e cada bloco do `ui-kit.css` vira um componente com o mesmo nome; este
MASTER passa a apontar para lá.

> **Regra zero: não duplicar valores.** Este documento descreve intenção e contrato. Os valores
> (cores, escala, sombras, durações) vivem só em `tokens.css`. Um número citado aqui é citação;
> o arquivo manda.

> **Iteração 3 (K3, 24/10/2026).** Entraram: barra lateral completa, em trilho ou oculta, à
> esquerda ou à direita, com atalho `[` e escolha lembrada (§5.1); pastel das categorias para forma
> preenchida, validado nas duas ordens e nos dois temas (invariante 22; `03` §3.15); dica, folha,
> aviso com desfazer, contagem e destaque cruzado como blocos, com regras de tempo, teclado e
> leitor de tela (§5.3); céu vivo do Hoje em cinco camadas, com tokens no `tokens.css` e cálculo no
> `ceu.js` (invariante 23, §5.4); e as pendências de kit das telas (§5.5). As telas ainda não
> adotaram os blocos novos: a próxima onda troca o `.stage--sky` do Hoje pelo `.live-sky` e os
> padrões locais da X1 pelos do kit.

> **Consolidação K4 (24/10/2026).** O tema segue o sistema quando a pessoa não escolheu (invariante
> 6, bloco "Automático" do `tokens.css`; o botão "Noite" e o grupo de Ajustes são do `ui-kit.js`);
> Ajustes ligado em todas as telas, também no celular (§5.1); o chão do céu vivo clareia de dia
> (§5.4); os blocos que as telas v3 repetiam entraram no kit (§5.6: apoio, número com detalhe,
> interruptor, aviso em linha, fatos, linha de ajuste, hábito em chip, pontas de sono, folha
> genérica, contagem adiada, portal pintado, destaque em linha); 25 ícones novos em `assets/icons/`.
> O que foi feito, como foi conferido e o que ficou pendente de propósito: §10.

> **Iteração 4 (T1, 25/10/2026).** Atalhos `1` a `4` para Hoje, Semana, Mês e Ano no `ui-kit.js`
> (decisão 9; §5.1); o grupo dos períodos na barra lateral perdeu o título "Rituais" e leva
> `aria-label="Períodos"`, como a barra inferior (`02-voz-e-tom.md` §6.3); no celular, o próximo
> passo sobe para logo depois da manchete, pelo `ui-kit.js` (decisão 15; §5.2, regra 2). Termos
> da tela trocados no kit e aqui: **etapa** no lugar de "marco" no percurso de Metas, **margem** no
> lugar de "folga",
> **Ajustes › Horários** no lugar de "Ajustes › Rituais"; a marquinha no canto da célula do
> calendário é **marca**. A cidade do céu de exemplo passou a ser o Rio de Janeiro. "Ritual" segue
> como palavra de documento, não de tela.

> **Ajustes do kit (P3, 25/10/2026).** `i-clima-noite` ganhou arquivo (`assets/icons/clima-noite.svg`,
> `07-iconografia.md` §12) e o selo do céu vivo do kit o usa quando o sol está abaixo do horizonte e o
> céu está limpo; o selo do kit virou botão com dica e folha "Céu de hoje", como no Hoje. No `ui-kit.js`,
> o `.weather-chip` abre a folha também no clique do ponteiro (antes, só Enter e toque). No `ui-kit.css`,
> um `<span>` sem classe dentro do `.button` entra no mesmo texto (`display: contents`), e
> `Revisar as <span>3</span>` deixa de mostrar espaço duplo. A `.kit-splash` mostra a frase proposta
> **"Trace your path."** (frase escolhida pelo dono em 2026-10-25; ver `01-plataforma-de-marca.md` §5). Recapturados: `specimen-light|dark|mobile`, os seis `specimen-ceu-*` e
> `assets/icons/catalogo.png`; os outros espécimes não mostram o que mudou. Conferência: kit e catálogo a
> 320, 390, 768, 1024, 1440 e 1920 nos dois temas, e Hoje, Encerramento, Volta e Captura a 390 e 1440,
> sem erro de console, requisição externa, `<use>` sem símbolo ou rolagem horizontal.

## Onde está cada coisa

| Preciso de… | Vá para |
|---|---|
| Espécime visual de tudo, nos dois temas | `ui-kit.html` (na raiz do repositório: `python -m http.server 8000 --bind 127.0.0.1` e abrir `/design-system/tomorrow-path/ui-kit.html`; `?theme=dark` para a Noite) |
| Capturas do espécime | página inteira: `specimen-light.png`, `specimen-dark.png` (janela de 1280 px), `specimen-mobile.png` (390 px), recapturadas pela K4 em 24/10/2026 (Chromium do Playwright, movimento reduzido, em faixas costuradas, porque a página passa de 16 384 px; a barra lateral é presa, então aparece só no topo); `specimen-trilho.png` (janela de 900 × 1100, trilho de 84 px). Recortes da K3: `specimen-barra-trilho.png`, `specimen-barra-oculta-direita.png`, `specimen-barra-direita-noite.png` (1280 × 800); `specimen-pastel-dia.png` e `-noite.png`; `specimen-ceu-0545.png`, `-1200-nublado.png`, `-1825.png`, `-2100-noite.png`, `-390-chuva.png`; `specimen-interacao.png` (dica aberta, destaque e aviso); `specimen-folha-390.png`. Da K4 (e todos os anteriores recapturados): `specimen-apoio.png` (seção Apoio e ajustes), `specimen-ceu-0840.png` (chão claro de dia, com as pontas de sono) e `specimen-sistema-escuro.png` (kit sem `?theme`, com o sistema no escuro). Da K2: `specimen-narrativa-dia.png` e `-noite.png`; da C3: `heat-aurora-antes-depois.png` |
| Valores de token | `tokens.css` |
| O porquê de cada cor, fonte e forma; tabela de contraste | `docs/brand/03-identidade-visual.md` |
| Ícones próprios (rituais, áreas, estados, dinheiro) | `assets/icons/` e `docs/brand/07-iconografia.md` (fonte; catálogo em `assets/icons/catalogo.html`) |
| Ilustrações de estado vazio, abertura e capa | `assets/brand/ilustracoes/` e `docs/brand/05-ilustracoes.md` |
| Logo, ícone do app, favicon, banner | `assets/brand/` (`tomorrowpath-*.svg`; estudos do símbolo e do logotipo em `assets/brand/estudos/`) |
| Fontes e licenças | `fonts.css`, `fonts/` |
| Direção visual curta, em inglês (restrição do Superdesign) | `.superdesign/design-system.md` |
| Voz, vocabulário e textos de exemplo | `docs/brand/02-voz-e-tom.md` |
| Decisão de direção (nome, território, regras de cor) | `docs/brand/01-decisao-de-direcao.md` |
| Casca do app (barra lateral com estados e lado, faixa de áreas, barra inferior) para copiar | §5.1 deste arquivo, com as linhas do `ui-kit.html` |
| Dica, folha, aviso com desfazer, contagem, destaque cruzado; teclado e leitor de tela | §5.3; comportamento em `ui-kit.js` |
| Céu vivo do Hoje (camadas, tokens, contraste) | §5.4; `ceu.js` e `ui-kit.js` |
| Pastel das categorias (forma preenchida) | invariante 22; valores e validação em `docs/brand/03-identidade-visual.md` §3.15 |
| O que mudou no kit a pedido das telas | §5.5 (F1) e §5.6 (K4) |
| Apoio da zona 4 (cabeça de seção, lista, estado, número com detalhe, tabela) e linhas de Ajustes (interruptor, aviso em linha, fatos) | §5.6; espécime na seção "Apoio e ajustes" do `ui-kit.html` (`specimen-apoio.png`) |
| O que a K4 consolidou, a conferência e o que ficou pendente de propósito | §10 |
| Manchete, palco, próximo passo, capa e célula de calor para copiar | §5.2 deste arquivo, com as linhas do `ui-kit.html`; espécime em `specimen-narrativa-dia.png` e `specimen-narrativa-noite.png` (a seção nas 5 larguras, 50 %) |
| **Contrato de reuso ao construir tela nova** | **este arquivo** |

Overrides por página, quando uma tela precisar divergir: `design-system/tomorrow-path/pages/<rota>.md`.
Sem arquivo de override, valem só as regras deste MASTER.

---

## 1. Produto

App pessoal local-first de planejamento de vida para **uma** pessoa, em português do Brasil:
dinheiro, tempo, metas e as salas (Reading Room e Gaming Room). Roda em `127.0.0.1:8792`,
desktop-first, com **celular no MVP** (PWA, 390 px de referência: consultar o Hoje, anotar
tarefa, marcar hábito, enviar a fatura, revisar lançamentos). Telas organizadas por **ritual** (Hoje, Semana, Mês, Ano); Dinheiro, Tempo,
Metas e Salas são as áreas que alimentam os rituais.

Conceito: **a janela com o caminho até o horizonte**. Um lugar claro de onde se vê o dia, o mês
e as salas, e se decide o próximo passo; não um painel. Abre de dia. O chrome fica quieto; quem dá cor são as capas das salas e as séries dos
gráficos. Contenção em tudo, exceto **um** elemento-assinatura por ritual (§5). Frase de marca:
"Trace your path." (em inglês, `lang="en"`; decidida pelo dono em 2026-10-25), sempre abaixo ou ao lado do logotipo.

Família: Reading Room (sala de leitura quente, ouro) e Gaming Room (sala escura, plasma). O
TomorrowPath tem personalidade própria (claro, editorial, eucalipto) e as mesmas regras-mãe.

## 2. Stack (planejada, igual às salas)

React 19 + TypeScript estrito + Vite. **CSS puro por componente** (`src/components/<Nome>/index.tsx`
+ `<Nome>.css`, BEM). Sem Tailwind, sem CSS-in-JS, sem biblioteca de componentes estilizada.
Ícones: `lucide-react` (como o Gaming Room) nas ações comuns e os SVGs de `assets/icons/` nos
conceitos próprios. Estilos globais em ordem: `tokens.css` →
`fonts.css` → `theme.css` (a seção "Base" do `ui-kit.css` hoje).

---

## 3. Invariantes (não negociáveis)

1. **Um único acento.** `--accent` (eucalipto): link, foco, seleção, botão primário, passo atual.
   Como texto, `--accent-text`; sobre ele, `--on-accent`. Nada de segunda cor de UI: Aurora e
   categorias (invariantes 19 e 20) não são cor de interface.
2. **Dinheiro não é verde nem vermelho.** Entrada e saída levam sinal (+/−, o menos é U+2212),
   ícone (`i-entrada`/`i-saida`) e texto. O valor fica sempre em `--fg`. Total com rótulo vai
   sem sinal ("Saídas R$ 9.870,35"). O acento nunca significa "dinheiro entrando" e `--danger`
   nunca significa "saída".
3. **Áreas do app não têm cor.** Dinheiro, Tempo, Metas e Salas são identificados por ícone e
   nome; `[data-area]` existe e resolve para `--fg`. Quem tem cor são as **categorias de gasto** e
   as **áreas da vida** (invariante 20), que são dado, não navegação.
4. **A cor da sala é identificador pequeno.** `--room` só na borda do arco e no ponto;
   `--room-on-plate` só sobre `--room-plate`. Nunca texto, nunca preenchimento grande, nunca
   segundo acento. O nome da sala aparece sempre escrito ("Reading Room", com "Livros" como
   descrição). Nada de "by TomorrowPath".
5. **Status nunca é só cor.** Ícone + texto visível + cor; a cor entra pelo ícone, pela borda e
   pelo wash, e o texto da pílula fica `--fg`. Vocabulário: Importado, Revisado, Fechado, Para
   revisar, No ritmo, Atrás do ritmo, Pausado/Pausada, Concluído/Concluída. O texto concorda com
   o objeto (hábito pausado, meta pausada). Quando a mesma tela mostra objetos que usam a mesma
   palavra, a pílula leva o objeto: "Mês fechado", "Fatura fechada", "Sala fechada". Não existe
   pílula vermelha.
6. **Temas redefinem os mesmos tokens.** Dia em `:root`; Noite em `[data-theme="dark"]`. Nunca
   crie um token que só existe num tema. **Dia é o padrão e a Noite só entra por escolha
   explícita** (`03` §7; `global-constraints.md` §8). Ajustes › Aparência oferece Dia (`data-theme="light"`)
   e Noite (`"dark"`). O app sempre marca o `<html>` com um dos dois valores, então o tema escuro do
   sistema não troca nada. O bloco `@media (prefers-color-scheme: dark)` do `tokens.css` (cópia
   exata dos blocos `[data-theme="dark"]`, como nas salas) só vale sem `data-theme`: é o
   "Automático" do kit estático (`ui-kit.js`), que não faz parte do app. A escolha fica
   em `tp.theme` e é aplicada no `<head>` antes do CSS; `?theme=dark|light` vale só para captura.
   O botão "Noite" da barra troca entre as duas escolhas a partir do que está na tela; quem cuida
   dele, do grupo de Ajustes e dos links entre telas é o `ui-kit.js` (`[data-theme-toggle]`,
   `[data-theme-set]`, `tp.theme`). Ao mudar um valor da Noite, mude as duas cópias.
7. **Sem valor cru.** Cor, tamanho de fonte, espaço, raio, sombra e duração sempre por
   `var(--token)`. Hex só em `tokens.css`. Exceções aceitas: posições e alturas vindas de dado
   (`--start`, `--length`, `--busy`, `--at` inline) e medidas mínimas de layout em px.
8. **Nada de fonte ou CSS remoto.** Newsreader, Inter e Shantell Sans em `fonts/`, sem CDN, sem
   `@import`. **Manuscrito só para palavras da pessoa:** Shantell Sans (`--font-hand`) aparece apenas
   no que a própria pessoa escreveu, como a linha do dia ou uma nota. Nunca em rótulo, botão,
   número, título ou texto do app. O app fala em tipografia; a pessoa fala à mão.
9. **Foco definido uma vez:** anel `--accent` de `--focus-width` com `--focus-offset`, em
   `:focus-visible`. Componente não redefine `outline`. Seleção é `<button aria-pressed>`; grupo
   segmentado é `<fieldset><legend>`; troca de visão que é outra página é `.segmented--nav` com
   links e `aria-current="page"`. Duas exceções registradas, só a cor do anel muda: o botão do
   aviso (`.toast__undo`, anel `--bg` sobre `--fg`) e o bloco do céu vivo (`.live-sky__block`,
   anel `--sky-ink` sobre o chão), porque ali o acento não passa 3:1.
10. **Todo movimento é opcional.** Transição e animação só dentro de
    `@media (prefers-reduced-motion: no-preference)`; fora dela, o estado final. Por tela: a
    entrada da narrativa (`.enter`, §5.2) e um gesto do protagonista, curto e uma vez; o gesto pode
    usar `transform` ou `opacity` (decisão de direção §10.1). Hover e troca de estado só com cor.
   Retorno de interação (dica, folha, aviso, destaque, contagem) segue os tempos da §5.3; nada em
   loop, nem nuvem nem chuva do céu vivo.
11. **Números que se alinham levam `.tabular-nums`** (dinheiro, horas, contagens, eixos).
12. **Contraste medido, não estimado.** Par novo de texto e fundo entra na tabela de
    `docs/brand/03-identidade-visual.md` §3.8 antes de ser usado: 4,5:1 texto, 3:1 não texto,
    nos dois temas. Quando houver frontend, a tabela vira teste (`tokens-contrast.test.ts`,
    como no Gaming Room).
13. **Gráfico tem equivalente em texto.** Legenda com ícone e sinal para duas séries ou mais,
    tabela em "Ver em tabela", texto nunca na cor da série. Paleta `--data-1..4` em ordem fixa,
    sem quinta cor; dispersão e mapa usam no máximo `--data-1..3`.
14. **O símbolo da marca não é ícone.** O "agora" do horizonte usa só o meio sol; a navegação
    usa os ícones de `assets/icons/` (Ano é o volume fechado; o livro aberto é só do Reading
    Room). O logo nunca vai sobre foto ou capa. A estrada do símbolo é sempre
    recorte, nunca uma segunda cor. Grafia do nome: `TomorrowPath`, uma palavra, nunca "TP".
15. **Capa sem imagem vira placa** (`--room-plate` com o ponto da sala), nunca imagem quebrada.
    O fallback vem do `onError` do `<img>`, como nas salas.
16. **O celular só troca tokens.** Até 719 px (e em qualquer tela de toque) o alvo é 44 px, a
    escala é 1,2, a margem é 16 px e a navegação é a barra inferior com os quatro rituais
    (`.bottom-nav`) mais a faixa de áreas no topo (`.area-strip`); no desktop, a barra lateral
    (`.app-nav`), que a pessoa deixa completa, em trilho ou oculta, à esquerda ou à direita (§5.1).
    A casca é uma só para todas as telas (§5.1). Nenhum componente tem versão separada para celular; o que precisa se adaptar
    à própria largura usa `@container` (horizonte, lançamentos). Diálogo no celular é folha
    (`.sheet`) que sobe de baixo, com ações empilhadas em largura cheia; nada de modal largo.
    Toda tela nova é conferida a 390 px.
17. **O foco nunca cai no `<body>`.** Folha e diálogo são `<dialog>` nativo: ao abrir, o foco vai
    para o título ou para a primeira opção; Esc fecha; ao fechar, o foco volta para quem abriu.
    Se quem abriu sumiu (o lançamento revisado saiu da lista), o foco vai para o próximo item da
    lista, ou para o anterior quando era o último. Como no Gaming Room (WCAG 2.4.3).
18. **Estado vazio usa ilustração, não o símbolo.** As peças de `assets/brand/ilustracoes/`
    (`05-ilustracoes.md`), entre 160 e 240 px, `object-fit: contain`, `alt=""` porque o texto ao
    lado explica. Uma ilustração por estado vazio, a que fala do assunto da tela. O símbolo da
    marca fica só na abertura, na capa e no logo.
19. **Aurora é cor de marca, não de interface.** `--aurora` (marca gráfica, 3:1), `--aurora-soft`
    (sol e preenchimento decorativo), `--aurora-text` (texto, 4,5:1) e `--aurora-wash` (faixa
    editorial). Entra no sol das ilustrações, no "agora" do horizonte (`--horizon-now`,
    `--horizon-sun`), na manchete e em destaque editorial. Nunca em botão, link, foco, seleção,
    status ou gráfico de dinheiro. Texto em Aurora só com `--aurora-text`. O sol (`--aurora-soft`)
    fica a 2,3:1 do `--surface` no Dia: leva anel de 2 px de `--surface` e a posição é dada pela
    linha `--aurora`, nunca só pelo sol.
20. **Cor categórica sempre com ícone e nome.** `--cat-1..10` em ordem fixa, com aliases por
    categoria de gasto (`--cat-moradia`…) e por área da vida (`--cat-vida-trabalho`…), e
    `[data-cat="…"]` para o componente. A cor cheia fica na borda, no ponto ou no filete; o fundo
    de chip é o `-wash`; forma preenchida é o pastel (invariante 22); ícone
    (`assets/icons/categoria-*`, `classe-*`) e nome ficam em `--fg`. A cor segue a
    categoria, nunca a posição: filtrar não repinta. Nunca texto, nunca segunda cor de UI, nunca
    entrada × saída. Numa mesma vista com mais de 6 categorias, o nome aparece junto de cada marca
    (todos os pares não passam no teste de daltonismo; ver `03` §3.10).
    A ordem fixa foi validada para **vizinhas**: serve para pilha, barra, linha, legenda e o chão
    da Semana. **Dispersão, mapa e marcas soltas** (onde qualquer par encosta): no máximo 2
    categorias com cor, sempre com rótulo direto; o resto em "Outros" (`--border-strong`). Se o
    par estiver na lista de pares fracos de `03` §3.14, a segunda leva forma ou hachura.
21. **Intensidade é um matiz só.** Calendário e mapa de calor usam `--heat-verde-1..5` (quantidade
    neutra: eventos, feitos, hábitos) ou `--heat-aurora-1..5` (gasto do dia), sempre sobre
    `--surface`. Dia sem nada fica sem cor.
    - **Nunca texto sobre o calor.** Nenhuma tinta passa 4,5:1 em todos os passos (`03` §3.13):
      número do dia num círculo de `--surface`, valor num rótulo de `--surface` ou ao lado.
    - **Passos 1 e 2 sem número escrito** (grade compacta do celular, legenda) levam borda interna de
      1 px em `--heat-verde-edge` / `--heat-aurora-edge` (classe `.heat-low`): é ela que dá 3:1 e
      separa "pouco" de "nada". Mapa do ano com células menores que 24 px fica sem borda; o valor
      está na dica e na tabela.
    - **Sem registro** não é o passo 1: célula sem cor e, onde a grade tem fundo próprio ou a
      célula tem menos de 24 px (mapa do ano), um ponto central de 3 px em `--border-strong`
      (4,36:1 Dia, 3,83:1 Noite). Dia futuro: só o contorno `--border`.
    - **Passo 5 é o topo raro.** Os quatro cortes da escala de gastos vêm dos percentis 40, 65, 85 e
      95 do gasto variável diário (últimos 3 meses), arredondados, e ficam escritos na legenda.
      Contas fixas ficam fora da escala (marca + texto).
    - **Camadas no modo Tudo** (celular): três pontos de 8 px em posição fixa, nesta ordem,
      `--layer-gasto`, `--layer-agenda`, `--layer-feito`, sobre `--surface`, `--surface-2` ou os washes de hoje e seleção, com a
      legenda de ícone e nome na tela. Ponto ausente deixa o lugar vazio, não desloca os outros.
      `--cal-agenda-ink` é nome antigo de `--layer-agenda`.
    - **Bloco de agenda com a cor da classe** (`--cat-vida-*`): fundo **pastel** (`--cat-pastel`, desde
      a K3; antes `-wash`), filete de 2 px na cor cheia, ícone e nome em `--fg` (nunca o ícone na cor
      da classe). No céu vivo, o contorno 3:1 é a tinta do chão (`--sky-ink`, §5.4); fora dele,
      `--horizon-busy-edge`. A cor da classe é a pista secundária.
    - **Passou do limite sobre cor de categoria:** o trecho que passou leva hachura de
      `--surface` sobre a cor da categoria e contorno de 2 px em `--fg`; ícone de atenção e texto
      ("Passou R$ 140") dizem o que houve. Nunca `--status-attention` sobre a cor da categoria
      (1,4:1).
    - **Céu das estações** (Ano): `--sky-verao`, `--sky-outono`, `--sky-inverno`,
      `--sky-primavera`, só como fundo de faixa larga, com o nome da estação escrito em
      `--fg-muted`. A linha de hoje (`--aurora`) passa 3:1 nos quatro.
22. **Cor cheia só em marca pequena; forma preenchida é pastel** (decisão de direção §11). Ponto,
    ícone de status, borda do chip, filete de 2 a 3 px e linha usam `--cat-N`. Portal, área, faixa de
    calendário, bloco do horizonte, colina pintada e segmento de barra usam `--cat-N-pastel` (alias
    por categoria e por classe, `--cat-pastel` pelo `[data-cat]`; utilitários `.cat-fill`,
    `.cat-fill--side`, `.cat-hill`, `.class-bar`). O pastel fica a 1,2–2,8:1 da superfície e não
    desenha a forma sozinho: vai sempre com o filete ou a borda na cor cheia, 2 px de `--surface`
    entre vizinhas, sobre `--surface` ou `--surface-2` (nunca sobre `--bg`: no Dia some, 1,03:1).
    Texto sobre pastel só em `--fg` (4,81 a 10,57:1); `--fg-muted` não passa (2,8:1). A ordem fixa
    das vizinhas foi validada (03 §3.15); quando faltam classes e surgem vizinhas novas, valem o
    vão, o filete, o ícone e o nome, como na invariante 20.
23. **O céu do Hoje é calculado** (§5.4). Gradiente pela altura do sol (cidade de Ajustes › Horários,
    sem API), clima opcional, lua real. Componente nunca usa os tokens `--ceu-*` direto: só as
    cores que o script calculou (`--sky-*`, `--hill-*`). A linha do dia usa a tinta de maior
    contraste com o chão do momento, nunca abaixo de `--ceu-chao-contraste-min` (5,7:1; pior caso
    medido 5,70:1 nos dois temas, K4). O chão é claro de dia e escuro no crepúsculo e à noite; texto
    só em etiqueta da superfície.

---

## 4. Tokens (resumo; valores em `tokens.css`)

Três camadas: **primitivos** com nome de material (`--bruma-*`, `--pedra-*`, `--floresta-900`,
`--eucalipto-*`, `--noite-*`, `--ocre-*`, `--tijolo-*`, cores das salas, `--ardosia-*`,
`--barro-*`, `--ameixa-*`, `--oliva-*`). Componente nunca usa primitivo direto. Depois vêm os
**semânticos** e por fim os **de componente**.

**Cor (semânticos, mesmos nomes das salas):** `--bg` · `--surface` · `--surface-2` (faixa, céu)
· `--surface-3` (hover, bloco ocupado) · `--border` (decorativa) · `--border-strong` (contorno de
controle, 3:1) · `--fg` · `--fg-muted` · `--accent` / `-strong` / `-wash` / `-text` ·
`--on-accent` · `--danger` / `--on-danger` · `--status-neutral|progress|attention|done` ·
`--room-reading|gaming` · `--room-plate` · `--room-*-on-plate` · `--data-1..4` · `--data-in` ·
`--data-out` · `--data-grid|axis|zero`.

**Por área e sala:** `[data-area]` → `--area-mark`; `[data-room="reading-room|gaming-room"]` →
`--room`, `--room-on-plate`.

**Marca e categorias (cor v2):** `--aurora-50..800` (primitivos) · `--aurora`, `--aurora-soft`,
`--aurora-text`, `--aurora-wash` · `--cat-1..10` e `--cat-1..10-wash` · aliases `--cat-moradia`,
`--cat-mercado`, `--cat-restaurantes`, `--cat-transporte`, `--cat-assinaturas`, `--cat-lazer`,
`--cat-saude`, `--cat-casa-manutencao`, `--cat-educacao`, `--cat-presentes` e `--cat-vida-trabalho`,
`-casa`, `-pessoal`, `-saude`, `-estudo`, `-dinheiro`, `-hobbies`, `-familia` (cada um com `-wash`) ·
`--cat`/`--cat-wash` por `[data-cat]` · `--heat-verde-1..5`, `--heat-aurora-1..5`,
`--heat-verde-edge`, `--heat-aurora-edge` · `--musgo-dia|noite` (primitivo) · camadas do
calendário `--layer-gasto|agenda|feito` (e o alias `--cal-agenda-ink`) · céu das estações
`--sky-verao|outono|inverno|primavera`.

**Pastel (cor v3, K3):** primitivos `--cat-<tinta>-pastel-dia|noite` · `--cat-1..10-pastel` · aliases
`--cat-<categoria>-pastel` e `--cat-vida-<classe>-pastel` · `--cat-pastel` por `[data-cat]`.

**Componente:** `--horizon-height|sky|busy|busy-edge|now|sun|line` · `--path-done|ahead|pace|slack` ·
barra lateral `--nav-width` (232), `--nav-rail-width` (84), `--nav-hidden-width` (64) · céu vivo
(bloco próprio no fim do `tokens.css`, §5.4): `--ceu-parada-*`, `--ceu-<fase>-*`, `--colina-*`,
`--caminho`, `--colina-perto-dia`, `--ceu-chao-claro-de|ate`, `--ceu-chao-contraste-min` (K4),
`--clima-*`, `--nevoa`, `--chao-tinta-clara|escura`, `--ceu-sol-baixo|alto`,
`--ceu-lua`, `--ceu-estrela`, `--ceu-nuvem-clara|chuva`, `--ceu-tema-escurece`. Ajustes inline
do componente (K4): `--wake`/`--bed` (pontas de sono, em horas), `--week-window-max` e
`--week-delay` (portal pintado), `--pad` (linha de ajuste, densidade).

**Tipo:** `--font-display` (Newsreader), `--font-sans` (Inter), `--font-mono` (sistema),
`--font-hand` (Shantell Sans, só as palavras da pessoa, invariante 8). Escala
1,25: `--step--1 … --step-6`; `h1` = step-4, `h2` = step-2, `h3` = step-1; step-5 folha do mês e
números do almanaque; step-6 o ano. `--weight-regular|medium|semibold` ·
`--leading-display|tight|body` · `--measure`.

**Celular e página:** `--gutter` (32 → 16 px), `--bottom-nav-height` (0 → 64 px),
`--safe-bottom` (área segura do iPhone), `--sheet-radius`, `--sheet-max-height`; no celular a
escala passa a 1,2 e `--target-min` a 44 px (bloco "Celular e toque" do `tokens.css`).

**Espaço** `--space-1..7` (4 a 64) · **Raio** `--radius-sm|--radius|--radius-lg|--radius-full`,
`--radius-arch` (janela estreita), `--radius-door` (porta de sala) · **Traço** `--line-width`,
`--line-strong` · **Sombra** `--shadow-sm|md|lg` · **Foco e alvo** `--focus-width`,
`--focus-offset`, `--target-min` · **Movimento** `--motion-fast|base|slow|reveal|stagger|shimmer`,
`--toast-life`, `--ease-out`
· **Desabilitado** `--opacity-disabled`.

---

## 5. Componentes de referência (no `ui-kit.css`)

| Bloco | Ritual / uso | Notas |
|---|---|---|
| `.page` | todas as telas | `<main class="page">`: grade das zonas, `width: 100%` dentro da casca, largura máxima 1180 px (1560 a partir de 1800), margem `--gutter`, reserva da barra inferior no celular (§5.2) |
| `.headline` (`__kicker`, `__action`, `__long`/`__short`, `__title`, `__title--long`, `__sub`) | todas as telas, zona 1 | a manchete: envolve o único `h1` da tela (`h1.headline__title`); rótulo do ritual em cima, números rotulados embaixo (§5.2) |
| `.stage` (`__frame`, `__frame--art`, `__art`, `__mist`, `__tag`, `__foot`) | todas as telas, zona 2 | o palco do protagonista: um por tela; altura da arte por faixa; sangra até a borda no celular; rótulo sobre arte só em `__tag` (§5.2); coluna única `minmax(0, 1fr)` e recolhido aberto no `__foot` com `min-width: 0`, para a tabela larga rolar dentro dela e não na página (revisão 10) |
| `.next-step` (`__media`, `__body`, `__kicker`, `__title`, `__meta`, `__actions`, `__note`, `--stacked`) | todas as telas, zona 3 | um cartão, o único primário da tela; filete de 4 px em `--fg` (§5.2) |
| `.room-cover` (`--sm`, `--lg`, `--xl`, `--plate`, `__img`) | capas de livro, jogo, filme | imagem da sala ou placa `--room-plate` com o ponto da sala (invariante 15); 2:3 por padrão (`--cover-ratio`), `--cover-w` para outro tamanho |
| `.heat-grid`, `.heat-cell` (`__num`, `__marks`, `__mark`, `__values`, `__value`, `--out`) | calendário do mês, camadas | `<table>` com `<button>` por dia; número e valores em plaquinhas da superfície; vira grade compacta (pontos, um marco) quando o contêiner tem menos de 560 px (§5.2) |
| `.button` (`--primary`, `--secondary`, `--ghost`, `--danger`) | todos | um primário por tela; desabilitado só por `--opacity-disabled`; ação nomeada pelo verbo e pelo objeto ("Fechar outubro", ou "Fechar o mês" quando o mês não está no contexto; "Desfazer importação") |
| `.field` (`__label`, `__control`, `__control--money`, `__hint`, `__error`) | formulários | `<label>` sempre; erro com ícone, texto e `aria-invalid`; dinheiro alinhado à direita e tabular |
| `.segmented` | Hoje/Semana/Mês/Ano | `<fieldset><legend>` + `<button aria-pressed>` |
| `.segmented--nav` | visões que são páginas (Ano, Mês) | `<nav aria-label>` + `<a class="segmented__option" aria-current="page">`; até 719 px, opções iguais com ícone sobre o nome (§5.5) |
| `.status-pill` (`--neutral`, `--progress`, `--attention`, `--done`) | estados | ícone + texto; cor no ícone, na borda esquerda e no wash |
| `.horizon` | **Hoje** (assinatura) | faixa do acordar ao dormir; blocos posicionados por `--start`/`--length`; "agora" em `--at` com o meio sol; capacidade em texto: Livre (já sem a margem), Planejado e Sobra, com os termos de `02-voz-e-tom.md`; o rótulo do bloco corta com reticências e nunca sai dele; a lista em texto tem **todos** os blocos da faixa, com o nome inteiro |
| `.week` | **Semana** (assinatura) | sete janelas em arco; `--busy` é a altura do chão; hoje com `aria-current="date"` |
| `.month-sheet`, `.closing` | **Mês** (assinatura) | cabeçalho de almanaque + fechamento importado → revisado → fechado com `aria-current="step"`; o passo atual diz quantos faltam ("Revisado: faltam 4 para revisar"); cada passo com o ícone do seu estado |
| `.ledger` | Mês, Dinheiro | tabela nativa; parcela (inclusive "parcela antiga", que é tipo e não situação), estorno e câmbio em texto na linha de detalhe; câmbio como "US$ 19,99 → R$ 109,15 (cotação R$ 5,46)"; valor com sinal colado ao `R$` (−R$ 38,00), ícone e texto oculto; estorno com o ícone de estorno e nome acessível "Estorno de R$ 64,90", nunca "Entrada de" |
| `.goal` | **Metas** (assinatura) | percurso em SVG: feito cheio, à frente tracejado, etapas, ritmo pontilhado, faixa de margem; fatos em `<dl>` |
| `.almanac` | **Ano** (assinatura) | duas colunas; números em Newsreader com filete; sem gráfico |
| `.room-door` | **Salas** (assinatura) | link inteiro; borda `--room` em `--radius-door`; capa em placa; ícone da sala (`rr-simbolo`/`gr-simbolo`, `assets/brand/familia`) em `--room` acima do nome, mesmo vazia ou fechada |
| `.cashflow`, `.tooltip`, `.table-view` | gráficos | SVG com `<g tabindex="0">` por categoria, dica no hover e no foco, tabela em `<details>`. `.tooltip` é o nome antigo: dica nova usa `.tip` (§5.3) |
| `.table-view > summary`, `.fold` (`__chevron`) | todo recolhido | alvo de `--target-min` e chevron que gira ao abrir (§5.5) |
| `.tip`, `.tip-trigger` | detalhe no hover e no foco | dica sem botão nem link; conteúdo em `<template>`; no toque vira folha (§5.3) |
| `dialog.sheet-dialog` (`.sheet__title`, `__ctx`, `__nums`, `__list`) | folha de detalhe | `<dialog>` nativo: sobe de baixo no celular, central de 440 px no desktop; uma ação primária (§5.3) |
| `.toast` (`__text`, `__undo`) | retorno de ação | aviso com desfazer, `role="status"`, `--toast-life`; o desfazer sobrevive no `Ctrl+Z` (§5.3) |
| `.count`, `.week--reveal` | abertura da tela | contagem visual com o valor final no DOM; portais enchendo em cascata (§5.3) |
| `[data-dim-group]`, `[data-dim-key]`, `[data-dim-for]`, `[data-dim-out]` | legenda ↔ gráfico | destaque cruzado por opacidade, nunca no texto nem na cor (§5.3) |
| `.cat-fill` (`--side`), `.class-bar` (`__seg`), `.cat-hill` | forma preenchida por categoria | pastel com filete na cor cheia (invariante 22); `.class-bar` é a faixa de classes com vão de 2 px |
| `button.cat-chip` (`__num`) | legenda que fixa o destaque | o mesmo chip, como botão, com o número em `--fg-muted` |
| `.live-sky` (`__scene`, `__air`, `__stars`, `__arc`, `__sun`, `__plumb`, `__moon`, `__land`, `__ground`, `__day`, `__block`, `__line`, `__now`, `__now-label`, `__tick`, `__scale`) | **Hoje** (assinatura, céu vivo) | o horizonte em cinco camadas calculadas pela hora e pelo clima; substitui a ilustração fixa do palco do Hoje (§5.4) |
| `.weather-chip` (`button.weather-chip`) | Hoje e Encerramento, ao lado da data | ícone `i-clima-*` + texto ("Céu limpo · 24°"); como botão, é gatilho da dica "Céu de hoje" e abre a folha no clique, no Enter e no toque (P3). No Encerramento, a leitura é a das 22:00 e o céu limpo usa `i-clima-noite` (lua com estrela; decisão 13; `assets/icons/clima-noite.svg`) |
| `.live-sky__end` (`--wake`, `--bed`), `.live-sky__asleep` (`--end`) | Hoje, pontas de sono (K4) | a linha vai do acordar ao dormir, pontilhada fora; cada ponta é botão com dica e folha (§5.4) |
| `.skip-link`, `.app-shell`, `.app-nav` (`__collapse`, `__kbd`), `.nav-reveal` | casca, desktop | link "Pular para o conteúdo" no primeiro Tab (alvo cheio); grade com a barra lateral de 232 px; períodos (Hoje a Ano) sem título, com `aria-label="Períodos"` na lista e a tecla `1`–`4` escrita no link (`.app-nav__kbd`); título "Áreas" (`<p>` ligado à lista por `aria-labelledby`); no pé, o botão da barra (Recolher/Ocultar), Ajustes e o botão de tema `<button aria-pressed>` "Noite"; completa, trilho ou oculta e esquerda ou direita por `:root[data-nav]`/`[data-nav-side]`; some até 719 px (§5.1) |
| `.area-strip` | casca, celular | faixa no topo com Dinheiro, Tempo, Metas, Salas e, no fim, Ajustes (K4; `aria-label="Áreas e ajustes"`); com cinco itens, ícone sobre o nome; alvo de 44 px, `aria-current="page"` na área aberta; presa no topo até 719 px; `--static` só nas molduras do kit |
| `.bottom-nav` | casca, celular | os quatro períodos (Hoje a Ano), ícone + nome, `aria-current="page"`; fixa no pé até 719 px, respeita `--safe-bottom` |
| `.sheet`, `.choice-list`/`.choice` | celular (e diálogo estreito no desktop) | folha com alça, título, opções de toque e ações em largura cheia; em produção, `<dialog>` com o foco da invariante 17 |
| `.habit`, `.capture`, `.connection-note` | Hoje no celular | hábito com ícone + "feito"; anotar tarefa (campo + botão; a folha da Captura é `.capture-sheet`, local); aviso de sem conexão com o PC, em texto e cor neutra |
| `.habit--chip`, `.habit--paused` (dentro de `.habit-list`) | Hoje, Encerramento, Captura (K4) | hábito com a cor e o ícone da classe; feito = ícone + texto; o estado desce abaixo de 360 px de lista (§5.6) |
| `.support` (`__wide`), `.section-head`, `.plain-list`, `.state` (`--open`, `--attention`), `.legend`, `.mode-note`, `.footnote` | apoio de todas as telas (K4) | zona 4 sem cartão; antes copiado em quatro telas (§5.6) |
| `.num-trigger` | número agregado com detalhe (K4) | sublinhado pontilhado; num `<button>` sem casca, num `<b tabindex="0">` o peso fica (§5.6) |
| `.switch`, `.notice` (`--attention`), `.facts`, `.setting` (`__text`, `__title`, `__control`, `--stack`) | Ajustes (K4) | interruptor `<button aria-pressed>`; aviso em linha que fica; `<dl>` de dois lados; linha de ajuste com densidade (§5.6) |
| `.dim-row`, `.week__fill`, `dialog[data-sheet-fill]`, `.count[data-count-to]` | interação (K4) | destaque em linha de lista; portal pintado que enche; folha genérica; contagem quando entra na vista (§5.3, §5.6) |
| `.room-dot`, `.small`, `.nowrap`, `.link-target`, `.table-scroll`, `.table-view table` | utilitários (K4) | ponto da sala ao lado do nome; texto pequeno; sem quebra; link com alvo cheio; rolagem própria; tabela equivalente com uma aparência só |
| `.cat-chip`, `.cat-list` | categorias de gasto e áreas da vida | `<li class="cat-chip" data-cat="moradia">` com ícone `categoria-*`/`classe-*` e nome; borda e fundo na cor da categoria, ícone e nome em `--fg` |
| `.cal-legend`, `.heat-scale`, `.heat-week` | calendário e mapa de calor | legenda das camadas (gasto, evento, feito, hábito, vencimento, fatura fecha, salário) com ícone + nome; escala "Menos … Mais" de 5 passos; número sempre fora da cor |
| `.sky-seasons`, `.heat-none`, `.limit-bar` | Ano e limite | faixas do céu com nome; ponto de "sem registro"; barra com o trecho que passou em hachura + contorno `--fg` |
| `.heat-low`, `.cal-dots`, `.cal-dot--gasto`, `--agenda`, `--feito` | grade compacta do celular (dentro da `.heat-cell`) | borda de 1 px nos passos 1 e 2 (`--heat-edge` por estilo); três pontos de 8 px em posição fixa (`.cal-dot--off` guarda o lugar). O antigo `.cal-mini` saiu: a mesma `.heat-cell` faz a grade compacta |
| `.empty-state`, `.error-state`, `.skeleton` | estados de tela | vazio convida a agir, com ilustração (invariante 18); erro em `role="alert"` diz o que houve e o que fazer; esqueleto `aria-hidden` dentro de `aria-busy` |

Quando um padrão novo aparecer em duas telas, ele vira bloco aqui antes da terceira.

### 5.1 Casca do app: copiar, não recriar

Decisão do coordenador (brief C2) sobre o achado C1 da revisão B3b: uma casca só. Toda tela copia a
marcação do `ui-kit.html`; o CSS já vem do `ui-kit.css`, que as telas linkam. A própria página do
kit usa a casca, então dá para conferir o comportamento abrindo o kit a 1280 e a 390 px.

**Onde está a marcação** (`design-system/tomorrow-path/ui-kit.html`, conferido em 25/10/2026, depois
dos atalhos `1`–`4` da T1):

| Peça | Linhas | O que copiar |
|---|---|---|
| Ícones da casca | 30–114 (`<defs>`) | os `<symbol>` `tp-simbolo` (trilho), `logo-horizontal`, `i-hoje`, `i-semana`, `i-mes`, `i-ano`, `i-dinheiro`, `i-tempo`, `i-metas`, `i-salas`, `i-ajustes` (linha 60), `i-lua` (61) e `i-barra-lateral` (89); categorias, classes e camadas do calendário nas linhas 62–87 (`i-cat-*`, `i-classe-*`, `i-cal-*`); `i-chevron`, `i-clima-*`, `i-nasce` e `i-poe` nas linhas 90–96 |
| Tema e barra antes do CSS | 8–23 | o script do `<head>` que lê `?theme=dark\|light` e as escolhas lembradas (`tp.theme`, `tp.nav`, `tp.navSide`, `tp.keys`, com `try/catch`); sem escolha, não põe `data-theme` e o tema segue o sistema |
| Link de pular e grade | 119–120 | `<a class="skip-link" href="#conteudo">` e `<div class="app-shell">` |
| Botão "Menu" (barra oculta) | 121 | `<button class="nav-reveal" data-nav-reveal aria-controls="app-nav" aria-expanded="false" aria-keyshortcuts="[">` |
| Barra lateral (desktop e trilho de 720–1023) | 122–142 | `<nav class="app-nav" id="app-nav" aria-label="Navegação principal">` inteira, com os períodos e as teclas `1`–`4` (124–129) e o botão da barra (linha 138) no pé |
| Faixa de áreas (celular) | 143–151 | `<nav class="area-strip" aria-label="Áreas">` inteira |
| Conteúdo | 152 e 1377–1378 | `<main id="conteudo">` (nas telas, `class="page"` no lugar de `kit`, §5.2), depois `</main></div>` |
| Barra inferior (celular) | 1380–1387 | `<nav class="bottom-nav" aria-label="Períodos">`, depois do `</div>` da grade |
| Comportamento | 1389–1390 | `<script src="ceu.js">` (só se a tela tem céu vivo) e `<script src="ui-kit.js">` |
| Botão de tema | 140 (no pé da barra) | `data-theme-toggle` no botão "Noite"; o comportamento é do `ui-kit.js`. O script do fim do kit (1395–1398) só repinta as amostras de cor quando o tema muda, e é só do kit |

CSS no `ui-kit.css`: casca nas linhas 2195–2425 (`.skip-link` a `.area-strip--static`), estados e lado
da barra em 2421–2551 (comentário `Barra lateral: três estados e dois lados`) e `.bottom-nav` logo
depois. Se as linhas mudarem, procure os comentários `CASCA DO APP` no HTML e `Casca do app` no CSS.

**Destinos** (arquivos de `docs/design/drafts/`):

| Item | Desktop | Celular |
|---|---|---|
| Hoje | `hoje.html` | `hoje-celular.html` |
| Semana | `semana.html` | `semana-celular.html` |
| Mês | `mes-fechamento.html` | `mes-fechamento-celular.html` |
| Ano | `ano.html` | `ano-celular.html` |
| Metas | `metas.html` | `metas-lista-celular.html` |
| Salas | `salas.html` | `salas-celular.html` |
| Ajustes | `ajustes.html` (no pé da barra) | `ajustes.html` (último item da `.area-strip`, K4) |
| Dinheiro | `investimentos.html`, até existir a tela de contas (revisão 10, A1; no kit, `../../docs/design/drafts/investimentos.html`) | idem |
| Tempo | não existe: `<a class="…__link" role="link" aria-disabled="true">`, sem `href` | idem |
| Logo da barra lateral | `hoje.html` | — |

**Regras**

- Rótulos: "Navegação principal" (barra lateral), "Períodos" (a lista de Hoje a Ano na barra lateral,
  sem título visível, e a barra inferior) e "Áreas" (faixa). "Rituais" não aparece na tela nem no
  leitor de tela (`02-voz-e-tom.md` §6.3).
  Nunca `href="#"`; tela que não existe leva `role="link" aria-disabled="true"` e fica sem foco.
- `aria-current="page"` no item da tela aberta, nas três navegações. Subtela marca o pai: Importação
  → Mês; Encerramento e Captura → Hoje; detalhe da meta → Metas. Tela de área (Metas, Salas) marca
  a área na barra lateral e na faixa; a barra inferior fica sem item atual.
- Tema no desktop: no pé da barra lateral, `<button aria-pressed data-theme-toggle>` "Noite", texto
  fixo, estado no `aria-pressed` (verdadeiro quando a tela está na Noite, por escolha ou pelo
  sistema). No celular, Ajustes › Aparência (Dia, Noite, Automático), pela faixa do topo. Nenhuma
  tela tem alternador próprio desde a K4: o `ui-kit.js` cuida do botão, do grupo e dos links.
- Ajustes no celular (K4): quinto item da `.area-strip`, depois das áreas; o rótulo da faixa vira
  "Áreas e ajustes". Não entra na barra inferior, que é só dos quatro rituais.
- O logo da barra é o `logo-horizontal` inline a 28 px (o tamanho mínimo da assinatura), nunca
  símbolo + nome em texto vivo (`03-identidade-visual.md` §1.6).
- **Trilho de 720 a 1023 px** (decisão de direção §10.1): a mesma `.app-nav`, sem marcação nova além
  do link da marca, que leva os dois desenhos (`.app-nav__logo` com `logo-horizontal` e
  `.app-nav__symbol` com `tp-simbolo`, ambos `aria-hidden`, e `aria-label="TomorrowPath"` no link).
  O CSS troca a largura para 84 px, mostra só o símbolo (32 px), põe o ícone em cima e o rótulo
  embaixo, esconde só da vista o título "Áreas" e separa os grupos com uma linha.
  Ajustes e Noite ficam no pé. Abaixo de 720, `.bottom-nav` + `.area-strip`; a partir de 1024, a
  barra completa de 232 px.
- No celular, o conteúdo reserva o espaço da barra fixa:
  `padding-bottom: calc(var(--bottom-nav-height) + var(--safe-bottom) + var(--space-5))`.
- Molduras de celular dentro de uma página de desktop (só no kit) usam `.area-strip--static` e
  `.bottom-nav--static`; telas de celular de verdade usam as versões fixas.
- **Estados da barra** (decisão de direção §11, K3): completa (232 px), trilho (84 px) e oculta
  (coluna de 64 px só com o botão "Menu", que não cobre o conteúdo). A escolha mora em
  `:root[data-nav="full|rail|hidden"]` e é um teto: de 720 a 1023 px a completa aparece como trilho;
  abaixo de 720 vale a barra inferior. O botão da barra (`.app-nav__collapse`, no pé) avança
  completa → trilho → oculta; "Menu" volta para a completa. Ambos têm `aria-controls="app-nav"`,
  `aria-expanded` (verdadeiro só na completa) e `aria-keyshortcuts="["`.
- **Lado**: `:root[data-nav-side="right"]` troca a coluna e a borda de lado. O DOM não muda (link de
  pular, barra, conteúdo), então a ordem do Tab e a dos leitores de tela continuam iguais nos dois
  lados. Ajustes › Aparência tem os dois grupos ("Barra lateral": Completa, Trilho, Oculta; "Lado":
  Esquerda, Direita), como no kit (seção Casca).
- **Atalho `[`** (proposto pela X1; confere com o padrão dos navegadores no Windows, que usam
  Ctrl, Alt ou F-teclas, e com o ABNT2, onde `[` é tecla própria): sem modificador, fora de campo
  de texto, desligado com diálogo aberto e abaixo de 720 px. Desligável em Ajustes › Aparência
  ("Atalho de uma tecla", `:root[data-keys="off"]`), porque leitores de tela no modo de navegação
  usam teclas de uma letra (WCAG 2.1.4). A tecla aparece escrita no botão (`.app-nav__kbd`) na
  barra completa.
- **Atalhos `1` a `5`** (decisão 9 do dono, iteração 4; `5` veio com o Diário, W-1): `1` Hoje,
  `2` Semana, `3` Mês, `4` Ano, `5` Diário. Mesmas condições do `[` (sem modificador, fora de campo de texto, sem diálogo aberto, desligáveis
  pelo mesmo "Atalho de uma tecla"), mas valem em qualquer largura, porque teclado físico no celular
  também conta. Na tela atual a tecla não faz nada. Marcação: cada link de período leva
  `aria-keyshortcuts="1"` (a `4`) e `<kbd class="app-nav__kbd" aria-hidden="true">1</kbd>` depois do
  nome; a tecla só aparece na barra completa e some com os atalhos desligados
  (`:root[data-keys="off"]`). Sem o atributo, o `ui-kit.js` usa o enésimo link do primeiro grupo da
  barra, então telas com a casca antiga já respondem. O link leva o `?theme=` da tela.
- **Foco que não se perde**: se a barra some com o foco dentro dela, o foco vai para "Menu"; se
  "Menu" some, vai para o botão da barra. Atalho com o foco no conteúdo não move o foco.
- **Escolha lembrada**: no protótipo, `localStorage` (`tp.nav`, `tp.navSide`, `tp.keys`), lido no
  `<head>` antes do CSS e sempre dentro de `try/catch` (sem ele, a escolha só não fica lembrada). No
  app, Ajustes guarda no banco; o `<head>` lê do mesmo jeito para não piscar. `?nav=` e `?side=`
  servem só para captura.
- O aviso (`.toast`) lê `--nav-start` para ficar no canto da área de conteúdo, do lado oposto à
  barra quando ela está à direita.
- Fica para depois: migalha ("Mês / Importação") nas subtelas. Hoje o título da tela diz onde se está.

### 5.2 Narrativa da tela: manchete, palco e próximo passo

Base: decisão de direção §10 ("toda tela abre com uma manchete, seguida de uma imagem ou
visualização protagonista e de um próximo passo") e §10.1 ("a manchete é o `h1`"); a regra de
hierarquia é a da N1 (`docs/design/narrativa-e-hierarquia.md` §2). As telas v2 de Hoje, Semana,
Mês e Metas criaram cada uma a sua versão desses blocos (três `.headline` diferentes, `.hero`,
`.stage` e `.scene`, `.next-step` e `.next`, capas pintadas em CSS, a célula `.d` do calendário).
Daqui em diante valem os blocos do kit. Esta seção é da K2 (iteração 2, 24/10/2026); as telas ainda
não foram trocadas: a próxima onda de correção adota os blocos (tabela "Adoção" abaixo).

**Regras**

1. **Uma manchete por tela.** `.headline` envolve três linhas: o rótulo do ritual
   (`.headline__kicker`, com o nome do ritual em `<b>` e a data), a resposta em
   `<h1 class="headline__title">` e, se houver, uma linha só de números rotulados
   (`.headline__sub`). Esse `h1` é o único da tela. O bloco envolve o `h1`, nunca é o próprio `h1`.
   Até 9 palavras; frase com mais de cerca de 5 palavras leva `headline__title--long`. No máximo um
   trecho em `<em>` (Aurora, `--aurora-text`), e só na manchete.
2. **Um palco.** `.stage` vem logo depois da manchete, com uma `.stage__frame`: com ilustração,
   `stage__frame--art` + `<img class="stage__art" alt="">` + `.stage__mist` (bruma que deixa o chão
   calmo para o dado); sem ilustração, a moldura com padding. Texto sobre a arte só em
   `.stage__tag` (etiqueta da superfície). O equivalente em texto do protagonista fica no
   `.stage__foot`, recolhido em `<details class="table-view">`. Um palco por tela, a maior área e a
   única com cor de marca.
   **No celular (até 719 px), o próximo passo sobe para logo depois da manchete** (decisão 15 do
   dono, iteração 4): manchete → próximo passo → palco → apoio. O `ui-kit.js` move o `.next-step`
   (filho direto de `.page`) no DOM, e não por `order`, para o Tab e o leitor de tela seguirem a
   vista; a partir de 720 px ele volta para depois do palco. Exceção marcada com
   `.next-step[data-next-stay]`; um próximo passo dentro de outro bloco (no Encerramento, dentro de
   `.day-end`) sobe só se marcado com `[data-next-first]`.
3. **Um próximo passo.** `.next-step` vem logo depois do palco e tem o único `.button--primary` da
   tela. Título até 8 palavras (`__title`), contexto até 16 (`__meta`), botão com verbo e objeto.
   Capa antes do título vai em `__media`. Quando o passo leva conteúdo (passos do fechamento,
   tarefas do encerramento), `next-step--stacked`. Sem nada a fazer, o cartão diz isso e oferece a
   saída ("Nada para revisar. Ver o mês"). Exceção da N1: em Salas as duas portas são o próximo
   passo e não há primário.
4. **Ordem do DOM = ordem de leitura = ordem do Tab:** manchete → palco → próximo passo → apoio.
   Grade larga pode pôr o próximo passo ao lado do palco (Mês a 1440), nunca o apoio antes deles.
5. **Apoio** fica fora desses blocos: `h2` em step-1, linhas com filete, sem cartão, sem sombra,
   sem primário.
6. **Entrada:** `.enter` na manchete, `.enter enter--2` no palco, `.enter enter--3` no próximo
   passo. Só opacidade, só com `prefers-reduced-motion: no-preference`, uma vez. O apoio não anima.
7. Números nas linhas de apoio da manchete e do próximo passo levam `.tabular-nums` no elemento do
   número (o bloco não liga isso sozinho).

**Onde está a marcação** (`ui-kit.html`, seção "Narrativa da tela", comentário
`NARRATIVA DA TELA`; no kit a manchete é um `<p>` e os títulos descem um nível porque a página do kit
já tem o seu `h1`):

| Peça | Linhas | O que copiar |
|---|---|---|
| Exemplo inteiro (Hoje) | 211–236 | manchete, palco com arte e próximo passo, na ordem |
| Manchete | 212–216 | `<div class="headline">` com `__kicker` (`__long`/`__short` para a data), `__title` (na tela, `<h1>`) e `__sub` |
| Palco com ilustração | 217–228 | `<section class="stage">` com `h2` oculto, `<picture>` com os três recortes, `.stage__mist`, `.stage__tag` e o `.stage__foot` com "Agenda em lista" |
| Próximo passo | 229–235 | `<section class="next-step" aria-labelledby>` com `__body` e `__actions` |
| Manchete longa e palco sem arte | 239–262 | `headline__title--long` com `<em>`; `.stage__frame` em volta de um bloco de dado (`.week`) |
| Próximo passo com capa | 264–276 | `__media` com `.room-cover`, `__kicker` com a sala |
| Próximo passo empilhado | 278–293 | `next-step--stacked` com os passos do fechamento e `__note` junto do botão |
| Capa e placa | 295–305 | tamanhos, placa por sala, capa com imagem |
| Célula de calor | 307–320 | grade de duas semanas com dias de fora do mês, hoje, dia escolhido, marcas e valores |
| Célula de calor compacta | 474–486 (seção Cor) | a mesma grade num contêiner estreito, camadas Tudo e Gastos |

CSS no `ui-kit.css`: `.page` (linha 321) até `.room-cover` (604–645), antes da linha do horizonte;
`.heat-grid` e `.heat-cell` a partir da linha 1907, na seção de cor categórica; `.enter` no bloco de
movimento. Se as linhas mudarem, procure `Narrativa da tela` e `Célula de calor` no CSS.

**Como cada bloco se reorganiza**

| Bloco | 390 | 768 (trilho) | 1024 | 1440 | 1920 |
|---|---|---|---|---|---|
| `.page` | margem 16, zonas a 24 px, reserva a barra inferior | margem 32, zonas a 32 px | idem | largura máxima 1180 | largura máxima 1560 |
| `.headline__title` (curta / `--long`) | step-5 / step-3 (escala 1,2) | step-5 / step-4 | step-6 / step-5 | step-6 / step-5 | step-6 / step-5 |
| `.headline__kicker` | data curta (`__short`) | data longa | data longa | data longa | data longa |
| `.stage__frame--art` | 260 px, sangra até a borda | 320 px | 320 px | 360 px | 420 px |
| `.stage__frame` sem arte | sangra até a borda, padding 16 | padding 24 | padding 32 | padding 32 | padding 32 |
| `.next-step` | botões em largura cheia; capa ao lado do texto | botão à direita; quebra sozinho em coluna estreita | idem | idem | botão junto do texto (o texto não passa de `--measure`) |
| `.heat-grid` | compacta: número, uma marca, pontos das camadas, sem valor | completa (células de 88 px com valores) | completa | completa | completa |

A grade de calor decide pela largura do **próprio contêiner** (`@container heat-grid`, abaixo de
560 px), não pela janela: ela fica compacta também numa coluna estreita do desktop.

**Detalhes que valem para todas as telas**

- **Capa** (`.room-cover`, `aria-hidden`; o título sempre escrito ao lado). Com imagem:
  `<span class="room-cover"><img class="room-cover__img" src="…" alt=""></span>`. Sem imagem, ou no
  `onError` do `<img>`: remove o `<img>` e acrescenta `room-cover--plate` (placa `--room-plate` com o
  ponto `--room-on-plate`, que vem do `[data-room]` mais próximo). Tamanhos 32 (`--sm`), 48, 64
  (`--lg`) e 120 (`--xl`); outro tamanho por `--cover-w`; outra proporção por `--cover-ratio`.
  Contorno de fora em `--border-strong` (4,36:1 Dia, 3,83:1 Noite), porque na Noite a placa fica a
  1,1:1 do cartão. Nada de capa falsa pintada com primitivos.
- **Célula de calor**: `<td><button type="button" class="heat-cell" style="--heat:var(--heat-aurora-3)"
  aria-pressed="false">` com `__num`, `__marks` (opcional), `__values` (opcional), `.cal-dots`
  (opcional, só aparece na compacta) e o nome completo em `.visually-hidden` ("quarta, 21 de
  outubro: saídas R$ 212,40; vencimento"). Passos 1 e 2 levam também `heat-low` e
  `--heat-edge`. Hoje: `aria-current="date"`, anel em `--aurora` em volta do número (4,72:1 Dia,
  7,07:1 Noite contra a superfície do círculo) e "hoje" no nome. Dia escolhido: `aria-pressed="true"`
  (contorno do acento). Dia de outro mês: `heat-cell--out` (tracejado e esmaecido). Dia que não
  chegou: sem `--heat`. Os modos B, C e D da V1a continuam locais na tela do calendário.

**O que foi escolhido de cada tela, e por quê**

| Bloco | Base | Mudanças |
|---|---|---|
| Manchete | `hoje.html` (BEM completo, tamanhos da N1) | rótulo em step--1 (N1: "linha pequena"; o Hoje usava step-0); `<em>` em Aurora vindo de Semana e do calendário; números do `__sub` com `.tabular-nums` no elemento |
| Palco | `.hero` do Hoje (arte, bruma, alturas 260/320/360/420) + `.stage` de Semana e Metas (moldura com padding, sangria no celular) | o horizonte (`.sky-horizon`) fica no Hoje; `.stage__tag` vem das etiquetas de Metas/detalhe |
| Próximo passo | `.next-step` do Hoje (quebra sozinho, botão cheio no celular) | filete em `--fg` como manda a N1 P3 (o Mês usava o acento); sem a borda de 1 px (a superfície e o filete bastam); capa em `__media` vinda de Metas/detalhe; `--stacked` no lugar de `--decisions` |
| Capa | placa da invariante 15 (`.room-door__cover`, `.media__cover` do Hoje) | Metas pintava capas com primitivos (`--eucalipto-700`, `--barro-600`…), o que fere §4; nome `.room-cover` porque `.cover` já é a capa do almanaque no Ano |
| Célula de calor | `.d` de `mes-calendario.html` (variante A) | hoje com anel em Aurora no lugar do número em `--aurora-soft` com `--floresta-900` (primitivo direto); grade compacta por contêiner no lugar do `@media`; substitui o `.cal-mini` do kit |

**Adoção** (para a onda de correção; o kit atual não muda nenhuma tela existente: conferido por
comparação de pixels, antes e depois, das telas de `docs/design/drafts/` que linkam o kit, a 1440 e 390 px e na Noite a 1440; as únicas diferenças restantes eram ruído de captura ou edições de outros workers feitas no meio do caminho)

| Telas | Hoje no rascunho | Troca por |
|---|---|---|
| `hoje`, `hoje-encerramento`, `hoje-captura-celular` | `.page`, `.headline__*`, `.kicker-long/short`, `.hero`, `.hero__art`, `.hero__mist`, `.next-step` e `--decisions` locais | blocos do kit; `.hero` → `.stage__frame--art` + `.stage__art` + `.stage__mist`; `.kicker-*` → `.headline__long/short`; `--decisions` → `--stacked`; `.media__cover` → `.room-cover--plate` |
| `semana`, `metas`, `metas-detalhe` | `.screen`, `.lede`, `h1.headline`, `.headline-sub`, `.stage` como cartão, `.next` com sombra, `.cover--livro/jogo/filme` e `.cover--b…e` | `.page`; `.headline` + `__kicker` (no lugar de `.lede`) + `h1.headline__title` + `__sub`; `.stage` + `.stage__frame` (a `.scene` vira `stage__frame--art`); `.next-step`; `.room-cover` com imagem ou `--plate` |
| `mes-calendario`, `mes-fechamento`, `mes-importacao` | `.d2`, `.d2-head`, `.eyebrow`, `h1` solto, `.next-step` com filete no acento, célula `.d` | `.page`, `.headline`, `.next-step` (filete em `--fg`), `.heat-grid` + `.heat-cell` na variante A |
| `ano`, `ano-prateleira`, `salas`, `modo-volta` | `.page` e `.headline` próprios (fora do escopo da K2) | conferir na mesma onda; a `.cover` do Ano continua sendo a capa do almanaque |

### 5.3 Interação: dica, folha, aviso com desfazer, contagem, destaque cruzado

Base: decisão de direção §11 ("todo número agregado, rótulo cortado e marca de gráfico tem detalhe
no hover **e** no foco; toque abre o detalhe numa folha; ações dão retorno curto com desfazer") e o
padrão da X1 (`docs/brainstorm/03-interacoes.md` §6, protótipos em `docs/design/interacoes/`). Esta
seção é da K3 (iteração 3, 24/10/2026). O CSS está no `ui-kit.css` (bloco `Interação`), o
comportamento em `ui-kit.js`; o `_padrao.css`/`_padrao.js` da X1 ficam como protótipo histórico.

**Regras**

1. **Hover e foco são o mesmo evento.** O que o hover mostra, o `:focus-visible` mostra, com o mesmo
   conteúdo e no mesmo lugar. Toque não tem hover: abre a folha. Enter (ou Espaço) no gatilho também
   abre a folha (`data-tip-sheet`). Gatilho sem folha mostra a dica no toque (o kit faz isso desde a
   F3a; tocar e não ver nada era o defeito da revisão 09-b I6). Mesmo assim, todo `.tip-trigger` deve
   ter `data-tip-sheet` ou `data-sheet` (§9).
2. **A dica não tem botão nem link.** Se o detalhe precisa de ação, é folha.
3. **O que continua na tela responde no lugar; o que sai ganha aviso com desfazer.** Marcar hábito,
   riscar tarefa, trocar camada, salvar campo: no lugar, sem aviso. Encerrar o dia, fechar ou reabrir
   o mês, importar, deixar tarefa de lado, pausar meta: aviso com desfazer.
4. **Nenhum texto muda de estado só por cor.** O destaque cruzado esmaece formas (opacidade 0,35),
   nunca texto; a cor da categoria nunca muda; estado fixo é `aria-pressed` + borda.
5. **Uma contagem por tela**, na abertura, em duração, contagem ou porcentagem. **Dinheiro nunca
   conta.**

| Bloco | Marcação | Regras de tempo e comportamento |
|---|---|---|
| `.tip` (dica) | criada pelo `ui-kit.js` (`#tp-tip`, `role="tooltip"`); gatilho `<button class="tip-trigger" data-tip="id-do-template">` ou `data-tip-text`, com nome inteiro em `aria-label`; conteúdo num `<template>`: `.tip__title` (ícone + nome), `<dl>` de 2 a 5 linhas, `.tip__ctx`/`.tip__hint` | hover abre depois de `--motion-fast` e fecha 150 ms depois de o ponteiro sair (dá tempo de entrar na dica, que fica aberta); clicar no gatilho cuja dica o hover abriu não a fecha (K4, H1a §7.7); foco pelo teclado abre na hora e fecha ao sair; Esc fecha sem mover o foco nem o ponteiro. Acima do gatilho, abaixo se não cabe, até 280 px; `data-tip-avoid` desvia de um elemento (o rótulo do "agora"). O gatilho ganha `aria-describedby` só enquanto a dica está aberta. Substitui o `.tooltip`, que fica só no fluxo de caixa até ele migrar |
| `dialog.sheet-dialog` + `.sheet` (folha de detalhe) | `<dialog class="sheet-dialog" aria-labelledby>` com `.sheet__handle`, `.sheet__title` (a coisa), `.sheet__ctx` (classe, horário), `.sheet__nums` (`<dl>`), `.sheet__list` (opcional), `.sheet__actions` (uma primária, uma secundária opcional, "Fechar" com `data-close`); abre por `data-sheet="id"` ou `data-tip-sheet="id"` | até 719 px sobe de baixo (`--motion-slow`), com alça; a partir de 720, diálogo central de 440 px (só opacidade). Foco no título ao abrir (`tabindex="-1"`, sem anel); Esc, clique no fundo e "Fechar" fecham; o foco volta a quem abriu (invariante 17). Nunca duas primárias, nunca formulário inteiro |
| `.toast` (aviso com desfazer) | criado por `tp.toast(html, "Desfazer", fn)`; `role="status"`; `.toast__text` e `.toast__undo` | uma linha com o resultado em números, sem exclamação. `--toast-life` (8 s) com desfazer, 5 s sem; pausa com ponteiro ou foco nele. **O desfazer sobrevive ao aviso**: `Ctrl+Z` (e, nas telas, o menu do ritual) até a próxima ação. Um aviso por vez. O foco nunca vai para o aviso; quem disparou a ação continua no lugar ou, se sumiu, o foco vai para o próximo item. **No DOM, o aviso entra logo depois de quem está com o foco** (F3a, revisão 09-a M6), então o próximo Tab chega ao "Desfazer"; só dentro do `<main>` e quando nenhum ancestral muda a referência do `position: fixed` (senão, fim do `<body>`). As telas não movem o aviso por conta própria. Depois do desfazer, "… voltou." por 3 s. Fica no canto de baixo da área de conteúdo (`--nav-start`), acima da barra inferior no celular. Nunca `--danger`: erro é inline e fica |
| `.count` (contagem) | `<span class="count" data-to="198" data-unit="hm\|pct\|int"><span aria-hidden="true">3 h 18</span><span class="visually-hidden">3 h 18</span></span>` | `--motion-reveal` (600 ms) na abertura; depois de uma ação, `--motion-slow`, do valor antigo ao novo. O valor final está no DOM desde o início; o leitor de tela não ouve a contagem. Reduzido: aparece pronto |
| `.week--reveal` (portais enchendo) | `<ol class="week week--reveal">` com `style="--i:0..6"` em cada dia | o chão sobe com `scaleY` em `--motion-reveal`, em cascata de `--motion-stagger` (40 ms); o sol de hoje (quando houver) aparece depois. É o gesto do protagonista da Semana |
| `[data-dim-group]` (destaque cruzado) | formas com `data-dim-key`; chips `<button class="cat-chip" data-dim-for aria-pressed data-dim-text>`; um `[data-dim-out]` com `aria-live="polite"` | hover ou foco num lado destaca o par no outro (borda `--fg`); o resto não texto cai para 0,35 em `--motion-fast`. Clique no chip fixa, clique de novo ou Esc solta; fixar não filtra o dado. O único texto que muda é o total da classe |
| `[data-roving]` (setas no palco) | contêiner com `[data-roving-item]`; um só `tabindex="0"`, o resto `-1`; `data-roving-cols` para grade; sem grade, quando todo item tem hora (`--s` ou `--t` no `style`), as setas seguem a hora e não o DOM (F3a, para a prévia do encaixe); o DOM também vai na ordem do tempo, para o leitor de tela | ← → item vizinho (a dica acompanha: o kit decide pela última entrada, tecla ou ponteiro, e não por `:focus-visible`, que o Chromium ainda não marcou quando o script move o foco; corrigido na K4, H1a §8.1); Home/End nas pontas; ↑ ↓ na grade. Um ponto de Tab por palco |
| `dialog.sheet-dialog[data-sheet-fill]` (folha genérica, K4) | uma `<dialog>` para muitos gatilhos (`data-tip-sheet="id"`); dentro, `.sheet__title`, `.sheet__ctx`, `.sheet__nums` e o botão `[data-sheet-primary]` | antes de abrir, recebe a dica do gatilho: título, contexto (com o chip da classe se o gatilho tem `data-cat` e a dica tem "Classe", ou `data-cat-label`), números e o texto de `data-sheet-action`. Toda folha dispara `tp:sheet-open` no `<dialog>` (com `detail.opener`) antes de abrir, para a tela completar o que é dela |
| `.count[data-count-to]` (contagem adiada, K4) | como o `.count`, com o valor em `data-count-to` no lugar de `data-to` | conta uma vez quando 40% do número entra na vista (`IntersectionObserver`); o grupo de um bloco conta junto e é um gesto só |

**Tempo e movimento** (tudo dentro de `prefers-reduced-motion: no-preference`; fora disso, o estado
final na hora):

| Token | Valor | Uso |
|---|---|---|
| `--motion-fast` | 150 ms | dica abrir e fechar; destaque cruzado; chevron do recolhido |
| `--motion-base` | 200 ms | aviso entrar e sair; folha no desktop |
| `--motion-slow` | 320 ms | folha subir no celular; recontagem depois de ação |
| `--motion-reveal` | 600 ms | contagem de abertura; portais enchendo; caminho do Ano |
| `--motion-stagger` | 40 ms | cascata entre irmãos, no máximo 7 itens |
| `--toast-life` | 8000 ms (5000 sem desfazer, no JS) | vida do aviso |

**Teclado.** Tab segue a ordem visual (manchete, palco, próximo passo, apoio); ← → no palco; Enter ou
Espaço abre a folha (no chip, fixa o destaque); Esc fecha dica, folha ou destaque fixo, nessa ordem;
`Ctrl+Z` desfaz fora de campo de texto; `[` alterna a barra lateral e `1` a `4` vão para Hoje,
Semana, Mês e Ano (§5.1). Atalhos de uma tecla (`[` e `1`–`4` agora; `N` e `?` propostos pela X1,
sem decisão) só fora de campo de texto, sem modificador, e **desligáveis** em Ajustes › Aparência (WCAG 2.1.4; no kit,
`data-keys-toggle` grava `:root[data-keys="off"]`).

**Leitor de tela.** O gatilho tem o nome completo ("Caminhada, 9h às 9h45, Saúde"); a dica é
descrição, nunca o único lugar do dado. Palco com muitos itens tem resumo antes ("4 compromissos, 1
fora da janela") e a lista ou tabela depois. Aviso em `role="status"`. Destaque cruzado anuncia só
o total. A contagem é invisível para o leitor.

**Onde está a marcação** (`ui-kit.html`, seção "Interação", comentário `INTERAÇÃO`):

| Peça | Linhas |
|---|---|
| Gatilhos de dica e templates | 624–629 |
| Folhas (`sheet-saidas`, `sheet-almoco`) | 637–668 |
| Lista com "Deixar de lado" (o JS do espécime está no fim do arquivo) | 673–677 |
| Contagem e `.week--reveal` | 680–696 |
| Destaque cruzado (`.class-bar` + chips + templates) | 697–726 |
| Tabela de teclado | 727–744 |

### 5.4 Céu vivo: o horizonte em camadas do Hoje

Base: decisão de direção §11 (nota "Céu vivo") e a pesquisa W1 (`docs/research/10-ceu-vivo.md`,
protótipo `docs/design/ceu-vivo/hoje-ceu-vivo.html`). O céu é calculado, não escolhido: a cor vem da
altura do sol, que o app calcula no aparelho pela cidade de Ajustes › Horários (sem API; no produto,
SunCalc 2.x, BSD-2). Clima opcional pela Open-Meteo, só com a cidade, com cache; sem clima ou sem
rede, o céu fica só com a hora.

**Arquivos.** Tokens no `tokens.css`, bloco `Céu vivo` (paradas `--ceu-parada-*`; cores por fase
`--ceu-<fase>-alto|meio|baixo|veu|veu-p|brilho|brilho-p` para noite, hora azul, aurora, dourada, dia
e as fases da tarde; paisagem `--colina-longe|meio|perto`, `--caminho`; clima
`--clima-<nublado|chuva|neblina>-dessatura|escurece`, `--nevoa`; tintas da linha
`--chao-tinta-clara|escura`; astro `--ceu-sol-baixo|alto`, `--ceu-lua`, `--ceu-estrela`,
`--ceu-nuvem-clara|chuva`; `--ceu-tema-escurece`). Cálculo em `ceu.js` (sol pela NOAA, lua de baixa
precisão, mistura em OKLab, escolha da tinta). Bloco e comportamento: `.live-sky` no `ui-kit.css` e
no `ui-kit.js`. O `ceu-tokens.css` e o `ceu.js` da W1 ficam como protótipo; o protótipo ainda os
carrega, com os mesmos valores.

**Camadas** (de trás para a frente, todas dentro de `.stage__frame.stage__frame--art.live-sky`):

| Camada | Peças | O que faz |
|---|---|---|
| 1. Ar | `.live-sky__air`, `.live-sky__stars` | gradiente de três paradas pela altura do sol, interpolado em OKLab entre duas fases vizinhas; halo do sol forte só perto do horizonte; estrelas só à noite com céu limpo |
| 2. Astro | `.live-sky__arc`, `.live-sky__sun`, `.live-sky__plumb`, `.live-sky__moon` | o sol é o "agora": sobe pela altura real na coluna da hora atual, com o arco do dia pontilhado e o prumo até a linha. A lua tem altura e fase reais (`Ceu.moon`, erro de cerca de 1°), aparece com o sol abaixo de 6° |
| 3. Paisagem | `.live-sky__land` (`__far`, `__mid`, `__path`, `__near`), `.live-sky__ground` | colinas e caminho com as tintas da ilustração v2, tingidas pelo véu da hora; o chão é a colina mais perto e acompanha o céu: claro de dia (`--colina-perto-dia`, em mistura OKLab entre `--ceu-chao-claro-de` e `--ceu-chao-claro-ate` graus de sol, 2° e 12°), escuro no crepúsculo e à noite. Antes da K4 ficava escuro também de manhã |
| 4. Clima | `.live-sky__weather--clouds\|overcast\|rain\|fog`, por `data-clima` | tira cor (dessatura) e luz (escurece) do céu e das colinas; neblina clareia. **Parado**: o protótipo da W1 animava nuvem e chuva em loop, o que a §8 não permite |
| 5. Linha do dia | `.live-sky__day` (`role="group"`, `data-roving`) com `__out`, `__past`, `__block`, `__asleep`, `__line`, `__end--wake\|bed`, `__tick--rise\|set`, `__now`, `__now-label` | blocos em **pastel** com filete de 2 px na cor cheia da classe, contorno na tinta do chão, ícone e nome em `--fg`; cada bloco é gatilho de dica (e de folha). No DOM e nas setas: acordar, blocos pela hora, dormir. A partir de 1024 px o nome do bloco estreito fica numa faixa acima dele (ver "Como se reorganiza"). No destaque cruzado o bloco esmaece o fundo, o contorno e o ícone, nunca o nome. A tinta (`--sky-ink`) é a de maior contraste com o chão do momento. Rótulo do "agora" em `.stage__tag` com `--aurora-text` |

**Pontas de sono** (K4, vindo da H1a): `--wake` e `--bed` (horas; dormir depois da meia-noite passa de
24, como 24,5) no `.live-sky`; duas `<button class="live-sky__end live-sky__end--wake|bed tip-trigger"
style="--t:…">` com ícone (`i-acordar`, `i-lua`) e rótulo; `.live-sky__asleep` e
`.live-sky__asleep--end` desenham o pontilhado. A escala (`--h0`, `--hours`) precisa cobrir o dormir
(o Hoje usa 05–01, `--hours:20`). O rótulo escrito da ponta só aparece a partir de 1400 px; quando
o rótulo do nascer ou do pôr encosta na ponta, o do sol fica só com o tique (o script do kit mede).
O rótulo do "agora" vira para a esquerda quando não cabe à direita, também medido pelo kit.

**Atributos.** `data-lat`, `data-lng`, `data-utc-offset` (minutos), `data-date`, `data-time` (sem
ele, o relógio, recalculado a cada minuto; não é animação), `data-clima`, `data-city`; `--h0` e
`--hours` (escala do dia) no `<section class="stage">`, para valerem também na régua
`.live-sky__scale`; `--win-start`/`--win-end` (janela pessoal). O nome do céu
(`.live-sky__scene`, `role="img"`) é escrito pelo script: hora, cidade, fase, altura do sol, clima,
lua e nascer/pôr. Selo de clima ao lado da data: `.weather-chip` (ícone `i-clima-*` + texto, contorno
`--border-strong`).

**Contraste** (medido no navegador, 24/10/2026, São Paulo, das 05:00 às 23:00 de 5 em 5 min, nos
quatro climas, refeito pela K4 com o chão claro de dia): tinta da linha × chão, pior caso **5,70:1
no Dia (17:55, céu limpo) e 5,70:1 na Noite (06:10, chuva)**, nas passagens do claro para o escuro,
onde vale o piso `--ceu-chao-contraste-min` (5,7): se nenhuma das duas tintas dá o piso, o `ceu.js`
afasta o chão da tinta escolhida até dar. Às 08:40 de céu limpo: 6,65:1 no Dia e 5,90:1 na Noite,
tinta escura sobre chão claro. Antes da K4: 5,67 e 6,92. O trecho "já passou" (chão + 12% da
tinta) fica em 4,36:1 no pior caso (Dia e Noite, chuva); mínimo 3:1. O rótulo de nascer e pôr só aparece quando a tinta passa 4,5:1. Texto do bloco
(`--fg`) sobre o pastel: 7,65 a 9,40:1 no Dia e 6,04 a 8,22:1 na Noite, com os pastéis nivelados da
F3a (§11; antes, 4,81 a 10,57:1). O anel de foco dos blocos usa `--sky-ink`
(exceção registrada da invariante 9): o acento não passa 3:1 sobre o chão escuro.

**Como se reorganiza:** altura do palco do kit (260/320/360/420); blocos de 36 px a 390, 52 até
1399, 56 até 1799, 64 a 1920; abaixo de 48 px de largura útil o bloco mostra só o ícone, abaixo de
14 px, nada (o nome está no `aria-label` e na "Agenda em lista"); a 390 a régua mostra 05·09·13·17·21
e os rótulos de nascer e pôr somem (fica o tique). **Nome de fora (F3a, revisão 09-a I3):** a partir
de 1024 px, o bloco com menos de 160 px úteis leva o nome numa faixa de 20 px logo acima
(`--label-h`; o chão sobe a mesma altura, então o nome fica sempre sobre o chão e vale o piso de
5,7:1 da tinta; medido 6,65 Dia e 5,90 Noite às 08:40, 13,89 às 22:10). O `ui-kit.js` arruma a faixa
da esquerda para a direita: se dois nomes se encostam, o anterior é cortado com reticências até
caber (se sobram 56 px) ou o de depois some (`data-label-off`); o que passa da borda direita alinha
pelo fim do bloco ou é cortado; o que cruza a linha do "agora" para antes dela quando sobram 48 px.
O rótulo do "agora" sobe acima da faixa. Refaz no `resize` e quando blocos mudam (prévia do encaixe).

**Onde está a marcação** (`ui-kit.html`, seção "Hoje: o céu vivo", comentário `CÉU VIVO`):

| Peça | Linhas |
|---|---|
| Manchete com o selo de clima | 849–851 |
| Palco com as cinco camadas (`<section class="stage">` inteiro) | 852–908 |
| Régua, "Agenda em lista" e "Céu de hoje" (dentro do palco) | 903–907 |
| Templates das dicas dos blocos, das pontas de sono e a folha genérica `kit-sheet-item` | 909–914 |
| Controles só do espécime (hora e clima) | 915–929 |

### 5.5 Pendências de kit apontadas pelas telas (F1a, F1b, F1c, F1d)

| Pedido | Origem | O que mudou no kit |
|---|---|---|
| `.page` encolhia dentro do `.app-shell` | F1c 8.4, F1b | `.page { width: 100% }`; as telas podem tirar o `main.page { width: 100% }` local |
| Vão entre a capa e o texto no `.next-step` com `__media` a 1440 | F1c 8.4 | `.next-step__media + .next-step__body { margin-inline-end: auto }` (a sobra vai para antes do botão); a partir de 1800 volta a 0, para o botão ficar junto do texto. Medido em `metas-detalhe.html`: 32 px (o `gap`) a 1440 e a 1920 |
| `<a class="button">` sublinhado | F1a 10.1, F1c M1, F1d | `.button { text-decoration: none }` |
| `summary` de 19 px e sem chevron | F1a M11, F1d I10/I11 | `.table-view > summary` e `.fold > summary` com `min-height: var(--target-min)` e chevron que gira ao abrir (CSS no `.table-view`; ícone `i-chevron` em `.fold__chevron`) |
| Segmentado de links (visões do Ano; Calendário · Fechamento · Importação) | F1d M6 | `.segmented--nav`: `<nav>` com `<a class="segmented__option" aria-current="page">`; até 719 px, linha de opções iguais com ícone sobre o nome |
| Botões escondidos aparecendo (`display` do componente vencia o `[hidden]`) | F1b | `[hidden] { display: none !important }` na base |
| `.skip-link` de 40 px no celular | F1d, F1a | `min-height: var(--target-min)` |
| Grade das listas Metas/Hábitos (ícone + nome + pílula) | F1d | **não entrou**: aparece em Ano e Prateleira, que a F1d está mexendo agora; vira bloco quando a terceira tela usar |
| Token `--on-plate` (texto na placa) | D2d | **não entra**: pela invariante 15 a placa não leva texto, o título vai ao lado |
| `--horizon-busy-edge` da Noite sobre imagem | D2a §8 | **não entra**: o céu vivo troca a imagem por camadas calculadas e a borda dos blocos é a tinta do chão (§5.4) |

Conferido depois das mudanças (24/10/2026, Chromium do Playwright): as 13 telas de
`docs/design/drafts/` que linkam o kit, a 390 e a 1440, sem erro de console e sem rolagem
horizontal; o `<main>` passou a ter 1180 px a 1440 em todas.

### 5.6 Apoio e ajustes: blocos que as telas v3 repetiam (K4)

Regra da §5: padrão que aparece em duas telas vira bloco antes da terceira. A K4 juntou o que as
telas v3 copiavam igual, ou o que as críticas v3 pediram ao kit, e trocou nas telas o CSS local pelo
do kit. Espécime: seção "Apoio e ajustes" do `ui-kit.html` (comentário `APOIO E AJUSTES`); CSS no
`ui-kit.css`, bloco `Apoio e ajustes (K4)`, e nos blocos de origem (céu vivo, Semana, hábito,
destaque cruzado).

| Bloco | Origem | Marcação | Regras |
|---|---|---|---|
| `.support`, `__wide` | Ano, Prateleira, Salas, Volta (iguais) | `<div class="support">` com `<section>`s; `support__wide` ocupa a linha | grade `auto-fit` de 280 px; uma coluna até 719 px; `h2` em step-1. A tela pode trocar só as colunas (o Hoje usa 5fr 4fr 4fr) |
| `.section-head` | as mesmas e Ajustes | `<div class="section-head"><h2>…</h2><p>…</p><a>…</a></div>` | filete `--fg` embaixo; link com alvo cheio |
| `.plain-list` | as mesmas | `<ul class="plain-list"><li><div><span>ícone + nome</span>valor ou pílula</div>…</li>` | ícone separado do nome (B5 M12); pílula não encolhe |
| `.state` (`--open`, `--attention`) | as mesmas | `<span class="state"><svg class="icon">…</svg>texto</span>` | estado em linha quando a pílula pesa; cor só no ícone (invariante 5) |
| `.legend`, `.mode-note`, `.footnote`, `.small`, `.nowrap`, `.link-target`, `.table-scroll` | as mesmas, Semana, Metas, Calendário, Ajustes | — | legenda some no celular (a lista em texto do palco faz o papel) |
| `.table-view table` | `.tv` local em Semana, Metas, detalhe e Calendário; tabela das quatro do Ano | `<details class="table-view"><summary>Ver em tabela</summary><table>…` | uma aparência só: filete por linha, cabeçalho em `--fg-muted`, números tabulares, `.num` à direita |
| `.num-trigger` | `.num-trigger` (H1d), `.headline__num` e botões de valor (H1a), `.tip-num` (H1c), números da manchete de Ajustes | `<button class="num-trigger tip-trigger">` ou `<b class="num-trigger tip-trigger" tabindex="0">` | sublinhado pontilhado em `--border-strong` que escurece no hover; no botão, sem casca; num `<b>`, o peso fica. Alvo pela linha de texto (WCAG 2.5.8, exceção em linha); onde o número fica sozinho, a tela dá a altura de 44 px (Ajustes, Volta) |
| `.room-dot` | Hoje, Captura, detalhe da meta | `<span class="room-dot" data-room="reading-room">` | ponto de 8 px na cor da sala, sempre ao lado do nome escrito (invariante 4) |
| `.habit--chip`, `.habit--paused` | Hoje, Encerramento, Captura | dentro de `.habit-list` (que é contêiner) | ver tabela da §5 |
| `.switch` | Ajustes (5 usos) | `<button class="switch" aria-pressed aria-labelledby="título-do-ajuste"><span class="switch__track"></span><span class="switch__on">Ligado</span><span class="switch__off">Desligado</span></button>` | invariante 9: botão, nunca checkbox estilizado; o texto repete o estado; trilho de 40 × 24 px; a bolinha anda em `--motion-fast` |
| `.notice` (`--attention`) | Ajustes | `<p class="notice"><svg class="icon">…</svg><span>…</span></p>` | aviso que fica na tela; borda esquerda de 4 px e ícone na cor do status, texto em `--fg`; não é o `.toast` nem o `.field__error` |
| `.facts` | Ajustes | `<dl class="facts"><dt>…</dt><dd>…</dd></dl>` | dois lados; uma coluna abaixo de 480 px de contêiner; para números de folha, `.sheet__nums` |
| `.setting` (`__text`, `__title`, `__control`, `--stack`) | Ajustes | `<div class="setting"><div class="setting__text"><span class="setting__title" id>…</span><p>…</p></div><div class="setting__control">…</div></div>` | o grupo em volta é `container-type: inline-size`; empilha abaixo de 600 px; `:root[data-density="compact"]` aperta (`--pad`) |
| `.dim-row` | Metas (linha da meta), Hoje ("Agenda em lista") | `<li class="dim-row" data-dim-for="…">` | o par em evidência ganha filete de 2 px em `--fg` à esquerda, não a caixa dos chips (H1c pedido 2) |
| `.week__fill`, `--week-window-max`, `--week-delay` | Semana | `<svg class="week__fill …">` dentro do `.week__window` | o filho pintado toma o lugar do chão liso e é ele que enche no `.week--reveal` (H1c pedido 1) |
| Pontas de sono, folha genérica, contagem adiada, rótulo do "agora" medido, dica com setas | Hoje (H1a §8.1–8.4), Ano e Prateleira (H1d) | §5.3 e §5.4 | o JS das telas para isso saiu |

Ficaram nas telas, de propósito: o que é de uma tela só ou de um ritual só (o mapa das conexões e as
integrações de Ajustes; a prévia do encaixe, o modo de demonstração e as listas do Hoje; os blocos do
Mês; a prateleira; as portas de Salas) e ajustes de layout sobre blocos do kit (colunas do `.support`
no Hoje, altura do gatilho de número em Ajustes e no Volta). Lista em §10.

## 6. Texto (copy)

Segue `docs/brand/02-voz-e-tom.md`. Em resumo: pt-BR, sentence case, sem exclamação, sem emoji,
sem culpa. Números e datas no padrão brasileiro (R$ 1.234,56; 24/10; "3 h 20"). Vazio diz o que
é a tela e como começar; erro diz o que houve, o que foi salvo e o que tentar. "Atrás do ritmo",
nunca "atrasado"; "passou do limite", nunca "estourou".

## 7. Dados e gráficos

Gráfico só quando o número sozinho não basta. Um eixo. Gráfico por categoria usa `--cat-*` da
própria categoria (a cor segue a categoria) e mostra no máximo 6; o resto vira "Outros" em
`--border-strong`. Grade `--data-grid`, zero
`--data-zero`, rótulos `--fg-muted` tabulares. Colunas finas, topo de 4 px, base reta. Série
única em `--data-1` (não no acento). Entradas `--data-in` lisa, saídas `--data-out` hachurada.
Legenda sempre (2+ séries), rótulo direto seletivo, dica no hover e no foco, tabela equivalente.
Abaixo de 704 px o SVG rola no próprio contêiner.

## 8. Movimento

`--motion-fast` para hover, dica e destaque; `--motion-base` para trocas pequenas e o aviso;
`--motion-slow` para painel, folha no celular e troca de mês; `--motion-reveal` para a contagem de
abertura e os portais enchendo (com `--motion-stagger` entre irmãos); `--motion-shimmer` só no
esqueleto. Um movimento ambiente por tela: no Hoje, o sol do "agora" aparecendo. O céu vivo muda de
cor uma vez por minuto (estado, não animação); nuvem e chuva ficam paradas. Nada em loop além do
carregamento. Tabela completa na §5.3.

## 9. Checklist antes de dar uma tela por pronta

- [ ] Renderizada e conferida nos **dois** temas (Dia e `?theme=dark`) e a **390 px**; sem `?theme`
      com o sistema no escuro, a tela abre na Noite e o botão "Noite" aparece pressionado
- [ ] Casca copiada do kit (§5.1): `.app-nav` no desktop, `.area-strip` (com Ajustes no fim) e
      `.bottom-nav` no celular, `aria-current` certo, nenhum `href="#"`, nenhum alternador de tema
      próprio
- [ ] No celular: alvos de 44 px, barra inferior, diálogo como folha, nada rolando na horizontal
- [ ] Nenhum valor cru: só `var(--token)`
- [ ] Narrativa do kit (§5.2): `.headline` com o único `h1`, um `.stage`, um `.next-step` com o único
      primário, nessa ordem no DOM; primeira tela dentro do orçamento de palavras da N1 (45 no
      desktop, 35 no celular, 100 na tela inteira, contando só texto corrido)
- [ ] Um primário, um acento, um elemento-assinatura
- [ ] Dinheiro com sinal, ícone e texto; nenhum verde/vermelho para entrada/saída
- [ ] Todo status com ícone + texto + cor (cor via ícone, borda e wash)
- [ ] Toda cor de categoria com ícone e nome; Aurora só como marca (nunca controle ou link)
- [ ] Nenhum texto sobre passo de calor; passos 1 e 2 sem número com `.heat-low`
- [ ] Cor de sala só na borda ou no ponto, com o nome escrito
- [ ] Capa por `.room-cover`: imagem ou placa (`--plate`), nunca capa pintada nem imagem quebrada
- [ ] Par de cor novo medido e registrado (4,5:1 texto, 3:1 não texto)
- [ ] Navegável 100% por teclado, ordem de foco = ordem visual, anel visível
- [ ] Folha e diálogo devolvem o foco a quem abriu (ou ao próximo item); nunca ao `<body>`
- [ ] Cada input com `<label>`; erro com o que houve e o que fazer
- [ ] Estados de carregando, vazio e erro existem
- [ ] Toda animação dentro de `prefers-reduced-motion: no-preference`
- [ ] Interação (§5.3): todo número agregado, rótulo cortado e marca de gráfico tem dica no hover
      **e** no foco; no toque (e com Enter) abre a folha; nenhuma dica com botão ou link
- [ ] Nenhum `.tip-trigger` sem `data-tip-sheet` ou `data-sheet` (09-b I6; o kit mostra a dica no
      toque como rede de segurança, mas o detalhe com ação é folha)
- [ ] Ação que tira algo da tela tem aviso com desfazer (e `Ctrl+Z`); ação no lugar responde no lugar
- [ ] No máximo uma contagem na abertura; dinheiro nunca conta
- [ ] Forma preenchida por categoria em pastel, com filete na cor cheia e vão de 2 px (invariante 22)
- [ ] Casca com o botão da barra, o "Menu" e o `<script>` do `<head>` que lê a escolha lembrada
      (§5.1); conferida com a barra completa, em trilho, oculta e à direita
- [ ] Conteúdo largo (tabela, gráfico, horizonte) rola no próprio contêiner; o `body` nunca rola
      na horizontal (conferir a 320, 375, 768, 1024 e 1440 px; 320 = zoom de 400% em 1280, WCAG 1.4.10)
- [ ] Sem emoji como ícone: SVG com `aria-hidden="true" focusable="false"`
- [ ] Sem fonte, CSS ou imagem remota
- [ ] Nenhuma regra local repetindo bloco do kit (§5, §5.6); o que é local é da tela ou é layout

## 10. Consolidação K4 (iteração 3, 24/10/2026)

Brief `docs/orquestracao/briefs/k4-consolidacao-final.md`. Base: decisão de direção §11 e as cinco
críticas v3 (`docs/design/drafts/critica-*-v3.md`), em especial as pendências de kit. Só design
system, ícones e mockups estáticos; nada de código de produto, sem commits.

**Resumo.** O kit absorveu o que as telas v3 repetiam ou pediram, e as telas trocaram o CSS e o JS
locais pelo do kit; o tema segue o sistema quando a pessoa não escolheu; Ajustes ficou ligado em
todas as telas, também no celular; o chão do céu clareia de dia com a linha do dia acima de 5,7:1;
25 ícones viraram arquivo; todas as telas e os espécimes foram recapturados. Conferido em 160
combinações (16 páginas × 5 larguras × sistema claro e escuro): zero erro de console, requisição
externa, rolagem horizontal, `<use>` sem símbolo ou link quebrado.

### 10.1 O que foi feito, item por item

| Item do brief | Como ficou |
|---|---|
| 1. Promover ao kit | `.switch`, `.notice`, `.facts`, `.setting` (S1) e, das outras críticas e das repetições: apoio (`.support`, `.section-head`, `.plain-list`, `.state`, `.legend`, `.mode-note`, `.footnote` e utilitários), `.num-trigger`, `.table-view table`, `.room-dot`, `.habit--chip`, `.dim-row` (H1c 2), `.week__fill` (H1c 1), pontas de sono (H1a 8.3), folha genérica e `tp:sheet-open` (H1a 8.4, H1d), contagem adiada (H1d), `button.weather-chip`, o total do destaque no pé do palco e as listas do `.stage__foot`. Documentados na §5 e na §5.6; espécime na seção "Apoio e ajustes" do kit. Nas 14 telas saiu o CSS local igual ao do kit (inventário por script: nenhuma regra local que só use classes do kit repete um bloco; o que sobrou é layout ou estado da tela, lista em 10.3) |
| 2. Tema pelo sistema | bloco `@media (prefers-color-scheme: dark) { :root:not([data-theme]) { … } }` no `tokens.css`, cópia exata dos dois blocos da Noite (conferida por script: 84 linhas iguais). O `<head>` das telas aplica `?theme=dark\|light` ou `tp.theme`; sem escolha, não põe `data-theme`. O botão "Noite" (`data-theme-toggle`), o grupo de Ajustes (`data-theme-set`) e os links passaram para o `ui-kit.js`; os 14 alternadores locais saíram. `?theme=dark` continua abrindo a Noite. Invariante 6 reescrita |
| 3. Ícones | 25 arquivos novos em `assets/icons/` (os 9 da S1, `acordar` e `clima-sem` da H1a, os do céu e da casca que só o kit tinha, e PC, fila, curso, série, encerrado), copiados do desenho das telas, sem redesenho; catálogo com a seção `#k4` e `catalogo.png` novo; `07-iconografia.md` §11; os 16 que faltavam no sprite do kit entraram nele |
| 4. Link de Ajustes | barra lateral de todas as telas e do kit apontando para `ajustes.html`; no celular, quinto item da `.area-strip` ("Áreas e ajustes", ícone sobre o nome, 44 px, conferido a 390 e 375). Links entre telas: todos os `href` relativos existem e todas as âncoras têm alvo |
| 5. Recaptura | os 113 PNG de `docs/design/drafts/` (6 variantes, `-detalhe` e os estados extras de cada crítica), com o mesmo nome, largura e recorte; os 21 espécimes do kit (os de página inteira em faixas costuradas) e três novos: `specimen-apoio.png`, `specimen-ceu-0840.png`, `specimen-sistema-escuro.png`; `assets/icons/catalogo.png` |
| 6. Chão do céu de dia | ajustado, não justificado: o teste com chão claro mostrou os blocos em pastel ainda desenhados pelo contorno na tinta do chão e pelo filete na cor cheia (invariante 22), e o palco deixa de ser a área mais escura da tela, que era a ressalva da W1. Tokens `--colina-perto-dia`, `--ceu-chao-claro-de`/`-ate` e `--ceu-chao-contraste-min`; o `ceu.js` mistura o chão pela altura do sol e garante o piso. Pior caso medido 5,70:1 (era 5,67 no Dia e 6,92 na Noite) |
| 7. `ui-kit.js` e pendências das críticas | dica com setas corrigida (o kit decide pela última entrada, tecla ou ponteiro); clique com a dica aberta não a fecha mais; rótulo do "agora" vira pela medida; choque das pontas de sono com nascer e pôr no kit; recálculo do céu no `resize`; as telas perderam os contornos locais |
| 8. Pendências de propósito | 10.3 |

### 10.2 Conferência

Chromium 1243 do cache do Playwright (`playwright-core` 1.63 do cache do npx), servidor que já
estava no ar em `127.0.0.1:8798` servindo este checkout (conferido por hash), movimento reduzido nas
capturas (o PNG mostra o estado final; `semana-entrada.png` é o único com movimento, aos 520 ms).

| Conferência | Resultado |
|---|---|
| 14 telas, `ui-kit.html` e catálogo × 1920, 1440, 1024, 768, 390 × sistema claro e escuro | 160 combinações: 0 erro ou aviso de console, 0 exceção, 0 requisição fora de 127.0.0.1, 0 resposta ≥ 400, `scrollWidth` = janela, 0 `<use>` sem símbolo, 0 âncora sem alvo, 0 link quebrado; Ajustes com `href` e visível em todas; o tema segue o sistema em todas |
| Comportamento (21 verificações) | sistema escuro abre na Noite com "Noite" pressionado; clicar leva ao Dia escolhido, lembrado na tela seguinte e levado nos links; Automático em Ajustes volta ao sistema e acompanha a troca do Windows; `?theme=dark` num sistema claro abre a Noite; setas movem o foco com a dica junto; clique não fecha a dica do hover; Enter abre a folha genérica com título, chip da classe, 4 números e "Abrir na agenda", foco no título, Esc devolve o foco; contagem adiada do Ano termina em 19, 2, 9, 33; Ajustes na faixa com 44 px em quatro telas (`aria-current` em Ajustes); rótulo do "agora" dentro do palco a 390 |
| Contraste novo | linha do dia × chão: pior caso 5,70:1 nos dois temas (piso 5,7); "já passou" 4,36:1. Interruptor (não texto, 3:1): bolinha desligada `--fg-muted` × `--surface-3` 4,72 Dia / 6,29 Noite; contorno desligado `--border-strong` × `--surface` 4,36 / 3,83; bolinha ligada `--on-accent` × `--accent` 6,32 / 8,11. Aviso em linha: texto `--fg` × `--surface-2` 10,62 / 12,32; filete de atenção × `--surface` 5,86 / 7,61. Esses pares ainda não estão na tabela de `03-identidade-visual.md` §3.8 (arquivo fora da K4) |
| Ícones | 102 SVG passam no parse XML e nos atributos da família (24 × 24, sem preenchimento, `currentColor`, traço 2, pontas redondas, `<title>`) |

Recortes que mudaram de tamanho: `metas-dica`, `metas-aviso`, `metas-detalhe-detalhe` e
`semana-detalhe` eram recortes de 1208 px e agora são a janela de 1440 × 900; `semana-entrada` é o
palco inteiro (1116 × 417). O resto manteve largura e altura, menos o Encerramento (16 px mais alto
na página inteira) e a Semana a 390 e 768 (27 px), que não reduzi a zero.

Temporários: scripts, cópias de segurança e recortes ficaram na pasta temporária da sessão, fora
do repositório; nenhum servidor, navegador, contêiner ou dependência ficou de pé ou foi instalado.

### 10.3 Pendente de propósito

| Pendência | Por que ficou | Quem decide |
|---|---|---|
| CSS repetido dentro de um mesmo ritual: Hoje, Encerramento e Captura (`.row`, `.task`, `.goal-line`, `.media`, `.support__block`, `.demo__*`, a prévia do encaixe); Calendário, Fechamento e Importação (`.month-tabs`, `.month-banner`, `.dia__*`, `.ritual-menu`, `.money`, `.icon-file`) | no app cada trio é um componente do ritual (os estados de uma rota); no protótipo os HTML são cópias. Levar para o kit inflaria o kit com peças de uma tela só | frontend |
| Regras locais sobre classes do kit que são layout ou estado da tela: colunas do `.support` no Hoje, alvo de 44 px do `.num-trigger` em Ajustes e no Volta, `.heat-cell` isolada no Calendário, `.sheet__cats` com altura no Ano, aparições do sol e da lua, giro do "Sincronizando" | não repetem bloco; mudam o que é da tela | — |
| Prévia com troca de estado no lugar (`data-when="now\|adj"` em Metas; `.is-preview` no Hoje) | duas formas diferentes do mesmo gesto; padronizar quando o produto definir o encaixe e o ajuste (H1c pedido 3) | coordenador |
| Percurso pequeno como gatilho (`.mini`) e bandeira de acontecimento do Ano | `.mini` tem sentidos diferentes em Metas e no Ano; a bandeira só aparece no Ano (H1c 4, H1d) | quando a segunda tela usar |
| Alvo de toque dos blocos do céu a 390 (14 a 37 px de largura) | aumentar a área por `::before` faz blocos vizinhos se cobrirem; o caminho equivalente é "Agenda em lista" e as setas (H1a 8.5) | frontend, com teste em aparelho |
| Pares de contraste da K4 na tabela §3.8 de `03-identidade-visual.md` | arquivo fora da K4; os números estão em 10.2 | coordenador |
| Dados que as telas inventaram para `dados-do-dia.md` (S1, H1a §4, H1c §5, H1d) | arquivo fora da K4 | coordenador |
| Decisões das críticas: clima e hora do IPVA no Encerramento, escala 05–01, modo de demonstração no app, colina do Ano neutra ou por classe, linha de acontecimentos no celular | decididas em 25/10 (`docs/plan/06-decisoes-pendentes.md`, 12 a 17); a linha de acontecimentos no celular segue aberta | dono |
| Atalhos `N` e `?` | propostos pela X1; `1`–`4` entraram na iteração 4 (decisão 9) | dono |
| Equivalentes Lucide das ações genéricas (`mais`, `seta`, `externo`, `recarregar`, `play`, `chevron`, e `ajustes`, `copia`, `barra-lateral` como espécime) | escolha da implementação (`07` §3) | frontend |
| Tema e densidade guardados no banco | no protótipo, `localStorage` (`tp.theme`, `tp.density`); no app, Ajustes grava e o `<head>` lê | frontend |
| `heat-aurora-antes-depois.png` | é o antes e depois da C3, histórico; não foi recapturado | — |
| Leitor de tela real, zoom de 200% e teclado virtual | não validados nesta rodada (as verificações são por script e por captura) | revisão de acessibilidade |
| Reconhecimento dos 25 ícones novos por Felipe | não testado, como nos lotes anteriores | dono |

## 11. Correções da revisão B6, parte do kit (F3a, 24/10/2026)

Brief `docs/orquestracao/briefs/f3-correcoes-finais.md`, parte F3a; revisões
`docs/brand/09-revisao-final-a.md` (I2, I3, I5, I6, M6) e `09-revisao-final-b.md` (I6, o toque).
As correções das telas Hoje, Mês e Ajustes estão nas críticas `critica-h1a-v3.md`,
`critica-h1b-v3.md` e `critica-s1-v3.md` (seção "Correções da revisão B6").

| Achado | O que mudou no kit |
|---|---|
| 09-a I5: três pastéis saturados | os dez pastéis refeitos (`tokens.css`, bloco "cor v3: pastel"): luz quase igual (Dia OKLCH L 0,875–0,925; Noite 0,395–0,445, alternando entre vizinhas nas duas ordens), croma baixo (Dia ≤ 0,06; Noite ≤ 0,09), matiz da cor cheia; vinho e rosa afastados pelo matiz (+25° e −18°), porque as cores cheias só diferem na luz |
| 09-a I2: setas fora da ordem do tempo | DOM do espécime e das três telas do Hoje em acordar → blocos → dormir; `ui-kit.js` ordena os itens do `[data-roving]` pela hora quando todos têm `--s`/`--t` (§5.3) |
| 09-a I3: blocos sem nome a 1440 | nome de fora a partir de 1024 px, com a faixa arrumada pelo script (§5.4) |
| 09-a I6 e o kit a 320 px | `.segmented` encolhe (`min-inline-size: 0`; o `<fieldset>` não encolhia), `.heat-scale` quebra linha, painel do espécime com coluna que encolhe e assinatura com `max-width`. As telas (grade das Salas, cartão da decisão) estão nas críticas |
| pedido da F3b: `.plain-list` transbordava a 320 px | `.plain-list li > div` com `flex-wrap: wrap`; conferido no Ano e na Prateleira com a regra local delas anulada: 329 px de largura com o kit antigo, 320 com o novo. As regras locais da F3b ficaram (são dela) e agora sobram |
| 09-a M3: ilustração do Mês clara na Noite | token novo `--arte-brilho` (1 no Dia; 0,6 na Noite e no sistema escuro) aplicado como `filter: brightness()` no `.stage__art`. Vale para toda arte em `<img>` no palco: Calendário, Fechamento, Importação e também o modo Volta (tela da F3b, que escurece junto) |
| 09-a M6: desfazer por Tab só no Mês | o aviso entra no DOM depois de quem tem o foco (§5.3); o código local do Mês saiu |
| 09-b I6: dica que não abre no toque | gatilho sem folha mostra a dica no toque; item novo no §9 |
| destaque cruzado esmaecia o nome do bloco (achado da F3a nas capturas) | `.live-sky__block[data-dim="off"]` esmaece fundo, contorno, filete e ícone; o nome fica inteiro (regra 4 da §5.3) |

**Pastéis novos** (contraste medido com `--fg` = `#213F38` no Dia e `#E3ECE7` na Noite):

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

**O que se perdeu, de propósito.** Com a luz nivelada e o croma baixo, as vizinhas ficam mais perto
(ΔE OKLab × 100, nas ordens dos gastos e das classes; daltonismo pela simulação de Machado 2009,
a pior das três, por isso o número antigo da Noite difere do da K3, que usou outro validador):

| Medida | Antes (K3) | Agora |
|---|---|---|
| Vizinhas, visão normal | Dia 17,0 · Noite 17,0 | Dia 6,7 (vinho × rosa) · Noite 8,1 (vinho × rosa) |
| Vizinhas, daltonismo | Dia 9,2 · Noite 7,3 | Dia 3,9 (vinho × oliva) · Noite 5,2 (vinho × oliva) |
| Pior par, qualquer | Dia 8,0 · Noite 8,0 | Dia 3,0 (ameixa × lavanda) · Noite 2,9 (ardósia × lavanda) |

É o preço de "tons pastéis" (pedido do dono). A separação entre formas vizinhas fica com o que a
invariante 22 já obriga: filete ou borda na cor cheia (que não mudou), vão de 2 px, ícone e nome.
`--fg-muted` sobre o pastel continua proibido (3,48 a 5,02:1). O script de busca e medida era
temporário e foi removido.

**Conferência** (Chromium 1243 do Playwright, servidor que já estava em `127.0.0.1:8798` servindo
este checkout, conferido por hash; movimento reduzido): as 7 telas da F3a e o `ui-kit.html` × 320,
390, 640, 768, 1024, 1440 e 1920 × sistema claro e escuro = 112 combinações sem erro de console,
requisição externa, resposta ≥ 400, `<use>` sem símbolo ou rolagem horizontal. As 7 telas da F3b a
320, 390, 1024 e 1440 também passaram com o kit novo (56 combinações, no estado em que estavam).
Setas, nome de fora, Tab até o "Desfazer" e toque conferidos por script.

**Espécimes recapturados:** `specimen-pastel-dia|noite`,
`specimen-ceu-0545|0840|1200-nublado|1825|2100-noite|390-chuva`, `specimen-apoio`,
`specimen-interacao`, `specimen-folha-390`, `specimen-sistema-escuro` e `specimen-light|dark|mobile`
(página inteira em faixas costuradas; o celular ficou 98 px mais alto pelas quebras de linha novas).
Não mudaram e não foram refeitos: `specimen-narrativa-*`, `specimen-barra-*`, `specimen-trilho`,
`heat-aurora-antes-depois`.

### 11.1 Pendente

| Pendência | Por que ficou | Quem |
|---|---|---|
| `docs/brand/03-identidade-visual.md` §3.15 e a linha "`--fg` sobre o bloco pastel" da tabela de contraste ainda têm os pastéis da K3 | arquivo fora da F3a; os valores certos estão aqui e no `tokens.css` | coordenador |
| PNG das telas da F3b (Semana, Metas, Ano, Salas, Volta) com os pastéis antigos | as telas são da F3b; o token muda a cor delas | F3b ou coordenador, depois da F3b |
| Alvo de toque dos blocos do céu a 390 (09-a M7) | sem mudança; segue a 10.3 | frontend, com aparelho |
| Escala do horizonte 05–01, clima do Encerramento, modo de demonstração | decididas em 25/10: escala 05–01, clima das 22:00 com ícone de noite, "Demonstração do céu" em Ajustes › Sobre (decisões 12 a 14) | — |
| Nome de fora cruzado pela linha do "agora" quando o nome começa a menos de 48 px dela (espécime às 21:00, "Jogo (TV)") | cortar mais deixaria só reticências | aceitar ou o frontend decide |
