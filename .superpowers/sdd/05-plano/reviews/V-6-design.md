# V-6 — Revisão de tela (design e acessibilidade)

Revisor: Opus 5.5 (`design:design-critique` + `design:accessibility-review`), 28/10/2026.
Diff: `b26c192..a0161c0` (`wp/V-6-revisao-agendada`), só a parte de tela: `Semana/Rascunho.{tsx,css}`,
`Semana/{index,Review}.tsx`, `Mes/Fechamento/index.tsx`, `Ajustes/RevisaoAgendada/`, `Ajustes/index.tsx`
e os e2e `reviews.spec.ts` e `ajustes.spec.ts`.

**Veredito: não aprovado.** Um achado alto e cinco médios. O resto é baixo.

## Como as capturas foram feitas

- `npx playwright test e2e/reviews.spec.ts e2e/ajustes.spec.ts --grep "Rascunho do Claude|Número divergente|Revisão agendada|preenche a resposta"`
  com `TOMORROW_PATH_E2E_PORT=8811` e `--output` na pasta temporária da sessão: `14 passed (19.1s)`.
  Esses e2e só capturam o bloco recortado, depois do clique em "Usar".
- Para ver a tela inteira e os outros estados, subi o app da worktree em `127.0.0.1:8811` e
  simulei as respostas de `/api/reviews/*` (pronto com 3 sugestões, inválido, erro de login,
  preparando, ausente, usado, descartado) em Dia e Noite, 1440 × 900 e 390 × 844.
- Nada foi alterado na worktree. O servidor foi encerrado e as pastas que eu criei
  (`tmp/e2e-v6-design-review`, `.playwright-mcp/`) foram removidas. `git status` vazio, HEAD `a0161c0`.

## Achados altos

### A1. O bloco entra entre a manchete e o protagonista na Semana e no Mês › Fechamento

- **Tela:** Semana (`Semana/index.tsx`, `<Rascunho>` logo depois de `{header}`) e Mês › Fechamento
  (`Mes/Fechamento/index.tsx`, logo depois de `<MesNav>`).
- **Cenário:** domingo com rascunho pronto. No desktop o cartão "Rascunho do Claude" (cerca de 60
  palavras, 4 botões) ocupa a faixa entre a manchete e o palco das janelas da semana. A 390 px a
  primeira tela é só manchete e rascunho: o palco e o próximo passo (a revisão em três fases) ficam
  inteiros abaixo da dobra. No Fechamento, o rascunho empurra o fluxo do mês para fora da primeira
  tela. Isso quebra a regra das quatro camadas, nesta ordem (`docs/design/narrativa-e-hierarquia.md`
  §2, P8: ordem de leitura = ordem do DOM), e o orçamento de 45 palavras na primeira tela do desktop
  e 35 no celular. O caso de erro também vira um cartão grande no topo, quando `07` §3.3 pede "aviso
  discreto".
- **Correção:** o rascunho é insumo da revisão, então pertence ao próximo passo. Na Semana, mostrar o
  bloco dentro ou logo acima do cartão da revisão (`Review`), de preferência visível na fase "Rever",
  onde o texto é usado. No Fechamento, depois do palco, junto ao cartão do próximo passo. O aviso de
  erro ou atraso fica numa linha (`.notice` do kit, MASTER §5.6) com o botão "Preparar agora", sem
  cartão. Atualizar o e2e para conferir a ordem: `h1` → palco → rascunho.

## Achados médios

### M1. Na Semana, o texto usado aparece em dois campos editáveis que não se sincronizam

- **Tela:** Semana, fase "Rever" (`Rascunho.tsx` textarea "Seu ponto de partida" + `Review.tsx`
  campo "O que fica desta semana (opcional)").
- **Cenário:** `/semana?etapa=rever`, tocar "Usar como ponto de partida". Os dois campos ficam com
  o mesmo texto. Editar o de cima sobrescreve o de baixo a cada tecla (`onUse` no `onChange`);
  editar o de baixo não volta para cima. Quem editou embaixo e depois mexe em cima perde o que
  escreveu. Só o de baixo é salvo.
- **Correção:** na Semana, depois de "Usar", não mostrar a textarea no bloco. Levar o texto ao campo
  da revisão, mudar para a fase "Rever" se preciso e pôr o foco nele. No bloco fica uma linha:
  "O rascunho foi para a sua revisão." O e2e passa a garantir um único campo com o texto.

### M2. No Mês, "Usar como ponto de partida" leva a um campo que não salva nada

- **Tela:** Mês › Fechamento.
- **Cenário:** tocar "Usar" abre "Seu ponto de partida", editável, e o servidor marca o rascunho como
  usado. Recarregar a página faz o bloco sumir (status `usado`) e o texto editado se perde, sem
  aviso. O próprio relatório reconhece isso (§7). Para o dono, editar um texto que some é pior que
  não ter o campo.
- **Correção:** escolher uma das duas: (a) ligar o texto a um campo que já é salvo no fechamento, se
  existir; (b) se não existe, trocar a ação por "Copiar o texto" e manter as frases visíveis até
  "Descartar", sem textarea. Nos dois casos, a tela diz para onde o texto foi.

### M3. Depois de "Descartar", o foco cai no `<body>`

- **Tela:** Semana e Mês, bloco do rascunho.
- **Cenário:** foco em "Descartar", Enter. O servidor devolve `descartado`, os botões saem do DOM e
  `document.activeElement` vira `BODY` (medido). Fere a invariante 17 do MASTER e o WCAG 2.4.3. Quem
  usa teclado ou leitor de tela volta para o topo da página.
- **Correção:** mover o foco para o título do bloco (`tabIndex={-1}`) ou para a mensagem
  "Rascunho descartado." Considerar o aviso com desfazer da §5.3 (`.toast`), porque descartar não tem
  volta. Teste de teclado no e2e.

### M4. Botões de copiar com texto quebrado e nomes próprios em minúscula

- **Tela:** Ajustes › Revisão agendada (`Command`: `Copiar {label.toLowerCase()}`).
- **Cenário:** os botões dizem "Copiar entrar na conta do claude" e "Copiar criar a tarefa no
  agendador". A frase não se lê, e "Claude" e "Agendador" perdem a maiúscula. Fere a regra de voz do
  botão ("começa com verbo e diz o objeto", `02-voz-e-tom.md` §4 e §6.2).
- **Correção:** passar o rótulo do botão separado: "Copiar o comando de login" e "Copiar o comando do
  Agendador". A mensagem de sucesso pode dizer qual comando foi copiado.

### M5. O comando do Agendador fica cortado, sem indicação de que há mais texto

- **Tela:** Ajustes › Revisão agendada, campo "Criar a tarefa no Agendador", principalmente a 390 px.
- **Cenário:** `rows` conta só as quebras de linha e ignora a quebra automática. Com um comando real
  (caminhos longos) a 390 px, o conteúdo tem 262 px e a caixa mostra 93 (medido). No desktop, 124
  para 93. O dono vai colar isso num PowerShell e precisa ler o comando inteiro antes. O que está
  fora da caixa só aparece rolando dentro dela, e `resize: none` impede aumentar.
- **Correção:** dimensionar pela altura do conteúdo (`field-sizing: content` com `max-height` e
  rolagem só acima disso) ou usar um `<pre>` rolável com `tabindex="0"`. Os comandos de exemplo do
  e2e devem ter o tamanho real, para que a captura mostre o problema.

## Achados baixos

| # | Tela | Cenário | Correção sugerida |
|---|---|---|---|
| B1 | Rascunho (Semana/Mês) | os `<p>` do bloco ficam sem margem (`margin-block-end: 0` medido): a linha "Rascunho da revisão, preparado… conferidos." e as três frases do Claude parecem um parágrafo só, sem diferença entre o dado de origem e o conteúdo | separar a linha de origem (`.small`/`--fg-muted`) e espaçar as frases com `--space-2`; o título com `--space-2` abaixo |
| B2 | Rascunho | a origem mostra "25/10/2026, 08:04"; o texto pedido em `07` §3.3 é "hoje às 08:04" | data relativa ("hoje às 08:04", "domingo às 08:04") no formato de §4 |
| B3 | Rascunho | as sugestões com ação viram botões com contorno dentro de uma lista com marcadores, com ponto final no rótulo, e levam a Tarefas/Hábitos sem dizer isso. A sugestão sem ação é texto puro, logo abaixo | lista simples (`.plain-list`), texto da sugestão seguido de um link "Abrir em Tarefas"/"Abrir em Hábitos" |
| B4 | Rascunho, estado "preparando" | aparecem juntos "A revisão da semana ainda não foi preparada.", o botão "Preparar agora" desativado e "Preparando a revisão…" | enquanto `busy`, mostrar só "Preparando a revisão…" |
| B5 | Rascunho | três regiões `role="status"` no mesmo bloco (mensagem, notice e busy). A vazia ainda ocupa altura | uma região viva só, sempre montada, que recebe a mensagem atual |
| B6 | Rascunho, erro/inválido | o título "Rascunho do Claude" aparece quando não há rascunho, só o aviso de erro | sem título nesse caso (ver A1: vira `.notice`) |
| B7 | Ajustes › Revisão agendada | o primeiro parágrafo foi copiado da seção MCP ("Quando o Claude usa estas ferramentas…") e aqui não há "ferramentas" a que ele se refira | dizer o que esta seção manda: "No domingo e no dia 1, o Claude lê as fichas da semana e do mês e as respostas vão para a Anthropic." Para o treino, apontar para a seção Claude (MCP) |
| B8 | Ajustes › Revisão agendada | "Domingo às 08:00 para a semana; dia 1 às 08:00 para o mês." usa ponto e vírgula (§6.1) | duas frases, ou "A da semana sai domingo às 08:00 e a do mês no dia 1, no mesmo horário." |
| B9 | Ajustes › Revisão agendada | "Testar agora" ocupa a largura toda e os botões de copiar não. Fica com mais peso que o resto sem ser a ação principal | mesma largura dos outros botões da seção (largura cheia só a 390 px, como no kit) |
| B10 | Ajustes › Revisão agendada | o plano (`07` §3.4.2 e §3.4.3) pede "Preparar agora" quando atrasada; em Ajustes só existe "Testar agora", e o atraso aparece só na Semana/Mês | ao lado de "Última revisão automática", mostrar o atraso e o mesmo "Preparar agora" quando `pending` |
| B11 | e2e | as capturas são só do bloco, depois do clique em "Usar". Não mostram a posição na página nem o estado "pronto", e a de Ajustes sai só em Dia | capturar também a página no estado "pronto" e Ajustes em Noite |

## O que está bom

- Contraste medido nos dois temas: texto `#213f38` sobre `#fff` (Dia) e `#e3ece7` sobre `#18221f`
  (Noite), ambos acima de 10:1; o botão fantasma, `#35695b`/`#7dbba6`, fica acima de 6:1. O anel de
  foco é o do kit.
- Alvos de toque de 44 px nos botões e links do bloco a 390 px (medido: 44–49 px de altura).
- Interruptor como `<button aria-pressed>` com o estado escrito, igual às outras seções de Ajustes. O
  interruptor começa desligado e os comandos só aparecem depois de ligar.
- Nada se aplica sozinho. "Usar" e as sugestões dependem de toque, e o e2e confere que nada é gravado
  antes. O texto "Nenhuma sugestão muda seus dados sozinha." diz isso ao dono.
- Erro sem vermelho, com o texto de `07` §3.3 e §8.3. O número divergente some da tela.
- Sem rolagem horizontal a 390 px; axe sem violações nas regiões testadas.

## Próximo passo

Voltar ao autor para A1 e M1 a M5, com teste de regressão: a ordem `h1` → palco → rascunho, um
único campo com o texto na Semana, foco depois de "Descartar", rótulos dos botões de copiar e altura
do comando a 390 px. Os baixos vão para `docs/orquestracao/execucao.md`.
