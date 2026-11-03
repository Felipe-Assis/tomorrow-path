# FX-1 — Pendências de tela da rodada

Status: DONE. Branch `wp/FX-1-telas`, worktree `tomorrow-path-wp/FX-1-telas`, base `6df43fd`. Modelo: Claude Opus 5.5 (medium).
Só frontend: nenhuma rota, `openapi.json`, `types.ts`, migração ou dependência nova.

## O que mudou

### 1. Começar (`reviews/R-2-review.md` B2, B3, B4)

- **B4, histórico.** O passo "Trazer o histórico" fica feito quando existe qualquer lançamento de mês anterior ao
  atual, não só no mês anterior. Sem rota nova: `GET /api/money/transactions?limit=1` (sem mês) já vem ordenado por
  data do lançamento, então o primeiro item é o mais antigo; se o `competence_month` dele é anterior ao mês atual,
  há histórico (`Comecar/api.ts`, `oldest`). Estado: "Lançamentos desde setembro de 2026." ou "Nenhum lançamento
  antes de novembro.". O link "Ver os lançamentos de …" vai ao mês anterior quando ele tem lançamento; senão, ao mês
  mais antigo.
- **B3, fechamento no começo do mês.** Quando o mês atual não tem lançamento e o anterior tem, "Ir para o
  fechamento" leva a `/mes/<anterior>/fechamento`, e o texto do passo diz "Revisar os lançamentos de outubro…".
  Com lançamento no mês atual, segue no mês atual.
- **B2, manchete.** A manchete nomeia o próximo passo: "O próximo passo é trazer o histórico.". Fica "Cinco passos
  levam ao primeiro fechamento do mês." só com nada feito, e "O primeiro mês está fechado." com um mês fechado.

### 2. Fatura e "Ligar à compra" (`reviews/F-1-tela.md` B2 e B3; linha da F-1 em `execucao.md`)

- **B2.** `linkInvite(item, pool)` (`Fatura/model.ts`) decide: estorno, descrição com "IOF" ou compra em moeda
  estrangeira (despesa, não anulada, outra linha) na mesma conta nos três meses que a escolha já lia → convite em
  destaque, como antes (texto + botão "Ligar à compra"). Nos outros casos, só um link discreto (botão `ghost`)
  "Ligar como IOF de uma compra", que abre a mesma escolha com o foco na legenda.
  Para saber se há compra estrangeira, as três leituras de `Ligar.tsx` (as mesmas chaves que a escolha usava)
  agora ligam ao abrir a folha de uma despesa comum; enquanto carregam, aparece o link discreto. Na descrição com
  IOF e no estorno, nada muda nas leituras.
- **"Restante" sozinho a 1280 px.** "Pago" começa uma linha nova da grade (`.invoice-facts__paid
  { grid-column-start: 1 }`): "Pago" e "Restante" ficam sempre juntos, como a linha do pagamento.

### 3. LoadState (`Dinheiro/shared.tsx`)

- Consulta desligada (`isPending` com `fetchStatus === "idle"`) deixa de contar como carregando. Antes, quando a
  consulta principal falhava, as dependentes ficavam desligadas e a tela mostrava "Carregando" para sempre.
- A Fatura tinha um contorno local (passava ao `LoadState` só as consultas já ligadas). Tirei o contorno e ela passa
  as seis consultas; o e2e "erro ao ler a fatura…" (que já existia) virou o teste da correção geral. É a única tela
  de Dinheiro com consulta dependente no `LoadState`; as outras (Lançamentos, Regras, Limites, Transferências,
  Contas, Categorias, Importar) rodaram no e2e e seguem verdes.

### 4. Áreas (`reviews/G-1-review.md` Baixo 1, 3, 4, 5)

- **Renomear com nome vazio:** erro "Escreva o novo nome da área." junto do campo (`field__error`, `role=alert`,
  ícone), `aria-invalid` no input e o foco fica no campo; o Esc cancela, como antes. Reabrir começa sem erro.
- **Metas:** o grupo de área arquivada diz "Lar (arquivada)" no `h2`.
- **Largura:** `.areas-admin__rename` com `max-width: var(--measure)`, como o formulário de criar.
- **Aviso de erro** da região de status com o ícone de atenção (`GoalIcon atencao`) antes do texto.

### 5. Captura colada (`reviews/C-3-review.md` B1, B2, B6, B7)

- **B1:** depois de falha no envio (lista ou tarefa única, no PC e no `/m`), o foco vai para o aviso de erro
  (`role=alert`, `tabIndex=-1`). O foco é dado por efeito depois que o aviso está na tela (não por
  `requestAnimationFrame`, que perdia a corrida com a renderização em um dos e2e).
- **B2:** a dica "Esc volta para uma tarefa só." só aparece com a lista livre no PC; com a lista travada (falha de
  rede) e no `/m` fica "Cada linha vira uma tarefa." (prop `escBack` em `PastedList`).
- **B6:** com a lista aberta, a folha vira coluna flexível e só a `ol` encolhe e rola (mínimo de 2,5 linhas);
  "Guardar" fica sempre à vista. O `fieldset` que trava os campos usa `display: contents` nesse estado, porque o
  `fieldset` não repassa a altura aos filhos no flex do Chromium (medi: a lista ficava com 801 px dentro de um
  fieldset de 482 px). Contagens: o título diz "5 tarefas, 1 fica de fora" e o botão "Guardar 4 tarefas"; sem
  nenhuma válida, o botão diz "Nenhuma tarefa para guardar" (desabilitado) em vez de "Guardar 0 tarefas".
- **B7:** no `/m`, a falha diz "2 tarefas ficaram guardadas neste celular. Não foi possível guardar as outras. Tente
  de novo." (ou "a outra"), sem "entraram", que no celular quer dizer "chegou ao PC".

## Decisões

- **Histórico pelo lançamento mais antigo.** O mais antigo é o de menor `posted_on`; uso o `competence_month`
  dele. Caso raro que escapa: uma compra de cartão lançada no fim do mês anterior com competência no atual, sendo o
  único lançamento antigo, não conta como histórico (e, de fato, é do mês atual). Não pedi rota nova.
- **"Período" do IOF** = os três meses que a escolha de compra já lia (mês do lançamento e os dois anteriores),
  na mesma conta.
- **B3** segue o texto do spec ("quando o atual ainda não tem nada"): basta o atual estar vazio e o anterior ter
  lançamento. Se o anterior já está fechado, o passo já aparece como feito.
- **B5 (testes dos caminhos do primeiro uso), B6 (contagem do 409 por regex) da R-2, B3/B4/B8 da C-3, B4/B5/B6 da
  F-1** não estavam no spec e ficaram fora.

## RED / GREEN

Unidade (vitest), RED contra o código original:

```
npx vitest run tests/comecar.test.ts      → Tests 5 failed | 8 passed (13)
  (estado "Outubro ainda não tem lançamentos." em vez de "Nenhum lançamento antes de novembro.";
   histórico com junho: expected false to be true; fechamento ia a 2026-11;
   manchete: expected 'O próximo passo é trazer o histórico.', received 'Cinco passos…')
npx vitest run tests/fatura.test.ts       → TypeError: linkInvite is not a function; Tests 1 failed | 16 passed (17)
npx vitest run tests/capture-lines.test.ts → TypeError: listCount / phoneFailure is not a function; Tests 2 failed | 8 passed (10)
```

GREEN: `comecar` 13 passed; `fatura` 17 passed; `capture-lines` 10 passed.

e2e, RED com o `src` original (`vite build`, porta 8825), só os testes novos e os alterados:

```
24 failed, 3 passed, 1 skipped   (log X:/dev-tmp/tomorrow-path/FX-1/e2e-red.log)
- comecar "com histórico e o mês atual vazio…": h1 recebido "Cinco passos levam ao primeiro fechamento do mês."
- fatura "abre pelo fechamento…" (desktop): "Pago e Restante na mesma linha" Expected 700, Received 637
- fatura "o convite de ligar o IOF…": botão "Ligar como IOF de uma compra" não existe
- areas "renomear com nome vazio…": alerta dentro do formulário não existe
- areas "o aviso de erro da área traz o ícone…": svg.icon Expected 1, Received 0
- metas "o grupo de uma área arquivada…": heading "Estudo (arquivada)" não existe
- tasks "linha com 501…", "lista colada acessível…", "lista longa…": "3 tarefas, 1 fica de fora" / "15 tarefas, 1 fica de fora" não existem
- tasks "falha de rede no meio…", "recusa no meio…": alerta não recebe o foco (inactive)
- offline "celular: falha ao guardar a lista…": texto "entraram"
Os 3 que passaram: "uma linha só segue…" (a dica com Esc já existia) nos dois projetos e "abre pelo fechamento" no
celular (a checagem da linha é só no desktop).
```

e2e, RED do item 3 (`shared.tsx` original, Fatura já sem o contorno):

```
npx playwright test e2e/fatura.spec.ts -g "erro ao ler a fatura" → 2 failed
  getByRole('alert').filter({ hasText: 'Não foi possível carregar a fatura' }) — element(s) not found
```

GREEN dos specs tocados (comecar, fatura, areas, metas, tasks, offline, dinheiro), com `npm run build`:

```
252 passed, 8 skipped (3.7m)   (log X:/dev-tmp/tomorrow-path/FX-1/e2e-green.log)
```

No primeiro GREEN, 7 falharam e corrigi: a etiqueta do teste do IOF tinha "-iof-" (a regra da descrição reconhecia
IOF, então o teste é que estava errado); a largura do renomear comparava com o input de criar em vez do formulário;
o foco por `requestAnimationFrame` perdia a corrida (trocado por efeito); e o `fieldset` em flex (trocado por
`display: contents`).

## Gate

`powershell -NoProfile -ExecutionPolicy Bypass -File scripts/check.ps1` (completo, sem `-SemE2E`, porta 8825, temporários no X:). Log completo: `X:/dev-tmp/tomorrow-path/FX-1/check.log`.

```
==> Resumo do gate — TomorrowPath
HEAD 6df43fd · branch wp/FX-1-telas · árvore limpa: não · 2026-11-02 23:46 UTC
etapa                      resultado             tempo   última linha da ferramenta
varredura de segredos      ok                     19.6 s 0 achados em 2716 arquivos e 0 commits
privacidade das fixtures   ok                     10.1 s 2 passed, 2433 deselected in 8.07s
ruff check                 ok                      0.6 s All checks passed!
ruff format --check        ok                      0.6 s 380 files already formatted
mypy                       ok                      8.2 s Success: no issues found in 196 source files
pytest                     ok                    2351.9 s 2433 passed, 2 deselected in 2349.67s (0:39:09)
contrato da API            ok                      5.8 s openapi.json e types.ts em dia
oxlint                     ok                      0.5 s > oxlint --deny-warnings
build                      ok                     14.9 s ✓ built in 845ms
vitest                     ok                     10.4 s    Duration  8.84s (transform 2.68s, setup 0ms, import 8.09s, tests 1.81s, environment 5ms)
e2e desktop                ok                    485.4 s   513 passed (8.0m)
e2e celular                ok                    480.7 s   505 passed (7.8m)
Tudo verde.
```

"árvore limpa: não" porque o gate rodou antes do commit `ebfc737` (o commit tem exatamente a árvore testada).

## Arquivos

Commit `ebfc737`. `git diff --name-only main...HEAD` (o `main` andou depois da base `6df43fd`):

```
frontend/e2e/areas.spec.ts
frontend/e2e/comecar.spec.ts
frontend/e2e/fatura.spec.ts
frontend/e2e/metas.spec.ts
frontend/e2e/offline.spec.ts
frontend/e2e/tasks.spec.ts
frontend/src/components/QuickCapture/PastedList.tsx
frontend/src/components/QuickCapture/QuickCapture.css
frontend/src/components/QuickCapture/index.tsx
frontend/src/components/QuickCapture/lines.ts
frontend/src/views/Comecar/api.ts
frontend/src/views/Comecar/model.ts
frontend/src/views/Dinheiro/Fatura/Fatura.css
frontend/src/views/Dinheiro/Fatura/index.tsx
frontend/src/views/Dinheiro/Fatura/model.ts
frontend/src/views/Dinheiro/Lancamentos/Ligar.tsx
frontend/src/views/Dinheiro/shared.tsx
frontend/src/views/Metas/Areas/Areas.css
frontend/src/views/Metas/Areas/index.tsx
frontend/src/views/Metas/index.tsx
frontend/src/views/Mobile/Capture.tsx
frontend/tests/capture-lines.test.ts
frontend/tests/comecar.test.ts
frontend/tests/fatura.test.ts
```

Tudo dentro do "pode tocar". `Fatura/model.ts` recebeu `linkInvite` e o `looksIof` que estava em `Ligar.tsx`
(mesma pasta `Dinheiro/Fatura/` do "pode tocar"). `views/Metas/index.tsx` (o `h2` "(arquivada)") está em
`frontend/src/views/Metas/`.

## Textos novos

- Começar: "O próximo passo é cadastrar as contas." / "trazer o histórico." / "importar o mês atual." / "carregar a
  rotina." / "fechar o mês." (o título do passo em minúscula); "Lançamentos desde setembro de 2026."; "Nenhum
  lançamento antes de novembro."; "Revisar os lançamentos de outubro e fechar o mês no Fechamento." (só o mês muda).
- Lançamentos: "Ligar como IOF de uma compra" (link discreto).
- Metas: " (arquivada)" depois do nome do grupo (igual ao select do formulário de meta).
- Captura: "5 tarefas, 1 fica de fora" / "2 ficam de fora"; "Nenhuma tarefa para guardar"; "Cada linha vira uma
  tarefa." (sem a frase do Esc); no celular, "2 tarefas ficaram guardadas neste celular. Não foi possível guardar as
  outras. Tente de novo." e "1 tarefa ficou guardada neste celular. Não foi possível guardar a outra. Tente de novo."

## Capturas

Em `.superpowers/sdd/05-plano/reports/FX-1-capturas/` (390 = projeto celular, 1280 = desktop):

- Item 1: `1280-comecar-avanco-{dia,noite}.png`, `390-comecar-avanco-{dia,noite}.png`.
- Item 2: `{1280,390}-lancamentos-ligar-discreto.png`, `{1280,390}-lancamentos-ligar-destaque.png`,
  `{1280,390}-fatura-sem-conciliar.png` (Totais com "Pago" e "Restante" juntos); `*-lancamentos-ligar-estorno.png`
  é do teste antigo do estorno, que segue em destaque.
- Item 4: `{1280,390}-areas-renomear-vazio-{dia,noite}.png`, `{1280,390}-metas-area-arquivada.png`.
- Item 5 (extra): `{1280,390}-c3-lista-longa.png`, `390-c3-celular-falha.png`.

axe sem violação séria nas telas novas (Começar, Áreas em Dia e Noite, folha de Lançamentos), sem rolagem lateral
e sem alvo menor que 44 px a 390 px onde o spec já media.

## Autorrevisão

- Li o `git diff main...HEAD`. Durante o pytest do gate juntei duas regras repetidas de `ol` no `QuickCapture.css`
  numa só (mesmas propriedades); o build e os e2e do gate, que vieram depois, já usaram essa versão.
- `LoadState`: uma consulta pausada sem rede (`fetchStatus: "paused"`) continua contando como carregando, como antes.
- O link discreto do IOF tem o recuo do padding do botão `ghost` (≈ 16 px à direita do texto da folha), igual aos
  outros `ghost` do app.
- A folha da captura com lista mostra cerca de 3 linhas no celular de 844 px e 3 no desktop de 800 px; o resto rola
  dentro da lista.

## Pendências

- Nenhuma do spec. Follow-ups de 02/11 que não estavam no spec e seguem abertos: R-2 B5 e B6; C-3 B3, B4 e B8; da
  F-1, a grade `.money section` sem esticar em Contas e Categorias.
- Temporários: apaguei as saídas do Playwright, o pytest e a cópia do `src` do RED. Ficaram só os logs citados
  acima em `X:/dev-tmp/tomorrow-path/FX-1/` (5,7 MB), que podem sair depois da revisão.
