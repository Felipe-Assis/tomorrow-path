# Crítica D1a — Hoje, Encerramento e celular (TomorrowPath)

Worker D1a, 2026-10-24. Base: `docs/orquestracao/briefs/d1-telas-html.md`, direção da D0
(`docs/design/exploracao/hoje-fable-v2.html`), kit em `design-system/tomorrow-path/` (já com a seção
de celular), voz da B2a e dados do apêndice do brief de produto. Capacidade pelo cálculo de
`docs/plan/03-arquitetura.md` §5.1: livre na janela 08:00–18:00 = 6 h 45; com 30% de folga = 4 h 43;
planejado 1 h 25; **sobra 3 h 18**.

## Resumo

- Cinco telas em HTML + dez PNG (Dia e Noite de cada uma) em `docs/design/drafts/`:
  `hoje`, `hoje-encerramento`, `hoje-celular`, `hoje-encerramento-celular`, `hoje-captura-celular`.
- O problema de dado apontado pela D0 ("Livre 3 h 20" não batia com a faixa) foi resolvido na própria
  faixa: a **janela do dia 08:00–18:00** aparece como um colchete em cima do céu, o que está fora dela
  fica no tom do fundo e o jogo das 20h vira bloco tracejado "fora da janela". Os três números
  (4 h 43 − 1 h 25 = 3 h 18) explicam a conta sem gráfico extra.
- No celular a linha do horizonte fica **em pé** (o dia desce, só a janela 08–18, o meio sol na
  linha vertical); é a variante que a D0 §6 sugeriu testar. Mesmos tokens do `.horizon`.
- Tudo com classes do kit (`.horizon`, `.habit`, `.segmented`, `.room-door`, `.status-pill`,
  `.bottom-nav`, `.sheet`, `.connection-note`, `.field`). O que o kit não tinha e apareceu em
  duas telas está listado na seção 7 como candidato a voltar para o kit.
- Zero erro de console, zero requisição externa, `body` sem rolagem horizontal, foco visível em todas
  as paradas de teclado, ordem de foco = ordem visual. Alvos ≥ 32 px no desktop e ≥ 44 px no celular
  (o único "pequeno" que o script acusa é o `<input type="checkbox">` de 20/22 px, cujo alvo real é
  o `<label>` inteiro, de 48 px).
- Uma iteração registrada por tela (seção 6). Contrastes dos pares novos medidos (seção 5).

## 1. Arquivos

| Tela | HTML | PNG | Tamanho |
|---|---|---|---|
| Hoje (plano) | `hoje.html` | `hoje.png`, `hoje-noite.png` | 1440 × página inteira (1481) |
| Encerramento do dia | `hoje-encerramento.html` | `hoje-encerramento.png`, `hoje-encerramento-noite.png` | 1440 × página inteira (1422) |
| Hoje no celular | `hoje-celular.html` | `hoje-celular.png`, `hoje-celular-noite.png` | 390 × 844 (viewport) |
| Encerramento no celular | `hoje-encerramento-celular.html` | `hoje-encerramento-celular.png`, `…-noite.png` | 390 × 844 (viewport) |
| Captura rápida com fila offline | `hoje-captura-celular.html` | `hoje-captura-celular.png`, `…-noite.png` | 390 × 844 (viewport) |

Servidos por `python -m http.server 8933` na raiz do repositório e capturados com Playwright
(Chromium, `deviceScaleFactor` 1, `hasTouch` nas de celular). O servidor foi parado e a pasta
temporária `tmp-d1a/` (gerador, script de captura e capturas das iterações) foi apagada ao final,
como manda o contexto comum.

JavaScript em cada tela: o do tema (`?theme=dark`) e, onde há interação essencial, 20 linhas que
trocam `aria-pressed` no grupo segmentado (destino da tarefa, "para quando", "quanto tempo") e no
botão de hábito (marcar/desmarcar, com o texto "feito"/"marcar" e o ícone acompanhando).

## 2. Hoje (plano), desktop

**Objetivo.** Em 3–5 minutos: ver o que a agenda já ocupa, quanto sobra de verdade e o que está
planejado; de passagem, a fatura e o que está em andamento nas salas.

**O que funciona**

- O olho cai primeiro em "Sobra para hoje 3 h 18" (Newsreader 39 px), depois na faixa. O resto é
  tipografia e filetes; a única superfície branca é a do horizonte, como na direção da D0.
- A faixa agora conta a mesma história que o número: colchete "janela do dia 08:00–18:00", céu só
  dentro da janela, o passado hachurado, o jogo das 20h tracejado e rotulado "fora da janela".
- Rótulos dos eventos abaixo da linha com guia de 1 px (detalhe do opus que a D0 pediu); "acordar" e
  "dormir" em pedra com sol e lua, não mais em eucalipto. O "agora 08:40" ficou à direita da linha,
  com 8 px de respiro, resolvendo o encosto apontado pela D0.
- Dinheiro sem cartão KPI: fatura em Newsreader, "Entradas" e "Saídas" com ícone e rótulo, sem sinal
  (regra de total com rótulo) e sem verde/vermelho; "Restaurantes passou do limite" com o ícone de
  atenção em ocre e o texto na tinta.
- Salas como portas em arco do kit, cor da sala só na borda e no ponto, nome escrito. Meta com 24
  marcas visíveis, 19 cheias, pílula "No ritmo" com ícone.
- Hábitos como botões `aria-pressed` do kit, estado em texto ("marcar · força 72%"), violão pausado
  como linha não clicável com ícone de pausa.

**O que ainda falha**

- O lado direito do céu (18h–23h, fora da janela) é grande e vazio. Hoje ele diz "aqui não conta";
  se o dono achar que pesa, a faixa pode ir de 07h às 23h só no Encerramento e de 07h às 19h no plano.
- A capa das salas é a placa escura do kit, sem título dentro; na tela real a capa vem da sala. Igual
  à nota da D0.
- A dica "Agenda do Google lida às 08:38 · Reading Room e Gaming Room abertas" fica em texto pequeno
  no canto; é honesto, mas pode virar um rodapé com "última sincronização" quando houver Ajustes.
- `.horizon--tall` (céu de 152 px, blocos de 56 px pousados na linha) é um override de página sobre o
  kit, que só tem a versão compacta de 56 px. Decisão para a B2b: ou o kit ganha a variante alta ou o
  Hoje usa a compacta como o Encerramento.

**Iteração.** v1 → v2: os hábitos estavam em grade de três cartões dentro da coluna de tarefas e os
nomes quebravam em quatro linhas ("Leitura / antes / de / dormir"), com "Caminhada" sobrepondo o
estado. Passaram a lista vertical numa seção própria "Hábitos", ao lado de "Uma meta"; "Salas"
ganhou a linha inteira com as duas portas de até 360 px. O link da marca na navegação tinha 30 px de
altura e passou a 36 px.

## 3. Encerramento do dia, desktop

**Objetivo.** 2 minutos: decidir o destino de cada tarefa aberta, marcar hábitos, uma linha de
diário opcional e encerrar.

**O que funciona**

- Mesmo horizonte, agora compacto (56 px do kit), quase todo hachurado, com o sol do "agora" às 22:40
  junto de "dormir". Três fatos em texto: planejado 1 h 25, feito 1 de 3, hábitos 1 de 2.
- Título-frase da voz: "2 tarefas ficaram abertas. Para cada uma: amanhã, outro dia ou largar."
  Cada tarefa tem o grupo segmentado do kit (`<fieldset>` com legenda oculta "Destino de …") com as
  três saídas; "Outro dia" abre um campo de data com a tradução "sábado que vem".
- Tarefa feita aparece com ícone de concluído e texto "feita hoje"; nada riscado em vermelho.
- Hábitos: Caminhada marcada ("feito · força 73%", o 72% → 73,45% da arquitetura §5.2); Leitura sem
  marca, com a nota "ontem ficou sem registro; se der hoje, a força volta a subir" e a versão mínima
  (5 páginas). Nenhuma palavra de culpa, nenhuma sequência que zera.
- Rodapé com o que vem amanhã e um único primário, "Encerrar o dia"; "Deixar para depois" como
  fantasma.

**O que ainda falha**

- A 1440 × 900 o rodapé com o primário fica abaixo da dobra (página de 1422 px). Para um ritual de 2
  minutos, vale apertar: textarea de uma linha e seções com menos respiro, ou o rodapé fixo.
- "Largar" não pede confirmação. A voz diz que largar é escolha válida e a tarefa fica no histórico,
  então decidi não interromper; se o dono preferir, uma linha "fica no histórico" ao lado do botão
  resolve sem diálogo.
- Os minutos "planejados" são estimativa; não há autorrelato de tempo feito, de propósito (a
  arquitetura marca autorrelato como opcional e rotulado).

**Iteração.** v1 → v2: o rótulo "agora 22:40" ficava dentro da faixa, à esquerda da linha, e cobria
o bloco tracejado do jogo. Passou para cima da faixa, encostado na linha pela direita (o colchete da
janela só vai até 18h, então não colidem).

## 4. Celular

### 4.1 Hoje (consulta, marcar hábito, capturar tarefa)

**O que funciona**

- Acima da dobra: título, data, "PC respondeu às 08:38", o número "3 h 18" com a conta por extenso,
  "Próximo: Caminhada às 09:00, em 20 min", e a linha do horizonte em pé com a janela 08–18. Os blocos
  têm espaço para hora e nome na mesma linha. O jogo das 20h vira uma linha de texto abaixo.
- "Anotar" (primário, 44 px) no canto do cabeçalho leva à folha de captura.
- Hábitos com alvo de 44 px (padding do kit a `--target-min`), estado na segunda linha. Tarefas com
  checkbox de 22 px dentro de um `<label>` de 48 px.
- Dinheiro e salas em duas linhas cada, com valor à direita; a cor da sala só no ponto.
- Navegação inferior do kit com os quatro rituais, 64 px, `aria-current` em Hoje.

**O que ainda falha**

- A conta "4 h 43 livres na janela de 08:00 às 18:00, já com a folga de 30%, menos 1 h 25 em
  tarefas" ocupa duas linhas; dá para cortar "de 08:00 às 18:00" porque a faixa logo abaixo mostra.
- A faixa vertical é `role="img"` com uma lista `visually-hidden` como equivalente; no desktop a lista
  é visível. Vale decidir se a lista visível também aparece no celular (custa uns 90 px).
- O horizonte em pé não está no kit: é a variante a validar com o dono antes de virar componente
  (`.horizon-v`, ~25 linhas de CSS, só tokens).

**Iteração.** v1 → v2 → v3: (1) `.task` não recebia o CSS compartilhado no celular (os rótulos
tinham 20 px de altura); o bloco de tarefas e hábitos virou `SHARED_CSS` e entrou nas duas cascas.
(2) "agora 08:40" sobrepunha o bloco da caminhada; o rótulo subiu para cima da linha. (3) Nomes de
hábito quebravam ("Violão 3× por / semana") por causa do estado `nowrap` ao lado; o estado desceu
para a segunda linha. A altura da hora caiu de 26 para 24 px para a seção de hábitos entrar na
primeira tela.

### 4.2 Encerramento no celular

**O que funciona.** Mesma ordem do desktop, empilhada: três fatos, a frase, cada tarefa com o grupo
segmentado em três colunas de 44 px, campo de data, hábitos, diário; "Encerrar o dia" fixo acima da
navegação inferior, único primário. Tudo com foco visível e ordem natural.

**O que ainda falha.** O botão fixo cobre a última linha ("Amanhã, domingo…") até o fim da rolagem;
o `padding-bottom` do corpo compensa, mas no fim da página a frase fica colada ao botão. A tela
inteira tem 1282 px: três rolagens de polegar para um ritual de 2 minutos é aceitável, mas a nota
da versão mínima da leitura pode sair daqui e ficar só no desktop.

**Iteração.** Entrou junto com a 4.1 (CSS compartilhado e estado do hábito na segunda linha). Sem
mudança de layout além disso.

### 4.3 Captura rápida com fila offline

**O que funciona**

- Folha do kit (`.sheet`) subindo sobre o Hoje escurecido (`.sheet-backdrop`), com alça, título
  "Anotar tarefa", campo com `<label>`, "Para quando" (Hoje / Amanhã / Sem data) e "Quanto tempo"
  (15 min / 30 min / 1 h / Não sei) como grupos segmentados de 44 px.
- `.connection-note` do kit: "Sem conexão com o PC. Guardado no celular, envia quando o PC responder.
  Última vez que respondeu: hoje às 08:38." Sem cor de erro: estar offline não é erro de ninguém.
- Fila visível: "Na fila para enviar · 2 itens", cada item com o que é e a hora, pílula neutra "Na
  fila" com ícone. É o F-05 do brief (fila só para tarefa e hábito).
- Botões com verbo e objeto: "Guardar tarefa" (primário) e "Fechar sem guardar".
- O fundo tem `aria-hidden` e `inert`: o teclado vai direto ao campo, e a navegação inferior não
  entra na ordem.

**O que ainda falha**

- "Não sei" como quarta opção de tempo é decisão minha para a tarefa sem estimativa contar como
  "cobertura incompleta" (arquitetura §5.1); o rótulo pode virar "Sem estimativa" se o dono
  preferir o termo do glossário.
- A folha não tem botão de fechar no topo (só a alça e "Fechar sem guardar" no fim); num `<dialog>`
  nativo o Esc resolve, mas o gesto de arrastar a alça fica para a implementação.
- O item "Caminhada marcada como feita" na fila mostra que a marcação de hábito também espera o PC;
  a tela do Hoje mostra a caminhada ainda "marcar", o que é coerente (o PC não confirmou), mas pode
  confundir. Sugestão para a fase 2: a lista de hábitos mostrar "feito · na fila".

**Iteração.** v2 → v3: o Hoje escurecido ao fundo ainda era alcançável por Tab (a navegação inferior
vinha antes do campo); entrou `inert`. O nome acessível dos botões de hábito juntava nome e estado
("Caminhadamarcar · força 72%"); entrou um separador oculto (", ").

## 5. Contraste dos pares novos

Medido no navegador com os tokens resolvidos (mesma fórmula WCAG do ui-kit), nos dois temas:

| Uso | Par | Dia | Noite | Mínimo |
|---|---|---|---|---|
| Rótulo "agora 08:40" sobre o céu | `--accent-text` / `--horizon-sky` | 5,86:1 | 6,74:1 | 4,5 (texto pequeno, semibold) |
| Texto secundário sobre o céu (horas, "fora da janela") | `--fg-muted` / `--horizon-sky` | 5,67:1 | 7,10:1 | 4,5 |
| Ícone de atenção no "passou do limite" sobre o fundo | `--status-attention` / `--bg` | 4,98:1 | 8,33:1 | 3 |
| Borda tracejada do bloco fora da janela sobre o próprio fundo | `--border-strong` / mistura 50% `--horizon-busy` + `--bg` | 4,79:1 | 4,92:1 | 3 |
| Borda do bloco fora da janela sobre `--bg` | `--border-strong` / `--bg` | 3,70:1 | 4,19:1 | 3 |
| Região fora da janela sobre a superfície | `--bg` / `--surface` | 1,18:1 | 1,10:1 | não carrega informação sozinha: o colchete, as horas e o texto "fora da janela" carregam |

Os demais pares (texto, pílulas, botão primário, foco, borda de sala, placa) já estão na tabela de
`docs/brand/03-identidade-visual.md` §3.8 e não mudaram.

## 6. Registro das iterações

| Tela | v1 (primeira captura) | Mudança | Confirmado em |
|---|---|---|---|
| Hoje | hábitos em grade de 3 cartões quebrando em 4 linhas; marca com 30 px | lista vertical em seção própria; Salas em linha inteira; marca 36 px | v2 |
| Encerramento | "agora 22:40" cobrindo o bloco do jogo | rótulo acima da faixa, à direita da linha | v3 (o primeiro patch não aplicou) |
| Hoje celular | tarefas sem CSS (20 px); "agora" sobre o bloco; nomes de hábito quebrando | CSS compartilhado; rótulo acima da linha; estado na 2ª linha; hora de 24 px | v2, v3 |
| Encerramento celular | idem tarefas/hábitos | idem | v3 |
| Captura | fundo escurecido ainda no Tab; nome do hábito sem separador | `inert`; separador oculto | final |

Conferências finais (todas as dez capturas): 0 erros de console, 0 requisições fora de
`127.0.0.1`, 0 respostas ≥ 400, `scrollWidth` = largura da janela, fontes Newsreader e Inter
carregadas, 20/22/14/15/14 paradas de teclado com anel de 2 px em todas.

## 7. O que voltar para o kit (sugestão para a B2b)

| Padrão | Onde apareceu | O que é |
|---|---|---|
| `.horizon--tall` + `.horizon__window` + `.horizon__outside` + `.horizon__block--outside` + `.horizon__now-label` + `.horizon__ends` + `.horizon__list--placed` | Hoje e Encerramento (desktop) | janela do dia, fora da janela, rótulo do agora, acordar/dormir e nomes posicionados abaixo da linha |
| `.horizon-v` | Hoje celular | a mesma faixa em pé, só com a janela |
| `.task` (label com checkbox, meta à direita) e `.habit--paused` | as cinco telas | linha de tarefa e hábito pausado não clicável |
| `.open-task` com `.segmented` como destino | Encerramento (as duas) | tarefa aberta com amanhã / outro dia / largar |
| `.queue` + pílula "Na fila" | Captura | item da fila offline |
| `.m-top`, `.m-line`, `.m-actions` | telas de celular | cabeçalho, linha com valor à direita e barra de ação fixa acima da navegação |

## 8. Decisões que ficam com o dono ou o coordenador

1. **Janela do dia visível na faixa** (minha escolha) × corrigir o número do apêndice. A faixa
   mostra 07–23 com a janela 08–18 marcada; o "livre" é só da janela, como a arquitetura calcula.
2. **Horizonte em pé no celular**: validar a leitura antes de virar componente.
3. **Navegação inferior só com os rituais** (como no kit): Dinheiro, Metas e Salas ficam a um toque
   dentro do Hoje; se o dono quiser "Mês/Dinheiro" direto, a barra precisaria de cinco itens.
4. **Hoje desktop com céu alto** (152 px) × compacto do kit (56 px). As duas versões estão nas telas.
