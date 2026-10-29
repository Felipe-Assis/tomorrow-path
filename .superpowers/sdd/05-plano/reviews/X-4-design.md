# X-4 — Revisão de tela e acessibilidade ("Proposta do Claude")

Revisor: Claude Opus 5.5 (crítico de tela). Data: 2026-10-28.
Diff: `a1353d8..d8669d8` na worktree `tomorrow-path-wp/X-4-mcp-propostas`, sem nenhuma alteração nela.
Referências: brief `specs/X-4.md`, Task 25 e Review Focus, linha X-4 do `05` §3, `07` §5.3 e §5.4,
relatório `reports/X-4.md`, `design-system/tomorrow-path/MASTER.md` (§3, §5.6, §6 e §9), bloco
`Semana/Rascunho` da V-6 e `docs/brand/02-voz-e-tom.md` §6. Nenhum draft de
`docs/design/drafts/` cobre este bloco; a comparação foi feita com o Rascunho da V-6, que é o
modelo do relatório.

## Veredito

**Não aprovado como está: 0 altos e 5 médios.** Pela regra global, os médios voltam ao autor.
A segurança da interação está certa: nada é aplicado sem toque, existe um único envio por clique,
a falha exige atualizar antes de tentar de novo e o bloco usa tokens e o `Button` do kit. O que
falta está na leitura da proposta, ou seja, no que o dono vê antes de tocar: formatos crus, o
bloco de categoria sem dizer qual é a ação, uma hierarquia que muda de uma tela para outra e o
descarte sem desfazer.

## Como as capturas foram feitas

1. `npx --no-install playwright test e2e/propostas.spec.ts` em `frontend/`, com
   `TOMORROW_PATH_E2E_PORT=8803` e `--output` no scratchpad: **12 passed (12.0s)**. As capturas do
   spec usam `testInfo.outputPath`, mas só registram o bloco na tela Tarefas.
2. Para ver as três telas inteiras, subi `tests.e2e_server` da worktree em `127.0.0.1:8803`, com
   banco descartável. As propostas são dados sintéticos via `page.route`, no formato que
   `inbox.proposal_view` gera. O tema Noite entrou pelo mock de `/api/settings`, como faz o spec,
   porque o app ignora `?theme`. Capturas em Dia e Noite, a 1440 × 900 e a 390 × 844, de Tarefas,
   detalhe da Meta (BRL) e Lançamentos (outubro), em
   `C:/Users/Felipe/AppData/Local/Temp/claude/C--Users-Felipe-Documents-GitHub-tomorrow-path-wp-X-4-mcp-propostas/7e6c4641-3dc0-44f3-ae25-3aa8b866fae6/scratchpad/shots/`.
   O servidor foi parado e a pasta `tmp/e2e-x4design` que ele criou foi apagada. `git status`
   continua limpo.

Medido nas capturas: sem rolagem horizontal a 390 px; botões de 162 × 44 e 110 × 44 px no
celular; superfície do bloco na Noite `rgb(24,34,31)` com texto `rgb(227,236,231)`, cerca de
13:1. As cores vêm só de tokens do kit (`--surface`, `--border`, `--fg`).

## Altos

Nenhum.

## Médios

### M1. O bloco muda de aparência conforme a tela, e o título da proposta pesa menos que a nota

- **Tela e cenário:** Tarefas e detalhe da Meta, Dia e Noite, desktop e 390 px. "Só muda seus
  dados quando você aplica." fica colado no título da proposta, sem espaço entre os dois. Esse
  título é um `h3` em Newsreader no `--step-0` e parece menor que o parágrafo em Inter logo acima
  (`Propostas.css:10`). Em Lançamentos, o CSS da `.money` dá margens aos parágrafos e o mesmo
  `h3` sai em Inter negrito ("Lazer"). O mesmo componente aparece com três hierarquias
  diferentes.
- **Por quê:** MASTER §5 e §9 ("nenhuma regra local repetindo bloco do kit", "a mesma ação com o
  mesmo nome em todo lugar"). A proposta, que é o que o dono precisa ler antes de tocar, fica
  menos visível que a nota fixa.
- **Correção:** o bloco define o próprio ritmo e não depende do CSS da tela. Por exemplo,
  `.propostas > * + * { margin-block-start: var(--space-3) }` e
  `.propostas__item > * + * { margin-block-start: var(--space-2) }`, com família e peso explícitos
  no `h3` (os do `h3` do kit), num tamanho que fique acima do texto corrido. A nota pode ir em
  `--fg-muted`, abaixo do `h2`. Para o teste não regredir: captura e axe também em Meta e
  Lançamentos, nos dois temas.

### M2. O resumo sai em formato cru, fora do padrão da casa

- **Tela e cenário:** são as linhas montadas em `app/services/reviews/inbox.py:233-272`.
  - Categoria: o mês aparece como **"2026-10"**.
  - Etapas em BRL: **"R$ 1500,00"**, sem separador de milhar (`:.2f` com `replace`). A 390 px o
    valor quebra entre "R$" e "1500,00".
  - Meta de outra unidade: **"3 item"**, a unidade crua e sem plural (o próprio e2e usa esse
    texto).
  - Tarefa: a duração sai sempre em minutos ("90 min" em vez de "1 h 30") e a data leva o ano
    ("29/10/2026").
- **Por quê:** MASTER §6 ("R$ 1.234,56; 24/10; '3 h 20'") e `02` (vocabulário fixado, "3 h 20").
  O dono decide aplicar lendo esses números.
- **Correção:** formatar com as funções que a interface já usa. Em Dinheiro existem `money`,
  `shortDate` e o rótulo do mês. A outra opção é devolver campos estruturados no `ProposalView` e
  deixar o frontend formatar. O formato esperado é "outubro de 2026", "R$ 1.500,00" (o valor com
  `.nowrap`/`.tabular-nums`), "3 itens" (ou a unidade como Metas já a escreve), "1 h 30" e "29/10"
  (com o ano só quando ele não for o atual). Teste: um caso com R$ 1.500,00, outro com 90 min e
  outro com o mês, todos conferidos no texto da região.

### M3. A proposta de categoria (e a de etapas) não diz qual é a ação

- **Tela e cenário:** Lançamentos. O título é só **"Lazer"**, seguido de uma lista solta:
  "2026-10 · STEAMGAMES.COM · 3 lançamentos sem categoria". Nada diz que a ação é pôr a categoria
  Lazer nesses 3 lançamentos, e é a única proposta que muda vários registros de dinheiro de uma
  vez. No detalhe da Meta, o título repete o nome da meta que já está na página ("Reserva
  sintética") e não diz que a proposta acrescenta etapas.
- **Por quê:** `02` §6.2 (dizer a coisa pelo nome, título com o que acontece). WCAG 2.4.6:
  títulos e rótulos precisam descrever o assunto.
- **Correção:** título com a ação e o objeto. Na categoria, "Lazer em 3 lançamentos de
  STEAMGAMES.COM", com a linha "outubro de 2026 · ainda sem categoria". Nas etapas, "3 etapas
  novas", com as etapas na lista. A tarefa pode ficar como está, porque o título já é o da
  tarefa. Os textos aprovados pelo coordenador (título da região e botões) não mudam.

### M4. "Descartar" tira a proposta da tela sem desfazer

- **Tela e cenário:** as três telas. Um toque em "Descartar", que fica ao lado de "Aplicar
  proposta", arquiva a proposta na hora (`Propostas/index.tsx:31-41`). Não há confirmação, aviso
  com desfazer nem caminho para recuperar o que o Claude escreveu na conversa.
- **Por quê:** checklist do MASTER §9: "Ação que tira algo da tela tem aviso com desfazer (e
  `Ctrl+Z`)". No celular, os dois botões ficam um sobre o outro, a 44 px, e o toque errado é
  plausível.
- **Correção:** usar o `.toast` do kit com "Desfazer" (§5.3). O pedido de descarte só sai quando o
  aviso some, ou o backend aceita restaurar a proposta arquivada. Teste e2e: descartar, desfazer
  e a proposta continuar lá sem `POST /discard`.

### M5. Botões iguais e sem distinção para quem usa leitor de tela

- **Tela e cenário:** Tarefas com duas propostas (o caso comum depois de uma conversa). A lista de
  controles do leitor de tela mostra "Aplicar proposta", "Descartar", "Aplicar proposta",
  "Descartar", sem dizer a qual tarefa cada um se refere.
- **Por quê:** WCAG 2.4.6 e 4.1.2 (nome acessível que identifique o controle). O axe não acusa,
  mas o efeito é aplicar a proposta errada.
- **Correção:** `aria-describedby={`${id}-${item.id}`}` nos dois botões, apontando para o `h3` do
  item, sem mudar o texto visível aprovado. Teste:
  `getByRole("button", { name: "Aplicar proposta", description: /Revisar o orçamento/ })`.

## Baixos (vão para `docs/orquestracao/execucao.md`)

1. **Região de retorno muda de papel na hora em que ganha texto** (`index.tsx:72`: `role` passa
   de `status` para `alert` junto com o erro). Alguns leitores de tela não anunciam um nó vivo
   que acabou de trocar de papel, e o erro de leitura usa outro `alert`. Correção: deixar sempre
   montados um `p[role=status]` e um `p[role=alert]` e trocar só o texto.
2. **Tarefas a 390 px:** duas propostas ocupam cerca de 700 px e empurram filtros e lista para
   fora da primeira tela. Sugestão: mostrar a primeira proposta e "Ver mais N propostas" quando
   houver mais de uma.
3. **Lançamentos:** o bloco fica entre as abas de Dinheiro e o seletor de mês, e o mês de que a
   proposta depende só aparece depois dela. Sugestão: pôr o bloco abaixo do seletor de mês.
4. **"Descartar" sem objeto** (`02` §4: o botão diz o objeto). O texto foi aprovado pelo
   coordenador. Registro só para que fique igual ao "Descartar" do Rascunho da V-6, se esse um dia
   mudar.
5. **Valor da categoria sem sinal:** quando `valor_cents` aparece, sai como "R$ 64,90", sem −,
   ícone nem texto de entrada ou saída (invariante 2). Correção: o mesmo formatador de Lançamentos.
6. **Cobertura de tela do e2e:** captura e axe só no bloco de Tarefas. Meta e Lançamentos passam
   sem axe e sem captura, e foi aí que M1 apareceu. Correção: rodar o axe e a captura nas três
   telas.

## O que funciona

- O toque é a única porta: o e2e confere zero chamadas antes do clique, um único `POST` em clique
  repetido, botão travado e "Atualizar propostas" depois da falha de rede, sem ecoar o erro
  interno.
- Usa o mesmo padrão visual do Rascunho da V-6 (superfície, borda, raio, `Button` secundário e
  `ghost`). Não cria um segundo primário: o "Registrar o progresso" da Meta continua sendo o
  único.
- Alvos de 44 px no celular, nenhuma rolagem horizontal a 390 px e Noite sem par de cor novo.
- `section` com nome, `article` por item, `aria-busy` durante o envio e foco levado ao retorno
  depois da ação, de modo que o foco não cai no `<body>` quando o item some (invariante 17).
- Os textos aprovados ("Proposta do Claude", "Só muda seus dados quando você aplica.", "Aplicar
  proposta", "Proposta aplicada.", "Proposta descartada.") seguem a voz: calmos, concretos, sem
  exclamação.
