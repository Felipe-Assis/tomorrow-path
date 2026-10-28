# Revisão de tela X-10 — Humor de 1 toque (design e acessibilidade)

Revisor: Claude Opus 5.5 (crítico de tela, skills `design:design-critique` e `design:accessibility-review`).
Worktree `tomorrow-path-wp/X-10-humor`, diff `b3da01a..HEAD` (HEAD `2983325`). Somente leitura.

**Veredito: não aprovado.** Dois achados médios (nenhum alto) voltam ao autor; três baixos viram pendência.

## Como foi conferido

- E2e do WP, porta 8805: `npx playwright test e2e/hoje.spec.ts e2e/ano.spec.ts -g "humor|Humor"` →
  `4 passed (16.8s)` (desktop e celular; axe sem serious/critical, alvos ≥ 44 px no celular, sem rolagem
  horizontal). Capturas via `testInfo.outputPath`, Dia e Noite, 1440 e 390: Encerramento (`humor-1440-*`,
  `humor-390-*`) e Ano (`ano-humor-*`).
- Um teste descartável meu (fora do versionado, em `frontend/test-results/`, já apagado junto com os
  `tmp/e2e-*` que criou) com as mesmas simulações da `hoje.spec.ts`: toque pelo teclado com resposta
  de 300 ms e um `PUT` que volta 409. Saída:
  ```
  ACTIVE AFTER SAVE: BODY
  PRESSED STYLE: rgba(53, 105, 91, 0.12) rgb(53, 105, 91) 0px -2px 0px 0px inset 600
  AFTER TAB: BUTTON Pesado
  ERROR TEXTS: ["Uma tarefa ou o encerramento mudou em outro lugar. A tela foi atualizada; confira e encerre de novo.",""]
  ```
- Referências: `design-system/tomorrow-path/MASTER.md` (invariantes 1, 5, 20, 21, 22; §6 regras 3 e 4; §7),
  `ui-kit.css` (`.segmented`), `docs/brand/02-voz-e-tom.md` §6, linha X-10 do `05` §3, Task 24, spec e
  relatório do WP.

## O que funciona

- Um toque de verdade: três opções em `.segmented` com `aria-pressed`, grupo nomeado ("Como foi o dia,
  opcional"), nada obrigatório, sem número, nota nem média. Estado marcado = wash + filete 2 px do
  acento + semibold, como o ui-kit e a regra 4 do §6 do MASTER (não é só cor).
- Grava no lugar, sem aviso (MASTER §6 regra 3) e dá para mudar depois de encerrar.
- No celular a escolha ocupa a largura toda em três colunas iguais, com alvos ≥ 44 px, como a decisão
  das tarefas logo acima. Leitura limpa em Dia e Noite.
- No Ano, a barra é `aria-hidden` e a legenda em lista ("Leve 48 dias") é a frase equivalente: cor
  nunca sozinha (GC §8). Sem quadrado por dia, como pede o 02b. "Sem registro" em `--fg-muted`, sem cor
  de alerta. Títulos "Como foi o dia" e "Como foram os dias" passam no teste da voz alta.

## Achados

### Alto

Nenhum.

### Médio

**M1. Encerramento: o foco some depois do toque pelo teclado.**
- Tela/cenário: Encerramento, Dia ou Noite, qualquer largura. Com o foco em "Normal", Enter grava; durante
  a gravação o botão fica `disabled` (`Encerramento.tsx:271`, `disabled={saving || diaryConflict}`) e o
  Chromium tira o foco dele. Depois de salvo, `document.activeElement` é o `BODY`. Leitor de tela perde a
  posição e não anuncia o novo estado; o anel de foco some da tela (WCAG 2.4.3 e 2.4.7). As decisões das
  tarefas, logo acima, não desabilitam e não têm o problema.
- Correção: não usar `disabled` nos três botões durante a gravação; trocar por `aria-disabled="true"` e
  ignorar o clique enquanto `writing.current` (o `put` já faz isso), ou devolver o foco ao botão tocado
  quando o `put` termina. Teste de regressão: e2e que foca "Normal", aperta Enter e confere
  `toBeFocused()` com `aria-pressed="true"`.

**M2. Encerramento: erro ao gravar o humor aparece longe e com o texto errado.**
- Tela/cenário: Encerramento com o dia já encerrado; o `PUT` do humor volta 409 (revisão mudou em outro
  aparelho). A mensagem sai no cartão "Dia encerrado" (`Encerramento.tsx:229`), não junto da escolha, e
  diz "confira e **encerre de novo**", o que não se aplica a um dia encerrado nem ao humor (captura
  `1440-humor-erro-409.png`). No celular o cartão fica no topo e a escolha perto do fim: quem tocou não vê
  o erro. A opção volta a ficar desmarcada sem explicação no lugar (MASTER §6, "erro diz o que houve, o
  que foi salvo e o que tentar").
- Correção: mostrar o erro do humor dentro da seção "Como foi o dia" (`role="alert"` ali), com texto
  próprio, por exemplo "O dia mudou em outro aparelho. A tela foi atualizada; toque de novo." no 409 e
  "Não foi possível falar com o servidor local. Nada foi mudado." na falha de rede. Teste de regressão:
  e2e com 409 no `PUT` do humor conferindo o alerta dentro do grupo.

### Baixo

**B1. Ano: segmentos da barra em cor cheia (MASTER invariante 22).**
- Tela/cenário: Ano › Meses, bloco "Como foram os dias", Dia e Noite. A barra tem 12 px de altura e
  preenche cada segmento com `--cat-7/1/6` cheio (`Ano.css`, `.ano-mood [data-mood]`). A invariante 22
  diz que segmento de barra é pastel com filete na cor cheia; é a única forma saturada grande da aba, que
  no resto é toda pastel (estações, mês a mês), e puxa o olho para o fim da página.
- Correção: segmento em `--cat-N-pastel` com filete (borda superior ou esquerda de 2 px) em `--cat-N`, ou
  usar `.class-bar`/`__seg` do ui-kit; manter o quadrado da legenda em cor cheia (marca pequena).
  Classifico como baixo porque a barra é 12 px (perto de "filete") e a informação está toda no texto.

**B2. Ano: humor usa as cores de Saúde, Trabalho e Estudo sem token próprio (invariante 20).**
- Tela/cenário: as cores categóricas são de categoria de gasto e área da vida; `--cat-7` é `--cat-saude`
  e `--cat-vida-saude`, `--cat-1` é `--cat-vida-trabalho`, `--cat-6` é `--cat-educacao`/`--cat-vida-estudo`.
  Se outro bloco do Ano mostrar áreas da vida perto, "Leve" e "Saúde" têm a mesma cor. Hoje não colide
  na aba Meses.
- Correção: aliases `--cat-humor-leve|normal|pesado` em `tokens.css` e uma linha no MASTER (fora do
  "pode tocar" do WP; pendência para o design system).

**B3. Encerramento: pequenos acabamentos.**
- Tocar de novo apaga o humor, mas nada na tela diz isso; quem quer "desmarcar" não descobre. Sugestão:
  manter (o toque na opção marcada é o padrão de `aria-pressed`) e citar em `docs` de uso, sem texto novo
  na tela.
- Desktop: a seção fica abaixo de um vão grande, porque a coluna da direita (hábitos e amanhã) é mais alta
  que o cartão "Dia encerrado". Não é do WP, mas o humor herdou o vão. Sugestão: nada agora; anotar para
  a próxima revisão do layout do Encerramento.
- "Sem registro em 113 dias" conta desde 1/1, inclusive antes do primeiro uso (o relatório já aponta).
  Discreto e sem cor, mas pode soar como cobrança no primeiro ano. Sugestão: contar a partir do primeiro
  registro, só no provedor.

## Contraste e alvos

| Elemento | Frente | Fundo | Resultado |
|---|---|---|---|
| Opção marcada | `--fg` semibold | `--accent-wash` | passa (axe sem violação em Dia e Noite) |
| Legenda do Ano | `--fg` | `--bg` | passa |
| "Sem registro em N dias" | `--fg-muted` | `--bg` | passa (axe) |
| Segmentos/quadrados | `--cat-7/1/6` | `--bg` | marca não textual, ≥ 3:1 nas duas paletas pela validação de `03` §3.10; a informação também está no texto |
| Alvos no celular | três opções | — | ≥ 44 × 44 (auditoria do e2e) |

## Capturas

Em `C:\Users\Felipe\AppData\Local\Temp\claude\C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-X-10-humor\d846a7d9-93d2-422a-934e-5dc4aa4956d8\scratchpad\shots\`:
`1440-humor-1440-light|dark.png`, `390-humor-390-light|dark.png`, `1440-ano-humor-light|dark.png`,
`390-ano-humor-light|dark.png`, `1440-humor-erro-409.png`. Originais em `frontend/test-results/` da worktree
(ignorado pelo git).
