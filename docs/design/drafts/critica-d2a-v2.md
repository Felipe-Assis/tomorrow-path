# Crítica D2a v2 — Hoje, Encerramento do dia e Captura rápida

Worker D2a, iteração 2, 24/10/2026. Base: `briefs/d2-telas-v2.md`, decisão de direção §10 e §10.1,
`docs/design/narrativa-e-hierarquia.md` (N1, fichas 3.1, 3.2 e 3.11 e tabela 4.3), wireframe
`wireframes/hoje.html`, kit com a casca única e o trilho de 84 px, cor v2 (`03` §3.9–3.12), ícones de
`assets/icons/`, céus sem astro `assets/brand/ilustracoes/v2/hoje-ceu-*` e o apêndice do brief de
produto. A v1 do grupo está em `docs/design/v1/`.

## Resumo

1. Três HTML responsivos (um arquivo por tela) e 29 PNG em `docs/design/drafts/`: `hoje.html`,
   `hoje-encerramento.html`, `hoje-captura-celular.html`. Os `hoje-celular.html` e
   `hoje-encerramento-celular.html` da v1 foram apagados: a tela agora é uma só (cópia fiel em `v1/`).
2. Cada tela abre com a **manchete** (`h1`, Newsreader step-6), **um protagonista** (o céu ilustrado
   com o horizonte do dia desenhado em cima; o "agora" é o sol, ou a lua à noite) e **um próximo
   passo** com o único primário. O resto é apoio sem caixa, com filetes.
3. Tarefas e hábitos levam a **classe** com cor, ícone e nome (`[data-cat="vida-*"]` + `classe-*`);
   a captura ganhou um seletor de classe. Dinheiro sem verde/vermelho; Aurora só no sol, na linha do
   "agora" e no rótulo da pílula; um acento (verde).
4. Aceite medido por script (CDP no Chromium do Playwright, sem instalar nada): nas 5 larguras e nos
   2 temas, `scrollWidth` = largura da janela, 0 erro de console, 0 requisição fora de
   `127.0.0.1`, 0 resposta ≥ 400; manchete e protagonista dentro do primeiro quadro a 1440 (900 px) e
   a 390 (844 px).
5. Quatro iterações registradas (§6); 14 pares de contraste medidos, com uma correção na Noite (§5).
6. O orçamento de palavras da N1 **não fechou**: Hoje tem 123 palavras (teto 100) e 77 na primeira
   tela a 1440 (teto 45). O motivo e o que eu faria estão em §7.

## 1. Arquivos

| Tela | HTML | PNG |
|---|---|---|
| Hoje (manhã, 08:40) | `hoje.html` | `hoje.png` (1440 Dia, página inteira), `hoje-noite.png` (1440 Noite), `hoje-1920.png`, `hoje-1024.png`, `hoje-768.png`, `hoje-390.png` (primeiro quadro de 844 px). Desde a F1a são só estas seis por tela; as variantes `-390-inteira` e `-390-noite` saíram (§10.4) |
| Encerramento do dia (22:40) | `hoje-encerramento.html` | mesmo conjunto com o prefixo `hoje-encerramento` |
| Captura rápida (folha sobre o Hoje) | `hoje-captura-celular.html` | mesmo conjunto; a 768 e 390 só o primeiro quadro (a folha é fixa) |

Formato do brief D1 ("Formato"): doctype, `<title>` "Hoje · TomorrowPath" (vocabulário fixado da
B3a, página primeiro), CSS do design system por caminho relativo, CSS da tela num `<style>` no
próprio arquivo, `?theme=dark`, sem CDN. Casca copiada do `ui-kit.html` (linha 87 com
`.app-nav__logo` e `.app-nav__symbol`, listas, faixa de áreas, barra inferior, botão de tema);
o trilho de 84 px entre 720 e 1023 vem do `ui-kit.css` (mensagem do coordenador de 22:18; o CSS
próprio que eu tinha feito para ele foi removido). JavaScript: tema, `aria-pressed` do grupo
segmentado e do hábito, e na captura o `inert` do fundo abaixo de 1024.

## 2. Hoje

| Item | v2 |
|---|---|
| Manchete | **"Hoje sobram 3 h 18."** (`h1`); rótulo "Hoje · sábado, 24 de outubro · 08:40" acima; linha de apoio "Livre 4 h 43 · Planejado 1 h 25" (números do dia da B3a) |
| Protagonista | `hoje-ceu-manha-*` (arco sem sol) com o horizonte 07–23 desenhado sobre o chão: blocos da agenda pousados na linha, passado hachurado, fora da janela (07–08, 18–23) hachurado leve, jogo das 20h tracejado, e o **meio sol em Aurora na linha às 08:40** com a pílula "agora 08:40". Régua de horas abaixo do céu, no fundo da página |
| Próximo passo | "Caminhada às 09:00, em 20 min" · "Depois, 1 h 15 livre: cabem IPVA e orçamento." · **Encaixar as 2 tarefas** (único primário) |
| Apoio | Tarefas (checkbox, título, chip da classe, minutos; IPVA com o ícone de vencimento + 30/10) · Hábitos (chips com classe; "sem registro" + força 72 %; Violão pausado) · "Ler 24 livros" com 24 marcas e "19 de 24 · No ritmo" · Dinheiro (Fatura, Fecha 28/10, chip Restaurantes "passou R$ 212,40", "4 lançamentos para revisar") · Salas (capa pequena, nome, ponto da sala, Gaming Room com "Sala fechada") |
| Recolhido | "Agenda em lista" (os 4 blocos com nome inteiro e horário) e "Como calculamos" (janela 08–18, 6 h 45, folga de 30 %) |

**O que mudou em relação à v1 e por quê**

| Antes (v1) | Agora | Por quê |
|---|---|---|
| `h1` "Hoje" + três números do mesmo tamanho (3 h 18, 4 h 43, 1 h 25) | um número na manchete; os outros dois pequenos na linha de apoio | dono §10 ("deve ser óbvio por onde começar"); N1 §1.2 e P1; decisão 10.1 (a manchete é o `h1`, o ritual vira rótulo) |
| horizonte de 152 px em cartão branco, com colchete "janela do dia" | o horizonte sobre o céu ilustrado, 360 px a 1440 (420 a 1920, 260 a 390) | dono §10 ("mais imagens, menos texto"); N1 P2 e ficha 3.1; decisão 10.1: o céu vem sem sol porque o "agora" é o sol |
| nomes e horários escritos embaixo de cada bloco | rótulo curto dentro do bloco quando cabe (≥ 72 px), lista completa recolhida | N1 P6 (tabela de trocas) e P7 |
| "Próximo: Caminhada às 09:00, em 20 min" em texto pequeno, sem ação | cartão de próximo passo com filete de 4 px e o único primário | N1 P3 |
| tarefas sem classe; hábitos como botões cinza | classe com cor, ícone e nome (invariante 20); hábitos como chips de largura cheia com a classe | dono §10 (3): "codificar por cor as classes de tarefa"; MASTER inv. 20 e 5 |
| "marcar · força 72%" | "sem registro" + ícone de força + 72 % | revisão B3b M4; N1 P6 (ícone + porcentagem) |
| "Agenda do Google lida às 08:38 · Reading Room e Gaming Room abertas" | sai; Gaming Room aparece "Sala fechada" nas Salas | B3b I3 e M-tabela ("um estado só"); N1 3.1: a linha de sincronização só aparece se a leitura estiver velha |
| "Restaurantes passou do limite: R$ 812,40 de R$ 600,00." | chip da categoria + "passou R$ 212,40" | N1 P6 (frase → ícone + número) |
| portas em arco das salas | capas pequenas com o nome da sala e o ponto | N1 3.1: o arco é assinatura da tela Salas; no Hoje ficam só as capas |
| dois arquivos (desktop e celular), casca própria | um arquivo responsivo; casca do kit nas três larguras | dono §10 (4) "responsivo de verdade"; C2 decisão 1; decisão 10.1 (trilho) |

**Responsivo (conferido nas capturas)**

| Largura | O que muda |
|---|---|
| 1920 | conteúdo até 1560 px; céu 420 com o horizonte das **06 às 24** (régua par); arte a 130 % para o arco encher a largura; apoio em 4 colunas (Tarefas · Hábitos+meta · Dinheiro · Salas); capas de 64 px; o botão do próximo passo fica junto do texto (o texto não estica) |
| 1440 | 1180 px; céu 360, horizonte 07–23; apoio em 3 colunas, Salas sob Dinheiro |
| 1024 | barra lateral; céu 320; apoio em 2 colunas, Salas na largura; chip da classe desce para a segunda linha da tarefa |
| 768 | **trilho de 84 px do kit** (símbolo, ícone em cima, rótulo embaixo); céu 320; blocos sem rótulo (todos abaixo de 72 px); apoio em 2 colunas |
| 390 | faixa de áreas + barra inferior do kit; "+ Anotar" na linha da data ("sáb, 24/10"); manchete step-5; céu 260 sangrando até a borda, blocos de 36 px sem rótulo, régua 07·11·15·19·23; botão cheio no próximo passo; apoio empilhado |

## 3. Encerramento do dia

| Item | v2 |
|---|---|
| Manchete | **"Ficaram 2 tarefas; amanhã está livre."** (frase: step-5, duas linhas); apoio "Feito 1 de 3 · Hábitos 1 de 2" |
| Protagonista | `hoje-ceu-noite-*` (sem lua), o dia inteiro hachurado como passado, os quatro blocos com o ícone de feito, e a **lua** (meio disco na cor da superfície com contorno) na linha às 22:40, pílula "agora 22:40" à esquerda da linha. A cena da noite aparece também no tema Dia (ficha 3.2) |
| Próximo passo | cartão de decisão: "2 tarefas ficaram abertas" · cada tarefa com classe, minutos e o segmentado **Amanhã · Outro dia · Deixar de lado** (campo "Em que dia" quando é outro dia) · rodapé com "Deixar de lado tira da lista e guarda no histórico." + **Encerrar o dia** (primário) + "Deixar para depois" (fantasma) |
| Apoio | Hábitos de hoje (Caminhada "feito · 73 %", Leitura "sem registro", Violão pausado) · Amanhã, domingo 25/10: 1 tarefa · agenda vazia · revisão da semana, 15 min |
| Recolhido | "Agenda em lista"; "Uma linha sobre hoje" fica em `<details>` (abre sozinha só a 1920) |

**O que mudou e por quê**

| Antes (v1) | Agora | Por quê |
|---|---|---|
| `h1` "Encerramento do dia" + "Leva uns 2 minutos. Nada aqui é obrigatório." | manchete com a resposta; a frase sai e "Deixar para depois" fica ao lado do primário | N1 P6 (tabela de trocas) e ficha 3.2 |
| Planejado / Feito / Hábitos em três números | a manchete + dois números pequenos | N1 P1 |
| a decisão no meio da página, o primário no rodapé abaixo da dobra (crítica D1a §3) | a decisão é o cartão de próximo passo, logo abaixo do céu, com o primário dentro | N1 P3 e ficha 3.2 ("a decisão sobe para a zona 3") |
| "Largar" | "Deixar de lado" | vocabulário fixado (B3a) |
| "Pagar IPVA · feita hoje" na lista de decisões | sai da lista; a manchete e "Pagar IPVA foi feita" cobrem | ficha 3.2 |
| nota "Leitura ontem ficou sem registro; se der hoje, a força volta a subir…" | sai (vai para o detalhe do hábito) | ficha 3.2 |
| campo do diário sempre aberto | recolhido; aberto só na tela larga | ficha 3.2 e tabela 4.3 (1920: "linha do dia aberta à direita") |

**Responsivo:** 1920 decisões (7/14) + hábitos e amanhã (3/14) + linha do dia aberta (4/14); 1440
decisões (2/3) + hábitos e amanhã (1/3), diário recolhido abaixo; 1024 e 768 decisões na largura,
hábitos e amanhã em 2 colunas; 390 segmentado em 3 colunas de 44 px, rodapé empilhado com o primário
cheio, tudo em 1 coluna. A 390 a manchete, o céu e o título do cartão ("2 tarefas ficaram abertas")
estão no primeiro quadro; os botões ficam a uma rolagem.

## 4. Captura rápida

| Item | v2 |
|---|---|
| Manchete | o título da folha, "Anotar tarefa" (é ação, não ritual; ficha 3.11) |
| Protagonista | o campo "Tarefa", com foco ao abrir |
| Zonas | Para quando (Hoje · Amanhã · Sem data) · Quanto tempo (15 min · 30 min · 1 h · Não sei) · **Classe** (fila de chips com cor, ícone e nome, Casa marcada; rola no próprio contêiner) · **Guardar tarefa** (cheio) · "A tarefa fica guardada neste celular e vai para o PC quando a conexão voltar." (frase fixada da B3a, com o ícone de sem conexão) · "2 itens esperando o PC" recolhido |
| Forma por largura (N1 4.3) | 390: folha de baixo para cima sobre o Hoje escurecido; 768: diálogo de 480 px centralizado; **1024 em diante: popover ancorado em "Anotar tarefa"**, sem fundo escuro e sem a nota de conexão (o PC é a própria máquina) |

Mudanças em relação à v1: aviso de conexão de 25 palavras → a frase fixada (B3a) em uma linha; fila
aberta → recolhida (N1 P7); entra a classe (dono §10 (3)); a tela deixa de ser só de celular (N1
tabela 4.3). O `inert` do fundo e o foco no campo continuam (invariante 17); acima de 1024 o
`aria-modal` sai e o fundo volta a responder.

## 5. Contraste dos pares novos

Medido a partir dos tokens resolvidos e, onde o fundo é a ilustração, de amostras dos PNG finais
(1440) com a fórmula WCAG. "Bruma" = a faixa de `--surface` a 76 % sobre o chão da ilustração.

| Uso | Par | Dia | Noite | Mínimo |
|---|---|---|---|---|
| pílula "agora 08:40" | `--aurora-text` / `--surface` | 6,81:1 | 8,67:1 | 4,5 |
| linha do horizonte | `--horizon-line` (`--fg`) / bruma | 11,06:1 | 6,58:1 | 3 |
| linha do "agora" | `--horizon-now` / bruma | 4,56:1 | 3,44:1 | 3 |
| linha do "agora" no trecho acima da bruma | `--horizon-now` / céu da manhã (amostra) | 3,82:1 | **1,73:1** | 3 (ver nota) |
| linha do "agora" | `--horizon-now` / céu da noite (Encerramento) | 4,38:1 | 6,44:1 | 3 |
| meio sol | `--horizon-sun` / bruma | 2,23:1 | 3,44:1 | decorativo: o token já diz que a linha carrega a posição |
| lua | contorno (`--border-strong` Dia, `--fg-muted` Noite) / bruma | 3,56:1 | 3,44:1 | 3 |
| borda do bloco sobre a bruma onde o caminho claro passa | `--horizon-busy-edge` (`--border-strong` Dia, **`--fg-muted` Noite**) | 4,20:1 | 3,79:1 (era **1,86:1** antes da correção) | 3 |
| rótulo do bloco | `--fg` / `--horizon-busy` | 8,84:1 | 10,91:1 | 4,5 |
| régua de horas | `--fg-muted` / `--bg` | 5,20:1 | 8,55:1 | 4,5 |
| "feito" no chip de hábito | `--accent-text` / wash da classe Saúde | 5,38:1 | 5,99:1 | 4,5 |
| "pausado" | `--fg-muted` / `--surface-2` | 5,67:1 | 7,10:1 | 4,5 |
| nome e ícone da classe | `--fg` / wash (pior caso: Família no Dia, Saúde na Noite) | 9,11:1 | 10,95:1 | 4,5 |
| borda da classe | `--cat` / `--surface` (pior caso: Saúde no Dia, Família na Noite) | 3,69:1 | 3,01:1 | 3 |

Nota: na Noite, `--horizon-now` é a Aurora clara, e sobre o céu pêssego da manhã ela não chega a
3:1. Nas telas a linha começa 16 px acima dos blocos, sobre os morros e a bruma, não sobre o céu; a
posição é carregada pela pílula com texto e pelo sol. Se o dono quiser a linha subindo até o topo do
céu, ela precisa de um contorno em `--fg` na Noite. A correção da borda do bloco na Noite é um
override de página: `:root[data-theme="dark"] .hero-wrap { --horizon-busy-edge: var(--fg-muted) }`;
proposta para o `tokens.css` em §8.

## 6. Iterações registradas

| Rodada | O que a captura mostrou | O que mudou |
|---|---|---|
| v1 → v2 | régua de horas colapsada à esquerda (as variáveis `--h0`/`--hours` estavam no `.hero` e a régua é irmã); rótulos "Ca…", "A…" nos blocos estreitos; cantos de baixo do arco aparecendo sob o horizonte; "Leitura antes de dormir" quebrando em 3 linhas no chip inline; "+ Anotar" empurrando a manchete a 390 | variáveis no `.hero-wrap`; `@container (max-width: 72px)` esconde o rótulo (o nome fica em "Agenda em lista"); arte a 110 % de largura; chips de hábito em largura cheia com o estado à direita; data curta "sáb, 24/10" no celular; cortes de texto (vence → ícone de vencimento; "pausado desde 02/10" → "pausado"; "62% lido" → "62%") |
| v2 → v3 | o coordenador avisou que o trilho entrou no kit | CSS próprio do trilho removido; marca do kit (`.app-nav__logo` + `.app-nav__symbol`, `aria-label`); a 1920 a arte a 130 % e o botão do próximo passo junto do texto; "Fatura", "Fecha", "Ler 24 livros"; a captura a 768 e 390 passou a ser capturada no primeiro quadro (a folha é fixa) |
| v3 → v4 | na Noite, a borda do bloco (`--border-strong`) sobre a bruma onde o caminho claro passa media 1,86:1; o contorno da lua, 1,69:1 | `--horizon-busy-edge` e o contorno da lua sobem para `--fg-muted` só na Noite (3,79:1 e 3,44:1) |
| captura | uma rodada de PNG saiu com `semana.html` de outro worker: dois Chromium na mesma porta de depuração (9333) | porta própria (9377); rodada refeita e conferida (0 requisição fora de `127.0.0.1:8934`) |

Conferência final (21 capturas: 3 telas × {1920, 1440, 1024, 768, 390}, com Noite a 1440 e 390):
`scrollWidth` = largura da janela em todas; 0 `Runtime.exceptionThrown`, 0 `Log.entryAdded` de erro
ou aviso; só requisições para `127.0.0.1:8934`; Newsreader e Inter carregadas; alvos ≥ 32 px no
desktop e ≥ 44 px no celular (o único aviso do script é o `.skip-link` de 40 px, que é do kit e só
aparece no foco). As capturas emulam `prefers-reduced-motion: reduce` para mostrar o estado final.

## 7. Orçamento de palavras (N1 P5)

Contagem do script (texto visível no `<main>`, sem navegação, sem `visually-hidden`, sem
`aria-hidden`, sem a régua de horas; "primeira tela" = até 900 px no desktop e 844 px a 390):

| Tela | 1920 | 1440 | 1024 | 768 | 390 | tela inteira | teto N1 |
|---|---:|---:|---:|---:|---:|---:|---|
| Hoje | 62 | 77 | 75 | 74 | 51 | 123 | 45 desktop · 35 celular · 100 inteira |
| Encerramento | 81 | 80 | 71 | 71 | 56 | 130 (136 a 1920, com a linha do dia aberta) | idem |
| Captura (folha aberta, soma com o Hoje atrás) | 62 | 77 | 75 | 127 | 104 | 156–176 | — |

Por que passou: (1) a primeira tela a 1440 inclui 110 px do apoio, porque o céu de 360 e o próximo
passo terminam em 760 px; (2) a classe com nome em 3 tarefas e 3 hábitos (+6, pedido do dono e
invariante 20), o estado "sem registro" nos hábitos (+4, M4 da B3b), "Sala fechada" (+2, C2),
Restaurantes com "passou R$ 212,40" (+4) e os dois resumos recolhidos (+4). A manchete, a linha de
apoio e o próximo passo ficam dentro dos tetos por zona (5, 8 e 6 + 9 + 4). O que eu faria: aceitar
cerca de 125 palavras no Hoje (é a tela que junta quatro áreas) e registrar no MASTER §9 o teto por
zona em vez do total; se o dono preferir o teto de 100, a saída é tirar Salas do Hoje (−14) e deixar
só os chips de classe com ícone e cor, com o nome na dica (−6), o que fere a invariante 20.

## 8. O que voltar para o kit e para os tokens

| Padrão | Onde | O que é |
|---|---|---|
| `.headline` (`__kicker`, `__title`, `__title--long`, `__sub`) | as três telas | manchete `h1` com rótulo do ritual e linha de apoio; step-6/5 no desktop, 5/3 no celular |
| `.hero` + `.hero__art` + `.hero__mist` + `.sky-horizon` (+ `__block`, `__block--out`, `__past`, `__out`, `__now`, `__now-label`, `--night`) + `.sky-scale` | Hoje e Encerramento | o protagonista do Hoje: céu ilustrado por hora do dia com o horizonte em cima; escala de horas por `--h0`/`--hours` (16 h a 1440, 18 h a 1920); substitui o `.horizon--tall` da v1 |
| `.next-step` (`__title`, `__meta`, `__actions`, `--decisions`, `__foot`) | as três telas | o cartão de próximo passo da N1 P3 |
| `.support`, `.support__block`, `.row`, `.ghost-link` | Hoje | apoio sem caixa em 1–4 colunas |
| `.task` com `.cat-chip` da classe | Hoje, Encerramento | linha de tarefa com classe |
| `.habit--chip` (+ `__state`, `--paused`) | Hoje, Encerramento | hábito com a classe, estado "sem registro"/"feito" e força |
| `.goal-line`, `.goal-marks` | Hoje | meta em uma linha com 24 marcas |
| `.media` (`__cover`, `__title`, `__meta`), `.room-dot` | Hoje | capa pequena com o nome da sala e o ponto |
| `.open-task` + `.segmented` de destino | Encerramento | tarefa aberta com Amanhã · Outro dia · Deixar de lado |
| `.class-choice`, `.queue`, `.queue-details` | Captura | seletor de classe rolável e fila de envio recolhida |
| token | `tokens.css` | na Noite, `--horizon-busy-edge: var(--fg-muted)` quando o bloco está sobre imagem (o 3:1 contra a bruma sobre o caminho claro) |

## 9. Decisões que ficam com o dono ou o coordenador

1. **Bruma sobre o chão** (76 % de `--surface`, degradê) para o horizonte ter contraste garantido
   sobre qualquer céu. Alternativa: blocos direto na ilustração, que exige medir contra cada cena.
2. **Lua** como meio disco com contorno, espelho do meio sol. Alternativa: crescente desenhado.
3. **Hábitos como chips de largura cheia** (uma linha por hábito) em vez de chips inline: evita
   quebra de nome em 3 linhas e dá 44 px de alvo. Fica o nome inteiro, sempre.
4. **Classe na captura** como fila rolável de 8 chips (um toque, nome visível). Alternativa:
   `<select>`.
5. **"Não sei"** como quarta opção de tempo (vem da v1); "Sem estimativa" se o glossário mandar.
6. **Orçamento de palavras** (§7).
7. A tabela "Destinos" do MASTER §5.1 ainda lista `hoje-celular.html`; agora o Hoje é um arquivo só.
8. O céu da **tarde** (`hoje-ceu-tarde-*`) não aparece em nenhuma tela: o Hoje é às 08:40. Na tela
   real a troca é só o `srcset` do `<picture>` (manhã até 12:00, tarde até 18:00, noite depois).

## 10. Correções da revisão B5 (worker F1a, iteração 2, 24/10/2026)

Base: `docs/brand/08-revisao-telas-v2-a.md` (achados C1, I1, I2, I4, I8, I9, I11 e menores que caem
no Hoje, no Encerramento e na Captura), `docs/design/dados-do-dia.md` (fonte única dos dados) e os
blocos de narrativa do kit (MASTER §5.2, worker K2). Só as três telas desta parte, os PNG delas e
esta crítica mudaram.

### 10.1 Migração para os blocos do kit (I9, causa de C1)

| Antes (local) | Agora (kit) | Observação |
|---|---|---|
| `.page` com as mesmas regras do kit | `.page` do kit, sem CSS local | — |
| `.headline` como `<section>` + `__kicker` (step-0, `justify-content: space-between`), `.kicker-long/short`, `__title`, `__sub` | `<div class="headline">` do kit com `__kicker` (step--1), `__long/__short`, `h1.headline__title`, `__sub`; o "Anotar" vira `.headline__action` | rótulo um passo menor que antes, como a N1 pede |
| `.hero-wrap`, `.hero`, `.hero__art`, `.hero__mist` | `.stage` + `.stage__frame--art` + `.stage__art` + `.stage__mist` + `.stage__foot` com `<details class="table-view">` | alturas 260/320/360/420 são as do kit; ficou um modificador local `.stage--sky` só com a escala de horas (`--h0`, `--hours`, `--track-*`) e o arco a 110 % de largura, que não são do kit |
| pílula "agora 08:40" com fundo, padding e raio próprios | `.stage__tag` do kit + `.sky-horizon__now-label` só com posição e o texto em `--aurora-text` | texto sobre a arte só em `.stage__tag` (MASTER §5.2) |
| `.next-step` local (borda de 1 px, `--decisions`, `__foot`, `__hint`) e o `<div>` sem classe em volta do título | `.next-step` do kit com `__body`, `__actions`, `__note` e `--stacked` no Encerramento | o filete em `--fg` e o botão cheio no celular vêm do kit |
| `.media__cover` (placa pintada) | `.room-cover room-cover--plate` do kit, `--cover-w: 44px` (64 a 1920) | invariante 15 |
| `.enter`, `@keyframes entrar` | `.enter`/`enter--2`/`enter--3` do kit; o sol do "agora" usa o `nascer` do kit | — |
| `.closing` (grade do Encerramento) | renomeado para `.day-end`: `.closing` é o fechamento do Mês no kit e as regras colidiam | — |

Continuam locais, como o MASTER prevê: `.sky-horizon*` e `.sky-scale` (assinatura do Hoje),
`.support*`, `.task`, `.habit--chip`, `.goal-line`, `.media`, `.open-task`, `.tomorrow`, `.diary`,
`.class-choice`, `.queue`, a posição fixa da folha da captura. Dois ajustes de uma linha que são do
kit e ficaram marcados "para o kit" no CSS: `a.button { text-decoration: none }` (um `<a class="button">`
herda o sublinhado do navegador) e nada mais; o `summary` de 19 px (M11) ficou como está, porque a
correção é no kit.

### 10.2 Achados, um a um

| Achado | O que mudou | Situação |
|---|---|---|
| **C1** primário fora do cartão a 390 | o CSS local de `.next-step*` saiu; só o kit define o bloco. Medido a 375 e 390 (Dia e Noite) nas três telas: `scrollWidth` = janela, botão em x = 36–358 a 390. A 1920 o botão fica junto do texto (x = 1082, texto termina em 1050) sem override: o `max-width: var(--measure)` do `__body` do kit resolve | corrigido |
| **I1** dados de 24 e 25/10 | o Encerramento já batia com a tabela (Feito = Caminhada e Pagar IPVA; domingo sem compromisso, 1 tarefa, revisão da semana). Acertei o que divergia da tabela: hora **22:10** (era 22:40) no rótulo, na linha do "agora", na lua e no nome acessível; força da Caminhada **72 %** (era 73 %). A correção do calendário é da F1b | corrigido no meu lado |
| **I2** "amanhã está livre" | manchete: "Ficaram 2 tarefas; a agenda de amanhã está vazia." (9 palavras, `headline__title--long`); o bloco "Amanhã" diz "agenda vazia" | corrigido |
| **I4** blocos do horizonte cinza e sem nome | cada bloco leva `data-cat="vida-*"`: fundo no wash da classe, faixa de 2 px em cima na cor da classe (`box-shadow` interno), contorno 3:1 em `--horizon-busy-edge` como antes; ícone da classe (16 px, em `--fg`) + nome. Por largura do próprio bloco: abaixo de 72 px fica só o ícone; o bloco do próximo passo mostra o horário ("09:00") no lugar do ícone; abaixo de 40 px o ícone cai para 12 px; abaixo de 15 px nada. No Encerramento o ícone de feito entra à direita do nome quando cabe. Nome acessível e "Agenda em lista" trazem a classe por extenso | corrigido |
| **I8** anotar abaixo da dobra no desktop | "+ Anotar" fica na linha do rótulo em todas as larguras (`.headline__action`; no Hoje é um link para a captura). Na captura a folha mora dentro do rótulo e, a partir de 1024, é popover ancorado nesse botão (x = 954, y = 68 a 1440), com `aria-expanded`/`aria-controls`. O link no fim da lista de tarefas ficou | corrigido |
| **I9** peças diferentes por worker | ver 10.1 | corrigido |
| **I11** céu da manhã claro demais na Noite | `:root[data-theme="dark"] .stage--sky .stage__art--dim { filter: brightness(.72) saturate(.9) }` no Hoje e na Captura (o Encerramento já é a noite). Medido no navegador a 1440, amostra da ilustração no topo da linha do "agora": Noite **4,10:1** (antes 1,73:1 na amostra da D2a); sobre a bruma, 6,32:1. No Dia nada mudou (1,29:1 no topo, onde a linha passa sobre a colina; 3,32:1 na bruma; a posição é carregada pela etiqueta e pelo sol, como a D2a registrou) | corrigido |
| **M9** dois primários com o popover aberto | na captura, "Encaixar as 2 tarefas" vira `button--secondary` enquanto a folha está aberta (a tela é estática: representa o estado aberto) | corrigido |
| **M10** chip cortado ("Saúd") no diálogo | `.class-choice` quebra em duas linhas a partir de 720; rolagem só a 390 | corrigido |
| **M12** ícone da Caminhada | o Hoje usa o ícone da classe (invariante 20); a troca no "Feito" do calendário é da F1b | fica para a F1b |
| **M13** "Leitura antes de dormir" em 3 linhas a 768 | `.habits` virou contêiner: abaixo de 360 px de largura da lista o estado desce para a segunda linha. Vale também a 1024, a 1440 (coluna de 314 px) e no Encerramento a 1920 | corrigido |
| **M14** vazio sob Dinheiro a 1440 | Dinheiro e Salas ficam num agrupador `.support__col` que só existe entre 1400 e 1799 px (`display: contents` nas outras larguras): Salas logo abaixo de Dinheiro, sem linha de grade própria | corrigido |
| **M11** `summary` de 19 px no desktop | é do kit | não corrigido aqui |
| orçamento de texto (2.2) | Encerramento: "Para cada uma: amanhã, outro dia ou deixar de lado." saiu; a linha de apoio do cartão ficou "Pagar IPVA foi feita." (−9 palavras) | corrigido |

### 10.3 Dados do dia

Conferido contra `dados-do-dia.md`: hora 08:40 (Hoje e Captura) e 22:10 (Encerramento); agenda,
capacidade, tarefas, IPVA 30/10, fatura, Restaurantes, meta, hábitos e salas iguais à tabela. Dados
que as telas usam e **não estão na tabela** (para o coordenador acrescentar lá, já que a F1a não
edita o arquivo): tarefa sendo digitada "Comprar lâmpada da varanda" (Casa, hoje, 30 min); fila do
celular com "Leitura antes de dormir marcada como feita · ontem, 23:10" e "Tarefa 'Ligar para a
oficina', para hoje · hoje, 08:12" (antes os itens eram das 09:50 e 10:12 de hoje, depois da hora
da tela); "Separar livros para doar" vai para 31/10/2026 ("sábado que vem"); revisão da semana de
15 min; linha do dia sugerida "Carro no conserto até terça. O jogo valeu.".

### 10.4 Capturas e conferência

Seis PNG por tela: `<nome>.png` (1440 Dia, página inteira), `-noite` (1440), `-1920`, `-1024`,
`-768` (página inteira) e `-390` (primeiro quadro de 844 px, como a B5 revisou; na captura, 768 e
390 também são o primeiro quadro porque a folha é fixa). As sete variantes antigas
(`-390-inteira`, `-390-noite`, `-390-noite-inteira`) foram apagadas.

Ferramenta: script Node com CDP sobre o Chromium do Playwright já instalado (porta 9391) e
`python -m http.server 8947` na raiz, com `prefers-reduced-motion: reduce`; parados no fim, pasta
`tmp-f1a/` apagada. Resultado nas 18 combinações (mais 375 e 390 Noite só como conferência): `scrollWidth`
= largura da janela, 0 exceção, 0 erro ou aviso de console, 0 resposta ≥ 400, 0 requisição fora de
`127.0.0.1:8947`, Newsreader e Inter carregadas, 1 `h1` e 1 primário visível por tela. Alvos abaixo
do mínimo: só os `summary` do kit (19 px, M11) e os checkboxes de 20–22 px, que ficam dentro do
`<label>` da linha inteira.
