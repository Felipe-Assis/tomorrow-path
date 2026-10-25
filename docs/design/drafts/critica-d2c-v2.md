# Crítica D2c v2 — Semana e Metas

Worker D2c, iteração 2, 24/10/2026. Brief: `docs/orquestracao/briefs/d2-telas-v2.md`. Telas em HTML
e CSS à mão, com `tokens.css`, `fonts.css` e `ui-kit.css` do design system; a casca (barra lateral,
trilho de 84 px, faixa de áreas e barra inferior) é a do `ui-kit.html`, linha a linha.

## Resumo

1. **Três telas, um HTML responsivo cada:** `semana.html`, `metas.html`, `metas-detalhe.html`. Os seis
   arquivos `*-celular.*` da v1 do grupo foram apagados (a v1 inteira continua em `docs/design/v1/`).
2. **Cada tela abre com manchete (`h1`), um protagonista e um próximo passo:** Semana = sete janelas
   com as classes no chão (recomendação A da V1a); Metas = a barra de horas por semana que mostra
   **por que** não cabe; detalhe = o caminho subindo até o horizonte, com capas nos marcos.
3. **Uma história atravessa as três telas:** a Semana termina em "Metas pedem 12 h; livres 10 h", a
   lista de Metas mostra onde estão as 2 h que sobram (dentro das 6 h do RPG) e o detalhe repete o
   "não cabe por 2 h" com o mesmo número.
4. **Conferido nas 5 larguras e nos 2 temas** (30 capturas de verificação): sem rolagem horizontal,
   sem erro no console, sem requisição externa; manchete e protagonista no primeiro quadro a 1440 e
   a 390.
5. **O que não cumpri:** o orçamento de palavras da N1 (45 na primeira tela do desktop). Medido:
   Semana 181, Metas 205 e detalhe 138 palavras na tela inteira a 1440 (teto: 100), ver §5. O grosso são rótulos de dado
   (dia e horas sob cada janela, nomes das classes); cortei o que repetia, não o dado.
6. **Decisões que pedem olhar do coordenador:** §6 (ilustração B4 da Semana fora do protagonista;
   cena do detalhe sempre clara, também na Noite; capas em placa com tons de material).

## 1. Arquivos

| Tela | HTML | PNG (1440 Dia · 1440 Noite · 1024 · 768 · 390) |
|---|---|---|
| Semana | `semana.html` | `semana.png`, `semana-noite.png`, `semana-1024.png`, `semana-768.png`, `semana-390.png` |
| Metas, lista | `metas.html` | `metas.png`, `metas-noite.png`, `metas-1024.png`, `metas-768.png`, `metas-390.png` |
| Metas, detalhe | `metas-detalhe.html` | `metas-detalhe.png`, `metas-detalhe-noite.png`, `metas-detalhe-1024.png`, `metas-detalhe-768.png`, `metas-detalhe-390.png` |

Apagados (eram da v1 do grupo e a tela agora é responsiva): `semana-celular.html`, `.png`,
`-noite.png`; `metas-lista-celular.html`, `.png`, `-inteira.png`; `metas-detalhe-celular.html`,
`.png`, `-inteira.png`.

Formato (brief D1, "Formato"): `<!doctype html>`, `charset`, `viewport`, `<title>` "Semana ·
TomorrowPath" (página primeiro, revisão M5), CSS por caminho relativo, CSS da tela num `<style>`,
`?theme=dark`, nada de CDN. JavaScript só o do tema (o alternador do kit, sem a pintura do
espécime). Ícones: `<symbol>` copiados do `ui-kit.html` (casca, classes, camadas) e de
`assets/icons/` (`limite`, `forca-do-habito`, `modo-viagem`, `desistir-sem-culpa`) num `<svg>` de
símbolos no topo de cada página. PNGs de página inteira, com `prefers-reduced-motion: reduce` para
mostrar o estado final.

**Como foi capturado:** o navegador do Playwright MCP estava preso por outra sessão; usei o
`chrome-headless-shell` 1243 já instalado em `%LOCALAPPDATA%\ms-playwright`, controlado por um
script Node via CDP (temporário, na pasta de rascunho da sessão). O script mede `scrollWidth`,
posição do `h1` e do protagonista, palavras do `<main>`, erros do console e toda requisição fora de
`127.0.0.1:8797`.

## 2. Semana

| Item | v2 |
|---|---|
| Manchete | "A semana coube. Falta uma escolha: restaurantes." (7 palavras; "coube" em `--aurora-text`) |
| Linha de apoio | "Planejado 26 h 45 · 15 feitos · domingo pela frente" |
| Protagonista | sete janelas (`.sj`), chão = tempo planejado na janela das 8 às 18, empilhado pelas **classes** na ordem fixa de `--cat-*`, com 2 px de céu entre as faixas; meio sol da Aurora pousado no chão de hoje; domingo tracejado; marcos com ícone (Freela, Limite) |
| Próximo passo | fases 1 Limpar (feito) · **2 Rever** · 3 Planejar; "Restaurantes passou do limite", "R$ 812,40 de R$ 600,00 (R$ 212,40 a mais)." e o primário **Rever restaurantes**; "Versão de 5 min" como botão fantasma |
| Apoio | Logo ali (fatura fecha 28/10, IPVA 30/10, fatura vence 05/11); Em números; Hábitos em chips; Semana que vem com 7 janelas pequenas e "Tempo: não cabe por 2 h" → Metas |
| Recolhido | "Ver em tabela": planejado, saídas, feitos e o que houve à noite, por dia |

**O que mudou em relação à v1 e por quê**

| Mudança | Motivo |
|---|---|
| Título "Semana de 19 a 25 de outubro" → manchete com a resposta; a data vai para o rótulo | §10 "toda tela abre com uma manchete"; §10.1 "a manchete é o `h1`" |
| Janelas de 64 px num cartão com "Sete dias, vistos de perto." → janelas de até 128 px (168 a 1920) como a maior área da tela, sem frase | N1 §3.3 ("maiores e com o chão subindo"); revisão M1 (metáfora no lugar do dado) |
| Chão cinza → chão com a cor e o nome das classes | pedido (3) do dono, "monocromático demais"; V1a ideia 10 |
| Sábado "5 h 15" → **4 h 40** (1 h 25 de tarefas + 3 h 15 de agenda) | revisão B3a/B3b I3: o mesmo sábado não pode ter um planejado no Hoje e outro na Semana |
| Rótulo "livres" sob a janela (V1a) → horas planejadas | "Livre" é número fixo do vocabulário (já sem a folga de 30%); para dias passados ele não faz sentido. O chão mostra o planejado; o céu, o resto |
| Coluna direita com números grandes em Newsreader (28, 30, 05) → "Logo ali" em linhas com ícone, sem número grande | N1 §1.2: os números competiam com as janelas; revisão M5 (datas dd/mm) |
| Primário longe da decisão ("Planejar a próxima semana" no rodapé da fase) → primário colado à única decisão que falta | N1 P3; o primário diz o objeto ("Rever restaurantes") |
| "Hoje só cabem 5 minutos?" com parágrafo → botão "Versão de 5 min" | N1 §3.3 |
| `aria-label` quebrado ("Revis?o") → nomes acessíveis por dia, com cada classe e as horas | revisão I6 |
| A 1920, as três fases lado a lado, cada uma com uma linha | N1 §4.3 |

**Iteração registrada.** Primeira captura (1440 e 390): o botão primário era um `<a>` e herdava o
sublinhado de link; "Ver em Metas" saiu maior que a pílula ao lado. Corrigido (`a.button` sem
sublinhado, link em step--1). Antes de desenhar, uma iteração de dado: o chão da V1a tinha só a
agenda; somei as tarefas planejadas por classe (IPVA em Dinheiro, eletricista em Casa, livros em
Pessoal) para o sábado bater com o Hoje.

**Responsivo.** 390: janelas estreitas sem horas e marcos só com ícone (texto oculto para leitor de
tela), protagonista sangrando até a borda, primário em largura cheia. 768: trilho; janelas com
horas; apoio em 2 colunas. 1024: barra lateral; igual. 1440: próximo passo (2/3) + Logo ali (1/3),
apoio em 3. 1920: largura máxima 1560, janelas maiores, fases lado a lado.

## 3. Metas, lista

| Item | v2 |
|---|---|
| Manchete | "As metas cabem no dinheiro. No tempo, faltam 2 h." (9 palavras) |
| Linha de apoio | "Pedem 12 h por semana · livres para metas 10 h" |
| Protagonista | barra de horas por semana, uma faixa por meta na cor da **área da vida** (Hobbies, Estudo), capa ou ícone e nome acima de cada faixa; linha vertical em 10 h ("10 h livres"); o que passa da linha em hachura (forma, não só cor). A ordem Livros · Japonês · RPG faz as 2 h que sobram caírem dentro do RPG, que é onde está a saída |
| Rodapé do protagonista | "Dinheiro: cabe" + "Pedem R$ 1.490 por mês; outubro, até agora, sobra R$ 2.529,65." + "Ver em tabela" (quanto cada meta pede) |
| Próximo passo | "Faltam 2 h por semana" · "Com 4 h para o RPG, tudo cabe; ele leva 15 semanas em vez de 10." · **Ajustar 2 h** e "Manter assim" |
| Apoio | metas por área (Hobbies 4, Estudo 1, Pessoal 1): capa ou ícone, nome, mini percurso com ritmo e sol no fim quando há prazo, contagem e status |
| Recolhido | concluídas e encerradas |

**O que mudou e por quê**

| Mudança | Motivo |
|---|---|
| Parágrafo de 40 palavras com a pílula "Tempo: não cabe por 2 h" → manchete + barra | N1 §3.7: a barra mostra o porquê sem parágrafo |
| Linhas iguais, só texto → capa (livro, jogo, filme) ou ícone da área em cada meta | pedido (5) do dono, "mais imagens, menos texto"; N1 P6 |
| Áreas "Cultura, Viagens, Jogos, Música" → as áreas da vida da C3 (Hobbies, Estudo, Pessoal), cada uma com ícone, nome e filete na cor | §10 paleta categórica; MASTER invariante 20 |
| Coluna "quanto pede" em cada linha → sai da linha e fica na tabela da barra | cortar texto repetido (orçamento N1); a barra já é a resposta para "quanto pede" |
| "Juntar R$ 10.000 de reserva · área Dinheiro" | mantido: "Dinheiro" agora é nome de área da vida da C3 (`--cat-vida-dinheiro`), não só área do app. A revisão M12 pedia trocar; a C3 resolveu de outro jeito. Se o dono preferir "Reserva", é só o rótulo |
| Primário "Nova meta" no topo → primário "Ajustar 2 h" | um primário por tela, no próximo passo (N1 P3). "Nova meta" fica para a versão sem conflito |

**Iteração registrada.** Primeira captura: (a) a 1440 cada linha era uma grade própria com colunas
`auto`, e os mini percursos começavam em pontos diferentes; passei a colunas fixas, alinhadas entre
linhas; (b) a 390 a pílula de status espremia o nome em três linhas; o status desceu para baixo do
nome; (c) a 390, "10 h livres" e "+2 h" se sobrepunham no eixo; o "+2 h" some no celular (a hachura e
a manchete já dizem); (d) a 768, o nome "Japonês" cortava sob a capa do RPG; abaixo de 1024 a capa
sobe para cima do nome. Na Noite, a placa da capa ficava a 1,96:1 da superfície; ganhou contorno
`--border-strong`. Por fim, sem a coluna "quanto pede" sobrou um vão entre o nome e o percurso a
1440; o percurso ganhou a largura.

**Responsivo.** 390: barra na largura, capas de 32 px acima dos nomes; metas em uma coluna,
compactas (container query). 768 e 1024: metas em 2 colunas compactas. 1440: uma coluna de linhas
largas com mini percurso. 1920: 2 colunas de linhas largas, capas de 64 px.

## 4. Metas, detalhe

| Item | v2 |
|---|---|
| Rótulo e objeto | "Metas › Hobbies" (com link), e o nome "Ler 24 livros em 2026" pequeno, em Newsreader |
| Manchete | "No ritmo: faltam 5 livros em 10 semanas." (8 palavras) |
| Linha de apoio | "19 de 24 · até 31/12 · folga de 1 livro" |
| Protagonista | o caminho até o horizonte: paisagem com as tintas das ilustrações v2 (céu de bruma, morros de pedra, eucalipto e floresta), a estrada cheia até "aqui" e tracejada até o meio sol da Aurora no horizonte. x = data, y = livros: o horizonte **é** o 24 em 31/12. Marcos como pedras sólidas (como na B4 Metas) com a capa do livro acima e a etiqueta abaixo; "aqui" com o ritmo (19,5) e a folga de 18,5 a 20,5 |
| Próximo passo | capa de Grande Sertão + "Reading Room · lendo agora" + "Grande Sertão: Veredas, 62%" + "Para o 24º até 31/12: um livro a cada 2 semanas." + **Ver se cabe** |
| Apoio | Quanto pede (4 h · R$ 90) com as pílulas "Tempo: não cabe por 2 h" e "Dinheiro: cabe"; De onde vem (Reading Room, hábito, folga); Marcos em lista só a 1920 |
| Recolhido | "Percurso em tabela", "Ver a conta" (texto da v1, com a correção M9/M10: "até agora, sobram"; "dos R$ 1.400,00 da viagem"), "Mais ações" (tirar o prazo, pausar, desistir) |

**O que mudou e por quê**

| Mudança | Motivo |
|---|---|
| A resposta estava em letra pequena ("Esperado para hoje: 19,5…") → é a manchete | N1 §3.8 |
| Percurso em reta num cartão branco → caminho que sobe até o horizonte sobre uma paisagem da marca | N1 §3.8; §10 "imagem"; o território "janela, horizonte e caminho" (§2) |
| Marcos como círculos → pedras sólidas com capas | §10 (mais imagem); B4 Metas (três marcos sólidos, sem ponto oco); revisão M11 |
| Bloco de parágrafos "Sozinha, cabe…" → dois números grandes + duas pílulas + uma linha; a conta foi para "Ver a conta" | N1 P6 e tabela de trocas |
| Quatro botões iguais no rodapé → "Mudar a meta" + "Mais ações" | N1 §3.8 |
| "Reading Room · Livros, resumo do ano. Última consulta hoje às 08:12." → ponto ouro + "Reading Room" | N1 tabela de trocas; MASTER invariante 4 |
| A 1920: as 19 capas lidas numa fileira e os marcos em lista | N1 §4.3 |

**Iteração registrada.** Primeira captura: (a) a 390 a etiqueta "19, aqui" caía em cima da capa do
marco de 18; passou para baixo do ponto; (b) as etiquetas dos marcos continuavam no celular, contra
a N1 ("rótulos mínimos"); agora somem abaixo de 720 e ficam só as capas de 12 e 18; (c) "24 · até
31/12" ficava sobre o fim tracejado da estrada; subiu para o céu, acima do sol; (d) o trecho
tracejado cruza o morro de pedra a 2,68:1; ganhou um halo de floresta por baixo (3,97:1 contra o
morro, 10,62:1 entre traço e halo); (e) no Dia o céu da cena era igual ao fundo da página e a cena
não tinha borda; o céu passou a `--bruma-50`.

**Responsivo.** 390: cena de 260 px sangrando até a borda, 2 capas, sem legenda; próximo passo com a
capa ao lado do título e o botão em largura cheia. 768/1024: cena de 320 px, sem a capa do marco de
6. 1440: cena de 360 px. 1920: 420 px, fileira das 19 capas e marcos em lista (apoio em 3).

**Movimento** (as três telas, só com `prefers-reduced-motion: no-preference`, uma vez): manchete,
protagonista e próximo passo entram por opacidade (0, 90, 180 ms); depois o gesto do protagonista:
o chão das janelas sobe 12 px, a barra de metas cresce da esquerda, a estrada se desenha até "aqui"
(`stroke-dashoffset`, 400 ms). Permitido pela §10.1.

## 5. Medições

Medido no `chrome-headless-shell` 1243, servindo a raiz por `python -m http.server 8797 --bind
127.0.0.1`, Dia e Noite, larguras 390, 768, 1024, 1440 e 1920 (janela de 900 px de altura no desktop
e 844 no celular).

| Tela | `scrollWidth` = largura | Erros / requisições externas | `h1` (topo–base) e protagonista (topo) a 1440 · a 390 |
|---|---|---|---|
| Semana | sim, nas 5 larguras e nos 2 temas | 0 / 0 | 59–167 e 231 · 89–149 e 229 |
| Metas | sim | 0 / 0 | 59–167 e 231 · 89–149 e 229 |
| Metas, detalhe | sim | 0 / 0 | 89–197 e 261 · 117–178 e 234 |

O protagonista termina antes de 900 px a 1440 (617, 540 e 656 px) e antes de 844 px a 390 (530,
600 e 530 px): manchete e protagonista inteiros no primeiro quadro.

**Palavras visíveis no `<main>`** (innerText, sem texto só para leitor de tela; números contam como
palavras, então "3 h 45" são três):

| Tela | Tela inteira (1440 · 390) | Orçamento N1 | Observação |
|---|---|---|---|
| Semana | 181 · 160 | 100 | 49 são rótulos das janelas (dia e horas) e das classes; o resto é apoio |
| Metas | 205 · 203 | 100 | eram 249; cortei a coluna "quanto pede" de cada linha (está na tabela da barra). O resto: 6 metas × nome, origem, contagem e status |
| Metas, detalhe | 138 · 125 | 100 | as etiquetas da cena contam 20 |

Não cumpri o orçamento. Para chegar a 100 na Semana teria de tirar as horas sob as janelas (a N1
pede horas a partir de 768) ou o bloco "Em números". Fica a pergunta para o coordenador: se o
orçamento conta rótulos de dado de visualização, a Semana precisa de uma exceção; se não conta, as
três telas ficam perto dele.

**Contrastes novos** (fórmula WCAG; os pares de categoria, Aurora e status já estão na `03` §3.8 e
§3.10 ou foram medidos pela V1a):

| Par | Razão | Uso | Passa? |
|---|---|---|---|
| estrada `--bruma-50` / campo `--eucalipto-600` | 5,86:1 | marca não texto | sim |
| estrada `--bruma-50` / campo `--floresta-900` | 10,62:1 | marca não texto | sim |
| tracejado `--bruma-50` / morro `--pedra-400` | 2,68:1 | marca | **não**: corrigido com halo |
| halo `--floresta-900` / morro `--pedra-400` | 3,97:1 | marca | sim |
| pedra do marco `--aurora-400` / `--floresta-900` | 4,97:1 | marca | sim |
| pedra do marco `--aurora-400` / `--eucalipto-600` | 2,74:1 | marca | não sozinha; a pedra tem anel de 2 px de floresta e a posição está na etiqueta e na tabela |
| sol `--aurora-400` / céu `--bruma-50` | 2,14:1 | decorativo (como `--horizon-sun`) | não se aplica |
| capa `--eucalipto-700` / `--surface` Noite | 1,96:1 | placa decorativa | corrigido com contorno `--border-strong` |
| capa `--noite-800` / `--surface` Noite | 1,24:1 | placa decorativa | idem |
| etiqueta da cena `--fg` / `--surface` | 11,46:1 (Dia) | texto | sim (par do kit) |
| "coube" `--aurora-text` / `--bg` | 5,79 Dia · 9,49 Noite | texto da manchete | sim (medido pela V1a) |
| "hoje" `--aurora-text` / `--aurora-wash` | 5,93:1 | texto | sim (V1a) |
| faixa de classe `--cat-4` / `--surface` | 3,86 Dia · 4,97 Noite | marca | sim |

## 6. Decisões e pendências

| Tema | O que fiz | Por quê / o que pede |
|---|---|---|
| Ilustração B4 Semana (`04-semana-*`) | **não** usei como protagonista | são sete janelas desenhadas com chão fixo, subindo da esquerda para a direita; acima das sete janelas de dado, viram dois protagonistas iguais com informações diferentes. Sugiro usá-la no vazio ("primeira semana") e na confirmação "Semana revisada" |
| Ilustração B4 Metas (`10-metas-*`) | **não** usei a imagem; a cena do detalhe é desenhada com as mesmas tintas | a B4 pede para não sobrepor texto e marcas ao caminho da arte, e os marcos da arte não ficam na posição do dado. Ela serve à lista vazia de metas e à abertura do ritual |
| Cena do detalhe na Noite | fica clara (céu de bruma), como as ilustrações v2 | a `05-ilustracoes` diz que o horário ilustrado não muda com o tema. Pesa na Noite; se o dono preferir, a cena ganha um céu `--noite-900` com os mesmos morros |
| Capas | placas em CSS com tons de material (`--eucalipto-700`, `--barro-600`, `--ardosia-600`, `--ameixa-600`, `--pedra-600`, `--noite-800`) | primitivos usados só nas placas, que no produto são imagens. O kit não tem placa com variação; se as telas da onda usarem, vale um bloco `.cover` no kit |
| Blocos novos | `.next` (próximo passo, filete de 4 px em `--fg`), `.stage` (protagonista), `.headline`, `.sj` (janelas com classes), `.cap` (barra de capacidade), `.mini` (mini percurso), `.scene` (caminho) | os três primeiros aparecem em todas as telas da onda: viram bloco do kit antes da terceira tela (MASTER §5). `.sj` substitui `.week` quando o chão tem classes |
| Destinos da casca | Mês → `mes-fechamento.html` (MASTER §5.1) | se a D2b fizer do calendário a entrada do Mês, troca-se o `href` |
| "Rever restaurantes" | aponta para `mes-fechamento.html` | no produto abriria a decisão do limite dentro da revisão |

## 7. Checklist do MASTER §9

- [x] Dia e Noite, 390 px (e 768, 1024, 1440, 1920)
- [x] Casca copiada do kit; `aria-current` em Semana (barra lateral e inferior) e em Metas (barra lateral e faixa); nenhum `href="#"`
- [x] Celular: barra inferior, alvos de 44 px nos botões, nada rolando na horizontal
- [x] Só `var(--token)`; nenhum hex na página (primitivos só nas placas de capa e na cena, ver §6)
- [x] Um primário por tela; um acento; um elemento-assinatura
- [x] Dinheiro sem verde/vermelho; totais sem sinal
- [x] Status com ícone + texto + cor
- [x] Cor de classe/área sempre com ícone e nome (legenda das classes; nomes acima das faixas)
- [x] Cor de sala só no ponto, com o nome escrito
- [x] Pares novos medidos (§5)
- [x] Gráficos com equivalente em texto ("Ver em tabela", "Percurso em tabela", nomes acessíveis)
- [x] Toda animação dentro de `prefers-reduced-motion: no-preference`
- [ ] Orçamento de palavras da N1 (§5)
- [ ] Teste com leitor de tela e navegação por teclado completa: não feitos; só conferi a ordem do DOM

## 8. Correções da revisão B5 (F1c, 24/10/2026)

Worker F1c, brief `docs/orquestracao/briefs/f1-correcoes-telas-v2.md`, revisão
`docs/brand/08-revisao-telas-v2-b.md`. Dados conferidos com `docs/design/dados-do-dia.md`.

**Resumo.** As três telas agora usam os blocos do kit (`.page`, `.headline`, `.stage`,
`.next-step`, `.room-cover`); o CSS local que duplicava esses blocos foi apagado. Os achados
críticos e importantes que caem na Semana, em Metas e no detalhe estão corrigidos, e os menores
baratos também. As 18 PNG foram refeitas nas 6 variantes. Sem rolagem horizontal, sem erro de
console e sem requisição externa nas 5 larguras e nos 2 temas (30 combinações); o primário fica no
primeiro quadro em todas.

### 8.1 Migração para o kit (I1)

| Antes (local) | Depois (kit) |
|---|---|
| `main.screen` | `main.page` |
| `header` + `.lede` + `h1.headline` + `.headline-sub` | `.headline` + `__kicker` (ritual em `<b>`, M2) + `h1.headline__title--long` + `__sub` |
| `.stage` como cartão, `.stage__foot` próprio | `.stage` + `.stage__frame` (Semana, Metas) e `.stage__frame--art` (a cena do detalhe); `.stage__foot` do kit |
| `.tag` sobre a cena | `.stage__tag`, só posicionado pela tela (`.scene__tag--*`) |
| `.next`, `.next__title`, `__ctx`, `__actions`, `__meta`, `.next__room` | `.next-step` (`--stacked` na Semana), `__body`, `__title`, `__meta`, `__actions`, `__note`, `__kicker`, `__media` |
| `.cover--livro/jogo/filme`, `.cover--b…e` pintadas com primitivos | `.room-cover` com `--plate` e `data-room` (livro: Reading Room; jogo: Gaming Room, `--cover-ratio: 3 / 4`; filme: placa sem ponto, não há sala de filmes) |
| `.enter` e `@keyframes enter` locais | `.enter` do kit; ficou só o gesto do protagonista, renomeado (`sj-rise`, `cap-grow`, `scene-draw`) |
| `.table-view summary` local | o do kit |

Ficaram locais, com nome da tela, só peças que o kit não tem: `.sj` (janelas com classes),
`.steps` (fases da revisão), `.cap` (barra de horas), `.goal-row`/`.mini`, `.tile` (meta sem capa),
`.scene`/`.stone` (o caminho) e o apoio. Uma regra local nova em cada tela, `main.page { width:
100% }`: dentro da grade da casca, a margem automática do `.page` do kit encolhe a página até o
conteúdo (em Metas a 1440 a página tinha 800 px, centralizada). Vale levar para o kit.

### 8.2 Achados da revisão nas telas desta parte

| Achado | O que mudou |
|---|---|
| **C1** dados do mesmo dia | RPG já era "Sem prazo" em Metas; mantido. Semana conferida com a tabela única: **domingo** sem compromisso e 1 tarefa (25 min de Casa, orçamento do eletricista), no lugar de "Família 1 h 30"; o total da semana passou de 26 h 45 para **25 h 40**. **IPVA** pago em 24/10: saiu do "Logo ali" e do marco de 30/10 na semana que vem. Sábado continua 4 h 40, 2 feitos e R$ 909,00, como no calendário |
| **I1** classes do kit redefinidas | ver 8.1 |
| **I2** Semana: manchete fala de dinheiro | h1 "A semana *coube*: 25 h 40 planejadas, 15 feitos." (9 palavras); a escolha foi para o `__sub` ("Falta 1 escolha, restaurantes · domingo pela frente") e para o próximo passo, que já a explica |
| **I3** detalhe: "Ver se cabe" | próximo passo com o meta "Somada às outras, esta meta passa 2 h por semana." e o primário **Ajustar 2 h**, a mesma ação da lista. A frase repetida sob a pílula "Tempo: não cabe por 2 h" saiu |
| **I8** calendário sem link | "Logo ali" da Semana: "Fatura fecha 28/10" e "Fatura vence 05/11" são links para `mes-calendario.html` (a folha ainda não tem âncora por dia; o link abre o mês) |
| **I9** "largada" | o texto saiu junto com as notas das fases (M14) |
| **I10** alvos pequenos no celular | até 719 px: todo `summary` com 44 px de altura (`line-height: var(--target-min)`, sem tirar o triângulo), "Ver em Metas" e a migalha "Metas" com 44 px, título "Ler 24 livros em 2026" cobrindo a linha inteira (`::after`), linhas do "Logo ali" com 44 px. Medido por script: nenhum alvo abaixo de 44 px no `<main>` a 390 |
| **M1** botão-link sublinhado | `.page a.button { text-decoration: none }` nas três telas; os primários de Metas e do detalhe viraram `<button>` (abrem as sugestões; não navegam) |
| **M2** rótulo sem negrito | `.headline__kicker` com o ritual em `<b>` |
| **M3** três nomes do hábito | "Leitura antes de dormir" na Semana e no detalhe; "Leitura" só no chip a 390 |
| **M7** Metas a 390 sem "+2 h" | o trecho que passa tem contorno de 2 px em `--fg` (invariante 21) e o eixo mostra o ícone `limite` + "+2 h" em todas as larguras; a 390 "10 h livres" encosta à esquerda da linha para não colidir |
| **M8** nome da meta com cor da área | ícone da área (Hobbies, Estudo) antes do nome de cada faixa; a tabela ganhou a coluna "Área" e o nome acessível diz a área de cada faixa |
| **M10** manchete com 10 palavras | "Cabem no dinheiro; no tempo, faltam 2 h." |
| **M13** "Dinheiro" com dois sentidos | não decidido aqui (é do dono). Saiu o "· área Dinheiro" da meta concluída de reserva; a legenda da Semana continua "Dinheiro" como área da vida da C3 |
| **M14** Semana a 1920, primário fora do quadro | as fases ficam numa linha compacta (ícone + nome) em todas as larguras; o primário termina em 846 px a 1920 |
| Vocabulário | "outubro, até agora, sobra" → "a sobra do mês, até agora, é R$ 2.529,65" (Metas e "Ver a conta") |

### 8.3 Medições (F1c)

`chrome-headless-shell` 1243 via `playwright-core` do cache do npx, servidor
`python -m http.server 8863 --bind 127.0.0.1`, `prefers-reduced-motion: reduce`, janela de 900 px
(844 a 390). As PNG de página inteira foram tiradas numa janela da altura da página, para a barra
inferior do celular ficar no pé e não por cima do próximo passo.

| Tela | `h1` · palco · próximo passo (topo) a 1440 | Base do primário: 390 · 768 · 1024 · 1440 · 1920 | Palavras no `<main>` (1440 · 390) |
|---|---|---|---|
| Semana | 59 · 237 · 638 | 740 · 728 · 767 · 790 · 846 | 198 · 173 |
| Metas | 59 · 237 · 560 | 773 · 669 · 633 · 624 · 624 | 220 · 220 |
| Metas, detalhe | 59 · 237 · 664 | 754 · 690 · 712 · 752 · 894 | 137 · 124 |

As palavras contam rótulos de dado (dias, horas, nomes das classes e das metas). Texto corrido
estimado: Semana ~40, Metas ~45, detalhe ~35 na tela inteira, dentro do teto de 100 da N1.

PNG: `semana.png`, `-noite`, `-1920`, `-1024`, `-768`, `-390`; idem para `metas` e
`metas-detalhe` (a v2 não tinha a `-1920` de nenhuma das três).

### 8.4 Para o coordenador

- **Kit:** `.page` precisa de `width: 100%` dentro do `.app-shell` (acima). No `.next-step` com
  `__media`, o `justify-content: space-between` abre um vão grande entre a capa e o texto a 1440
  (detalhe da meta); não mexi, é do kit.
- **Capas em placa:** com a regra do MASTER ("nada de capa pintada"), Metas e o detalhe perderam a
  cor das capas da v2; as placas ficam todas iguais até haver imagem da sala.
- **Dados que não estão na tabela única** e que estas telas usam (sugiro acrescentar):
  metas pedem 12 h por semana (livros 4 h, japonês 2 h, RPG 6 h), livres para metas 10 h;
  meta "Terminar o curso de japonês" 12 de 30 aulas, atrás do ritmo por 3 aulas, até 31/03/2027;
  sobra do mês de outubro até agora R$ 2.529,65; semana de 19 a 25/10 com 25 h 40 planejadas,
  15 feitos e saídas de R$ 1.751,23.
